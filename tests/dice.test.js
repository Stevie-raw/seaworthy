import test from 'node:test'
import assert from 'node:assert/strict'
import { roll, triangular, bell, poisson, binomial } from '../src/dice.js'

const many = (count, draw) => Array.from({ length: count }, (_, i) => draw(roll(7, i, 3)))
const mean = list => list.reduce((sum, x) => sum + x, 0) / list.length
const variance = list => {
  const m = mean(list)
  return mean(list.map(x => (x - m) ** 2))
}
const near = (actual, expected, slack) =>
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not within ${slack} of ${expected}`)

test('the same seed, voyage and slot always give the same roll', () => {
  assert.equal(roll(1, 2, 3), roll(1, 2, 3))
  assert.notEqual(roll(1, 2, 3), roll(2, 2, 3))
  assert.notEqual(roll(1, 2, 3), roll(1, 3, 3))
  assert.notEqual(roll(1, 2, 3), roll(1, 2, 4))
})

test('rolls land evenly between 0 and 1', () => {
  for (const slot of [0, 1, 17, 90]) {
    const bins = new Array(20).fill(0)
    for (let voyage = 0; voyage < 20000; voyage++) {
      const u = roll(1, voyage, slot)
      assert.ok(u > 0 && u < 1)
      bins[Math.floor(u * 20)]++
    }
    const chiSquare = bins.reduce((sum, n) => sum + (n - 1000) ** 2 / 1000, 0)
    assert.ok(chiSquare < 50, `slot ${slot} is lumpy: chi-square ${chiSquare}`)
  }
})

test('neighbouring slots and voyages do not move together', () => {
  const link = (a, b) => {
    const ma = mean(a), mb = mean(b)
    return mean(a.map((x, i) => (x - ma) * (b[i] - mb))) / Math.sqrt(variance(a) * variance(b))
  }
  const slot = s => Array.from({ length: 20000 }, (_, i) => roll(1, i, s))
  assert.ok(Math.abs(link(slot(4), slot(5))) < 0.03)
  assert.ok(Math.abs(link(slot(4), slot(4).slice(1).concat(0.5))) < 0.03)
})

test('a triangular draw stays in its range and averages the three points', () => {
  const draws = many(20000, u => triangular(1, 2, 6, u))
  assert.ok(Math.min(...draws) >= 1 && Math.max(...draws) <= 6)
  near(mean(draws), 3, 0.03)
})

test('a triangular draw with no width is just the number', () => {
  assert.equal(triangular(4, 4, 4, 0.2), 4)
})

test('the bell curve hits the textbook points', () => {
  near(bell(0.5), 0, 1e-6)
  near(bell(0.975), 1.959964, 1e-4)
  near(bell(0.0001), -3.719016, 1e-4)
})

test('poisson counts have the right average and spread, small or large', () => {
  for (const expected of [0.4, 5, 80]) {
    const draws = many(20000, u => poisson(expected, u))
    assert.ok(draws.every(n => Number.isInteger(n) && n >= 0))
    near(mean(draws), expected, expected * 0.03 + 0.01)
    near(variance(draws), expected, expected * 0.06 + 0.02)
  }
  assert.equal(poisson(0, 0.99), 0)
})

test('binomial counts have the right average and spread, and never pass the total', () => {
  for (const [n, p] of [[10, 0.3], [500, 0.1], [4000, 0.6]]) {
    const draws = many(20000, u => binomial(n, p, u))
    assert.ok(draws.every(k => Number.isInteger(k) && k >= 0 && k <= n))
    near(mean(draws), n * p, n * p * 0.02)
    near(variance(draws), n * p * (1 - p), n * p * (1 - p) * 0.06)
  }
  assert.equal(binomial(12, 0, 0.99), 0)
  assert.equal(binomial(12, 1, 0.01), 12)
  assert.equal(binomial(0, 0.5, 0.5), 0)
})
