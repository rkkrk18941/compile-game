"""feed.py のテスト（作りものの株価で動かす。ネットにはつながない）。

    python3 games/kasou-shoken/feed/test_feed.py
"""
import datetime as dt
import json
import shutil
import sys
import tempfile
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import feed as F  # noqa: E402

JST = F.JST
ET = F.ET


def at(y, mo, d, h, mi, tz=JST):
    return dt.datetime(y, mo, d, h, mi, tzinfo=tz).astimezone(F.UTC)


class FakeSource:
    """時刻に応じて値が動く、作りものの Yahoo。"""

    def __init__(self):
        self.now = None
        self.calls = []
        self.holidays = set()
        self.delay_toyota_close = False

    def price(self, sym, t):
        base = 1000 + F.fnv1a(sym) % 4000
        minutes = (t.timestamp() // 60) % 1000
        return round(base + (minutes % 37) - 18, 1)

    def last_trade(self, m):
        tz = JST if m == "jp" else ET
        delay = 20 if m == "jp" else 0
        loc = (self.now - dt.timedelta(minutes=delay)).astimezone(tz)
        oh, om, ch, cm = (9, 0, 15, 30) if m == "jp" else (9, 30, 16, 0)

        def is_session(d):
            return d.weekday() < 5 and d.strftime("%Y%m%d") not in self.holidays

        open_t = loc.replace(hour=oh, minute=om, second=0, microsecond=0)
        if is_session(loc) and loc >= open_t:
            return min(loc, loc.replace(hour=ch, minute=cm, second=0, microsecond=0))
        d = loc - dt.timedelta(days=1)
        while not is_session(d):
            d -= dt.timedelta(days=1)
        return d.replace(hour=ch, minute=cm, second=0, microsecond=0)

    def quotes(self, m):
        self.calls.append(("quotes", m))
        tt = self.last_trade(m)
        delay = 20 if m == "jp" else 0
        syms = ([f"{1300 + i}.T" for i in range(3100)] + ["130A.T", "7203.T", "9999.N"]) if m == "jp" else [f"T{i}" for i in range(900)] + ["BRK-B", "BF.B"]
        eq = []
        for s in syms:
            trade = tt
            if s == "7203.T" and self.delay_toyota_close and (tt.hour, tt.minute) == F.JP_CLOSE:
                trade -= dt.timedelta(minutes=15)
            p = self.price(s, trade)
            eq.append({"symbol": s, "exchange": "JPX" if s.endswith(".T") else ("NGO" if m == "jp" else "NMS"),
                       "regularMarketPrice": p, "regularMarketPreviousClose": p - 3, "regularMarketOpen": p - 1,
                       "regularMarketDayHigh": p + 5, "regularMarketDayLow": p - 6, "regularMarketVolume": int(trade.timestamp()) % 10000,
                       "regularMarketTime": int(trade.timestamp()), "exchangeDataDelayedBy": delay, "shortName": s + " CO"})
        etf = [{"symbol": "1306.T" if m == "jp" else "VOO", "exchange": "JPX" if m == "jp" else "PCX",
                "regularMarketPrice": 3000.0, "regularMarketPreviousClose": 2990, "regularMarketOpen": 2995,
                "regularMarketDayHigh": 3010, "regularMarketDayLow": 2980, "regularMarketVolume": 5,
                "regularMarketTime": int(tt.timestamp()), "exchangeDataDelayedBy": delay, "shortName": "ETF"}]
        return eq, etf

    def download(self, symbols, period, interval):
        self.calls.append(("download", len(symbols), period, interval))
        frames = {}
        if interval == "1d":
            idx = pd.date_range(end=self.now.astimezone(JST).date(), periods=1600, freq="B")
        else:
            idx = pd.date_range(end=self.now, periods=300, freq="5min", tz="UTC")
        for s in symbols:
            base = 100 + F.fnv1a(s) % 900
            frames[s] = pd.DataFrame({"Open": base, "High": base + 2, "Low": base - 2, "Close": base + 1,
                                      "Adj Close": base + 1, "Volume": 10}, index=idx)
        return pd.concat(frames, axis=1)

    def jpx_names(self):
        rows = [["20261031", f"{1300 + i}", f"テスト{i}", "プライム（内国株式）", "水産・農林業"] for i in range(3100)]
        rows.append(["20261031", "1306", "ＮＥＸＴ　ＦＵＮＤＳ　ＴＯＰＩＸ", "ETF・ETN", "-"])
        rows.append(["20261031", "9999", "プロ", "PRO Market", "-"])
        return rows


def run(out, src, now, **kw):
    src.now = now
    feed = F.Feed(out, src, now)
    return feed.run(**kw), feed


def meta(out):
    return json.loads((out / "meta.json").read_text())


def latest(out, m, sym):
    """アプリと同じやり方で、最新の値を探す（最新の取引日のスナップショットを順に重ねる）。"""
    mt = meta(out)
    day = mt[m]["last"][0]
    b = F.bucket(sym, F.SNAP_BUCKETS)
    val = None
    for hhmm in mt[m]["snaps"][day]:
        d = json.loads((out / "s" / m / day / f"{hhmm}_{b:02d}.json").read_text())["d"]
        if sym in d:
            val = d[sym]
    return val


def check_closing_retry(out, retry_at):
    src = FakeSource()
    err, f = run(out, src, at(2026, 11, 30, 15, 20), backfill=0)
    assert err == 0
    interim = latest(out, "jp", "7203")
    # 旧版が途中の値を当日終値として保存していた状態を再現する。
    f.put_daily("jp", "7203", [[20261130, interim[2], interim[3], interim[4], interim[0], interim[5]]])
    f.hist_flush()
    f.meta["jp"]["hist"] = "20261130"
    F.dump(out / "meta.json", f.meta)

    src.delay_toyota_close = True
    err, f = run(out, src, at(2026, 11, 30, 16, 37), backfill=0)
    assert err == 0 and f.meta["jp"].get("close") != "20261130"
    assert f.meta["jp"].get("hist_close") != "20261130"

    src.delay_toyota_close = False
    err, f = run(out, src, retry_at, backfill=0)
    assert err == 0 and f.meta["jp"].get("close") == "20261130"
    assert f.meta["jp"].get("hist_close") == "20261130"
    quote = latest(out, "jp", "7203")
    assert quote[6] == int(at(2026, 11, 30, 15, 30).timestamp())
    hd = f.hist_get(f.hist_file("hd", "jp", "7203", 202611))
    assert len(hd["7203"]) == 1 and hd["7203"][0][4] == quote[0] != interim[0]
    calls = len(src.calls)
    run(out, src, retry_at + dt.timedelta(minutes=10), backfill=0)
    assert ("quotes", "jp") not in src.calls[calls:], "引けを保存した日の夜間取得は不要"


def main():
    tmp = Path(tempfile.mkdtemp())
    out = tmp / "feed"
    src = FakeSource()
    try:
        # 月曜 2026-11-30 8:00（時間外）。初回なので両市場の最後の値を1回ぶん置く
        err, f = run(out, src, at(2026, 11, 30, 8, 0))
        assert err == 0
        mt = meta(out)
        assert mt["jp"]["last"][0] == "20261127", mt["jp"]["last"]     # 金曜の値
        assert mt["us"]["last"][0] == "20261127", mt["us"]["last"]
        assert latest(out, "jp", "1300") is not None and latest(out, "jp", "130A") is not None
        assert latest(out, "jp", "9999") is None, "JPX以外（名証など）は除く"
        assert latest(out, "jp", "1306") is not None, "ETFも入る"
        assert latest(out, "us", "BRK-B") is not None and latest(out, "us", "BF.B") is None
        names = json.loads((out / "names" / "jp.json").read_text())
        assert ["1306", "NEXT FUNDS TOPIX", "E", ""] in names["d"]
        assert all(r[0] != "9999" for r in names["d"]), "PRO Market は除く"
        assert (out / "x" / "N225.json").exists() and (out / "xd" / "N225.json").exists()
        assert mt["bf"]["jp"][0] == 400, mt["bf"]
        hd = json.loads((out / "hd" / "jp" / f"{F.bucket('1300', F.HIST_BUCKETS):03d}" / "202611.json").read_text())
        assert hd["1300"][-1][0] == 20261127, hd["1300"][-1]
        hm = json.loads((out / "hm" / "jp" / f"{F.bucket('1300', F.HIST_BUCKETS):03d}" / "2026.json").read_text())
        assert hm["1300"][-1][0] == 202610, "月足は終わった月まで"
        assert any(r[0] == 202111 or r[0] == 202112 for r in json.loads(
            (out / "hm" / "jp" / f"{F.bucket('1300', F.HIST_BUCKETS):03d}" / "2021.json").read_text())["1300"]), "5年前の月足"

        # 取引時間中：9:04〜16:14 を10分ごと
        t = at(2026, 11, 30, 9, 4)
        while t <= at(2026, 11, 30, 16, 14):
            calls = len(src.calls)
            err, f = run(out, src, t)
            assert err == 0
            if t == at(2026, 11, 30, 10, 54):
                # 取引中の回はバックフィルしない（昼休み・大引け後の回はしてよい）
                assert not any(c[0] == "download" and c[3] == "1d" and c[1] > 50 for c in src.calls[calls:]), src.calls[calls:]
            t += dt.timedelta(minutes=10)
        mt = meta(out)
        snaps = mt["jp"]["snaps"]["20261130"]
        assert mt["jp"]["last"][0] == "20261130"
        assert "20261127" not in mt["jp"]["snaps"] and "20261127" in mt["jp"]["days"], "金曜は締めて30分ごとのものだけ残る"
        assert (out / "s" / "jp" / "20261127" / "day_00.json").exists()
        assert not (out / "s" / "jp" / "20261127" / f"{mt['jp']['snaps'].get('20261127', ['1530'])[0]}_00.json").exists()
        assert not any(h.startswith("12") and h < "1245" for h in snaps), ("昼休みは取らない", snaps)
        assert 30 <= len(snaps) <= 40, len(snaps)
        b = F.bucket("1300", F.SNAP_BUCKETS)
        first = json.loads((out / "s" / "jp" / "20261130" / f"{snaps[0]}_{b:02d}.json").read_text())["d"]
        assert len(first) > 150, "その日の最初の回は全銘柄"
        fulls = mt["jp"]["full"]["20261130"]
        assert fulls[0] == snaps[0] and 6 <= len(fulls) <= 9, fulls
        # 最後の「全銘柄」の回から読んでも、最初から読んだのと同じ最新値になる
        i0 = snaps.index(fulls[-1])
        v = None
        for h in snaps[i0:]:
            d = json.loads((out / "s" / "jp" / "20261130" / f"{h}_{b:02d}.json").read_text())["d"]
            v = d.get("1300", v)
        assert v == latest(out, "jp", "1300")
        q = latest(out, "jp", "1300")
        assert q[0] == src.price("1300.T", src.last_trade("jp")), q
        assert mt["jp"].get("hist", "") < "20261130", "時間内は日足にしない"

        # 16:34（時間外の回）→ 日足が記録される
        err, f = run(out, src, at(2026, 11, 30, 16, 34))
        mt = meta(out)
        assert mt["jp"]["hist"] == "20261130", mt["jp"].get("hist")
        hd = json.loads((out / "hd" / "jp" / f"{F.bucket('1300', F.HIST_BUCKETS):03d}" / "202611.json").read_text())
        bar = [r for r in hd["1300"] if r[0] == 20261130]
        assert bar and bar[0][4] == q[0], (bar, q)

        # 祝日（作りもの）: 2026-12-01
        src.holidays.add("20261201")
        err, f = run(out, src, at(2026, 12, 1, 10, 4))
        mt = meta(out)
        assert mt["jp"].get("closed") == "20261201" and "20261201" not in mt["jp"]["snaps"]
        calls = len(src.calls)
        run(out, src, at(2026, 12, 1, 10, 24))
        assert ("quotes", "jp") not in src.calls[calls:], "休場日は毎回は取りに行かない"
        run(out, src, at(2026, 12, 1, 11, 4))
        assert ("quotes", "jp") in src.calls[calls:], "1時間に1回は確かめる"

        # 12月：月が替わると11月の月足ができる。5日ぶんの値動きだけ残る
        for day in range(2, 12):
            d = dt.date(2026, 12, day)
            if d.weekday() >= 5:
                continue
            run(out, src, at(2026, 12, day, 10, 4))
            run(out, src, at(2026, 12, day, 16, 34))
        mt = meta(out)
        assert mt["jp"]["hm"] == 202611, mt["jp"].get("hm")
        hm = json.loads((out / "hm" / "jp" / f"{F.bucket('1300', F.HIST_BUCKETS):03d}" / "2026.json").read_text())
        assert hm["1300"][-1][0] == 202611
        assert len(mt["jp"]["days"]) == F.KEEP_DAYS, mt["jp"]["days"]
        assert sorted(p.name for p in (out / "s" / "jp").iterdir()) == sorted(mt["jp"]["days"] + [mt["jp"]["last"][0]])
        day = json.loads((out / "s" / "jp" / mt["jp"]["days"][-1] / f"day_{b:02d}.json").read_text())
        assert len(day["1300"]) == 3 and len(day["1300"][2]) >= 1

        # 米国株（ニューヨーク時間）
        run(out, src, at(2026, 12, 11, 11, 4, tz=ET))
        run(out, src, at(2026, 12, 11, 11, 14, tz=ET))
        mt = meta(out)
        assert mt["us"]["last"][0] == "20261211"
        run(out, src, at(2026, 12, 11, 16, 54, tz=ET))
        assert meta(out)["us"]["hist"] == "20261211"

        check_closing_retry(tmp / "close-retry", at(2026, 11, 30, 19, 3))
        check_closing_retry(tmp / "overnight-retry", at(2026, 12, 1, 8, 33))

        # ハッシュはアプリ側（JS）と同じ値になる
        assert F.fnv1a("7203") == 230994757 and F.fnv1a("AAPL") == 1489842955
        files = sum(1 for _ in out.rglob("*.json"))
        size = sum(p.stat().st_size for p in out.rglob("*.json"))
        print(f"ok: feed tests passed（ファイル {files} 個・{size / 1e6:.1f}MB）")
    finally:
        shutil.rmtree(tmp)


if __name__ == "__main__":
    main()
