// Two plain businesses that tests bend into the shape they need.

const build = (base, numbers, rest) => {
  const file = { ...base, ...rest, numbers: { ...base.numbers, ...numbers } }
  for (const key of Object.keys(file.numbers)) if (file.numbers[key] === undefined) delete file.numbers[key]
  for (const key of Object.keys(file)) if (file[key] === undefined) delete file[key]
  return file
}

// Sells things once.
export const shop = (numbers = {}, rest = {}) => build({
  name: 'Test Shop',
  sells: 'once',
  evidence: 'sales',
  goal: { perMonth: 100 },
  numbers: {
    price: 10,
    costPerSale: 1,
    storeFee: 10,
    visitors: 1000,
    conversion: 2,
    monthlyBills: 50,
    cash: 1000,
    market: 1e12,
  },
}, numbers, rest)

// Sells a subscription.
export const club = (numbers = {}, rest = {}) => build({
  name: 'Test Club',
  sells: 'monthly',
  evidence: 'sales',
  goal: { perMonth: 100 },
  numbers: {
    price: 10,
    visitors: 1000,
    conversion: 2,
    churn: 10,
    monthlyBills: 50,
    cash: 1000,
    market: 1e12,
  },
}, numbers, rest)

// Turns every number into a certainty, so a run can be checked by hand.
export const certain = file => {
  const numbers = Object.fromEntries(Object.entries(file.numbers).map(([key, n]) => {
    const likely = Array.isArray(n) ? n[1] : n
    return [key, [likely, likely, likely]]
  }))
  return { ...file, numbers }
}
