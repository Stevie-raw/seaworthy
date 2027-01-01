import { LIMITS } from '../rules.js'
import { money, percent, count } from '../words.js'

// Keeps the ship running: does it hold together day to day?
export const bosun = {
  name: 'Bosun',
  asks: 'Does it hold together day to day?',
  allGood: () => 'Nothing is leaking below deck.',

  inspect(ship, facts) {
    const flaws = []
    const cash = amount => money(ship.currency, amount)
    const { kept, churn, stay, levelsOffAt, salesToCover, capacity } = facts

    if (kept > 0 && levelsOffAt !== null && levelsOffAt < salesToCover) {
      flaws.push({
        level: 'hole',
        id: 'leaving',
        title: 'The bucket leaks as fast as you fill it',
        why: `You win about ${count(levelsOffAt * churn)} customers a month and ${percent(churn)} leave. That levels off near ${count(levelsOffAt)} customers. You need ${count(salesToCover)} just to cover your costs.`,
        fixes: ['keepCustomers', 'raisePrice', 'freeChannel', 'trimBills'],
      })
    } else if (facts.monthly && stay < LIMITS.shortStay) {
      flaws.push({
        level: 'leak',
        id: 'leaving',
        title: `The average customer leaves after ${count(stay)} ${count(stay) === '1' ? 'month' : 'months'}`,
        why: 'You keep paying to replace people you already won once. Keeping them is usually cheaper than finding new ones.',
        fixes: ['keepCustomers'],
      })
    }

    if (capacity < Infinity && kept > 0) {
      const fullMonth = Math.floor(capacity) * kept - facts.outgoings
      if (fullMonth < facts.goalPerMonth) {
        flaws.push({
          level: 'hole',
          id: 'full',
          title: 'Even fully booked, you miss your goal',
          why: `At your limit of ${count(capacity)} ${facts.monthly ? 'customers' : 'sales a month'}, ${fullMonth < 0 ? `you lose ${cash(-fullMonth)}` : `you make ${cash(fullMonth)}`} a month. Your goal needs ${cash(facts.goalPerMonth)}. More buyers cannot fix that.`,
          fixes: ['raisePrice', 'addCapacity', 'premiumTier', 'cutCost'],
        })
      } else if (facts.turnedAway >= 1) {
        flaws.push({
          level: 'leak',
          id: 'full',
          title: `You turn away about ${count(facts.turnedAway)} buyers a month`,
          why: `More people want this than you can handle. When you are full, the price is too low or the team is too small.`,
          fixes: ['raisePrice', 'addCapacity'],
        })
      }
    }

    return { flaws, ideas: ['keepCustomers', 'bringBack', 'addCapacity'] }
  },

  argue: {
    raisePrice: ship => ship.sells === 'monthly' ? { says: 'A few customers will cancel over it.', does: { churn: [1, 1.04, 1.15] } } : null,
    trimBills: () => ({ says: 'Fewer tools and less help means fewer people hear about you.', does: { visitors: [0.85, 0.95, 1] } }),
  },
}
