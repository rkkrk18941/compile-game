#!/usr/bin/env python3
"""カソウ証券（games/kasou-shoken/）の株価フィード。

GitHub Actions（.github/workflows/kasou-feed.yml）から10分おきに呼ばれる。
Yahoo!ファイナンスの値を yfinance（AIトレーダーと同じライブラリ）で取り、
ブランチ kasou-feed に JSON として置く。アプリはその JSON を読むだけ。

ブランチ kasou-feed に置くもの（<bb> は銘柄コードのハッシュで16個、<bbb> は128個に分けた番号）
  meta.json                          更新時刻・取引日・スナップショットの一覧（アプリが最初に読む）
  s/<市場>/<日付>/<HHMM>_<bb>.json   10分ごとの値 {コード: [現在値, 前日終値, 始値, 高値, 安値, 出来高, 約定時刻]}
                                     1時間に1回は全銘柄（meta の full に記録）、ほかの回は値が動いた銘柄だけ。
                                     最新の取引日のぶんだけ残す
  s/<市場>/<日付>/day_<bb>.json      終わった日の値動き（30分ごと）。5日チャート用に5日ぶん残す
                                     {コード: [前日終値, 始値, [[約定時刻, 値, 高値, 安値, 出来高], ...]]}
  hd/<市場>/<bbb>/<YYYYMM>.json      日足 {コード: [[日付, 始値, 高値, 安値, 終値, 出来高], ...]}（13か月ぶん）
  hm/<市場>/<bbb>/<YYYY>.json        月足（5年チャート用。終わった月だけ）
  x/<指数>.json, xd/<指数>.json      日経平均・NYダウ・ドル円など（当日の5分足／日足）
  names/jp.json, names/us.json       銘柄名
  state/backfill.json                過去の値動きを取り込んだ銘柄の一覧

使い方
  python feed.py --out <kasou-feed を置いたフォルダ>             時刻に合わせて自動で動く
  python feed.py --out feed --force jp,us --backfill 400       手動で全部やる
"""
from __future__ import annotations

import argparse
import datetime as dt
import io
import json
import re
import shutil
import sys
import time
import traceback
import unicodedata
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

UTC = dt.timezone.utc
JST = ZoneInfo("Asia/Tokyo")
ET = ZoneInfo("America/New_York")

SNAP_BUCKETS = 16
HIST_BUCKETS = 128
KEEP_DAYS = 5              # 5日チャート用の「終わった日」の値動き
DAILY_MONTHS = 13          # 日足は13か月ぶん
MONTHLY_YEARS = 5          # 月足は5年ぶん
BACKFILL_PER_RUN = 400
BACKFILL_FIRST = {"jp": 300, "us": 100}   # 先に取り込む、時価総額の大きい銘柄の数
DAY_STEP = 30 * 60         # 終わった日の値動きは30分ごとに間引く
JP_CLOSE = (15, 30)
JP_CLOSE_REFERENCE = ("1306", "7203")  # 取引の多いETFと株の両方で引けの到着を確認

# window: この時間（現地時刻）のあいだは10分ごとに現在値を取る（Yahooの約20分遅れを見込んで長め）。
# lunch: 昼休み（値が動かない）。close_done: これ以降なら、その日の値動きは確定。
# opened: これを過ぎても当日の約定が無ければ、今日は休場とみなす。
MARKETS = {
    "jp": dict(tz=JST, window=((8, 50), (16, 20)), lunch=((11, 55), (12, 45)), close_done=(16, 0), opened=(9, 50),
               digits=2, min_count=3000),
    "us": dict(tz=ET, window=((9, 20), (16, 40)), lunch=None, close_done=(16, 20), opened=(10, 0),
               digits=4, min_count=800),
}

# key: (Yahoo のシンボル, 更新する市場)
INDICES = {
    "N225": ("^N225", "jp"),
    "DJI": ("^DJI", "us"),
    "SPX": ("^GSPC", "us"),
    "IXIC": ("^IXIC", "us"),
    "SOX": ("^SOX", "us"),
    "USDJPY": ("JPY=X", "fx"),
}

US_EXCHANGES = ["NMS", "NYQ", "ASE", "NGM", "NCM", "PCX", "BTS"]
JPX_PAGE = "https://www.jpx.co.jp/markets/statistics-equities/misc/01.html"
JPX_SEGMENTS = {
    "プライム（内国株式）": "P", "スタンダード（内国株式）": "S", "グロース（内国株式）": "G",
    "ETF・ETN": "E", "REIT・ベンチャーファンド・カントリーファンド・インフラファンド": "R",
    "プライム（外国株式）": "F", "スタンダード（外国株式）": "F", "グロース（外国株式）": "F",
}


def log(*a):
    print(*a, flush=True)


def fnv1a(s: str) -> int:
    """アプリ（js/feed.js）と同じハッシュ。分割ファイルの番号に使う。"""
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def bucket(sym: str, n: int) -> int:
    return fnv1a(sym) % n


def num(x, digits):
    """JSONを小さくするため、整数になる値は整数で書く。"""
    if x is None:
        return None
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    if x != x or x in (float("inf"), float("-inf")):
        return None
    x = round(x, digits)
    return int(x) if x == int(x) else x


def dump(path: Path, obj) -> bool:
    """中身が変わったときだけ書く（変わらないファイルはコミットに載らない）。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    if path.exists() and path.read_text(encoding="utf-8") == text:
        return False
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)
    return True


def load(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default
    except Exception:  # noqa: BLE001
        log("!! 読めないファイル", path)
        return default


def local_hm(now: dt.datetime, tz) -> tuple:
    t = now.astimezone(tz)
    return (t.hour, t.minute)


def ymd(ts: float, tz) -> str:
    return dt.datetime.fromtimestamp(ts, tz).strftime("%Y%m%d")


def months_back(ym: int, n: int) -> int:
    y, m = divmod(ym, 100)
    k = y * 12 + (m - 1) - n
    return (k // 12) * 100 + k % 12 + 1


# ---------------------------------------------------------------- data source (Yahoo via yfinance)

class YahooSource:
    def __init__(self):
        import yfinance as yf
        self.yf = yf
        try:
            yf.set_tz_cache_location("/tmp/kasou-yf-cache")
        except Exception:  # noqa: BLE001
            pass

    def _pages(self, make_query, sort_field, limit):
        out, offset = [], 0
        while offset < limit:
            size = min(250, limit - offset)
            r = None
            for attempt in range(3):
                try:
                    r = self.yf.screen(make_query(), offset=offset, size=size, sortField=sort_field, sortAsc=False)
                    break
                except Exception as e:  # noqa: BLE001
                    log(f"  screen retry {attempt + 1}: {e}")
                    time.sleep(3 + attempt * 5)
            if r is None:
                break
            quotes = r.get("quotes") or []
            out.extend(quotes)
            offset += len(quotes)
            if not quotes or offset >= int(r.get("total") or 0):
                break
            time.sleep(0.4)
        return out

    def quotes(self, market):
        from yfinance import EquityQuery as EQ, ETFQuery as FQ
        if market == "jp":
            eq = self._pages(lambda: EQ("eq", ["region", "jp"]), "intradaymarketcap", 6000)
            etf = self._pages(lambda: FQ("eq", ["region", "jp"]), "fundnetassets", 1000)
        else:
            eq = self._pages(lambda: EQ("and", [EQ("eq", ["region", "us"]), EQ("is-in", ["exchange", *US_EXCHANGES])]),
                             "intradaymarketcap", 1500)
            etf = self._pages(lambda: FQ("and", [FQ("eq", ["region", "us"]), FQ("is-in", ["exchange", *US_EXCHANGES])]),
                              "fundnetassets", 300)
        return eq, etf

    def download(self, symbols, period, interval):
        return self.yf.download(list(symbols), period=period, interval=interval, group_by="ticker",
                                auto_adjust=False, progress=False, threads=True, timeout=20)

    def jpx_names(self):
        import pandas as pd
        ua = {"User-Agent": "Mozilla/5.0 (kasou-shoken feed; +https://rkkrk18941.github.io/compile-game/games/kasou-shoken/)"}
        html = urllib.request.urlopen(urllib.request.Request(JPX_PAGE, headers=ua), timeout=60).read().decode("utf-8", "replace")
        m = re.search(r'href=["\']([^"\']*data_j\.xlsx?)["\']', html)
        if not m:
            raise RuntimeError("JPXの銘柄一覧のリンクが見つからない")
        url = m.group(1)
        if url.startswith("/"):
            url = "https://www.jpx.co.jp" + url
        raw = urllib.request.urlopen(urllib.request.Request(url, headers=ua), timeout=60).read()
        df = pd.read_excel(io.BytesIO(raw), dtype=str)
        return [[str(x).strip() for x in row] for row in df[["日付", "コード", "銘柄名", "市場・商品区分", "33業種区分"]].values.tolist()]


def frame_rows(df, sym, tz=None):
    """yfinance の DataFrame から1銘柄ぶんを取り出して [(時刻, o, h, l, c, v), ...] にする。"""
    if df is None or len(df) == 0:
        return []
    try:
        cols = df.columns
        if hasattr(cols, "levels") and cols.nlevels > 1:
            if sym in cols.get_level_values(0):
                sub = df[sym]
            elif sym in cols.get_level_values(1):
                sub = df.xs(sym, axis=1, level=1)
            else:
                return []
        else:
            sub = df
        sub = sub.dropna(subset=["Close"])
    except Exception:  # noqa: BLE001
        return []
    out = []
    for ts, r in sub.iterrows():
        try:
            t = ts.to_pydatetime()
        except AttributeError:
            t = ts
        if tz is not None:
            t = t.replace(tzinfo=tz) if t.tzinfo is None else t.astimezone(tz)
        v = r.get("Volume")
        out.append((t, r.get("Open"), r.get("High"), r.get("Low"), r.get("Close"), 0 if v is None or v != v else v))
    return out


def month_bar(rows):
    """日足の並び → 月足 [YYYYMM, o, h, l, c, v]"""
    hs = [r[2] for r in rows if r[2] is not None]
    ls = [r[3] for r in rows if r[3] is not None]
    return [rows[0][0] // 100, rows[0][1], max(hs) if hs else None, min(ls) if ls else None, rows[-1][4],
            int(sum(r[5] or 0 for r in rows))]


# ---------------------------------------------------------------- the feed

class Feed:
    def __init__(self, out: Path, source, now: dt.datetime | None = None):
        self.out = out
        self.src = source
        self.now = now or dt.datetime.now(UTC)
        self.meta = load(out / "meta.json", {})
        self.meta.setdefault("v", 2)
        for m in MARKETS:
            mm = self.meta.setdefault(m, {})
            mm.setdefault("snaps", {})
            mm.setdefault("days", [])
        self.meta.setdefault("x", {})
        self.meta.setdefault("names", {})
        self.bf = load(out / "state" / "backfill.json", {"jp": {}, "us": {}})
        self.hist_cache: dict[Path, dict] = {}
        self.hist_dirty: set[Path] = set()
        self.order: dict[str, list] = {}

    # ---- helpers
    def in_window(self, m):
        cfg = MARKETS[m]
        t = self.now.astimezone(cfg["tz"])
        if t.weekday() >= 5:
            return False
        hm = (t.hour, t.minute)
        if cfg["lunch"] and cfg["lunch"][0] <= hm < cfg["lunch"][1]:
            return False
        return cfg["window"][0] <= hm <= cfg["window"][1]

    def japan_close_pending(self):
        if self.now.astimezone(JST).weekday() >= 5:
            return False
        today = self.today("jp")
        mm = self.meta["jp"]
        hm = local_hm(self.now, JST)
        if hm >= MARKETS["jp"]["close_done"]:
            return mm.get("close") != today
        last = mm.get("last")
        return bool(hm < (9, 20) and last and last[0] < today and mm.get("close") != last[0])

    def japan_close_received(self, day, quotes):
        close = dt.datetime.strptime(day, "%Y%m%d").replace(hour=JP_CLOSE[0], minute=JP_CLOSE[1], tzinfo=JST)
        return all(code in quotes and quotes[code][6] >= close.timestamp()
                   and ymd(quotes[code][6], JST) == day for code in JP_CLOSE_REFERENCE)

    def today(self, m):
        return self.now.astimezone(MARKETS[m]["tz"]).strftime("%Y%m%d")

    def snap_dir(self, m, day):
        return self.out / "s" / m / day

    def hist_file(self, kind, m, sym, key):
        return self.out / kind / m / f"{bucket(sym, HIST_BUCKETS):03d}" / f"{key}.json"

    def hist_get(self, path):
        if path not in self.hist_cache:
            self.hist_cache[path] = load(path, {})
        return self.hist_cache[path]

    def hist_flush(self):
        n = 0
        for p in sorted(self.hist_dirty):
            if dump(p, self.hist_cache[p]):
                n += 1
        self.hist_dirty.clear()
        return n

    def state_of(self, m, day):
        """その日のスナップショットを順に重ねた、銘柄ごとの最新の値（16個の分割ごと）。"""
        out = [dict() for _ in range(SNAP_BUCKETS)]
        for hhmm in self.meta[m]["snaps"].get(day, []):
            for b in range(SNAP_BUCKETS):
                out[b].update(load(self.snap_dir(m, day) / f"{hhmm}_{b:02d}.json", {}).get("d", {}))
        return out

    def series_of(self, m, day):
        """その日の値動き（銘柄ごとの [約定時刻, 値, 高値, 安値, 出来高] の並び）。"""
        out = [dict() for _ in range(SNAP_BUCKETS)]
        for hhmm in self.meta[m]["snaps"].get(day, []):
            for b in range(SNAP_BUCKETS):
                for sym, r in load(self.snap_dir(m, day) / f"{hhmm}_{b:02d}.json", {}).get("d", {}).items():
                    e = out[b].setdefault(sym, [r[1], r[2], []])
                    e[0], e[1] = r[1], r[2]
                    if ymd(r[6], MARKETS[m]["tz"]) == day:
                        e[2].append([r[6], r[0], r[3], r[4], r[5]])
        return out

    # ---- quotes → snapshots
    def fetch_quotes(self, m):
        cfg = MARKETS[m]
        t0 = time.time()
        eq, etf = self.src.quotes(m)
        quotes, names, delays, order = {}, {}, {}, []
        d = cfg["digits"]
        for kind, rows in (("E", eq), ("F", etf)):
            for q in rows:
                sym = q.get("symbol") or ""
                if m == "jp":
                    if q.get("exchange") != "JPX" or not sym.endswith(".T"):
                        continue
                    code = sym[:-2]
                else:
                    if q.get("exchange") not in US_EXCHANGES or "." in sym or "^" in sym:
                        continue
                    code = sym
                p = num(q.get("regularMarketPrice"), d)
                if p is None or p <= 0 or code in quotes:
                    continue
                quotes[code] = [p, num(q.get("regularMarketPreviousClose"), d), num(q.get("regularMarketOpen"), d),
                                num(q.get("regularMarketDayHigh"), d), num(q.get("regularMarketDayLow"), d),
                                int(q.get("regularMarketVolume") or 0), int(q.get("regularMarketTime") or 0)]
                names[code] = [q.get("shortName") or q.get("longName") or code, kind]
                k = q.get("exchangeDataDelayedBy")
                delays[k] = delays.get(k, 0) + 1
                order.append(code)
        if len(quotes) < cfg["min_count"]:
            raise RuntimeError(f"{m}: 銘柄数が少なすぎる（{len(quotes)}）。Yahooの応答がおかしいので今回は書かない")
        self.order[m] = order
        latest = max((r[6] for r in quotes.values() if r[6]), default=0)
        delay = max(delays, key=lambda k: delays[k]) if delays else None
        log(f"{m}: {len(quotes)} 銘柄（株{len(eq)}・ETF{len(etf)}）{time.time() - t0:.1f}s 最終約定 "
            f"{dt.datetime.fromtimestamp(latest, cfg['tz']):%m/%d %H:%M} 遅延（分:銘柄数）{dict(sorted(delays.items(), key=lambda kv: -kv[1])[:4])}")
        self.meta[m].update({"t": int(self.now.timestamp()), "tt": latest, "n": len(quotes),
                             "delay": delay if isinstance(delay, int) else None})
        if m == "us" and self.meta["names"].get("us") != self.today("us"):
            dump(self.out / "names" / "us.json", {"t": int(self.now.timestamp()), "d": names})
            self.meta["names"]["us"] = self.today("us")
        return quotes, latest

    def write_snapshot(self, m, day, hhmm, quotes, full):
        prev = self.state_of(m, day) if not full else None
        buckets = [dict() for _ in range(SNAP_BUCKETS)]
        changed = 0
        for sym, r in quotes.items():
            b = bucket(sym, SNAP_BUCKETS)
            if not full:
                o = prev[b].get(sym)
                if o and o[0] == r[0] and o[5] == r[5] and o[6] == r[6] and o[3] == r[3] and o[4] == r[4]:
                    continue
            buckets[b][sym] = r
            changed += 1
        if not changed:
            return 0
        names = self.meta[m]["snaps"].setdefault(day, [])
        if hhmm in names:
            hhmm = self.now.astimezone(MARKETS[m]["tz"]).strftime("%H%M%S")
        for b, data in enumerate(buckets):
            dump(self.snap_dir(m, day) / f"{hhmm}_{b:02d}.json", {"t": int(self.now.timestamp()), "d": data})
        names.append(hhmm)
        if full:
            fulls = self.meta[m].setdefault("full", {})
            fulls.setdefault(day, []).append(hhmm)
            for d in list(fulls):
                if d not in self.meta[m]["snaps"]:
                    del fulls[d]
        self.meta[m]["last"] = [day, hhmm]
        return changed

    def update_market(self, m):
        cfg = MARKETS[m]
        tz = cfg["tz"]
        quotes, latest = self.fetch_quotes(m)
        if not latest:
            return
        day = ymd(latest, tz)
        today = self.today(m)
        mm = self.meta[m]
        last = mm.get("last")
        confirmed_close = m == "jp" and self.japan_close_received(day, quotes)
        if last and day == last[0] and day < today and confirmed_close and mm.get("close") != day:
            # 翌朝も前日の値が返る間は、前日のスナップショットの末尾に終値を補う。
            n = self.write_snapshot(m, day, "235959", quotes, full=True)
            mm["close"] = day
            self.record_daily(m, day)
            log(f"{m}: {day} の終値を補完（{n} 銘柄）")
            return
        if not last:
            # 初回：最後の取引日の値を1回ぶんとして置く
            n = self.write_snapshot(m, day, dt.datetime.fromtimestamp(latest, tz).strftime("%H%M"), quotes, full=True)
            log(f"{m}: はじめてのスナップショット {day}（{n} 銘柄）")
        elif day != today:
            if self.in_window(m) and local_hm(self.now, tz) >= cfg["opened"]:
                self.meta[m]["closed"] = today
            log(f"{m}: 今日（{today}）の約定がまだ無い")
            return
        else:
            if day < last[0]:
                return
            new_day = day != last[0]
            hhmm = self.now.astimezone(tz).strftime("%H%M")
            if not new_day and hhmm < last[1][:4]:
                return
            if new_day:
                self.finish_day(m, last[0])
            # 1時間に1回は全銘柄を書き、途中の回は変化分だけを保存する。
            fulls = self.meta[m].setdefault("full", {}).get(day, [])
            to_min = lambda x: int(x[:2]) * 60 + int(x[2:4])
            full = new_day or not fulls or to_min(hhmm) - to_min(fulls[-1]) >= 60
            n = self.write_snapshot(m, day, hhmm, quotes, full=full)
            log(f"{m}: スナップショット {day} {hhmm}（{n} 銘柄{'・全銘柄' if full else ''}）" if n else f"{m}: 値の変化なし")
        if day != today:
            return
        if self.meta[m].get("closed") == today:
            self.meta[m].pop("closed")
        if confirmed_close:
            mm["close"] = today

    def finish_day(self, m, day):
        """終わった日：日足に記録し、30分ごとに間引いた値動きを残し、10分ごとの値を消す。"""
        if day not in self.meta[m]["snaps"]:
            return
        self.record_daily(m, day)
        series = self.series_of(m, day)
        for b, data in enumerate(series):
            slim = {}
            for sym, (pc, o, pts) in data.items():
                keep, last_t = [], None
                for i, p in enumerate(pts):
                    if last_t is None or p[0] - last_t >= DAY_STEP or i == len(pts) - 1:
                        keep.append(p)
                        last_t = p[0]
                slim[sym] = [pc, o, keep]
            dump(self.snap_dir(m, day) / f"day_{b:02d}.json", slim)
        self.meta[m].get("full", {}).pop(day, None)
        for hhmm in self.meta[m]["snaps"].pop(day):
            for b in range(SNAP_BUCKETS):
                f = self.snap_dir(m, day) / f"{hhmm}_{b:02d}.json"
                if f.exists():
                    f.unlink()
        days = sorted(set(self.meta[m]["days"]) | {day})
        for old in days[:-KEEP_DAYS]:
            shutil.rmtree(self.snap_dir(m, old), ignore_errors=True)
        self.meta[m]["days"] = days[-KEEP_DAYS:]
        log(f"{m}: {day} を締めた")

    # ---- daily / monthly bars
    def put_daily(self, m, sym, rows):
        """rows: [[YYYYMMDD, o, h, l, c, v], ...] を月ごとのファイルに入れる（同じ日は上書き）。"""
        by_month: dict[int, list] = {}
        for r in rows:
            by_month.setdefault(r[0] // 100, []).append(r)
        for ym, rs in by_month.items():
            p = self.hist_file("hd", m, sym, ym)
            data = self.hist_get(p)
            cur = {r[0]: r for r in data.get(sym, [])}
            for r in rs:
                cur[r[0]] = r
            data[sym] = [cur[k] for k in sorted(cur)]
            self.hist_dirty.add(p)

    def record_daily(self, m, day):
        mm = self.meta[m]
        hist = mm.get("hist", "")
        if day < hist or (m == "us" and day == hist):
            return
        # 確認前の値を終値として採用しない。旧版が記録した同日の日足は確定値で補正する。
        if m == "jp" and (mm.get("close") != day or mm.get("hist_close") == day):
            return
        state = self.state_of(m, day)
        d, n = int(day), 0
        tz = MARKETS[m]["tz"]
        for part in state:
            for sym, r in part.items():
                if r[6] and ymd(r[6], tz) == day:
                    self.put_daily(m, sym, [[d, r[2], r[3], r[4], r[0], r[5]]])
                    n += 1
        mm["hist"] = day
        if m == "jp":
            mm["hist_close"] = day
        log(f"{m}: {day} の日足を {n} 銘柄ぶん記録")
        self.roll_month(m, d // 100)

    def roll_month(self, m, ym):
        """新しい月に入ったら、前の月の月足を作る（全銘柄・128分割ぶん）。"""
        prev = months_back(ym, 1)
        if self.meta[m].get("hm", 0) >= prev:
            return
        base = self.out / "hd" / m
        n = 0
        if base.exists():
            for bdir in sorted(base.iterdir()):
                f = bdir / f"{prev}.json"
                if not f.exists():
                    continue
                data = self.hist_get(f)
                hm_path = self.out / "hm" / m / bdir.name / f"{prev // 100}.json"
                hm = self.hist_get(hm_path)
                for sym, rows in data.items():
                    if not rows:
                        continue
                    cur = {r[0]: r for r in hm.get(sym, [])}
                    cur[prev] = month_bar(rows)
                    hm[sym] = [cur[k] for k in sorted(cur)]
                    n += 1
                self.hist_dirty.add(hm_path)
                # 13か月より前の日足ファイルは消す（月足に残っている）
                for old in bdir.glob("*.json"):
                    if old.stem.isdigit() and int(old.stem) < months_back(ym, DAILY_MONTHS - 1):
                        old.unlink()
                        self.hist_cache.pop(old, None)
                        self.hist_dirty.discard(old)
        self.meta[m]["hm"] = prev
        log(f"{m}: {prev} の月足を {n} 銘柄ぶん作った")

    def backfill(self, m, limit):
        """過去5年の値動きを、まだの銘柄から少しずつ取り込む（時価総額の大きい順）。"""
        if limit <= 0:
            return 0
        cfg = MARKETS[m]
        order = self.order.get(m) or self.known_symbols(m)
        done = self.bf.setdefault(m, {})
        pending = [s for s in order if done.get(s, 0) < 1 and done.get(s, 0) > -3]
        # まず時価総額の大きい銘柄から。そのあとは分割ファイルの番号順にまとめて取る
        # （同じファイルを何度も書き直さないため）
        top = set(order[:BACKFILL_FIRST[m]])
        todo = [s for s in pending if s in top]
        todo += sorted((s for s in pending if s not in top), key=lambda s: bucket(s, HIST_BUCKETS))
        todo = todo[:limit]
        if not todo:
            return 0
        ysym = {s: (s + ".T" if m == "jp" else s) for s in todo}
        t0 = time.time()
        df = self.src.download(list(ysym.values()), period=f"{MONTHLY_YEARS + 1}y", interval="1d")
        tz = cfg["tz"]
        today = int(self.today(m))
        finished = local_hm(self.now, tz) >= cfg["close_done"]
        this_month = today // 100
        first_daily = months_back(this_month, DAILY_MONTHS - 1)
        first_monthly = months_back(this_month, MONTHLY_YEARS * 12)
        dg = cfg["digits"]
        ok = 0
        for s in todo:
            rows = []
            for t, o, h, l, c, v in frame_rows(df, ysym[s]):
                d = int(t.strftime("%Y%m%d"))
                if d > today or (d == today and not finished):
                    continue          # 取引中の日は入れない
                rows.append([d, num(o, dg), num(h, dg), num(l, dg), num(c, dg), int(v or 0)])
            if not rows:
                done[s] = done.get(s, 0) - 1     # 3回取れなければあきらめる
                continue
            self.put_daily(m, s, [r for r in rows if r[0] // 100 >= first_daily])
            months: dict[int, list] = {}
            for r in rows:
                ym = r[0] // 100
                if first_monthly <= ym < this_month:
                    months.setdefault(ym, []).append(r)
            by_year: dict[int, dict] = {}
            for ym, rs in months.items():
                by_year.setdefault(ym // 100, {})[ym] = month_bar(rs)
            for y, bars in by_year.items():
                p = self.hist_file("hm", m, s, y)
                data = self.hist_get(p)
                cur = {r[0]: r for r in data.get(s, [])}
                cur.update(bars)
                data[s] = [cur[k] for k in sorted(cur)]
                self.hist_dirty.add(p)
            done[s] = 1
            ok += 1
        log(f"{m}: 過去の値動き {ok}/{len(todo)} 銘柄 {time.time() - t0:.1f}s")
        return ok

    def known_symbols(self, m):
        last = self.meta[m].get("last")
        if not last:
            return []
        seen = []
        for part in self.state_of(m, last[0]):
            seen += list(part.keys())
        return seen

    # ---- indices & FX
    def update_indices(self, keys, with_history=False):
        syms = {k: INDICES[k][0] for k in keys}
        if not syms:
            return
        try:
            df = self.src.download(list(syms.values()), period="5d", interval="5m")
        except Exception as e:  # noqa: BLE001
            log("!! 指数の取得に失敗", e)
            return
        live = []
        for k, ys in syms.items():
            rows = frame_rows(df, ys, tz=UTC)
            if not rows:
                log(f"  指数 {k}（{ys}）はデータなし")
                continue
            tz = ET if INDICES[k][1] == "us" else JST
            last_day = rows[-1][0].astimezone(tz).date()
            today_rows = [r for r in rows if r[0].astimezone(tz).date() == last_day]
            before = [r for r in rows if r[0].astimezone(tz).date() < last_day]
            pc = before[-1][4] if before else None
            d = 4 if k == "USDJPY" else 2
            bars = [[int(r[0].timestamp()), num(r[1], d), num(r[2], d), num(r[3], d), num(r[4], d)] for r in today_rows]
            hs = [b[2] for b in bars if b[2] is not None]
            ls = [b[3] for b in bars if b[3] is not None]
            q = [bars[-1][4], num(pc, d), bars[0][1], max(hs) if hs else None, min(ls) if ls else None, bars[-1][0] + 300]
            dump(self.out / "x" / f"{k}.json", {"s": ys, "q": q, "b": bars})
            live.append(k)
        if with_history:
            try:
                dd = self.src.download(list(syms.values()), period="5y", interval="1d")
                for k, ys in syms.items():
                    d = 4 if k == "USDJPY" else 2
                    rows = [[int(t.strftime("%Y%m%d")), num(o, d), num(h, d), num(l, d), num(c, d)]
                            for t, o, h, l, c, v in frame_rows(dd, ys)]
                    if rows:
                        dump(self.out / "xd" / f"{k}.json", {"s": ys, "d": rows})
                self.meta["x"]["hist"] = self.today("jp")
            except Exception as e:  # noqa: BLE001
                log("!! 指数の日足の取得に失敗", e)
        have = set(self.meta["x"].get("keys", [])) | set(live)
        self.meta["x"].update({"t": int(self.now.timestamp()), "keys": [k for k in INDICES if k in have]})
        log("指数:", ", ".join(live))

    # ---- names
    def update_jp_names(self):
        rows = self.src.jpx_names()
        out, date = [], ""
        for day, code, name, seg, sector in rows:
            s = JPX_SEGMENTS.get(seg)
            if not s:
                continue
            date = day
            out.append([code, unicodedata.normalize("NFKC", name).replace("　", " ").strip(), s,
                        "" if sector in ("-", "nan") else sector])
        if len(out) < 3000:
            raise RuntimeError(f"JPXの銘柄一覧が少なすぎる（{len(out)}）")
        dump(self.out / "names" / "jp.json", {"date": date, "d": out})
        self.meta["names"]["jp"] = self.today("jp")
        log(f"銘柄名（日本）: {len(out)} 件（{date} 時点）")

    # ---- main
    def run(self, force=(), backfill=None):
        force = set(force)
        closing = self.japan_close_pending()

        def due(m):
            if m == "jp" and closing:
                return True
            if not self.in_window(m):
                return False
            if self.meta[m].get("closed") == self.today(m):
                # 休場とみなした日は、1時間に1回だけ確かめ直す
                return self.now.astimezone(MARKETS[m]["tz"]).minute < 10
            return True

        live = [m for m in MARKETS if m in force or due(m) or not self.meta[m].get("last")]
        errors = 0
        for m in live:
            try:
                self.update_market(m)
            except Exception:  # noqa: BLE001
                errors += 1
                log(f"!! {m} の更新に失敗"); traceback.print_exc()
        maintenance = not closing and not any(self.in_window(m) for m in MARKETS)
        for m in MARKETS:
            # 大引けのあと（または次の日）に、その日を締める
            last = self.meta[m].get("last")
            if not last or last[0] in self.meta[m]["days"]:
                continue
            done = last[0] < self.today(m) or local_hm(self.now, MARKETS[m]["tz"]) >= MARKETS[m]["close_done"]
            if done and not self.in_window(m):
                try:
                    self.record_daily(m, last[0])
                except Exception:  # noqa: BLE001
                    log(f"!! {m} の日足の記録に失敗"); traceback.print_exc()
        idx = [k for k, (s, mk) in INDICES.items() if mk in live or mk == "fx"] if not maintenance else list(INDICES)
        self.update_indices(idx, with_history=maintenance and self.meta["x"].get("hist") != self.today("jp"))
        if maintenance:
            last = self.meta["names"].get("jp", "")
            if not last or (dt.datetime.strptime(self.today("jp"), "%Y%m%d") - dt.datetime.strptime(last, "%Y%m%d")).days >= 7:
                try:
                    self.update_jp_names()
                except Exception:  # noqa: BLE001
                    log("!! 銘柄名の更新に失敗"); traceback.print_exc()
        n = BACKFILL_PER_RUN if (backfill is None and maintenance) else (backfill or 0)
        for m in ("jp", "us"):
            if n <= 0:
                break
            try:
                n -= self.backfill(m, n)
            except Exception:  # noqa: BLE001
                log(f"!! {m} の過去の値動きの取り込みに失敗"); traceback.print_exc()
                break
        changed = self.hist_flush()
        if changed:
            log(f"日足・月足のファイル {changed} 個を更新")
        for m in MARKETS:
            total = len(self.known_symbols(m))
            got = sum(1 for v in self.bf.get(m, {}).values() if v == 1)
            self.meta.setdefault("bf", {})[m] = [got, total]
        dump(self.out / "state" / "backfill.json", self.bf)
        self.meta["t"] = int(self.now.timestamp())
        dump(self.out / "meta.json", self.meta)
        return errors


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--force", default="", help="時間外でも現在値を取る市場（jp,us）")
    ap.add_argument("--backfill", type=int, default=None, help="過去の値動きを取り込む銘柄数（既定: 時間外に400）")
    a = ap.parse_args(argv)
    a.out.mkdir(parents=True, exist_ok=True)
    feed = Feed(a.out, YahooSource())
    errors = feed.run(force=[x for x in a.force.split(",") if x], backfill=a.backfill)
    if errors:
        log(f"!! 一部の更新に失敗（{errors}件）。取れたぶんだけ公開する")
    return 0


if __name__ == "__main__":
    sys.exit(main())
