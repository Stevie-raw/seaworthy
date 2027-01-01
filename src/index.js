import { launch } from './ship.js'
import { measure } from './measure.js'
import { sail, refit } from './voyage.js'
import { quantile, margin } from './stats.js'
import { FIXES, effect, explain, advice } from './fixes.js'
import { lookout } from './crew/lookout.js'
import { quartermaster } from './crew/quartermaster.js'
import { purser } from './crew/purser.js'
import { bosun } from './crew/bosun.js'
import { pirate, raid, damageLevel } from './crew/pirate.js'
import { navigator, chartCourse, findDrivers, designTest } from './crew/navigator.js'
import { captain } from './crew/captain.js'
import { secondLook } from './brain.js'

export { launch, BusinessFileError } from './ship.js'
export { hireClaude } from './brain.js'

export const CREW = [lookout, quartermaster, purser, bosun, pirate, navigator, captain]
const INSPECTORS = CREW.filter(member => member.inspect)
const LEVELS = ['hole', 'leak', 'creak']

// Sends the crew aboard. Give it a business file, get back a report.
//
//   voyages  how many futures the final odds are based on
//   screen   how many futures each candidate plan is tried in first
//   seed     change it for different weather
//   brain    optional, see src/brain.js: lets the inspectors ask an AI for a second look
//   onLog    called with every line the crew says, as they say it
export async function inspect(file, { voyages = 10000, screen = 500, seed = 1, brain = null, onLog = () => {} } = {}) {
  const ship = launch(file)
  const finalSeed = seed + 2 // the odds that get reported come from weather no plan was picked in
  const facts = measure(ship, { voyages, seed: finalSeed })
  const log = []
  const say = (who, says) => {
    log.push({ who, says })
    onLog({ who, says })
  }

  // Round one. Everyone looks the ship over and writes down what they find.
  const flaws = []
  let attacksBefore = []
  const table = new Map()
  const suggest = id => {
    const fix = FIXES[id]
    if (fix?.fits(ship) && !table.has(id)) table.set(id, { ...fix, how: advice(fix, ship), does: [effect(fix, ship, facts)], catches: [] })
  }
  for (const member of INSPECTORS) {
    const seen = member.inspect(ship, facts)
    for (const flaw of seen.flaws) flaws.push({ by: member.name, ...flaw })
    attacksBefore = seen.attacks ?? attacksBefore
    const serious = seen.flaws.filter(flaw => flaw.level !== 'creak')
    if (serious.length) for (const flaw of serious.slice(0, 2)) say(member.name, `${flaw.title}.`)
    else say(member.name, seen.flaws.length ? `Only small things. ${seen.flaws[0].title}.` : member.allGood(ship, facts))
    seen.ideas.forEach(suggest)
  }
  for (const flaw of flaws) flaw.fixes.forEach(suggest)

  let ai = null
  if (brain) {
    try {
      const extra = await secondLook(brain, { ship, facts, flaws, crew: INSPECTORS })
      for (const flaw of extra.flaws) {
        flaws.push(flaw)
        say(flaw.by, `${flaw.title}.`)
      }
      for (const fix of extra.fixes) table.set(fix.id, fix)
      ai = { used: true, model: brain.model }
    } catch (error) {
      ai = { used: false, model: brain.model, problem: error.message }
    }
  }
  flaws.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))

  // Round two. Nothing is free: every fix gets its downside from someone else.
  const fixes = [...table.values()]
  for (const fix of fixes.filter(fix => !fix.ai)) {
    for (const member of INSPECTORS) {
      const objection = member.name !== fix.by && member.argue[fix.id]?.(ship, facts)
      if (!objection) continue
      fix.does.push(objection.does)
      fix.catches.push({ by: member.name, says: objection.says })
    }
  }
  const wanted = [...new Set(flaws.flatMap(flaw => flaw.fixes))].filter(id => table.has(id)).slice(0, 4)
  for (const fix of wanted.map(id => table.get(id))) {
    say(fix.by, `${fix.title}.`)
    if (fix.catches[0]) say(fix.catches[0].by, fix.catches[0].says)
  }

  // Round three. Every fix, and every mix of up to three, goes through the same storms.
  const lookAgain = (moves, count) => {
    const refitted = refit(ship, moves)
    const then = measure(refitted, { seed, voyages: count })
    return INSPECTORS.filter(member => member !== pirate).flatMap(member => member.inspect(refitted, then).flaws)
  }
  const holesLeft = moves => lookAgain(moves, 200).filter(flaw => flaw.level === 'hole').length
  const course = chartCourse(ship, fixes, { seed, screen, voyages: Math.min(voyages, 3000), holesLeft })
  say(navigator.name, `I sailed ${course.tried} plans through the same storms.`)

  // Round four. The Captain decides, on fresh weather.
  const before = facts.now
  const after = sail(ship, { voyages, seed: finalSeed, moves: course.moves, keep: true, paths: true })
  const typical = run => quantile(run.outcome, 0.5)
  const share = list => list.reduce((sum, n) => sum + n, 0) / list.length
  const sample = Math.min(voyages, 4000)
  const withAll = { odds: share(after.success.subarray(0, sample)), money: quantile(after.outcome.subarray(0, sample), 0.5) }
  const worth = move => {
    const without = sail(ship, { voyages: sample, seed: finalSeed, moves: course.moves.filter(other => other !== move) })
    return { gain: withAll.odds - without.odds, gainMoney: withAll.money - typical(without) }
  }
  const drivers = findDrivers(after)
  if (drivers.length) say(navigator.name, `Most of it comes down to one number: ${drivers[0].label.toLowerCase()}.`)

  const verdict = captain.decide({ after: after.odds, moves: course.moves })
  say(captain.name, `${verdict.word}. ${verdict.says}`)

  const attacksAfter = raid(ship, { voyages: Math.min(voyages, 2500), seed: finalSeed, moves: course.moves })
  const chosen = new Set(course.moves.map(move => move.id))
  const remaining = new Map(lookAgain(course.moves, 2000).map(flaw => [flaw.id, flaw.level]))
  remaining.set('attack', damageLevel(after.odds, attacksAfter[0].loss))
  const outcomeOf = ({ id, level, ai }) => {
    if (ai) return chosen.has(id) ? 'smaller' : 'open' // no arithmetic can close an opinion
    if (id === 'leaning' || id === 'edge') return 'open' // and no plan here can either
    const left = remaining.get(id)
    return !left ? 'closed' : LEVELS.indexOf(left) > LEVELS.indexOf(level) ? 'smaller' : 'open'
  }

  return {
    name: ship.name,
    what: ship.what,
    currency: ship.currency,
    months: ship.months,
    goal: ship.goal,
    voyages,
    ...(ai && { ai }),
    verdict,
    odds: { before: before.odds, after: after.odds, margin: margin(after.odds, voyages) },
    sunk: { before: before.sunk, after: after.sunk },
    typical: { before: typical(before), after: typical(after) },
    flaws: flaws.map(flaw => ({ ...flaw, fixes: flaw.fixes.filter(id => table.has(id)), after: outcomeOf(flaw) })),
    plan: {
      moves: course.moves
        .map(move => ({ id: move.id, title: move.title, how: move.how, by: move.by, ...(move.ai && { ai: true }), catches: move.catches, assumes: explain(move.does, ship), ...worth(move) }))
        .sort((a, b) => b.gain - a.gain || b.gainMoney - a.gainMoney),
      tried: course.tried,
      thrownOut: course.useless.filter(fix => !chosen.has(fix.id)),
    },
    drivers,
    test: designTest(ship, after, drivers, course.moves),
    // The odds that are left after each attack.
    attacks: attacksBefore.map(({ title, loss }) => ({
      title,
      left: { before: Math.max(0, before.odds - loss), after: Math.max(0, after.odds - attacksAfter.find(other => other.title === title).loss) },
    })),
    cash: { before: before.bands, after: after.bands },
    log,
  }
}
