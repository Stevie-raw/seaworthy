// Between the form and the business file. Nothing here touches the page, so it can be tested.

import { FIELDS, NAMES } from '../src/fields.js'

// "9,99", "1 000", "$1,000.50" and "30%" all mean what the person thinks they mean.
export function readNumber(typed) {
  const text = String(typed ?? '').trim()
  if (!text) return undefined
  let digits = text.replace(/\u2212/g, '-').replace(/[^\d.,-]/g, '')
  const comma = digits.lastIndexOf(',')
  const dot = digits.lastIndexOf('.')
  if (comma > -1 && dot > -1) digits = digits.replace(comma > dot ? /\./g : /,/g, '').replace(',', '.')
  else if (comma > -1) {
    const decimal = digits.indexOf(',') === comma && (digits.length - comma !== 4 || /^-?0,/.test(digits))
    digits = digits.replace(/,/g, decimal ? '.' : '')
  }
  const number = Number(digits)
  return digits && Number.isFinite(number) ? number : text
}

const fits = (name, values) =>
  (!FIELDS[name].only || FIELDS[name].only === values.sells) && (name !== 'costPerClick' || readNumber(values.adSpend) > 0)

// What was typed, as a business file.
export function toBusiness(values) {
  const numbers = {}
  for (const name of NAMES) {
    if (!fits(name, values)) continue
    const likely = readNumber(values[name])
    const low = readNumber(values[`${name}-low`])
    const high = readNumber(values[`${name}-high`])
    if (low !== undefined || high !== undefined) numbers[name] = [low ?? likely, likely, high ?? likely]
    else if (likely !== undefined) numbers[name] = likely
  }
  const text = key => (values[key] ?? '').trim()
  const rival = readNumber(values.rivalPrice)
  return {
    name: text('name'),
    what: text('what'),
    currency: values.currency,
    sells: values.sells,
    months: Number(values.months),
    goal: { [values.goalKind]: readNumber(values.goal) },
    evidence: values.evidence,
    edge: text('edge'),
    dependsOn: text('dependsOn').split(',').map(item => item.trim()).filter(Boolean),
    rivals: Number.isFinite(rival) ? [{ name: text('rivalName') || 'a rival', price: rival }] : [],
    numbers,
  }
}

// A business file, as what you would have typed.
export function toValues(business) {
  const goalKind = 'total' in (business.goal ?? {}) ? 'total' : 'perMonth'
  const [rival] = business.rivals ?? []
  const values = {
    name: business.name ?? '',
    what: business.what ?? '',
    currency: business.currency ?? '$',
    sells: business.sells ?? 'once',
    months: String(business.months ?? 24),
    goalKind,
    goal: String(business.goal?.[goalKind] ?? ''),
    evidence: business.evidence ?? 'none',
    edge: business.edge ?? '',
    dependsOn: (business.dependsOn ?? []).join(', '),
    rivalName: rival?.name ?? '',
    rivalPrice: rival ? String(rival.price) : '',
  }
  for (const name of NAMES) {
    const given = business.numbers?.[name]
    const [low, likely, high] = Array.isArray(given) ? given : ['', given ?? '', '']
    Object.assign(values, { [`${name}-low`]: String(low), [name]: String(likely), [`${name}-high`]: String(high) })
  }
  return values
}
