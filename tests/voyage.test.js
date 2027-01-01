import test from 'node:test'
import assert from 'node:assert/strict'
import { launch } from '../src/ship.js'
import { sail, calmSea } from '../src/voyage.js'
import { shop, club, certain } from './helpers.js'

const near = (actual, expected, slack = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not within ${slack} of ${expected}`)
const mean = list => list.reduce((sum, x) => sum + x, 0) / list.length
const sure = (make, numbers, rest) => launch(certain(make(numbers, rest)))

// --- The calm sea: no luck at all, so every answer can be worked out by hand.

test('one-off sales: 20 sales at $8 kept, less $50 bills, is $110 a month', () => {
  const log = calmSea(sure(shop))
  near(log.sales[0], 20)
  near(log.profit[0], 110)
  near(log.cash[23], 1000 + 24 * 110)
})

test('a subscription levels off at new customers divided by cancellations', () => {
  const log = calmSea(sure(club, {}, { months: 60 }))
  near(log.sales[59], 20 / 0.1, 1)
})

test('ads bring in the budget divided by the cost of a click', () => {
  const log = calmSea(sure(shop, { adSpend: 200, costPerClick: 0.5 }))
  near(log.sales[0], (1000 + 400) * 0.02)
  near(log.profit[0], 28 * 8 - 50 - 200)
})

test('visitors compound month by month', () => {
  const log = calmSea(sure(shop, { growth: 10 }))
  near(log.sales[2], 20 * 1.1 ** 2)
})

test('you cannot sell more than you can handle', () => {
  const once = calmSea(sure(shop, { capacity: 12 }))
  const monthly = calmSea(sure(club, { capacity: 50 }))
  near(once.sales[5], 12)
  near(once.turnedAway[5], 8)
  near(monthly.sales[23], 50)
})

test('a small market runs dry and never sells to more people than it has', () => {
  const log = calmSea(sure(shop, { market: 100 }))
  assert.ok(log.sales[23] < 1)
  assert.ok(log.sales.reduce((a, b) => a + b) < 100)
})

test('past buyers come back', () => {
  const log = calmSea(sure(shop, { repeat: 50 }))
  near(log.sales[1], 20 + 20 * 0.5)
})

// --- Moves and storms change the numbers.

const move = (does, id = 'test-move') => ({ id, does: [does] })

test('a move multiplies a number', () => {
  const log = calmSea(sure(shop), { moves: [move({ price: 2 })] })
  near(log.profit[0], 20 * (20 * 0.9 - 1) - 50)
})

test('a move can add to a number that starts at zero', () => {
  const log = calmSea(sure(shop), { moves: [move({ repeat: { plus: 0.5 } })] })
  near(log.sales[1], 30)
})

test('a move can spend part of the starting money', () => {
  const log = calmSea(sure(shop), { moves: [move({ spend: 0.1 })] })
  near(log.cash[0], 1000 - 100 + 110)
})

test('a move can cost you months', () => {
  const log = calmSea(sure(shop), { moves: [move({ delay: 3 })] })
  assert.deepEqual([log.sales[0], log.sales[2]], [0, 0])
  near(log.cash[2], 1000)
  near(log.sales[3], 20)
})

test('a storm hits from its month onwards, not before', () => {
  const log = calmSea(sure(shop), { storm: { from: 3, does: { visitors: 0.5 } } })
  near(log.sales[1], 20)
  near(log.sales[2], 10)
})

test('a quiet spell stops new sales and then ends', () => {
  const log = calmSea(sure(shop), { storm: { quiet: [2, 3], does: {} } })
  assert.deepEqual([log.sales[1], log.sales[2]], [0, 0])
  near(log.sales[3], 20)
})

// --- Real weather.

test('running out of money ends the voyage in that month', () => {
  const ship = sure(shop, { visitors: 0, cash: 120 })
  const run = sail(ship, { voyages: 50 })
  assert.equal(run.sunk, 1)
  assert.equal(run.odds, 0)
  assert.ok(run.sunkAt.every(month => month === 3))
})

test('reaching the goal counts as a success, missing it does not', () => {
  assert.ok(sail(sure(shop, {}, { goal: { perMonth: 10 } })).odds > 0.95)
  assert.ok(sail(sure(shop, {}, { goal: { perMonth: 900 } })).odds < 0.05)
  assert.ok(sail(sure(shop, {}, { goal: { total: 1500 } })).odds > 0.95)
  assert.ok(sail(sure(shop, {}, { goal: { total: 9000 } })).odds < 0.05)
})

test('the same seed gives the same answer, a new seed gives a close one', () => {
  const ship = launch(club({ visitors: [200, 1000, 2000] }))
  const a = sail(ship, { voyages: 4000, seed: 1 })
  const b = sail(ship, { voyages: 4000, seed: 1 })
  const c = sail(ship, { voyages: 4000, seed: 2 })
  assert.equal(a.odds, b.odds)
  near(a.odds, c.odds, 0.04)
})

test('luck averages out to the calm sea when the numbers are certain', () => {
  for (const make of [shop, club]) {
    const ship = sure(make, { cash: 1e6 }, { goal: { total: 1 } })
    const calm = calmSea(ship)
    const run = sail(ship, { voyages: 6000 })
    const expected = calm.cash[23] - 1e6
    near(mean(Array.from(run.outcome)), expected, expected * 0.02)
  }
})

test('a higher price with no catch never hurts a single voyage', () => {
  const ship = launch(club({ visitors: [100, 600, 2000], churn: [5, 12, 30] }))
  const before = sail(ship, { voyages: 1500 })
  const after = sail(ship, { voyages: 1500, moves: [move({ price: 1.2 })] })
  for (let v = 0; v < 1500; v++) assert.ok(after.outcome[v] >= before.outcome[v], `voyage ${v} got worse`)
  assert.ok(after.odds > before.odds)
})

test('adding a second move does not reshuffle the luck of the first', () => {
  const ship = launch(shop())
  const first = { id: 'a', does: [{ conversion: [1, 1.2, 1.6] }] }
  const idle = { id: 'b', does: [{ costPerSale: 1 }] }
  const alone = sail(ship, { voyages: 300, moves: [first] })
  const together = sail(ship, { voyages: 300, moves: [idle, first] })
  assert.deepEqual(Array.from(alone.outcome), Array.from(together.outcome))
})

test('cash bands come out in order and cover every month', () => {
  const run = sail(launch(shop()), { voyages: 500, paths: true })
  assert.equal(run.bands.middle.length, 25)
  for (let month = 0; month <= 24; month++) {
    assert.ok(run.bands.low[month] <= run.bands.middle[month])
    assert.ok(run.bands.middle[month] <= run.bands.high[month])
  }
})
