import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { inspect } from '../src/index.js'
import { hireClaude } from '../src/brain.js'
import { club } from './helpers.js'

const quick = { voyages: 1000, screen: 200 }
const business = () => club({ churn: 15, visitors: 900, monthlyBills: 90 }, { evidence: 'talked', goal: { perMonth: 900 }, what: 'A club for people who collect stamps.' })

// A stand-in for the API. It answers each request with whatever the test hands it.
function fakeApi({ look = () => ({ flaws: [] }), challenge = () => ({ objections: [] }), status = 200, stop = 'end_turn' } = {}) {
  const calls = []
  const fetch = async (url, options) => {
    const body = JSON.parse(options.body)
    calls.push({ url, headers: options.headers, body })
    if (status !== 200) return new Response(JSON.stringify({ type: 'error', error: { type: 'x', message: 'nope' } }), { status })
    const answer = 'flaws' in body.output_config.format.schema.properties ? look(body, calls.length) : challenge(body)
    const text = typeof answer === 'string' ? answer : JSON.stringify(answer)
    return new Response(JSON.stringify({ stop_reason: stop, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] }), { status: 200 })
  }
  return { calls, brain: hireClaude({ apiKey: 'sk-test-secret', fetch, wait: async () => {} }) }
}

const flaw = (extra = {}) => ({
  title: 'Stamp collectors already have a free forum', why: 'They talk there every day.', level: 'leak',
  fix: { title: 'Partner with the forum', how: 'Ask the owner for one pinned post.', changes: [{ number: 'visitors', low: 1.1, likely: 1.4, high: 2 }] },
  ...extra,
})

test('each inspector asks once, in the shape the API expects', async () => {
  const { calls, brain } = fakeApi()
  await inspect(business(), { ...quick, brain })
  assert.equal(calls.length, 5)
  const { url, headers, body } = calls[0]
  assert.equal(url, 'https://api.anthropic.com/v1/messages')
  assert.equal(headers.authorization, 'Bearer sk-test-secret')
  assert.equal(headers['anthropic-version'], '2026-10-21')
  assert.equal(body.model, 'claude-sonnet-5-6')
  assert.ok(body.max_tokens >= 8000, 'thinking needs room')
  assert.equal(body.output_config.format.type, 'json_schema')
  for (const gone of ['temperature', 'top_p', 'top_k']) assert.ok(!(gone in body))
  assert.match(body.messages[0].content, /collect stamps/)
  const roles = calls.map(c => c.body.system.match(/You are the (\w+)/)[1])
  assert.deepEqual(roles.sort(), ['Bosun', 'Lookout', 'Pirate', 'Purser', 'Quartermaster'])
})

test('the schema only uses features the API supports', async () => {
  const { calls, brain } = fakeApi({ look: (_, n) => ({ flaws: n === 1 ? [flaw()] : [] }) })
  await inspect(business(), { ...quick, brain })
  const walk = node => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'object') {
      assert.equal(node.additionalProperties, false)
      assert.deepEqual([...node.required].sort(), Object.keys(node.properties).sort())
    }
    for (const banned of ['minimum', 'maximum', 'maxItems', 'oneOf', 'not']) assert.ok(!(banned in node), banned)
    Object.values(node).forEach(walk)
  }
  for (const call of calls) walk(call.body.output_config.format.schema)
})

test('a flaw from the AI lands in the report, marked as its opinion', async () => {
  const { brain } = fakeApi({ look: (_, n) => ({ flaws: n === 1 ? [flaw()] : [] }) })
  const report = await inspect(business(), { ...quick, brain })
  const found = report.flaws.find(f => f.title.startsWith('Stamp collectors'))
  assert.equal(found.ai, true)
  assert.equal(report.ai.used, true)
  assert.equal(report.ai.model, 'claude-sonnet-5-6')
})

test('an AI fix has to win in the simulator like any other', async () => {
  const good = fakeApi({ look: (_, n) => ({ flaws: n === 1 ? [flaw({ fix: { title: 'A very good idea', how: 'Do it.', changes: [{ number: 'conversion', low: 1.5, likely: 1.6, high: 2.5 }] } })] : [] }) })
  const bad = fakeApi({ look: (_, n) => ({ flaws: n === 1 ? [flaw({ fix: { title: 'A very bad idea', how: 'Do it.', changes: [{ number: 'conversion', low: 0.4, likely: 0.6, high: 0.7 }] } })] : [] }) })
  const won = await inspect(business(), { ...quick, brain: good.brain })
  const lost = await inspect(business(), { ...quick, brain: bad.brain })
  assert.ok(won.plan.moves.some(m => m.title === 'A very good idea'))
  assert.ok(!lost.plan.moves.some(m => m.title === 'A very bad idea'))
  assert.ok(lost.plan.thrownOut.some(m => m.title === 'A very bad idea'))
})

test('an AI fix never gets in for free', async () => {
  const silent = fakeApi({ look: (_, n) => ({ flaws: n === 1 ? [flaw({ fix: { title: 'Free lunch', how: 'Eat it.', changes: [{ number: 'conversion', low: 1.5, likely: 1.6, high: 2.5 }] } })] : [] }) })
  const report = await inspect(business(), { ...quick, brain: silent.brain })
  const move = report.plan.moves.find(m => m.title === 'Free lunch')
  assert.ok(move.catches.length > 0)
  assert.ok(move.assumes.some(line => /Bills/.test(line)))
})

test('objections from the AI are priced in, and nobody objects to their own fix', async () => {
  const { brain } = fakeApi({
    look: (_, n) => ({ flaws: n === 1 ? [flaw({ fix: { title: 'Good idea', how: 'Do it.', changes: [{ number: 'conversion', low: 1.5, likely: 1.6, high: 2.5 }] } })] : [] }),
    challenge: body => {
      const id = body.messages[0].content.match(/"id":"([^"]+)"/)[1]
      return { objections: [{ fix: id, by: 'Lookout', says: 'It takes a year to set up.', changes: [{ number: 'monthlyBills', low: 1.1, likely: 1.2, high: 1.5 }] }] }
    },
  })
  const report = await inspect(business(), { ...quick, brain })
  const move = report.plan.moves.find(m => m.title === 'Good idea')
  assert.equal(move.catches[0].says, 'It takes a year to set up.')
  assert.notEqual(move.catches[0].by, move.by)
  assert.ok(move.assumes.some(line => line.startsWith('Bills a month +20%')))
})

test('wild or made-up numbers are reined in', async () => {
  const { brain } = fakeApi({
    look: (_, n) => ({
      flaws: n === 1 ? [flaw({ level: 'catastrophe', title: 'x'.repeat(900), fix: { title: 'Magic\u001b[31m', how: 'Wand.', changes: [
        { number: 'conversion', low: 900, likely: 500, high: 1e9 },
        { number: 'happiness', low: 1, likely: 2, high: 3 },
        { number: 'repeat', low: 2, likely: 2, high: 2 },
        { number: 'churn', low: -5, likely: 'lots', high: null },
      ] } })] : [flaw(), flaw(), flaw(), flaw()],
    }),
  })
  const report = await inspect(business(), { ...quick, brain })
  const ai = report.flaws.filter(f => f.ai)
  assert.ok(ai.every(f => ['hole', 'leak', 'creak'].includes(f.level) && f.title.length <= 120))
  assert.ok(ai.length <= 10, 'at most two each')
  const move = report.plan.moves.find(m => m.title.startsWith('Magic'))
  assert.equal(move.title, 'Magic [31m')
  assert.deepEqual(move.assumes.filter(line => !/Bills|Costs/.test(line)), ['Visitors who buy +60% (+60% to +200%)'])
})

for (const [name, options] of [
  ['the key is wrong', { status: 401 }],
  ['the service is overloaded', { status: 529 }],
  ['it declines to answer', { stop: 'refusal' }],
  ['it runs out of room', { stop: 'max_tokens' }],
  ['it answers with something that is not JSON', { look: () => 'Ahoy there!' }],
]) {
  test(`when ${name}, the built-in crew carries on and says so`, async () => {
    const { brain } = fakeApi(options)
    const report = await inspect(business(), { ...quick, brain })
    const plain = await inspect(business(), quick)
    assert.equal(report.ai.used, false)
    assert.ok(report.ai.problem.length > 10)
    assert.doesNotMatch(JSON.stringify(report), /sk-test-secret/)
    assert.deepEqual(report.odds, plain.odds)
    assert.deepEqual(report.flaws, plain.flaws)
  })
}

test('a hiccup is retried before giving up', async () => {
  let count = 0
  const brain = hireClaude({
    apiKey: 'k', wait: async () => {},
    fetch: async () => (++count < 3
      ? new Response('{}', { status: 529 })
      : new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"ok":true}' }] }), { status: 200 })),
  })
  assert.deepEqual(await brain.ask({ system: 's', prompt: 'p', schema: {} }), { ok: true })
  assert.equal(count, 3)
})

test('it works over a real connection', async () => {
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', chunk => { body += chunk })
    request.on('end', () => {
      const { output_config: { format } } = JSON.parse(body)
      const text = JSON.stringify('flaws' in format.schema.properties ? { flaws: [] } : { objections: [] })
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text }] }))
    })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const brain = hireClaude({ apiKey: 'k', endpoint: `http://127.0.0.1:${server.address().port}/v1/messages` })
    const report = await inspect(business(), { ...quick, brain })
    assert.equal(report.ai.used, true)
  } finally {
    server.close()
  }
})

test('a missing key is explained before anything is sent', () => {
  assert.throws(() => hireClaude({ apiKey: '' }), /ANTHROPIC_API_KEY/)
})
