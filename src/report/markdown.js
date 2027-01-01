import { odds } from '../words.js'
import { goalText, typicalText, worthText, testReason, aiNote, AFTER, LEVEL_MEANS } from './sentences.js'

// Text from the business file must not turn into markup, and "+$5 (+$1 to +$9)" must not
// turn into maths, which is what GitHub makes of a dollar sign stuck to another character.
const safe = text => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/[\\`*_[\]|~]/g, '\\$&')
  .replace(/(\S)\$/g, '$1&#36;')

const MARK = { hole: '🔴', leak: '🟠', creak: '🔵' }

export function markdownReport(report) {
  const out = []
  const add = (...lines) => out.push(...lines, '')

  add(`## ${safe(report.name)}: ${report.verdict.word.toLowerCase()}`)
  if (report.what) add(`*${safe(report.what)}*`)
  add(safe(report.verdict.says))
  add(
    `| Odds of ${safe(goalText(report))} | |`,
    '| --- | --- |',
    `| Today | **${odds(report.odds.before)}** |`,
    `| With the plan | **${odds(report.odds.after)}** |`,
    `| Chance the money runs out, with the plan | ${odds(report.sunk.after)} |`,
  )
  add(safe(typicalText(report)))
  if (aiNote(report)) add(`> ${safe(aiNote(report))}`)

  add('### What is wrong with it')
  add(
    '| | Flaw | Found by | After the plan |',
    '| --- | --- | --- | --- |',
    ...report.flaws.map(flaw =>
      `| ${MARK[flaw.level]} ${flaw.level} | **${safe(flaw.title)}**<br>${safe(flaw.why)} | ${flaw.by}${flaw.ai ? ' (AI opinion)' : ''} | ${AFTER[flaw.after]} |`),
  )
  add(`<sub>${Object.entries(LEVEL_MEANS).map(([level, means]) => `${MARK[level]} ${level}: ${means}`).join(' &nbsp; ')}</sub>`)

  add('### The plan')
  if (!report.plan.moves.length) add(`Nothing we tried, out of ${report.plan.tried} plans, makes a real difference.`)
  report.plan.moves.forEach((move, i) => {
    add(
      `${i + 1}. **${safe(move.title)}** (${safe(worthText(report, move))})`,
      `   - ${safe(move.how)}`,
      ...move.catches.map(({ by, says }) => `   - The catch, says the ${by}: ${safe(says)}`),
      `   - Assumed: ${safe(move.assumes.join('. '))}.`,
    )
  })
  if (report.plan.thrownOut.length) add(`Tried and thrown out: ${safe(report.plan.thrownOut.map(fix => fix.title.toLowerCase()).join(', '))}.`)

  if (report.test) add('### Do this first', '', safe(report.test.says), '', safe(testReason(report.test)))

  if (report.drivers.length) {
    add('### What decides it')
    add('| Number | Share of the swing |', '| --- | --- |', ...report.drivers.slice(0, 5).map(({ label, share }) => `| ${label} | ${Math.round(share * 100)}% |`))
  }

  add('### What the Pirate tried')
  add('| Your odds if it happens | Today | With the plan |', '| --- | --- | --- |', ...report.attacks.map(({ title, left }) => `| ${safe(title)} | ${odds(left.before)} | ${odds(left.after)} |`))

  return out.join('\n').trimEnd() + '\n'
}
