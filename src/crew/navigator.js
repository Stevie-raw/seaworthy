import { sail, calmSea } from '../voyage.js'
import { FIELDS, NAMES } from '../fields.js'
import { quantile, rankLink, bestLine, countTest, stopRule } from '../stats.js'
import { SAFE, WORTH_IT, MOST_MOVES, OPEN_HOLE, LONGEST_TEST } from '../rules.js'
import { money, percent, count } from '../words.js'

// Does the maths: which plan has the best odds, and what could still go wrong?
export const navigator = { name: 'Navigator', asks: 'Which plan has the best odds?' }

const clash = (a, b) => a.clashes?.includes(b.id) || b.clashes?.includes(a.id)

// One number per plan. Odds come first, and the typical profit only breaks ties,
// until the plan is safe. From there on, profit is what counts.
function rate(run, goal) {
  const typical = quantile(run.outcome, 0.5)
  const reach = typical / goal.amount
  const profit = Math.sign(reach) * Math.log2(1 + Math.abs(reach))
  return { odds: run.odds, typical, score: Math.min(run.odds, SAFE) + (run.odds >= SAFE ? 0.1 : 0.01) * profit }
}

// Tries every fix alone, then every pair, then builds the best pairs up to full plans.
// Everything sails through the same storms, so a plan wins because it is better, not luckier.
export function chartCourse(ship, fixes, { seed, screen, voyages, holesLeft = () => 0 }) {
  const trial = (moves, count, weather) => ({ moves, ...rate(sail(ship, { voyages: count, seed: weather, moves }), ship.goal) })
  const best = (plans, keep) => plans.sort((a, b) => b.score - a.score).slice(0, keep)
  const extend = plans => {
    const seen = new Set()
    const longer = []
    for (const { moves } of plans) {
      for (const fix of fixes) {
        if (moves.some(move => move.id === fix.id || clash(move, fix))) continue
        const next = [...moves, fix].sort((a, b) => fixes.indexOf(a) - fixes.indexOf(b))
        const key = next.map(move => move.id).join()
        if (!seen.has(key)) longer.push(next)
        seen.add(key)
      }
    }
    return longer.map(moves => trial(moves, screen, seed))
  }

  const nothing = trial([], screen, seed)
  const alone = extend([nothing])
  const rounds = [[nothing], alone]
  while (rounds.length <= MOST_MOVES) {
    const keep = rounds.length === 2 ? Infinity : 12 // try every pair, but only build on the dozen best
    rounds.push(extend(best([...rounds.at(-1)], keep)))
  }
  const tried = rounds.flat().length - 1

  // The winners of a big contest are partly just lucky. Sail the finalists again in weather
  // nobody has seen, and let only that result count.
  const finals = rounds
    .map(plans => best(plans, 6).map(({ moves }) => {
      const plan = trial(moves, voyages, seed + 1)
      return { ...plan, score: plan.score - OPEN_HOLE * holesLeft(moves) }
    }))
    .map(plans => best(plans, 1)[0])
    .filter(Boolean)
  let winner = finals[0]
  for (const plan of finals) {
    if (plan.score - winner.score >= WORTH_IT * (plan.moves.length - winner.moves.length)) winner = plan
  }

  return {
    moves: winner.odds < WORTH_IT ? [] : winner.moves, // a plan that still fails is not a plan
    tried,
    useless: alone
      .filter(plan => plan.odds - nothing.odds < 0.005 && plan.typical - nothing.typical < ship.goal.amount * 0.02)
      .map(({ moves }) => ({ id: moves[0].id, title: moves[0].title })),
  }
}

// Which guesses decide the outcome? Shares of the swing, biggest first.
export function findDrivers(run) {
  const links = NAMES.map(name => ({ name, label: FIELDS[name].label, link: rankLink(run.draws[name], run.outcome) ** 2 }))
  const total = links.reduce((sum, d) => sum + d.link, 0)
  return total > 0
    ? links.map(({ name, label, link }) => ({ name, label, share: link / total })).filter(d => d.share >= 0.005).sort((a, b) => b.share - a.share)
    : []
}

// The cheapest honest experiment: aimed at the guess that matters most, with a line to beat.
export function designTest(ship, run, drivers, moves) {
  for (const { name, label, share } of drivers) {
    if (!RECIPES[name] || share < 0.05) continue
    const target = splitFutures(run, name) ?? breakingPoint(ship, name, moves)
    if (!target) continue
    const { good, bad, ...rest } = target
    const plan = { name, label, ...rest, ...sizeTest(ship, name, { good, bad }, moves) }
    return {
      ...plan,
      lineText: show(ship, name, plan.line),
      ...(plan.planned !== undefined && { plannedText: show(ship, name, plan.planned) }),
      says: RECIPES[name](ship, plan),
    }
  }
  return null
}

// How many people to ask, and how long that takes with the traffic this business expects.
function sizeTest(ship, name, { good, bad }, moves) {
  if (name !== 'conversion' && name !== 'churn') return {}
  const calm = calmSea(ship, { moves })
  const perMonth = (name === 'conversion' ? calm.reach : calm.sales).filter(n => n > 0)
  const counted = countTest({ good, bad })
  const months = counted ? timeToCount(perMonth, counted.people) : Infinity
  if (months <= LONGEST_TEST || (name === 'churn' && months < Infinity)) return { ...counted, months }

  // Too many people for a business this size. Use what a test of a sensible length can tell.
  const people = Math.floor(perMonth.slice(0, LONGEST_TEST).reduce((sum, n) => sum + n, 0))
  const least = name === 'conversion' ? stopRule({ people, good }) : 0
  return least ? { people, least, months: LONGEST_TEST } : {}
}

function timeToCount(perMonth, total) {
  let counted = 0
  for (const [i, n] of perMonth.entries()) {
    if (counted + n >= total) return i + (total - counted) / n
    counted += n
  }
  return Infinity
}

function howLong(months) {
  const weeks = Math.round(months * 4.35)
  if (weeks < 1) return 'less than a week'
  if (weeks === 1) return 'about a week'
  return months < 2.5 ? `about ${weeks} weeks` : `about ${Math.round(months)} months`
}

// The line that best separates the futures that made it from the ones that did not.
function splitFutures(run, name) {
  const found = bestLine(run.draws[name], run.success)
  if (!found) return null
  const lowerWins = FIELDS[name].better === 'low'
  const [hit, missed] = lowerWins ? [found.below, found.above] : [found.above, found.below]
  if (hit - missed < 0.1) return null
  const middle = below => quantile(Array.from(run.draws[name]).filter(x => x < found.line === below), 0.5)
  return { line: found.line, hit, missed, good: middle(lowerWins), bad: middle(!lowerWins) }
}

// When nearly every future works out: how wrong could this number be before the goal slips away?
function breakingPoint(ship, name, moves) {
  const { likely } = ship.numbers[name]
  const at = factor => calmSea(ship, { moves, having: { [name]: likely * factor } })
  const far = FIELDS[name].better === 'low' ? 50 : 0.02
  if (!at(1).works || at(far).works) return null
  let [works, fails] = [1, far]
  for (let i = 0; i < 40; i++) {
    const middle = Math.sqrt(works * fails)
    if (at(middle).works) works = middle
    else fails = middle
  }
  const line = at(works).numbers[name]
  const planned = at(1).numbers[name]
  return { line, planned, good: planned, bad: line }
}

function show(ship, name, value) {
  const { unit } = FIELDS[name]
  return unit === 'money' ? money(ship.currency, value) : unit === 'percent' ? percent(value) : count(value)
}

const RECIPES = {
  conversion(ship, { people, pass, least, months, line }) {
    if (!people) return `Show the real offer, at the real price, to everyone you can reach. You need ${percent(line)} of them to buy.`
    const ask = `Show the real offer, at the real price, to ${count(people)} people.`
    const time = `At the traffic you expect, that takes ${howLong(months)}.`
    if (least) return `${ask} ${least === 1 ? 'If nobody buys' : `If fewer than ${count(least)} buy`}, stop. If more do, that is a good sign and not proof, so keep counting. ${time}`
    return `${ask} If ${count(pass)} or more buy, carry on. If fewer do, stop and run the crew again with the real number. ${time}`
  },
  churn: (ship, { people, pass, months, line }) => people
    ? `Each month, count your customers and how many cancel. When you have counted ${count(people)} customers in total, ${count(pass)} or fewer should have cancelled. If more did, fix that before you grow. At the sales you expect, that takes ${howLong(months)}.`
    : `Watch your customers for three months. You need ${percent(line)} or fewer to cancel each month.`,
  visitors: (ship, { line }) => `Spend four weeks getting visitors the way you plan to, without ads. You need ${count(line)} or more. If you get fewer, run the crew again with the real number.`,
  growth: (ship, { line }) => `Count your visitors for three months in a row. You need them to change by ${percent(line)} a month or better.`,
  repeat: (ship, { line }) => `Write to everyone who bought and offer them something new. You need ${percent(line)} of them to buy again each month.`,
  costPerClick: (ship, { line }) => `Buy 100 visitors with a small ad. You need to pay ${money(ship.currency, line)} or less for each one.`,
  costPerSale: (ship, { line }) => `Deliver ten and write down every cost. You need to stay at ${money(ship.currency, line)} or less each.`,
  monthlyBills: (ship, { line }) => `Get real prices for everything you pay each month. You need to stay at ${money(ship.currency, line)} or less.`,
}
