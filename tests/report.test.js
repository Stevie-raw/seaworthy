import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { inspect } from '../src/index.js'
import { terminalReport } from '../src/report/terminal.js'
import { markdownReport } from '../src/report/markdown.js'
import { shop } from './helpers.js'

const examples = readdirSync(new URL('../examples/', import.meta.url)).map(name => JSON.parse(readFileSync(new URL(`../examples/${name}`, import.meta.url))))
const quick = { voyages: 1000, screen: 200 }
const reports = await Promise.all(examples.map(file => inspect(file, quick)))

test('the terminal report fits an 80 column window', () => {
  for (const report of reports) {
    for (const line of terminalReport(report).split('\n')) assert.ok(line.length <= 80, `${line.length}: ${line}`)
  }
})

test('the terminal report only uses colour when asked', () => {
  assert.doesNotMatch(terminalReport(reports[0]), /\u001b/)
  assert.match(terminalReport(reports[0], { colour: true }), /\u001b\[/)
})

test('both reports carry the odds, every flaw, every move and the first test', () => {
  for (const report of reports) {
    for (const text of [terminalReport(report).replace(/\s+/g, ' '), markdownReport(report).replace(/&#36;/g, '$').replace(/\\/g, '').replace(/\s+/g, ' ')]) {
      assert.ok(text.includes(`${Math.round(report.odds.after * 100)}%`))
      for (const flaw of report.flaws) assert.ok(text.includes(flaw.title), flaw.title)
      for (const move of report.plan.moves) assert.ok(text.includes(move.title), move.title)
      assert.ok(text.includes(report.test.says), report.test.says)
    }
  }
})

test('a name cannot break out of the Markdown report', async () => {
  const report = await inspect(shop({}, { name: '<img src=x onerror=alert(1)> | `x` **y**', dependsOn: ['[click](http://x.y)'] }), quick)
  const text = markdownReport(report)
  assert.doesNotMatch(text, /<img/)
  assert.doesNotMatch(text, /[^\\]\[click\]/)
})

test('GitHub will not read prices as maths', () => {
  for (const report of reports) assert.doesNotMatch(markdownReport(report), /\S\$/)
})

test('a report with no plan says so plainly', async () => {
  const report = await inspect(shop({ visitors: 40, monthlyBills: 800, cash: 500 }, { goal: { perMonth: 5000 } }), quick)
  assert.match(terminalReport(report), /Nothing we tried/)
  assert.match(markdownReport(report), /Nothing we tried/)
})

test('a silent AI crew is mentioned in both reports', async () => {
  const brain = { model: 'test-model', ask: async () => { throw new Error('The line is dead.') } }
  const report = await inspect(shop(), { ...quick, brain })
  assert.match(terminalReport(report).replace(/\s+/g, ' '), /The line is dead/)
  assert.match(markdownReport(report), /The line is dead/)
})
