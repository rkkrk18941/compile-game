"""Run from the ai-trader directory with python -m unittest tests.test_lab."""
import copy
import unittest
from datetime import datetime

from bot import engine as E, lab as L
from tests.test_bot import one_stock_market


class LabTests(unittest.TestCase):
    def setUp(self):
        self.a = E.new_account(L.CAPITAL)
        self.m = one_stock_market([400]*3, [405]*3, [399]*3, [402]*3, 4, [0,1,2], [], 0)
        self.when = lambda s: datetime.fromisoformat("2026-01-" + s).replace(tzinfo=E.JST)

    def step(self, n, at):
        m = copy.copy(self.m)
        m.dates = self.m.dates[:n+1]
        E.step(self.a, m, n, "x", L.RISK, L.COST, True, decided_at=self.when(at))

    def test_late(self):
        self.step(0, "06T08:45")
        self.assertFalse(self.a["pending"])
        self.step(1, "07T11:00")
        self.assertFalse(self.a["positions"])
        self.assertEqual(self.a["missed_days"], 2)

    def test_prior_orders_only(self):
        self.step(0, "06T08:44")
        self.assertEqual(self.a["pending"][0]["shares"], 200)
        self.step(1, "06T18:00")
        self.assertGreaterEqual(self.a["cash"], 0)
        self.assertEqual(self.a["pending"][0]["side"], "sell")
        self.step(2, "07T17:00")
        self.assertEqual(len(self.a["trades"]), 1)
        self.assertLess(self.a["cash"], L.CAPITAL)

    def test_unstamped_order(self):
        self.step(0, "05T18:00")
        del self.a["pending"][0]["created_at"]
        self.step(1, "06T18:00")
        self.assertFalse(self.a["positions"])
        self.assertEqual(self.a["skips"]["late"], 1)

    def test_jump(self):
        self.step(0, "05T18:00")
        self.m.O[1, 0] = 600
        self.step(1, "06T18:00")
        self.assertFalse(self.a["positions"])
        self.assertEqual(self.a["skips"]["gap"], 1)

    def test_budget(self):
        self.m.C[0, 0] = 1200
        self.step(0, "05T18:00")
        self.assertFalse(self.a["pending"])
        self.assertEqual(self.a["skips"]["budget"], 1)

    def test_repeat(self):
        defs = [{"id":"x"}]
        state = L.advance(self.m, {}, defs, None, self.when("07T18:00"))
        snap = copy.deepcopy(state["accounts"])
        L.advance(self.m, {}, defs, state, self.when("07T19:00"))
        self.assertEqual(snap, state["accounts"])
        self.assertEqual(len(L.definitions()), 100)

    def test_no_replayed_buy(self):
        self.m.sig["x"]["entry"][:2] = True
        for t in range(3):
            E.step(self.a, self.m, t, "x", L.RISK, L.COST, True, decided_at=self.when("07T18:00"))
        self.assertFalse(self.a["positions"])
        self.assertEqual(len(self.a["pending"]), 1)
        self.assertEqual(self.a["missed_days"], 2)
