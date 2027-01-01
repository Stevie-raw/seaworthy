import { sail } from '../voyage.js'
import { odds, capital } from '../words.js'

// Not on your side: how would someone sink this?
export const pirate = {
  name: 'Pirate',
  asks: 'How would someone sink it?',
  allGood: (ship, facts) =>
    facts.now.odds < 0.05 ? 'I will not bother. This one sinks on its own.' : 'I tried everything and it still floats. Annoying.',

  inspect(ship, facts) {
    const flaws = []
    const before = facts.now.odds
    const attacks = raid(ship, { voyages: Math.min(facts.now.voyages, 2500), seed: facts.seed })
    const worst = attacks[0]
    const level = damageLevel(before, worst.loss)

    if (level) {
      flaws.push({
        level,
        id: 'attack',
        title: `If ${worst.if}, your odds fall from ${odds(before)} to ${odds(before - worst.loss)}`,
        why: `I tried ${attacks.length} ways to hurt you. This one worked best.`,
        fixes: worst.fixes,
      })
    }

    const { dependsOn } = ship
    if (dependsOn.length) {
      flaws.push({
        level: 'creak',
        id: 'leaning',
        title: dependsOn.length === 1 ? `Everything leans on ${dependsOn[0]}` : `You lean on ${dependsOn.length} things you do not control`,
        why: `${dependsOn.length === 1 ? 'If that' : `${capital(dependsOn.join(', '))}. If one of them`} goes wrong tomorrow, what is plan B?`,
        fixes: ['freeChannel'],
      })
    }
    if (!ship.edge) {
      flaws.push({
        level: 'creak',
        id: 'edge',
        title: 'You have not said what is hard to copy',
        why: 'If you cannot name it, I will copy it. Write one sentence about what only you can do.',
        fixes: ['nicheDown'],
      })
    }
    return { flaws, ideas: [], attacks }
  },

  argue: {},
}

// How bad is it to lose this much of your odds?
export function damageLevel(before, loss) {
  const share = before >= 0.05 ? loss / before : 0
  return share >= 0.6 ? 'hole' : share >= 0.3 ? 'leak' : share >= 0.1 ? 'creak' : null
}

// Every attack that makes sense against this ship.
export function attacksOn(ship) {
  const later = Math.ceil(ship.months / 3)
  const list = [
    { title: 'A rival charges 30% less', if: 'a rival charges 30% less', storm: { from: 3, does: { conversion: 0.65, churn: 1.2 } }, fixes: ['nicheDown', 'premiumTier'] },
    { title: `Someone copies it in month ${later}`, if: `someone copies it in month ${later}`, storm: { from: later, does: { conversion: 0.6 } }, fixes: ['nicheDown', 'keepCustomers'] },
    { title: 'You are out for two months', if: 'you are out for two months', storm: { quiet: [4, 5], does: {} }, fixes: ['keepCustomers', 'bringBack'] },
    { title: 'Every cost goes up by a quarter', if: 'every cost goes up by a quarter', storm: { from: 3, does: { costPerSale: 1.25, monthlyBills: 1.25 } }, fixes: ['trimBills', 'raisePrice'] },
  ]
  if (ship.numbers.adSpend.likely > 0) {
    list.push({ title: 'Ads get 60% more expensive', if: 'ads get 60% more expensive', storm: { from: 3, does: { costPerClick: 1.6 } }, fixes: ['freeChannel', 'stopAds'] })
  }
  if (ship.dependsOn.length) {
    const [name] = ship.dependsOn
    list.push({ title: `Trouble with ${name}`, if: `there is trouble with ${name}`, storm: { from: 4, does: { visitors: 0.5, costPerSale: 1.2 } }, fixes: ['freeChannel'] })
  }
  return list
}

// Tries every attack in the same weather and returns them worst first.
export function raid(ship, { moves = [], voyages = 2000, seed = 1 } = {}) {
  const calm = sail(ship, { voyages, seed, moves }).odds
  return attacksOn(ship)
    .map(attack => ({ ...attack, loss: Math.max(0, calm - sail(ship, { voyages, seed, moves, storm: attack.storm }).odds) }))
    .sort((a, b) => b.loss - a.loss)
}
