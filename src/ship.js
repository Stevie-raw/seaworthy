import { FIELDS, NAMES, EVIDENCE } from './fields.js'
import { DOUBT, COST_DOUBT } from './rules.js'

export class BusinessFileError extends Error {
  constructor(problems) {
    super(problems.length === 1 ? problems[0] : `The business file has ${problems.length} problems:\n- ${problems.join('\n- ')}`)
    this.name = 'BusinessFileError'
    this.problems = problems
  }
}

// Text from a file ends up in terminals and web pages, so control characters go first.
export const clean = (text, most = 120) =>
  typeof text === 'string' ? text.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : ''

const question = (field, sells) => (typeof field.ask === 'string' ? field.ask : field.ask[sells])

// Turns a business file into a ship: checked, cleaned, and with every guess given a range.
export function launch(file) {
  if (!file || typeof file !== 'object' || Array.isArray(file) || !file.numbers || typeof file.numbers !== 'object') {
    throw new BusinessFileError(['That is not a business file. It needs a "numbers" section. Run "seaworthy new" for one to start from.'])
  }
  const problems = []
  const sells = file.sells === 'monthly' ? 'monthly' : 'once'
  if (file.sells !== 'once' && file.sells !== 'monthly') problems.push('sells: must be "once" or "monthly"')

  const evidence = file.evidence ?? 'none'
  if (!Object.hasOwn(EVIDENCE, evidence)) problems.push(`evidence: must be one of ${Object.keys(EVIDENCE).join(', ')}`)

  const months = file.months ?? 24
  if (!Number.isInteger(months) || months < 6 || months > 60) problems.push('months: must be a whole number from 6 to 60')

  const goal = readGoal(file.goal)
  if (!goal) problems.push('goal: needs { "perMonth": 1000 } for a monthly profit, or { "total": 20000 } for a total profit')

  for (const name of Object.keys(file.numbers)) {
    if (!Object.hasOwn(FIELDS, name)) problems.push(`${clean(name, 40)}: not a number Seaworthy knows.${hint(name)}`)
  }

  const numbers = {}
  for (const name of NAMES) {
    const field = FIELDS[name]
    const given = file.numbers[name]
    const needed =
      field.needed === 'always' ||
      (field.needed === 'monthly' && sells === 'monthly') ||
      (field.needed === 'ads' && biggest(file.numbers.adSpend) > 0)

    if (given === undefined || given === null) {
      if (needed) problems.push(`${name}: missing. ${question(field, sells)}`)
      numbers[name] = range(field.start, field.start, field.start)
      continue
    }
    const problem = check(given, field)
    if (problem) {
      problems.push(`${name}: ${problem}`)
      continue
    }
    const scale = field.unit === 'percent' ? 100 : 1
    numbers[name] = Array.isArray(given)
      ? range(given[0] / scale, given[1] / scale, given[2] / scale)
      : widen(given / scale, field, evidence)
  }

  if (problems.length) throw new BusinessFileError(problems)

  return {
    name: clean(file.name) || 'Your business',
    what: clean(file.what, 300),
    edge: clean(file.edge, 300),
    currency: clean(file.currency, 4) || '$',
    sells,
    evidence,
    months,
    goal,
    rivals: (Array.isArray(file.rivals) ? file.rivals : [])
      .filter(rival => rival && Number.isFinite(rival.price) && rival.price >= 0)
      .slice(0, 10)
      .map(rival => ({ name: clean(rival.name, 60) || 'A rival', price: rival.price })),
    dependsOn: (Array.isArray(file.dependsOn) ? file.dependsOn : []).map(item => clean(item, 60)).filter(Boolean).slice(0, 10),
    numbers,
  }
}

const range = (low, likely, high, guessed = false) => ({ low, likely, high, guessed })

const biggest = given => (Array.isArray(given) ? given[2] : given) ?? 0

function readGoal(goal) {
  if (!goal || typeof goal !== 'object') return null
  const kinds = ['perMonth', 'total'].filter(kind => goal[kind] !== undefined)
  if (kinds.length !== 1 || !Number.isFinite(goal[kinds[0]]) || goal[kinds[0]] <= 0) return null
  return { kind: kinds[0], amount: goal[kinds[0]] }
}

function check(given, field) {
  const list = Array.isArray(given) ? given : [given]
  if (Array.isArray(given) && given.length !== 3) return 'a range needs three numbers: [low, likely, high]'
  if (!list.every(Number.isFinite)) return `needs a number, got ${clean(JSON.stringify(given), 40)}`
  if (list.length === 3 && !(given[0] <= given[1] && given[1] <= given[2])) return 'a range goes from low to high: [low, likely, high]'
  const most = field.max ?? Infinity
  if (list.some(n => n < field.min || n > most)) {
    return most === Infinity ? `must be ${field.min} or more` : `must be between ${field.min} and ${most}`
  }
  return null
}

// A single number is a guess unless you control it. Give it the range it deserves.
function widen(likely, field, evidence) {
  if (!field.doubt || likely === 0) return range(likely, likely, likely)
  const { worse, better } = field.doubt === 'cost' ? COST_DOUBT : DOUBT[evidence] ?? DOUBT.none
  const size = Math.abs(likely)
  const low = likely - size * (field.better === 'high' ? worse : better)
  const high = likely + size * (field.better === 'high' ? better : worse)
  const ceiling = field.unit === 'percent' ? 1 : Infinity
  return range(low, likely, Math.min(high, ceiling), true)
}

function hint(name) {
  const close = NAMES.map(known => [distance(name.toLowerCase(), known.toLowerCase()), known]).sort((a, b) => a[0] - b[0])[0]
  return close[0] <= 3 ? ` Did you mean ${close[1]}?` : ''
}

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}
