"""A second opinion on the simulator.

This is the same model as src/voyage.js, written separately in Python from the description in
docs/how-it-works.md. If the two agree, a mistake would have to be made twice in the same way.

    pip install numpy
    python3 tests/second-opinion.py
"""

import json, subprocess, sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
rng = np.random.default_rng(12345)
N = 200_000  # futures per business and plan
DOUBT = dict(none=(.6,.4), talked=(.45,.35), signups=(.3,.3), sales=(.15,.15))
HIGH_IS_GOOD = dict(visitors=1, growth=1, conversion=1, repeat=1, market=1, churn=0, costPerClick=0)
COSTS = ('costPerSale', 'monthlyBills')
PCT = ('storeFee','growth','conversion','churn','repeat')
def tri(lo, mid, hi):
    return np.full(N, float(mid)) if lo == hi else rng.triangular(lo, mid, hi, N)
def draw(f, key, default=0.0):
    v = f['numbers'].get(key, default)
    k = 100 if key in PCT else 1
    if isinstance(v, list): return tri(*[x/k for x in v])
    v = v/k
    if v == 0 or (key not in HIGH_IS_GOOD and key not in COSTS): return np.full(N, float(v))
    if key in COSTS: return tri(v-abs(v)*.05, v, v+abs(v)*.25)
    worse, better = DOUBT[f['evidence']]
    lo, hi = (worse, better) if HIGH_IS_GOOD[key] else (better, worse)
    lo, hi = v-abs(v)*lo, v+abs(v)*hi
    return tri(lo, v, min(hi, 1) if key in PCT else hi)
def run(f, moves):
    x = {k: draw(f, k, d) for k, d in dict(price=0, costPerSale=0, storeFee=0, visitors=0, growth=0, conversion=0, churn=0, repeat=0, adSpend=0, costPerClick=1, monthlyBills=0, cash=0, market=0).items()}
    cap = f['numbers'].get('capacity', np.inf)
    spend, late = 0, []
    for does in moves:
        for key, ch in does.items():
            if key == 'from': continue
            if key == 'spend': spend += ch; continue
            plus = isinstance(ch, dict); size = ch['plus'] if plus else ch
            s = tri(*size) if isinstance(size, list) else np.full(N, float(size))
            if does.get('from', 1) > 1: late.append((does['from'], key, s, plus)); continue
            if key == 'capacity': cap = cap * float(size); continue
            x[key] = x[key] + s if plus else x[key] * s
    for k in ('conversion','churn','repeat'): x[k] = np.clip(x[k], 0, 1)
    cash = x['cash'] * (1 - spend); start = x['cash'].copy()
    customers = np.zeros(N, int); buyers = np.zeros(N, int); ok = np.ones(N, bool); last = np.zeros(N)
    M = f.get('months', 24); g = np.ones(N)
    for m in range(1, M+1):
        for at, key, s, plus in late:
            if at == m: x[key] = x[key] + s if plus else x[key] * s
        weather = rng.lognormal(-.25**2/2, .25, N)
        reach = x['visitors'] * g * weather + x['adSpend'] / x['costPerClick']
        fresh = rng.poisson(reach * x['conversion'] * np.clip(1 - buyers / x['market'], 0, None))
        if f['sells'] == 'monthly': want = customers - rng.binomial(customers, x['churn']) + fresh
        else: want = fresh + rng.binomial(buyers, x['repeat'])
        sales = np.minimum(want, np.floor(cap)) if np.isfinite(cap) else want
        sales = sales.astype(int); customers = sales; buyers = buyers + fresh; g = g * (1 + x['growth'])
        profit = sales * (x['price']*(1-x['storeFee']) - x['costPerSale']) - x['monthlyBills'] - x['adSpend']
        cash = cash + profit; ok &= cash >= 0
        if m > M-3: last += profit
    got = cash - start if 'total' in f['goal'] else last/3
    want = f['goal'].get('total', f['goal'].get('perMonth'))
    return (ok & (got >= want)).mean(), (~ok).mean(), np.median(got)

JAVASCRIPT = """
import { readFileSync } from 'node:fs'
import { launch } from '%(root)s/src/ship.js'
import { sail } from '%(root)s/src/voyage.js'
import { quantile } from '%(root)s/src/stats.js'
const [file, moves] = JSON.parse(readFileSync(0))
const run = sail(launch(file), { voyages: %(n)d, seed: 5, moves: moves.map((does, i) => ({ id: 'm' + i, does: [does] })) })
console.log(JSON.stringify([run.odds, run.sunk, quantile(run.outcome, 0.5)]))
""" % {"root": ROOT.as_uri(), "n": N}

PLANS = [
    [],
    [{"price": 1.2}, {"conversion": [0.7, 0.88, 1]}, {"monthlyBills": {"plus": [5, 20, 50]}}, {"spend": 0.05}, {"visitors": [1, 1.25, 1.75], "from": 4}],
    [{"capacity": 1.5}, {"repeat": {"plus": [0, 0.01, 0.03]}}, {"churn": [0.5, 0.75, 1]}, {"monthlyBills": 0.75}],
]

worst = 0
for path in sorted((ROOT / "examples").glob("*.json")):
    business = json.loads(path.read_text())
    for number, moves in enumerate(PLANS):
        here = run(business, moves)
        there = json.loads(subprocess.run(["node", "--input-type=module", "-e", JAVASCRIPT], input=json.dumps([business, moves]), capture_output=True, text=True, check=True).stdout)
        worst = max(worst, abs(here[0] - there[0]), abs(here[1] - there[1]))
        print(f"{business['name']:17} plan {number}   odds {here[0]:7.2%} and {there[0]:7.2%}   out of money {here[1]:6.2%} and {there[1]:6.2%}   typical {here[2]:8.0f} and {there[2]:8.0f}")

print(f"Largest difference: {worst * 100:.2f} percentage points")
sys.exit(int(worst > 0.005))
