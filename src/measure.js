import { calmSea, sail } from './voyage.js'
import { quantile } from './stats.js'
import { LONGEST_STAY } from './rules.js'

const average = list => list.reduce((sum, n) => sum + n, 0) / list.length

// The facts every crew member works from, so nobody argues about the arithmetic.
export function measure(ship, { voyages = 2000, seed = 1 } = {}) {
  const calm = calmSea(ship)
  const now = sail(ship, { voyages, seed, paths: true })
  const n = calm.numbers
  const monthly = ship.sells === 'monthly'
  const perMonth = ship.goal.kind === 'perMonth'

  const kept = n.price * (1 - n.storeFee) - n.costPerSale
  const outgoings = n.monthlyBills + n.adSpend
  const goalPerMonth = perMonth ? ship.goal.amount : ship.goal.amount / ship.months
  const salesFor = amount => (kept > 0 ? amount / kept : Infinity)

  const stay = monthly ? Math.min(LONGEST_STAY, n.churn > 0 ? 1 / n.churn : Infinity) : 1
  const fresh = (n.visitors + (n.adSpend > 0 ? n.adSpend / n.costPerClick : 0)) * n.conversion
  const sunkMonths = Array.from(now.sunkAt).filter(Boolean)
  const { rivals } = ship
  const usual = rivals.length ? average(rivals.map(rival => rival.price)) : n.price

  return {
    ...n,
    monthly,
    now,
    seed,
    priceRatio: usual > 0 ? Math.min(3, n.price / usual) : 3, // 1 means you cost the same as your rivals
    kept, // money left from one sale after fees and costs
    keptShare: kept / n.price,
    outgoings, // bills and ads, due whether or not anyone buys
    goalPerMonth,
    stay, // months an average customer stays
    worth: kept * (monthly ? stay : 1 + n.repeat * 12), // what one customer brings in
    costToWin: n.adSpend > 0 ? (n.conversion > 0 ? n.costPerClick / n.conversion : Infinity) : 0,
    salesToCover: salesFor(outgoings),
    salesForGoal: salesFor(outgoings + goalPerMonth),
    salesExpected: average(perMonth ? calm.sales.slice(-3) : calm.sales),
    levelsOffAt: monthly && n.churn > 0 && n.growth <= 0.01 ? fresh / n.churn : null, // customers, once as many leave as arrive
    turnedAway: average(calm.turnedAway.slice(-3)),
    runway: outgoings > 0 ? n.cash / outgoings : Infinity, // months without a single sale
    sunkMonth: sunkMonths.length ? Math.round(quantile(sunkMonths, 0.5)) : null,
    scale: Math.max(n.monthlyBills, goalPerMonth * 0.25), // what counts as real money for a business this size
  }
}
