import { LIMITS } from '../rules.js'
import { upkeep } from '../fixes.js'
import { money, count, inTen, capital } from '../words.js'

// Guards the cash: will the money last?
export const purser = {
  name: 'Purser',
  asks: 'Will the money last?',
  allGood: () => 'The money lasts. No alarms from me.',

  inspect(ship, facts) {
    const flaws = []
    const cash = amount => money(ship.currency, amount)
    const { sunk } = facts.now
    const months = count(facts.runway)
    const fixes = ['trimBills', 'saveFirst', 'stopAds']

    if (sunk >= LIMITS.sinkWarning) {
      flaws.push({
        level: sunk >= LIMITS.sinkAlarm ? 'hole' : 'leak',
        id: 'cash',
        title: `${capital(inTen(sunk))} futures run out of money`,
        why: `It usually happens around month ${facts.sunkMonth}. You start with ${cash(facts.cash)} and pay ${cash(facts.outgoings)} a month before the first sale.`,
        fixes,
      })
    } else if (facts.runway < LIMITS.shortRunway) {
      flaws.push({
        level: 'creak',
        id: 'cash',
        title: facts.runway < 1 ? 'Your money does not cover one month of bills' : `With no sales, your money lasts ${months} ${months === '1' ? 'month' : 'months'}`,
        why: `You start with ${cash(facts.cash)} and pay ${cash(facts.outgoings)} a month. A slow start would hurt.`,
        fixes,
      })
    }

    return { flaws, ideas: sunk > 0.05 ? fixes : ['trimBills', 'stopAds'] }
  },

  argue: {
    premiumTier: (ship, facts) => ({ says: 'Somebody has to make it and support it.', does: upkeep(facts, [0.02, 0.08, 0.2]) }),
    fixPage: () => ({ says: 'Good pictures and testing cost money. Set aside 5% of your cash.', does: { spend: 0.05 } }),
    keepCustomers: (ship, facts) => ({ says: 'Looking after people properly costs money every month.', does: upkeep(facts, [0.02, 0.08, 0.2]) }),
    bringBack: (ship, facts) => ({ says: 'New things cost money to make, whether they sell or not.', does: upkeep(facts, [0.05, 0.15, 0.4]) }),
    addCapacity: (ship, facts) => ({ says: 'Help has to be paid in quiet months too.', does: upkeep(facts, [0.15, 0.3, 0.6]) }),
  },
}
