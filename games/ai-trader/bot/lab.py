"""Small-account experiment, daily candles only. No broker integration."""
from datetime import datetime
from itertools import product

import numpy as np
import pandas as pd

from . import data as D, engine as E, strategies as S
from .search import curve, metrics

CAPITAL = 200_000
RISK = dict(risk_per_trade=.01, max_positions=3, max_position_pct=.50,
            stop_atr=2.5, trail_atr=3., max_drawdown=.10,
            cooldown_days=10, lot=100, cash_only=True)
COST = dict(slippage=.001, commission=0)
CUT = "2024-01-01"
EXTRA = """1605 1803 2112 2353 2492 2768 2931 3103
3402 3861 4005 4188 4208 4503 4689 4755
5020 5202 5406 5411 6471 6472 7003 7201
7211 7261 8308 8410 8572 8604 9501 9508""".split()
SHORT = {"gap": "窓開け下落から陽線", "surge": "出来高急増と上昇",
         "reversal": "急落翌日", "trend_dip": "上昇中の3日下落"}


def definitions():
    rows = list(S.STRATEGIES)

    def add(family, title, **params):
        if any(x["family"] == family and x["params"] == params for x in rows):
            return
        sid = family + "_" + "_".join(str(v) for v in params.values())
        rows.append(dict(id=sid, family=family, label=title, params=params))

    for f, s in product([3, 5, 10, 25], [25, 50, 75]):
        if f < s:
            add("ma_cross", f"平均線 {f}日・{s}日", fast=f, slow=s)
    add("ma_cross", "平均線 5日・20日", fast=5, slow=20)
    for i, j in product([10, 20, 40, 55], [5, 10, 20]):
        if j < i:
            add("breakout", f"高値更新 {i}日・{j}日", entry=i, exit=j)
    for i, j in [(5, 3), (15, 7), (30, 15)]:
        add("breakout", f"高値更新 {i}日・{j}日", entry=i, exit=j)
    for th, n in product([5, 10, 15, 20], [2, 5, 10]):
        add("rsi_dip", f"RSI2 < {th}・最長{n}日", th=th, max_hold=n)
    for k, n in product([1.5, 2, 2.5, 3], [3, 7, 15]):
        add("bb_dip", f"バンド −{k}σ・最長{n}日", k=k, max_hold=n)
    for n in [3, 5, 10, 15, 20, 30, 40, 50, 60, 90, 120, 180]:
        add("momentum", f"上昇率上位・{n}日", lookback=n)
    for family, name in SHORT.items():
        for i, days in product(range(1, 6), [1, 3]):
            val = (1 + .5 * i) if family == "surge" else i / 100
            display = f"{val:g}倍" if family == "surge" else f"{i}%"
            # An entry at open t with max_hold=0 exits at open t+1.
            add(family, f"{name} {display}・{days}泊", threshold=val, max_hold=days-1)
    assert len(rows) == len({r["id"] for r in rows}) == 100
    return rows


def make_market(prices, defs):
    m = E.build_market(prices, defs)
    # A historical 100-share lot must not get cheaper because of a later split.
    units = np.full(m.C.shape, 100, dtype=np.int64)
    for s, sym in enumerate(m.syms):
        df = prices[sym]
        if "Split" in df:
            ratio = df["Split"].reindex(pd.to_datetime(m.dates)).fillna(0).to_numpy()
            factors = np.cumprod(np.where(ratio > 0, ratio, 1.)[::-1])[::-1]
            lots = 100 * np.r_[factors[1:], 1.]
            units[:, s] = np.where(np.isclose(lots, lots.round()), lots.round(), 0).astype(int)
    m.units = units
    return m


def replay(m, sid, lo, hi, mult=1):
    if hi - lo < 20:
        return None
    a = E.new_account(CAPITAL)
    cost = {k: v * mult for k, v in COST.items()}
    for t in range(lo, hi):
        E.step(a, m, t, sid, RISK, cost)
    result = metrics(curve(a), a["trades"], m.dates)
    result["skips"] = a.get("skips", {})
    return result


def research(m, defs, bench, stamp):
    start = max(S.WARMUP, m.t_of("2019-01-01"))
    mid = max(start, m.t_of(CUT))
    end = len(m.dates)
    rows = {}
    for sd in defs:
        key = sd["id"]
        rows[key] = dict(train=replay(m, key, start, mid),
                         test=replay(m, key, mid, end),
                         stress=replay(m, key, mid, end, 2))
    # Pre-2024 data alone nominates one fixed reference, never a trading switch.
    candidates = [k for k, r in rows.items() if r["train"] and
                  r["train"]["trades"] >= 30 and r["train"]["sharpe"] > 0]
    pick = max(candidates, key=lambda k: rows[k]["train"]["sharpe"], default=None)
    idx = None
    if bench is not None and mid < end:
        series = bench.loc[m.dates[mid]:m.dates[-1]].dropna()
        if len(series) > 1:
            idx = round(float(series.iloc[-1] / series.iloc[0] - 1), 5)
    return dict(rows=rows, at=stamp, end=m.dates[-1], pick=pick,
                start=m.dates[start] if start < mid else None,
                cut=m.dates[mid] if mid < end else None, benchmark=idx, stocks=len(m.syms))


def cancel_split_orders(a, prices):
    keep = []
    for o in a["pending"]:
        df = prices.get(o["sym"])
        if o["side"] == "buy" and df is not None and "Split" in df:
            splits = df.loc[df.index > pd.Timestamp(o["signal_date"]), "Split"]
            if ((splits > 0) & (splits != 1)).any():
                E.count_skip(a, "split")
                continue
        keep.append(o)
    a["pending"] = keep


def advance(m, prices, defs, state, when):
    last = m.dates[-1]
    if state is None:
        state = dict(start=last, accounts={sd["id"]: E.new_account(CAPITAL) for sd in defs})
    if set(state["accounts"]) != {r["id"] for r in defs}:
        raise ValueError("Experiment changed; migrate account IDs before resuming")
    for sid, a in state["accounts"].items():
        lo = m.t_of(a["last_date"]) + 1 if a["last_date"] else len(m.dates)-1
        if a["last_date"] and a["last_date"] not in m.dates:
            raise ValueError("Missing previous session")
        D.apply_splits(a, prices, log=lambda _: None)
        cancel_split_orders(a, prices)
        for t in range(lo, len(m.dates)):
            E.step(a, m, t, sid, RISK, COST, True, decided_at=when)
        if a["cash"] < -.001:
            raise ValueError("Negative cash")
    state.update(through=last, updated=when.isoformat(timespec="seconds"))
    return state


def overview(m, state, history, defs, failed, bench):
    accounts = state["accounts"]
    rows = []
    for sd in defs:
        sid = sd["id"]
        a = accounts[sid]
        equity = a["equity"][-1][1]
        tr = a["trades"]
        values = np.array([v for _, v in a["equity"]])
        dd = float((values / np.maximum.accumulate(values) - 1).min())
        rows.append(dict(id=sid, family=sd["family"], label=sd["label"], equity=equity,
                         cash=round(a["cash"]), skips=a.get("skips", {}), drawdown=round(dd, 5),
                         trades=len(tr), wins=sum(x["pnl"] > 0 for x in tr),
                         open=len(a["positions"]), orders=len(a["pending"]),
                         recent=a["events"][-6:][::-1], pending=a["pending"],
                         positions=list(a["positions"].values()), **history["rows"][sid]))
    first = next(iter(accounts.values()))
    idx = None
    if bench is not None:
        b = bench.loc[state["start"]:state["through"]].dropna()
        if len(b):
            idx = round(float(b.iloc[-1]/b.iloc[0] - 1), 5)
    return dict(version=1, initial=CAPITAL, start=state["start"], through=state["through"],
                updated=state["updated"], days=len(first["equity"]), benchmark=idx,
                missed=first.get("missed_days", 0), stocks=len(m.syms), failed=failed,
                families={**{k:v["name"] for k,v in S.FAMILIES.items()}, **SHORT},
                history={k:v for k,v in history.items() if k != "rows"}, rows=rows)


def run(out, prices, bench, failed, now, load, save, force=False, clock=D.now_jst):
    state = load(out / "lab-state.json")
    history = load(out / "lab-research.json")
    defs = definitions()
    latest = max(df.index[-1] for df in prices.values())
    last = latest.strftime("%Y-%m-%d")
    stale = [s for s, df in prices.items() if df.index[-1] < latest]
    if state and state["through"] > last:
        raise ValueError("Price date went backwards")
    exposure = {s for a in (state or {}).get("accounts", {}).values()
                for s in list(a["positions"]) + [o["sym"] for o in a["pending"]]}
    if exposure - (set(prices) - set(stale)):
        raise ValueError("Held or ordered lab symbol missing; retry before advancing")
    if len(prices) - len(stale) < .85 * (len(prices) + len(failed)):
        raise ValueError("Insufficient fresh lab data")
    due = (not history or force or (now.date() - datetime.fromisoformat(history["at"]).date()).days >= 7)
    if state and state["through"] == last and not due:
        return
    m = make_market(prices, defs)
    if due:
        history = research(m, defs, bench, now.isoformat(timespec="seconds"))
        save(out / "lab-research.json", history, compact=True)
    if not state or state["through"] != last:
        state = advance(m, prices, defs, state, clock())
        save(out / "lab-state.json", state, compact=True)
    dash = overview(m, state, history, defs, sorted(set(failed + stale)), bench)
    save(out / "lab.json", dash, compact=True)
    print(f"Lab: {len(defs)} independent paper accounts, {len(m.syms)} stocks through {last}, "
          f"{sum(r['orders'] for r in dash['rows'])} pending")
