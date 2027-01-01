import test from 'node:test'
import assert from 'node:assert/strict'
import { launch } from '../src/ship.js'
import { shop, club } from './helpers.js'

test('percentages in the file become fractions in the ship', () => {
  const ship = launch(shop({ storeFee: 30, conversion: [1, 2, 4] }))
  assert.equal(ship.numbers.storeFee.likely, 0.3)
  assert.deepEqual(ship.numbers.conversion, { low: 0.01, likely: 0.02, high: 0.04, guessed: false })
})

test('a range you give is kept exactly as you gave it', () => {
  const ship = launch(shop({ visitors: [100, 200, 900] }, { evidence: 'none' }))
  assert.deepEqual(ship.numbers.visitors, { low: 100, likely: 200, high: 900, guessed: false })
})

test('a single demand number is widened, and wider when nobody has paid yet', () => {
  const idea = launch(shop({ visitors: 1000 }, { evidence: 'none' })).numbers.visitors
  const proven = launch(shop({ visitors: 1000 }, { evidence: 'sales' })).numbers.visitors
  assert.ok(idea.guessed && proven.guessed)
  assert.ok(idea.low < proven.low && idea.high > proven.high)
  assert.equal(idea.likely, 1000)
})

test('doubt leans towards bad news: cancellations up, visitors down', () => {
  const ship = launch(club({ churn: 10, visitors: 1000 }, { evidence: 'none' }))
  const { churn, visitors } = ship.numbers
  assert.ok(churn.high - churn.likely > churn.likely - churn.low)
  assert.ok(visitors.likely - visitors.low > visitors.high - visitors.likely)
})

test('falling visitors can fall faster than planned', () => {
  const { growth } = launch(shop({ growth: -6 }, { evidence: 'none' })).numbers
  assert.ok(growth.low < -0.06 && growth.high > -0.06)
})

test('numbers you control are not widened', () => {
  const { price, cash } = launch(shop({ price: 10, cash: 500 }, { evidence: 'none' })).numbers
  assert.deepEqual([price.low, price.high], [10, 10])
  assert.deepEqual([cash.low, cash.high], [500, 500])
})

test('a percentage never widens past 100', () => {
  const { conversion } = launch(shop({ conversion: 95 }, { evidence: 'none' })).numbers
  assert.equal(conversion.high, 1)
})

test('left-out numbers get quiet defaults', () => {
  const ship = launch(shop({ storeFee: undefined, adSpend: undefined, capacity: undefined }))
  assert.equal(ship.numbers.storeFee.likely, 0)
  assert.equal(ship.numbers.adSpend.likely, 0)
  assert.equal(ship.numbers.capacity.likely, Infinity)
  assert.equal(ship.months, 24)
})

test('every problem is reported at once, by name', () => {
  const broken = shop({ price: 'ten', visitors: [5, 2, 9], conversion: 140 }, { goal: undefined })
  assert.throws(() => launch(broken), error => {
    for (const word of ['price', 'visitors', 'conversion', 'goal']) assert.match(error.message, new RegExp(word))
    assert.equal(error.problems.length, 4)
    return true
  })
})

test('a subscription has to say how many people cancel', () => {
  assert.throws(() => launch(club({ churn: undefined })), /churn/)
})

test('an ad budget has to say what a visitor costs', () => {
  assert.throws(() => launch(shop({ adSpend: 100, costPerClick: undefined })), /costPerClick/)
})

test('a misspelled number is pointed out instead of ignored', () => {
  assert.throws(() => launch(shop({ convertion: 2 })), /convertion/)
})

test('something that is not a business file is refused politely', () => {
  for (const junk of [null, 'hello', [], {}]) assert.throws(() => launch(junk), /business file/i)
})

test('control characters are stripped from text before anyone prints it', () => {
  const ship = launch(shop({}, { name: 'Shop\u001b[31m\nEvil' }))
  assert.equal(ship.name, 'Shop [31m Evil')
})
