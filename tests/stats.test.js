import test from 'node:test'
import assert from 'node:assert/strict'
import { quantile, rankLink, bestLine, countTest, stopRule, chanceOfAtLeast, margin } from '../src/stats.js'
import { roll } from '../src/dice.js'

const near = (actual, expected, slack) =>
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not within ${slack} of ${expected}`)

test('quantiles read between the points', () => {
  assert.equal(quantile([4, 1, 3, 2, 5], 0.5), 3)
  assert.equal(quantile([0, 10], 0.25), 2.5)
  assert.equal(quantile([7], 0.9), 7)
})

test('rank link is 1 for anything that always rises and -1 for anything that always falls', () => {
  const x = [1, 2, 3, 4, 5, 6]
  near(rankLink(x, x.map(v => v ** 3)), 1, 1e-9)
  near(rankLink(x, x.map(v => -Math.exp(v))), -1, 1e-9)
})

test('rank link is near zero for unrelated numbers and zero for a constant', () => {
  const a = Array.from({ length: 4000 }, (_, i) => roll(1, i, 1))
  const b = Array.from({ length: 4000 }, (_, i) => roll(1, i, 2))
  near(rankLink(a, b), 0, 0.05)
  assert.equal(rankLink(a, a.map(() => 3)), 0)
})

test('the best line finds where success starts', () => {
  const x = Array.from({ length: 1000 }, (_, i) => i / 1000)
  const found = bestLine(x, x.map(v => v > 0.62))
  near(found.line, 0.62, 0.002)
  assert.equal(found.above, 1)
  assert.equal(found.below, 0)
})

test('the best line also works when lower is better', () => {
  const x = Array.from({ length: 1000 }, (_, i) => i / 1000)
  const found = bestLine(x, x.map(v => v < 0.3))
  near(found.line, 0.3, 0.002)
  assert.equal(found.above, 0)
  assert.equal(found.below, 1)
})

test('there is no line when every voyage ends the same way', () => {
  assert.equal(bestLine([1, 2, 3, 4], [true, true, true, true]), null)
})

test('the chance of at least k heads in n fair flips is exact', () => {
  near(chanceOfAtLeast(2, 3, 0.5), 0.5, 1e-12)
  near(chanceOfAtLeast(1, 10, 0.1), 1 - 0.9 ** 10, 1e-12)
  assert.equal(chanceOfAtLeast(0, 5, 0.2), 1)
})

test('a count test keeps both kinds of mistake under its limits', () => {
  for (const [bad, good] of [[0.01, 0.03], [0.02, 0.05], [0.1, 0.2]]) {
    const { people, pass } = countTest({ bad, good })
    assert.ok(chanceOfAtLeast(pass, people, bad) <= 0.1, 'passes a bad idea too often')
    assert.ok(chanceOfAtLeast(pass, people, good) >= 0.8, 'stops a good idea too often')
  }
})

test('a count test uses no more people than it needs', () => {
  const { people } = countTest({ bad: 0.1, good: 0.3 })
  for (let n = 1; n < people; n++) {
    for (let k = 0; k <= n; k++) {
      const works = chanceOfAtLeast(k, n, 0.1) <= 0.1 && chanceOfAtLeast(k, n, 0.3) >= 0.8
      assert.ok(!works, `${n} people would have been enough`)
    }
  }
})

test('a closer call needs more people', () => {
  assert.ok(countTest({ bad: 0.02, good: 0.03 }).people > countTest({ bad: 0.02, good: 0.06 }).people)
})

test('a count test that would need a crowd says so instead of pretending', () => {
  assert.equal(countTest({ bad: 0.02, good: 0.0201 }), null)
})

test('a stop rule rarely stops a good idea, and cannot be any stricter', () => {
  for (const [people, good] of [[150, 0.02], [500, 0.03], [90, 0.2]]) {
    const least = stopRule({ people, good })
    assert.ok(chanceOfAtLeast(least, people, good) >= 0.9)
    assert.ok(chanceOfAtLeast(least + 1, people, good) < 0.9)
  }
  assert.equal(stopRule({ people: 20, good: 0.01 }), 0)
})

test('the margin shrinks as voyages are added', () => {
  near(margin(0.5, 1000), 0.031, 0.001)
  assert.ok(margin(0.5, 10000) < margin(0.5, 1000))
})
