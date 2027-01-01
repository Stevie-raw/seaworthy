import { LIMITS } from '../rules.js'
import { money, percent, count, oneIn, capital } from '../words.js'

// Watches the horizon: will enough people buy this?
export const lookout = {
  name: 'Lookout',
  asks: 'Will enough people buy it?',
  allGood: () => 'Demand looks believable from up here.',

  inspect(ship, facts) {
    const flaws = []
    const cash = amount => money(ship.currency, amount)
    const { conversion } = ship.numbers

    if (ship.evidence === 'none') {
      flaws.push({
        level: 'leak',
        id: 'proof',
        title: 'Nobody has said yes yet',
        why: conversion.guessed
          ? `Your numbers for visitors and buyers are guesses, so I widened them. Anywhere from ${percent(conversion.low)} to ${percent(conversion.high)} of visitors might buy.`
          : 'Every number about demand here is still an opinion. One real sale is worth more than all of them.',
        fixes: ['fixPage', 'nicheDown'],
      })
    } else if (ship.evidence === 'talked') {
      flaws.push({
        level: 'creak',
        id: 'proof',
        title: 'People like it, but nobody has paid',
        why: 'Kind words are weak proof. A small test with real money will tell you more than another ten chats.',
        fixes: ['fixPage'],
      })
    }

    const { salesForGoal, salesExpected, kept } = facts
    const stretch = salesForGoal / Math.max(salesExpected, 1e-9)
    if (kept > 0 && stretch >= LIMITS.stretch) {
      const unit = facts.monthly ? 'customers' : 'sales a month'
      flaws.push({
        level: stretch >= LIMITS.fantasy ? 'hole' : 'leak',
        id: 'reach',
        title: `You need ${count(salesForGoal)} ${unit}, and this gets you about ${count(salesExpected)}`,
        why: `At ${cash(kept)} kept per ${facts.monthly ? 'customer' : 'sale'}, that is what it takes to pay ${cash(facts.outgoings)} of ${facts.adSpend > 0 ? 'bills and ads' : 'bills'} and still make ${cash(facts.goalPerMonth)} a month.`,
        fixes: ['freeChannel', 'fixPage', 'raisePrice', 'moreAds'],
      })
    }

    const buyersNeeded = facts.monthly ? salesForGoal : salesForGoal * ship.months
    const slice = buyersNeeded / facts.market
    if (kept > 0 && slice >= LIMITS.bigSlice) {
      flaws.push({
        level: slice >= LIMITS.hugeSlice ? 'hole' : 'leak',
        id: 'market',
        title: `You would need ${oneIn(slice)}${slice > 1 ? '' : ' of everyone'} who could ever buy`,
        why: `Your goal takes ${count(buyersNeeded)} buyers and the whole market is ${count(facts.market)} people. No business gets that share while it is small.`,
        fixes: ['raisePrice', 'premiumTier'],
      })
    }

    if (ship.rivals.length) {
      const cheapest = ship.rivals.reduce((a, b) => (b.price < a.price ? b : a))
      const usual = ship.rivals.reduce((sum, rival) => sum + rival.price, 0) / ship.rivals.length
      if (facts.price > cheapest.price * LIMITS.pricey) {
        flaws.push({
          level: 'leak',
          id: 'pricey',
          title: `${capital(cheapest.name)} costs ${cash(cheapest.price)} and you cost ${cash(facts.price)}`,
          why: 'Buyers will compare the two. They need to see in five seconds why yours is worth more.',
          fixes: ['fixPage', 'nicheDown', 'lowerPrice'],
        })
      } else if (facts.price < usual * LIMITS.cheap) {
        flaws.push({
          level: 'leak',
          id: 'cheap',
          title: `You charge ${cash(facts.price)} where others charge about ${cash(usual)}`,
          why: 'A very low price leaves money behind, and it can make people wonder what is wrong with it.',
          fixes: ['raisePrice', 'premiumTier'],
        })
      }
    }

    if (facts.growth <= LIMITS.fading) {
      flaws.push({
        level: 'leak',
        id: 'fading',
        title: `Your visitors fade by ${percent(-facts.growth)} a month`,
        why: `After a year only ${Math.round((1 + facts.growth) ** 12 * 100)} in 100 are left. A strong launch does not pay next year's bills.`,
        fixes: ['freeChannel', 'bringBack'],
      })
    }

    return { flaws, ideas: ['fixPage', 'freeChannel', 'nicheDown', 'lowerPrice'] }
  },

  argue: {
    raisePrice(ship, facts) {
      const rival = ship.rivals.find(r => r.price < facts.price * 1.2)
      const loss = Math.min(0.35, Math.max(0.03, 0.12 * facts.priceRatio ** 2))
      return {
        says: rival ? `Buyers can see that ${rival.name} costs less. Some will walk.` : 'Some buyers will walk away at the new price.',
        does: { conversion: [1 - loss * 2.5, 1 - loss, 1] },
      }
    },
    cutCost: () => ({ says: 'Buyers notice when corners get cut.', does: { conversion: [0.9, 0.97, 1] } }),
    saveFirst: () => ({ says: 'You launch three months later, and nobody waits for you.', does: { delay: 3 } }),
    stopAds: () => ({ says: 'Then everyone who came from ads is gone too.', does: {} }),
  },
}
