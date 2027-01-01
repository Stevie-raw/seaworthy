// Numbers, written the way people say them.

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const exact = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const trim = n => String(Number(n))

export function money(currency, amount) {
  const size = Math.abs(amount)
  const cents = Math.round(size * 100 + 1e-7) / 100
  const text = size > 0 && cents < 0.01 ? trim(size.toPrecision(1)) : size >= 100 || Number.isInteger(cents) ? whole.format(cents) : exact.format(cents)
  return `${amount < 0 && text !== '0' ? '-' : ''}${currency}${text}`
}

// For results of a simulation, where cents would only pretend to be precise.
export const roughly = (currency, amount) => money(currency, Math.abs(amount) >= 10 ? Math.round(amount) : amount)

export function percent(share) {
  const size = Math.abs(share * 100)
  return `${trim((share * 100).toFixed(size >= 10 ? 0 : size >= 1 ? 1 : 2))}%`
}

export function count(n) {
  return n > 0 && n < 1 ? trim(n.toFixed(1)) : whole.format(n)
}

export function odds(share) {
  if (share < 0.01) return 'under 1%'
  if (share > 0.99) return 'over 99%'
  return `${Math.round(share * 100)}%`
}

export function inTen(share) {
  if (share >= 0.95) return 'almost all'
  return `${Math.max(1, Math.round(share * 10))} in 10`
}

export function oneIn(share) {
  if (share > 1) return 'more than everyone'
  return share <= 0.34 ? `1 in ${whole.format(1 / share)}` : `${Math.round(share * 100)} in 100`
}

export const capital = text => text.charAt(0).toUpperCase() + text.slice(1)
