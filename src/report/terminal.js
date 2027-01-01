import { odds, capital } from '../words.js'
import { goalText, typicalText, worthText, testReason, aiNote, AFTER, LEVEL_MEANS } from './sentences.js'

const WIDTH = 78
const CODES = { bold: 1, dim: 2, red: 31, green: 32, yellow: 33, blue: 36 }
const TINT = { hole: 'red', leak: 'yellow', creak: 'blue' }

export function terminalReport(report, { colour = false } = {}) {
  const paint = (text, ...styles) => (colour ? `${styles.map(style => `\u001b[${CODES[style]}m`).join('')}${text}\u001b[0m` : text)
  const lines = []
  const gap = () => lines.push('')
  const heading = text => {
    gap()
    lines.push(`  ${paint(text.toUpperCase(), 'bold')}`)
  }
  const write = (text, { indent = 2, hang = indent, styles = [] } = {}) =>
    wrap(text, WIDTH - Math.max(indent, hang)).forEach((line, i) => lines.push(' '.repeat(i ? hang : indent) + (styles.length ? paint(line, ...styles) : line)))

  gap()
  write(report.name.toUpperCase(), { styles: ['bold'] })
  if (report.what) write(report.what, { styles: ['dim'] })
  gap()
  write(`Odds of ${goalText(report)}`)
  for (const [label, share] of [['Today', report.odds.before], ['With the plan', report.odds.after]]) {
    lines.push(`  ${label.padEnd(14)}${bar(share, 40)}  ${paint(odds(share), 'bold')}`)
  }
  gap()
  write(`${report.verdict.word}. ${report.verdict.says}`, { styles: ['bold'] })
  write(typicalText(report))
  if (aiNote(report)) write(aiNote(report), { styles: ['dim'] })

  heading('What is wrong with it')
  for (const level of ['hole', 'leak', 'creak']) {
    for (const flaw of report.flaws.filter(flaw => flaw.level === level)) {
      gap()
      lines.push(`  ${paint(level, TINT[level], 'bold')} ${paint(`(${LEVEL_MEANS[level]}), ${flaw.by}${flaw.ai ? ', AI opinion' : ''}, ${AFTER[flaw.after]}`, 'dim')}`)
      write(flaw.title, { styles: ['bold'] })
      write(flaw.why)
    }
  }

  heading('The plan')
  if (!report.plan.moves.length) {
    gap()
    write(`Nothing we tried, out of ${report.plan.tried} plans, makes a real difference.`)
  }
  report.plan.moves.forEach((move, i) => {
    gap()
    write(`${i + 1}. ${move.title}`, { hang: 5, styles: ['bold'] })
    write(`${capital(worthText(report, move))}.`, { indent: 5, styles: ['green'] })
    write(move.how, { indent: 5 })
    for (const { by, says } of move.catches) write(`The catch, says the ${by}: ${says}`, { indent: 5 })
    write(`Assumed: ${move.assumes.join('. ')}.`, { indent: 5, styles: ['dim'] })
  })
  if (report.plan.thrownOut.length) {
    gap()
    write(`Tried and thrown out: ${report.plan.thrownOut.map(fix => fix.title.toLowerCase()).join(', ')}.`, { styles: ['dim'] })
  }

  if (report.test) {
    heading('Do this first')
    gap()
    write(report.test.says)
    write(testReason(report.test), { styles: ['dim'] })
  }

  if (report.drivers.length) {
    heading('What decides it')
    gap()
    for (const { label, share } of report.drivers.slice(0, 5)) lines.push(`  ${label.padEnd(28)}${bar(share, 30)}  ${Math.round(share * 100)}%`)
  }

  heading('What the Pirate tried')
  gap()
  lines.push(paint(`  ${'Your odds if it happens'.padEnd(44)}${'today'.padEnd(14)}with the plan`, 'dim'))
  for (const { title, left } of report.attacks) {
    const [first, ...rest] = wrap(title, 42)
    lines.push(`  ${first.padEnd(44)}${odds(left.before).padEnd(14)}${odds(left.after)}`)
    for (const line of rest) lines.push(`  ${line}`)
  }

  gap()
  return lines.join('\n')
}

const bar = (share, width) => {
  const full = Math.round(Math.min(1, share) * width)
  return '█'.repeat(full) + '░'.repeat(width - full)
}

function wrap(text, width) {
  const lines = ['']
  for (const word of text.split(' ')) {
    for (const piece of word.match(new RegExp(`.{1,${width}}`, 'gu')) ?? ['']) {
      const line = lines.at(-1)
      if (line && line.length + 1 + piece.length > width) lines.push(piece)
      else lines[lines.length - 1] = line ? `${line} ${piece}` : piece
    }
  }
  return lines
}
