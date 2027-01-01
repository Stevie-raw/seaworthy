import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { readNumber, toBusiness, toValues } from '../web/business.js'
import { launch } from '../src/ship.js'
import { CREW } from '../src/index.js'

const root = new URL('..', import.meta.url)
const examples = readdirSync(new URL('examples/', root)).map(name => JSON.parse(readFileSync(new URL(`examples/${name}`, root))))

test('numbers can be typed the way people write them', () => {
  for (const [typed, meant] of [
    ['9.99', 9.99], ['9,99', 9.99], ['1,000', 1000], ['1 000', 1000], ['1,000.50', 1000.5], ['1.000,50', 1000.5],
    ['0,045', 0.045], ['-6', -6], ['\u22126', -6], ['$9.99', 9.99], ['30%', 30], ['R1 200', 1200], ['2,000,000', 2000000], [' 7 ', 7],
  ]) assert.equal(readNumber(typed), meant, typed)
})

test('an empty box is left out and nonsense is passed on to be explained', () => {
  assert.equal(readNumber(''), undefined)
  assert.equal(readNumber('  '), undefined)
  assert.equal(readNumber('lots'), 'lots')
})

test('every example survives a trip through the form unchanged', () => {
  for (const business of examples) assert.deepEqual(launch(toBusiness(toValues(business))), launch(business))
})

test('numbers that do not apply are not sent along', () => {
  const values = { ...toValues(examples.find(b => b.sells === 'monthly')), sells: 'once', adSpend: '' }
  const { numbers } = toBusiness(values)
  assert.ok(!('churn' in numbers))
  assert.ok(!('costPerClick' in numbers))
})

test('every crew member has a flag', () => {
  for (const { name } of CREW) assert.ok(existsSync(new URL(`web/flags/${name.toLowerCase()}.svg`, root)), name)
})

test('the page never loads anything from another site', () => {
  for (const file of ['index.html', ...readdirSync(new URL('web/', root)).filter(name => /\.(js|css)$/.test(name)).map(name => `web/${name}`)]) {
    const text = readFileSync(new URL(file, root), 'utf8')
    assert.doesNotMatch(text, /(src|import)[^\n]{0,12}["'(]https?:/, file)
    assert.doesNotMatch(text, /url\(["']?https?:/, file)
    assert.doesNotMatch(text, /fetch\(["'`]https?:/, file)
    assert.doesNotMatch(text, /innerHTML/, `${file} could let a business name run as code`)
  }
})
