import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { shop } from './helpers.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const folder = () => mkdtempSync(join(tmpdir(), 'seaworthy-'))
const env = { ...process.env, ANTHROPIC_API_KEY: '', NO_COLOR: '1', GITHUB_STEP_SUMMARY: '', GITHUB_OUTPUT: '' }
const run = (args, options = {}) => spawnSync(process.execPath, [join(root, 'bin/seaworthy.js'), ...args], { encoding: 'utf8', env, cwd: root, ...options })
const act = (inputs, cwd, more = {}) => {
  const files = { GITHUB_STEP_SUMMARY: join(cwd, 'summary.md'), GITHUB_OUTPUT: join(cwd, 'output.txt') }
  for (const file of Object.values(files)) writeFileSync(file, '')
  const result = spawnSync(process.execPath, [join(root, 'action/run.js')], {
    encoding: 'utf8', cwd,
    env: { ...env, ...files, ...Object.fromEntries(Object.entries(inputs).map(([key, value]) => [`INPUT_${key.toUpperCase()}`, value])), ...more },
  })
  return { ...result, summary: readFileSync(files.GITHUB_STEP_SUMMARY, 'utf8'), output: readFileSync(files.GITHUB_OUTPUT, 'utf8') }
}

test('inspect prints a report', () => {
  const { status, stdout, stderr } = run(['inspect', 'examples/indie-game.json', '--voyages', '1000'])
  assert.equal(status, 0, stderr)
  assert.match(stdout, /FOGWHISTLE/)
})

test('the word inspect can be left out', () => {
  assert.equal(run(['examples/indie-game.json', '--voyages', '1000']).status, 0)
})

test('--json prints nothing but JSON', () => {
  const { stdout } = run(['inspect', 'examples/indie-game.json', '--json', '--voyages', '1000'])
  assert.equal(JSON.parse(stdout).name, 'Fogwhistle')
})

test('--markdown prints Markdown', () => {
  assert.match(run(['inspect', 'examples/indie-game.json', '--markdown', '--voyages', '1000']).stdout, /^## /)
})

test('--min-odds turns bad odds into a failing exit code', () => {
  const low = run(['inspect', 'examples/indie-game.json', '--min-odds', '99', '--voyages', '1000'])
  assert.equal(low.status, 1)
  assert.match(low.stderr, /99%/)
  assert.equal(run(['inspect', 'examples/indie-game.json', '--min-odds', '5', '--voyages', '1000']).status, 0)
})

test('mistakes are explained without a stack trace', () => {
  const dir = folder()
  writeFileSync(join(dir, 'broken.json'), '{ "name": ')
  writeFileSync(join(dir, 'wrong.json'), JSON.stringify(shop({ price: 'ten', visitors: -4 })))
  for (const [args, words] of [
    [['inspect', join(dir, 'missing.json')], /cannot find/i],
    [['inspect', join(dir, 'broken.json')], /not valid JSON/],
    [['inspect', join(dir, 'wrong.json')], /price[\s\S]*visitors/],
    [['inspect'], /which file/i],
    [['inspect', 'examples/indie-game.json', '--voyages', 'many'], /--voyages/],
    [['inspect', 'examples/indie-game.json', '--nonsense'], /nonsense/],
    [['inspect', 'examples/indie-game.json', '--ai'], /ANTHROPIC_API_KEY/],
    [['dance'], /dance/],
  ]) {
    const { status, stderr } = run(args)
    assert.equal(status, 2, args.join(' '))
    assert.match(stderr, words)
    assert.doesNotMatch(stderr, /\n\s+at /)
  }
})

test('new writes a file that works straight away, and never overwrites one', () => {
  const dir = folder()
  assert.equal(run(['new'], { cwd: dir }).status, 0)
  assert.ok(existsSync(join(dir, 'business.json')))
  assert.equal(run(['inspect', join(dir, 'business.json'), '--voyages', '1000']).status, 0)
  writeFileSync(join(dir, 'business.json'), 'mine')
  assert.equal(run(['new'], { cwd: dir }).status, 2)
  assert.equal(readFileSync(join(dir, 'business.json'), 'utf8'), 'mine')
})

test('no arguments shows how to use it', () => {
  const { status, stdout } = run([])
  assert.equal(status, 0)
  assert.match(stdout, /seaworthy new/)
  assert.match(stdout, /seaworthy inspect/)
})

// --- The GitHub Action.

test('the action writes a report, sets outputs and passes', () => {
  const dir = folder()
  writeFileSync(join(dir, 'business.json'), JSON.stringify(shop()))
  const { status, summary, output, stdout } = act({ file: 'business.json', 'min-odds': '0', voyages: '1000' }, dir)
  assert.equal(status, 0, stdout)
  assert.match(summary, /^## /)
  assert.match(output, /^odds=\d+(\.\d+)?$/m)
  assert.match(output, /^odds-with-plan=\d+(\.\d+)?$/m)
  assert.match(output, /^verdict=\w+/m)
})

test('the action fails when the odds are too low, and still writes the report', () => {
  const dir = folder()
  writeFileSync(join(dir, 'business.json'), JSON.stringify(shop({}, { goal: { perMonth: 9000 } })))
  const { status, summary, stdout } = act({ file: 'business.json', 'min-odds': '50', voyages: '1000' }, dir)
  assert.equal(status, 1)
  assert.match(summary, /^## /)
  assert.match(stdout, /::error/)
})

test('the action points at the file when something is wrong with it', () => {
  const dir = folder()
  writeFileSync(join(dir, 'business.json'), JSON.stringify(shop({ price: 'ten' })))
  const { status, stdout } = act({ file: 'business.json' }, dir)
  assert.equal(status, 1)
  assert.match(stdout, /::error file=business\.json::.*price/)
})

test('a file cannot smuggle commands or outputs into the action', () => {
  const dir = folder()
  writeFileSync(join(dir, 'business.json'), JSON.stringify(shop({}, { name: 'x\nodds=1', what: '::error::boo' })))
  const { stdout, output } = act({ file: 'business.json', voyages: '1000' }, dir)
  const [, token] = stdout.match(/^::stop-commands::(\S+)$/m)
  const inside = stdout.slice(stdout.indexOf(token), stdout.lastIndexOf(`::${token}::`))
  assert.match(inside, /::error::boo/)
  assert.doesNotMatch(stdout.replace(inside, ''), /::error/)
  assert.equal(output.match(/^odds=/gm).length, 1)
})

test('the inputs in action.yml are the ones the action reads', () => {
  const yml = readFileSync(join(root, 'action.yml'), 'utf8')
  const code = readFileSync(join(root, 'action/run.js'), 'utf8')
  const inputs = [...yml.split(/^outputs:/m)[0].matchAll(/^  ([a-z-]+):$/gm)].map(match => match[1])
  assert.ok(inputs.length >= 4)
  for (const input of inputs) assert.ok(code.includes(`'${input}'`), `${input} is never read`)
  assert.match(yml, /using: node24/)
  assert.ok(existsSync(join(root, yml.match(/main: (\S+)/)[1])))
})
