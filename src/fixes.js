import { FIELDS } from './fields.js'
import { money, percent } from './words.js'

// The locker: every fix the crew knows how to try.
//
// `does` holds only the good news. The bad news comes from the rest of the crew when they
// argue about it (see `argue` in src/crew/), and both halves go into the simulator.
//
//   by       who puts it on the table
//   how      what to actually do (one version per kind of business, if they differ)
//   does     how it changes the numbers: a multiplier, a [low, likely, high] multiplier, or
//            { plus: ... }. It can be a function when the effect depends on the business.
//   fits     whether it makes sense for this business
//   clashes  fixes it cannot share a plan with
//
// The sizes are judgement calls, like everything in rules.js. They follow one idea: the worse
// a number is today, the more room there is to improve it.

const always = () => true
const between = (low, high, n) => Math.min(high, Math.max(low, n))

// Maybe nothing, probably `gain`, and with luck three times that.
const upTo = gain => [1, 1 + gain, 1 + gain * 3]

const list = [
  {
    id: 'raisePrice', by: 'Quartermaster', title: 'Raise the price 20%',
    how: {
      once: 'Change it for two weeks and count your sales. If you earn more, keep it.',
      monthly: 'Charge new customers the new price. People who already pay keep the old one.',
    },
    does: { price: 1.2 }, fits: always, clashes: ['lowerPrice'],
  },
  {
    id: 'lowerPrice', by: 'Lookout', title: 'Cut the price 20%',
    how: 'Test it on one page or for one week before you change it everywhere.',
    does: (ship, facts) => ({ price: 0.8, conversion: upTo(between(0.05, 0.4, 0.15 * facts.priceRatio ** 2)) }),
    fits: always, clashes: ['raisePrice'],
  },
  {
    id: 'premiumTier', by: 'Quartermaster', title: 'Add a pricier version for your biggest fans',
    how: 'Offer one extra version at about double the price. Most people skip it, and the few who take it lift your average.',
    does: { price: [1, 1.12, 1.3] }, fits: always,
  },
  {
    id: 'cutCost', by: 'Quartermaster', title: 'Make each sale cheaper to deliver',
    how: 'Get three quotes, buy in bigger batches, and drop anything buyers never notice.',
    does: { costPerSale: [0.7, 0.85, 1] }, fits: ship => ship.numbers.costPerSale.likely > 0,
  },
  {
    id: 'trimBills', by: 'Purser', title: 'Cut the monthly bills by a quarter',
    how: 'Cancel everything you would not sign up for again today. Start with the biggest bill.',
    does: { monthlyBills: 0.75 }, fits: ship => ship.numbers.monthlyBills.likely > 0,
  },
  {
    id: 'saveFirst', by: 'Purser', title: 'Start with half as much money again',
    how: 'Keep saving before you launch, or sell a few early copies to fund the start.',
    does: { cash: 1.5 }, fits: ship => ship.numbers.cash.likely > 0,
  },
  {
    id: 'stopAds', by: 'Purser', title: 'Switch the ads off',
    how: 'Pause them for a month and watch what really happens to sales.',
    does: { adSpend: 0 }, fits: ship => ship.numbers.adSpend.likely > 0, clashes: ['moreAds'],
  },
  {
    id: 'moreAds', by: 'Lookout', title: 'Spend half as much again on ads',
    how: 'Raise the budget in small steps and stop when a new customer costs more than they bring in.',
    does: { adSpend: 1.5 }, fits: ship => ship.numbers.adSpend.likely > 0, clashes: ['stopAds'],
  },
  {
    id: 'fixPage', by: 'Lookout', title: 'Make the offer clearer',
    how: 'One promise, one picture, one button. Watch five people use the page and fix whatever confuses them.',
    does: (ship, facts) => ({ conversion: upTo(between(0.05, 0.35, 0.15 * (0.02 / facts.conversion) ** 0.5)) }), fits: always,
  },
  {
    id: 'freeChannel', by: 'Lookout', title: 'Build one free channel',
    how: 'Pick the one place your buyers already hang out. Show up there every week with something useful.',
    does: (ship, facts) => ({ visitors: upTo(between(0.06, 0.6, 0.25 * (1000 / facts.visitors) ** 0.35)), from: 4 }),
    fits: ship => ship.numbers.visitors.likely > 0,
  },
  {
    id: 'nicheDown', by: 'Lookout', title: 'Aim at one small group',
    how: 'Say exactly who it is for, in their words. Then say who it is not for.',
    does: (ship, facts) => {
      const gain = between(0.15, 0.9, 0.5 * (0.02 / facts.conversion) ** 0.4)
      return { conversion: [1 + gain / 4, 1 + gain, 1 + gain * 2.3], visitors: [0.5, 0.65, 0.85], market: 0.4 }
    },
    fits: always,
  },
  {
    id: 'keepCustomers', by: 'Bosun', title: 'Stop customers from leaving',
    how: 'Ask the last ten people who cancelled why. Fix the top reason before you build anything new.',
    does: (ship, facts) => {
      const cut = between(0.05, 0.25, facts.churn * 1.5)
      return { churn: [1 - cut * 2, 1 - cut, 1] }
    },
    fits: ship => ship.sells === 'monthly' && ship.numbers.churn.likely > 0,
  },
  {
    id: 'bringBack', by: 'Bosun', title: 'Give buyers a reason to come back',
    how: 'Collect email addresses from day one. Have something small and new to sell every few months.',
    does: { repeat: { plus: [0, 0.01, 0.03] } }, fits: ship => ship.sells === 'once',
  },
  {
    id: 'addCapacity', by: 'Bosun', title: 'Make room for half as many again',
    how: 'Get help with the one step that takes you the longest.',
    does: { capacity: 1.5 }, fits: ship => ship.numbers.capacity.likely < Infinity,
  },
]

export const FIXES = Object.fromEntries(list.map(fix => [fix.id, fix]))

export const advice = (fix, ship) => (typeof fix.how === 'string' ? fix.how : fix.how[ship.sells])

export const effect = (fix, ship, facts) => (typeof fix.does === 'function' ? fix.does(ship, facts) : fix.does)

// Work that has to be paid for every month, sized to the business.
export const upkeep = (facts, sizes) => ({ monthlyBills: { plus: sizes.map(size => size * facts.scale) } })

// Says what a fix was assumed to do, good and bad, so nobody has to take the odds on faith.
export function explain(does, ship) {
  const signed = share => (Math.round(share * 1000) === 0 ? '0%' : `${share > 0 ? '+' : ''}${percent(share)}`)
  const lines = []
  for (const changes of does) {
    const late = changes.from > 1 ? ` from month ${changes.from}` : ''
    for (const [key, change] of Object.entries(changes)) {
      if (key === 'from') continue
      if (key === 'spend') lines.push(`Costs ${percent(change)} of your starting money`)
      else if (key === 'delay') lines.push(`Starts ${change} months later`)
      else {
        const plus = typeof change === 'object' && !Array.isArray(change)
        const size = plus ? change.plus : change
        const [low, likely, high] = Array.isArray(size) ? size : [size, size, size]
        const say = plus
          ? n => `${n > 0 ? '+' : ''}${FIELDS[key].unit === 'money' ? money(ship.currency, n) : percent(n)}`
          : n => signed(n - 1)
        lines.push(`${FIELDS[key].label} ${say(likely)}${low === high ? '' : ` (${say(low)} to ${say(high)})`}${late}`)
      }
    }
  }
  return lines
}
