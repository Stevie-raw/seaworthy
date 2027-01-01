import test from 'node:test'
import assert from 'node:assert/strict'
import { money, roughly, percent, count, odds, inTen, oneIn } from '../src/words.js'

test('money looks the way people write it', () => {
  assert.equal(money('$', 6.993), '$6.99')
  assert.equal(money('$', 7), '$7')
  assert.equal(money('$', 42.5), '$42.50')
  assert.equal(money('$', 1249.6), '$1,250')
  assert.equal(money('€', -3.2), '-€3.20')
  assert.equal(money('$', 0.045), '$0.05')
})

test('simulated money drops the cents', () => {
  assert.equal(roughly('$', 71.59), '$72')
  assert.equal(roughly('$', -71.59), '-$72')
  assert.equal(roughly('$', 3.456), '$3.46')
})

test('percentages keep only the digits that matter', () => {
  assert.equal(percent(0.1234), '12%')
  assert.equal(percent(0.025), '2.5%')
  assert.equal(percent(0.0045), '0.45%')
  assert.equal(percent(0.03), '3%')
  assert.equal(percent(0), '0%')
  assert.equal(percent(-0.06), '-6%')
})

test('counts are whole unless they are tiny', () => {
  assert.equal(count(1234.4), '1,234')
  assert.equal(count(11.6), '12')
  assert.equal(count(0.42), '0.4')
  assert.equal(count(3), '3')
})

test('odds never claim certainty', () => {
  assert.equal(odds(0), 'under 1%')
  assert.equal(odds(0.004), 'under 1%')
  assert.equal(odds(0.414), '41%')
  assert.equal(odds(0.997), 'over 99%')
  assert.equal(odds(1), 'over 99%')
})

test('shares read as people', () => {
  assert.equal(inTen(0.61), '6 in 10')
  assert.equal(inTen(0.98), 'almost all')
  assert.equal(inTen(0.16), '2 in 10')
  assert.equal(oneIn(0.2), '1 in 5')
  assert.equal(oneIn(0.9), '90 in 100')
  assert.equal(oneIn(1.4), 'more than everyone')
})
