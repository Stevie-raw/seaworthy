// Sentences that every kind of report shares, so they all say the same thing.

import { FIELDS } from '../fields.js'
import { money, roughly, odds } from '../words.js'

export const goalText = ({ goal, currency, months }) =>
  goal.kind === 'total'
    ? `making ${money(currency, goal.amount)} in ${months} months`
    : `making ${money(currency, goal.amount)} a month by month ${months}`

const perMonth = report => (report.goal.kind === 'total' ? '' : ' a month')

export const typicalText = report =>
  report.plan.moves.length
    ? `The typical result goes from ${roughly(report.currency, report.typical.before)}${perMonth(report)} to ${roughly(report.currency, report.typical.after)}${perMonth(report)}.`
    : `The typical result is ${roughly(report.currency, report.typical.before)}${perMonth(report)}.`

// Measured by taking the move out again, so the numbers of several moves overlap and do not add up.
export function worthText(report, { gain, gainMoney }) {
  const points = Math.round(gain * 100)
  const parts = []
  if (points >= 1) parts.push(`${points} ${points === 1 ? 'point' : 'points'} of odds`)
  if (gainMoney >= report.goal.amount * 0.005) parts.push(`${roughly(report.currency, gainMoney)}${perMonth(report)}`)
  return `skip it and you lose ${parts.join(' and ') || 'very little'}`
}

export function testReason({ name, lineText, plannedText, hit, missed }) {
  const lowerWins = FIELDS[name].better === 'low'
  if (hit === undefined) return `Your plan says ${plannedText}. It still works ${lowerWins ? 'up to' : 'down to'} ${lineText}.`
  return `In futures where this number was ${lowerWins ? 'under' : 'over'} ${lineText}, ${odds(hit)} reached the goal. In the others, ${odds(missed)} did.`
}

export const AFTER = { closed: 'closed by the plan', smaller: 'smaller after the plan', open: 'still open' }

export const LEVEL_MEANS = { hole: 'sinks you', leak: 'costs you', creak: 'keep an eye on it' }

export const aiNote = ({ ai }) =>
  !ai ? '' : ai.used ? `Includes a second look by ${ai.model}. Those flaws are its opinion.` : `The AI crew did not answer, so this is the built-in crew only. ${ai.problem}`
