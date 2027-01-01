// Turns a report into the page under the waterline.

import { h, s, flag } from './dom.js'
import { cashChart } from './chart.js'
import { odds, capital } from '../src/words.js'
import { typicalText, worthText, testReason, AFTER, LEVEL_MEANS } from '../src/report/sentences.js'
import { markdownReport } from '../src/report/markdown.js'

const MARKS = {
  hole: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1z',
  leak: 'M8 1S2.500 7.200 2.500 10.200a5.500 5.500 0 0 0 11 0C13.500 7.200 8 1 8 1z',
  creak: 'M9.500 0 2.500 9h4L5.500 16l8-9.500h-4.500z',
}

export function buildReport(holder, report, { business, log, showing }) {
  const chart = cashChart(report, showing)
  const section = (title, ...children) => h('section', {}, h('h2', {}, title), children)

  holder.replaceChildren(
    h('div', { class: 'deck' },
      h('section', { class: 'verdict' },
        h('h2', {}, report.verdict.word),
        h('p', {}, report.verdict.says),
        h('p', {}, typicalText(report))),
      report.test && h('section', { class: 'first' },
        h('h2', {}, 'Do this first'),
        h('p', { class: 'order' }, report.test.says),
        h('p', {}, testReason(report.test)))),

    h('article', { class: 'paper' },
      section('The plan', plan(report)),
      section('What is wrong with it', h('ul', { class: 'flaws' }, report.flaws.map(flaw))),
      section('Your money, month by month', chart.figure),
      report.drivers.length > 0 && section('What decides it',
        h('p', {}, 'How much of the swing between a good and a bad future comes from each number.'),
        drivers(report.drivers.slice(0, 5))),
      section('What the Pirate tried', attacks(report)),
      section('Take it with you', h('div', { class: 'take' },
        copier('Copy the business file', () => `${JSON.stringify(business, null, 2)}\n`),
        copier('Copy the report', () => markdownReport(report))),
      h('p', {}, 'The business file also works with the command line tool and the GitHub Action, so your repo can check the business every time the numbers change. ', h('a', { href: 'https://github.com/Stevie-raw/seaworthy#readme' }, 'See how'), '.')),
      h('details', { class: 'log' }, h('summary', {}, 'Everything the crew said'), h('ol', { class: 'lines' }, log.map(talkLine)))),
  )
  return { show: chart.show }
}

export const talkLine = ({ who, says }) => h('li', {}, flag(who), h('p', {}, h('strong', {}, who), ` ${says}`))

function plan(report) {
  const { moves, tried, thrownOut } = report.plan
  return [
    moves.length
      ? h('ol', { class: 'moves' }, moves.map(move => h('li', {},
        h('h3', {}, move.title),
        h('p', {}, move.how),
        h('p', { class: 'worth' }, `${capital(worthText(report, move))}.`),
        move.catches.map(({ by, says }) => h('p', { class: 'catch' }, flag(by), h('span', {}, `The catch, says the ${by}: ${says}`))),
        h('details', {}, h('summary', {}, 'What we assumed'), h('ul', {}, move.assumes.map(line => h('li', {}, line)))))))
      : h('p', {}, `Nothing we tried, out of ${tried} plans, makes a real difference.`),
    thrownOut.length > 0 && h('p', { class: 'aside' }, `Tried and thrown out: ${thrownOut.map(fix => fix.title.toLowerCase()).join(', ')}.`),
  ]
}

const flaw = ({ level, title, why, by, after }) => h('li', { class: level },
  s('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true' }, s('path', { d: MARKS[level] })),
  h('div', {},
    h('p', { class: 'level' }, capital(level), h('span', {}, `, ${LEVEL_MEANS[level]}`)),
    h('h3', {}, title),
    h('p', {}, why),
    h('p', { class: 'by' }, flag(by), h('span', {}, `Found by the ${by}, ${AFTER[after]}`))))

function drivers(list) {
  const most = list[0].share
  return h('ul', { class: 'drivers' }, list.map(({ label, share }) => h('li', {},
    h('span', { class: 'what' }, label),
    h('span', { class: 'bar' }, h('i', { style: `width:${(share / most) * 86}%` }), h('b', {}, `${Math.round(share * 100)}%`)))))
}

const attacks = report => {
  const both = report.plan.moves.length > 0
  return h('table', { class: 'attacks' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Your odds if it happens'), h('th', {}, 'Today'), both && h('th', {}, 'With the plan'))),
    h('tbody', {}, report.attacks.map(({ title, left }) => h('tr', {}, h('th', { scope: 'row' }, title), h('td', {}, odds(left.before)), both && h('td', {}, odds(left.after))))))
}

function copier(label, text) {
  const button = h('button', {
    type: 'button',
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(text())
        button.textContent = 'Copied'
      } catch {
        button.textContent = 'Your browser did not allow copying'
      }
      setTimeout(() => { button.textContent = label }, 2000)
    },
  }, label)
  return button
}
