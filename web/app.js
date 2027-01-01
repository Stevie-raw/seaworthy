// Steers the page: form, crew at work, report.

import { h } from './dom.js'
import { drawShip } from './ship.js'
import { buildForm } from './form.js'
import { buildReport, talkLine } from './report.js'
import { toBusiness, toValues } from './business.js'
import { odds } from '../src/words.js'
import { goalText } from '../src/report/sentences.js'

const $ = id => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const pause = ms => new Promise(resolve => setTimeout(resolve, calm ? 0 : ms))

const EXAMPLES = [
  { id: 'indie-game', label: 'A puzzle game' },
  { id: 'study-app', label: 'A study app' },
  { id: 'bike-repair', label: 'A bike mechanic' },
  { id: 'blank', label: 'Start empty' },
]

const ship = drawShip($('ship'))
const form = buildForm($('papers'), { examples: EXAMPLES, onExample: pickExample, onSubmit: sendCrew })
let worker = null

function setState(state) {
  document.body.dataset.state = state
  $('papers').hidden = state !== 'form'
  $('talk').hidden = state !== 'running'
  $('report').hidden = state !== 'done'
  $('reading').hidden = state === 'form'
}

async function pickExample(id) {
  const business = id === 'blank' ? { numbers: {} } : await (await fetch(`examples/${id}.json`)).json()
  form.complain([])
  form.fill(toValues(business), id)
  ship.paint(business.name ?? 'Your business')
}

function backToForm() {
  worker?.terminate()
  setState('form')
  ship.hoistAll()
  ship.float(0.62)
  $('papers').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
}

// Runs the crew in the background, or right here if the browser will not allow that.
function runCrew(business, onLine) {
  return new Promise((resolve, reject) => {
    const here = async () => {
      const { inspect } = await import('../src/index.js')
      inspect(business, { onLog: onLine }).then(resolve, error => reject(error.problems ?? [error.message]))
    }
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    } catch {
      return here()
    }
    worker.onerror = here
    worker.onmessage = ({ data }) => {
      if (data.line) onLine(data.line)
      else if (data.report) resolve(data.report)
      else reject(data.problems)
    }
    worker.postMessage(business)
  })
}

async function sendCrew(values) {
  const business = toBusiness(values)
  const busy = on => { for (const button of $('papers').querySelectorAll('.go')) button.disabled = on }
  const waiting = []
  let wake = () => {}
  let skip = false
  const log = []

  form.complain([])
  busy(true)
  let report = null
  const running = runCrew(business, line => {
    log.push(line)
    waiting.push(line)
    wake()
  }).then(result => { report = result })

  // Problems with the numbers come back at once. Wait for the first word before leaving the form.
  try {
    await Promise.race([running, new Promise(resolve => { wake = resolve })])
  } catch (problems) {
    busy(false)
    return form.complain(problems)
  }
  busy(false)
  remember(values)

  const lines = h('ol', { class: 'lines' })
  $('talk').replaceChildren(lines, h('button', { type: 'button', class: 'link', onclick: () => { skip = true; wake() } }, 'Skip to the report'))
  $('reading').replaceChildren(h('h1', { tabindex: -1 }, business.name || 'Your business'), h('p', {}, 'The crew is aboard.'))
  setState('running')
  ship.paint(business.name || 'Your business')
  ship.lowerAll()
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })

  let failed = false
  running.catch(() => { failed = true; wake() })
  while (!skip && !failed && (!report || waiting.length)) {
    if (!waiting.length) {
      await Promise.race([running.catch(() => {}), new Promise(resolve => { wake = resolve })])
      continue
    }
    const line = waiting.shift()
    ship.hoist(line.who)
    lines.append(talkLine(line))
    while (lines.children.length > 5) lines.firstChild.remove()
    await pause(400)
  }
  try {
    await running
  } catch (problems) {
    backToForm()
    return form.complain(problems)
  }
  showReport(report, business, log)
}

async function showReport(report, business, log) {
  const planned = report.plan.moves.length > 0
  const figure = h('p', { class: 'figure' })
  const choose = key => {
    figure.textContent = odds(report.odds[key])
    ship.float(report.odds[key])
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.key === key))
    page.show(key)
  }
  const buttons = ['before', 'after'].map(key =>
    h('button', { type: 'button', 'data-key': key, onclick: () => choose(key) }, key === 'before' ? 'Today' : 'With the plan'))

  $('reading').replaceChildren(
    h('h1', { tabindex: -1 }, report.name),
    h('p', {}, `Odds of ${goalText(report)}`),
    figure,
    planned && h('div', { class: 'switch', role: 'group', 'aria-label': 'Show the odds' }, buttons),
    h('button', { type: 'button', class: 'link', onclick: backToForm }, 'Change the numbers'))
  $('report').hidden = false // the chart needs to know how wide it is
  const page = buildReport($('report'), report, { business, log, showing: 'before' })
  setState('done')
  ship.hoistAll()
  $('reading').querySelector('h1').focus({ preventScroll: true })

  choose('before')
  if (planned) {
    await pause(2200)
    if (buttons[0].getAttribute('aria-pressed') === 'true' && document.body.dataset.state === 'done') choose('after')
  }
}

// Remembering the last business is a convenience for this browser only, and fine to lose.
function remember(values) {
  try { localStorage.setItem('seaworthy', JSON.stringify(values)) } catch {}
}
function recall() {
  try { return JSON.parse(localStorage.getItem('seaworthy')) } catch { return null }
}

setState('form')
ship.float(0.62)
const last = recall()
if (last) {
  form.fill(last)
  ship.paint(last.name || 'Your business')
} else {
  await pickExample('indie-game')
}
document.fonts?.ready.then(() => ship.paint($('papers').elements.name.value || 'Your business'))
