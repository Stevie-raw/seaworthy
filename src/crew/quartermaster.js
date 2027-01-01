import { LIMITS } from '../rules.js'
import { money, percent, count } from '../words.js'

// Counts the stores: does each sale make money?
export const quartermaster = {
  name: 'Quartermaster',
  asks: 'Does each sale make money?',
  allGood: (ship, facts) => `You keep ${percent(facts.keptShare)} of every sale. That works.`,

  inspect(ship, facts) {
    const flaws = []
    const cash = amount => money(ship.currency, amount)
    const { kept, keptShare, price, costToWin, worth } = facts

    if (kept <= 0) {
      flaws.push({
        level: 'hole',
        id: 'margin',
        title: 'Every sale loses money',
        why: `The buyer pays ${cash(price)}. After fees and costs you are left with ${cash(kept)}. Selling more only makes it worse.`,
        fixes: ['raisePrice', 'cutCost', 'premiumTier'],
      })
    } else if (keptShare < LIMITS.thinShare) {
      flaws.push({
        level: 'leak',
        id: 'margin',
        title: `You keep only ${percent(keptShare)} of the price`,
        why: `Of every ${cash(price)}, fees and costs take ${cash(price - kept)}. One bad month eats the rest.`,
        fixes: ['raisePrice', 'cutCost', 'premiumTier'],
      })
    }

    if (costToWin > 0 && kept > 0) {
      if (costToWin >= worth) {
        flaws.push({
          level: 'hole',
          id: 'ads',
          title: Number.isFinite(costToWin)
            ? `You pay ${cash(costToWin)} to win a customer worth ${cash(worth)}`
            : 'You pay for ads that never turn into a sale',
          why: `A visitor from ads costs ${cash(facts.costPerClick)} and only ${percent(facts.conversion)} of them buy. Every sale from ads makes you poorer.`,
          fixes: ['stopAds', 'fixPage', 'keepCustomers', 'raisePrice'],
        })
      } else if (worth / costToWin < LIMITS.healthyReturn) {
        flaws.push({
          level: 'leak',
          id: 'ads',
          title: 'Ads barely pay for themselves',
          why: `A customer costs ${cash(costToWin)} to win and brings in ${cash(worth)}. A common rule of thumb wants ${LIMITS.healthyReturn} times the cost.`,
          fixes: ['fixPage', 'keepCustomers', 'raisePrice', 'stopAds'],
        })
      } else if (facts.monthly && costToWin / kept > LIMITS.slowPayback) {
        flaws.push({
          level: 'leak',
          id: 'ads',
          title: `Each customer takes ${count(costToWin / kept)} months to pay back their ads`,
          why: 'Until then, every new customer makes your bank balance smaller.',
          fixes: ['raisePrice', 'fixPage', 'stopAds'],
        })
      }
    }

    return { flaws, ideas: ['raisePrice', 'premiumTier', 'cutCost'] }
  },

  argue: {
    lowerPrice: (ship, facts) => ({
      says: `You keep ${money(ship.currency, facts.price * 0.8 * (1 - facts.storeFee) - facts.costPerSale)} a sale instead of ${money(ship.currency, facts.kept)}. You need a lot more buyers to make up for that.`,
      does: {},
    }),
    moreAds: () => ({ says: 'The cheap clicks go first. The next ones cost more.', does: { costPerClick: [1.05, 1.15, 1.4] } }),
    nicheDown: ship => ship.numbers.adSpend.likely > 0
      ? { says: 'You wave goodbye to about a third of your visitors, and ads for a small group cost more.', does: { costPerClick: [1, 1.2, 1.5] } }
      : { says: 'You wave goodbye to about a third of your visitors, and the market shrinks with them.', does: {} },
    freeChannel: (ship, facts) => ({
      says: 'It eats hours every week, and nothing happens for the first three months.',
      does: { monthlyBills: { plus: [0, 0.04, 0.12].map(size => size * facts.scale) } },
    }),
  },
}
