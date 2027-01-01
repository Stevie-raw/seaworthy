import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { FIELDS } from '../src/fields.js'
import { DOUBT, COST_DOUBT, WEATHER, SAFE, WORTH_IT, OPEN_HOLE } from '../src/rules.js'
import { launch } from '../src/ship.js'

const root = new URL('..', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const PAGES = ['README.md', 'CONTRIBUTING.md', 'docs/business-file.md', 'docs/how-it-works.md']

test('the docs explain every number, and no number that does not exist', () => {
  const table = read('docs/business-file.md').split('## The numbers')[1].split('## Everything else')[0]
  const explained = [...table.matchAll(/^\| `(\w+)`/gm)].map(match => match[1])
  assert.deepEqual(explained.sort(), Object.keys(FIELDS).sort())
})

test('the docs quote the rules as they are in the code', () => {
  const file = read('docs/business-file.md')
  for (const [evidence, { worse, better }] of Object.entries(DOUBT)) {
    assert.match(file, new RegExp(`\`${evidence}\` \\|.*\\| ${worse * 100}% \\| ${better * 100}% \\|`))
  }
  assert.ok(file.includes(`${COST_DOUBT.worse * 100}% higher or ${COST_DOUBT.better * 100}% lower`))
  const how = read('docs/how-it-works.md')
  assert.ok(how.includes(`about ${WEATHER * 100}% by luck`))
  assert.ok(how.includes(`${SAFE * 100}% likely to work`))
  assert.ok(how.includes(`at least ${WORTH_IT * 100} points of odds`))
  assert.ok(how.includes(`loses ${OPEN_HOLE * 100} points`))
})

test('every business file shown in the docs works', () => {
  for (const page of PAGES) {
    for (const [, block] of read(page).matchAll(/```json\n([\s\S]*?)```/g)) launch(JSON.parse(block))
  }
})

test('every link to a file in the repo goes somewhere', () => {
  for (const page of PAGES) {
    for (const [, target] of read(page).matchAll(/(?:\]\(|src=")(?!https?:|#)([^)"#]+)/g)) {
      assert.ok(existsSync(new URL(target, new URL(page, root))), `${page} links to ${target}`)
    }
  }
})
