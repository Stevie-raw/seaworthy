// The simulator. One voyage is one possible future of the business, lived month by month.

import { roll, triangular, bell, poisson, binomial, slotFor } from './dice.js'
import { NAMES } from './fields.js'
import { quantile } from './stats.js'
import { WEATHER } from './rules.js'

const AT = Object.fromEntries(NAMES.map((name, i) => [name, i]))
const {
  price: PRICE, costPerSale: COST_PER_SALE, storeFee: STORE_FEE, visitors: VISITORS, growth: GROWTH,
  conversion: CONVERSION, churn: CHURN, repeat: REPEAT, adSpend: AD_SPEND, costPerClick: COST_PER_CLICK,
  monthlyBills: MONTHLY_BILLS, cash: CASH, market: MARKET, capacity: CAPACITY,
} = AT
const IS_SHARE = NAMES.map(name => ['conversion', 'churn', 'repeat', 'storeFee'].includes(name))
const MONTH_SLOTS = 100 // rolls 0 to 99 belong to the starting numbers

// Real luck: good and bad months, and whole people rather than fractions of them.
const weather = seed => {
  let voyage = 0
  return {
    start(next) { voyage = next },
    month: m => Math.exp(WEATHER * bell(roll(seed, voyage, MONTH_SLOTS + m * 3)) - (WEATHER * WEATHER) / 2),
    arrivals: (mean, m) => (mean > 0 ? poisson(mean, roll(seed, voyage, MONTH_SLOTS + m * 3 + 1)) : 0),
    outOf: (n, p, m) => (n > 0 && p > 0 ? binomial(n, p, roll(seed, voyage, MONTH_SLOTS + m * 3 + 2)) : 0),
  }
}

// No luck at all: everything happens exactly as often as expected.
const stillness = { start() {}, month: () => 1, arrivals: mean => mean, outOf: (n, p) => n * p }

// Boils a list of moves and one storm down to plain changes to the numbers.
//   { price: 1.2 }                     times 1.2
//   { conversion: [0.7, 0.9, 1] }      times something in that range, drawn fresh for each voyage
//   { repeat: { plus: 0.02 } }         add instead of multiply
//   { spend: 0.05, delay: 2, from: 3 } spend a share of the cash, lose months, start in a later month
function readOrders(moves, storm) {
  const orders = { changes: [], later: [], spend: 0, delay: 0, quiet: storm?.quiet ?? [] }
  const add = (does, label, from = 1) => {
    for (const [key, change] of Object.entries(does)) {
      if (key === 'from') continue
      else if (key === 'spend') orders.spend += change
      else if (key === 'delay') orders.delay += change
      else {
        const plus = typeof change === 'object' && !Array.isArray(change)
        const size = plus ? change.plus : change
        const [low, likely, high] = Array.isArray(size) ? size : [size, size, size]
        const entry = { at: AT[key], low, likely, high, plus, from, slot: slotFor(`${label}/${key}`) }
        ;(from > 1 ? orders.later : orders.changes).push(entry)
      }
    }
  }
  for (const move of moves) move.does.forEach((does, i) => add(does, `${move.id}/${i}`, does.from))
  if (storm) add(storm.does, 'storm', storm.from)
  return orders
}

function change(x, entry, size) {
  const value = entry.plus ? x[entry.at] + size : x[entry.at] * size
  x[entry.at] = IS_SHARE[entry.at] ? Math.min(1, Math.max(0, value)) : value
}

// Lives one voyage. `x` holds its numbers and `onMonth` is told how each month went.
function live(ship, x, orders, luck, size, onMonth) {
  const monthly = ship.sells === 'monthly'
  const { later, quiet, delay } = orders
  let customers = 0 // paying right now
  let buyers = 0 // everyone who ever bought
  let growth = 1
  for (let m = 1; m <= ship.months; m++) {
    for (let i = 0; i < later.length; i++) if (later[i].from === m) change(x, later[i], size(later[i]))
    if (m <= delay) {
      onMonth(m, 0, 0, 0, 0)
      continue
    }
    const fromAds = x[AD_SPEND] > 0 ? x[AD_SPEND] / x[COST_PER_CLICK] : 0
    const reach = x[VISITORS] * growth * luck.month(m) + fromAds
    const untouched = Math.max(0, 1 - buyers / x[MARKET])
    const fresh = quiet.length && quiet.includes(m) ? 0 : luck.arrivals(reach * x[CONVERSION] * untouched, m)
    const wanted = monthly
      ? customers - luck.outOf(customers, x[CHURN], m) + fresh
      : fresh + luck.outOf(buyers, x[REPEAT], m)
    const sales = Math.min(wanted, Math.floor(x[CAPACITY]))
    const kept = x[PRICE] * (1 - x[STORE_FEE]) - x[COST_PER_SALE]
    onMonth(m, sales, sales * kept - x[MONTHLY_BILLS] - x[AD_SPEND], wanted - sales, reach)
    customers = sales
    buyers += fresh
    growth *= 1 + x[GROWTH]
  }
}

// One voyage with no luck, at the most likely numbers. Good for reasoning, useless for odds.
// `having` swaps in other values, to ask what would happen if one number were different.
export function calmSea(ship, { moves = [], storm = null, having = {} } = {}) {
  const orders = readOrders(moves, storm)
  const x = Float64Array.from(NAMES, name => having[name] ?? ship.numbers[name].likely)
  for (const entry of orders.changes) change(x, entry, entry.likely)
  const log = { sales: [], profit: [], cash: [], turnedAway: [], reach: [], numbers: null, works: false }
  const start = x[CASH]
  let cash = start * (1 - orders.spend)
  live(ship, x, orders, stillness, entry => entry.likely, (m, sales, profit, turnedAway, reach) => {
    cash += profit
    log.sales.push(sales)
    log.profit.push(profit)
    log.cash.push(cash)
    log.turnedAway.push(turnedAway)
    log.reach.push(reach)
  })
  const lastProfit = log.profit.slice(-3).reduce((sum, n) => sum + n, 0) / 3
  log.numbers = Object.fromEntries(NAMES.map((name, i) => [name, x[i]]))
  log.works = log.cash.every(n => n >= 0) && (ship.goal.kind === 'total' ? cash - start : lastProfit) >= ship.goal.amount
  return log
}

// Thousands of voyages. `odds` is the share that never ran out of money and reached the goal.
//   outcome  profit in the last three months (or in total), as if the bills were always paid
//   sunkAt   the month the money ran out, or 0
//   draws    the numbers each voyage ended up with, if `keep` is set
//   bands    the cash most voyages have each month, if `paths` is set
export function sail(ship, { voyages = 2000, seed = 1, moves = [], storm = null, keep = false, paths = false } = {}) {
  const orders = readOrders(moves, storm)
  const luck = weather(seed)
  const { months, goal } = ship
  const guesses = NAMES.map(name => ship.numbers[name])
  const x = new Float64Array(NAMES.length)
  const outcome = new Float64Array(voyages)
  const success = new Uint8Array(voyages)
  const sunkAt = new Uint8Array(voyages)
  const draws = keep ? NAMES.map(() => new Float64Array(voyages)) : null
  const cashAt = paths ? Array.from({ length: months + 1 }, () => new Float64Array(voyages)) : null

  let voyage = 0
  let cash = 0
  let lastProfit = 0
  const size = entry => triangular(entry.low, entry.likely, entry.high, roll(seed, voyage, entry.slot))
  const onMonth = (m, sales, profit) => {
    cash += profit
    if (m > months - 3) lastProfit += profit
    if (cash < 0 && !sunkAt[voyage]) sunkAt[voyage] = m
    if (cashAt) cashAt[m][voyage] = sunkAt[voyage] ? 0 : cash
  }

  for (; voyage < voyages; voyage++) {
    luck.start(voyage)
    for (let i = 0; i < x.length; i++) {
      const { low, likely, high } = guesses[i]
      x[i] = low === high ? likely : triangular(low, likely, high, roll(seed, voyage, i))
    }
    for (const entry of orders.changes) change(x, entry, size(entry))
    const start = x[CASH]
    cash = start * (1 - orders.spend)
    lastProfit = 0
    if (cashAt) cashAt[0][voyage] = start
    live(ship, x, orders, luck, size, onMonth)
    outcome[voyage] = goal.kind === 'total' ? cash - start : lastProfit / 3
    success[voyage] = !sunkAt[voyage] && outcome[voyage] >= goal.amount ? 1 : 0
    if (draws) for (let i = 0; i < x.length; i++) draws[i][voyage] = x[i]
  }

  const share = list => list.reduce((sum, n) => sum + (n ? 1 : 0), 0) / voyages
  return {
    voyages,
    odds: share(success),
    sunk: share(sunkAt),
    outcome,
    success,
    sunkAt,
    draws: draws && Object.fromEntries(NAMES.map((name, i) => [name, draws[i]])),
    bands: cashAt && {
      low: cashAt.map(list => quantile(list, 0.1)),
      middle: cashAt.map(list => quantile(list, 0.5)),
      high: cashAt.map(list => quantile(list, 0.9)),
    },
  }
}

// The same ship after the moves, with each one working as well as we expect.
export function refit(ship, moves) {
  const { numbers: after } = calmSea(ship, { moves })
  const numbers = {}
  for (const name of NAMES) {
    const { low, likely, high, guessed } = ship.numbers[name]
    const factor = likely ? after[name] / likely : 1
    numbers[name] = Number.isFinite(factor) && factor !== 1
      ? { low: low * factor, likely: after[name], high: high * factor, guessed }
      : { low, likely: after[name], high: Math.max(high, after[name]), guessed }
  }
  return { ...ship, numbers }
}
