// The cash chart: what most futures look like, month by month, today and with the plan.

import { h, s } from './dom.js'
import { money } from '../src/words.js'

export function cashChart(report, startWith) {
  const { currency, months, cash } = report
  const both = report.plan.moves.length > 0
  const names = { before: 'Today', after: 'With the plan' }
  let showing = startWith
  let at = null

  const plot = h('div', { class: 'plot' })
  const tip = h('div', { class: 'tip', hidden: true })
  const figure = h('figure', { class: 'chart' },
    both && h('ul', { class: 'legend' }, ['before', 'after'].map(key => h('li', { class: key }, names[key]))),
    h('div', { class: 'stage' }, plot, tip),
    h('figcaption', {}, 'The line is the middle future. Eight in ten futures stay inside the shaded band. At zero, the money is gone.'),
    h('details', {}, h('summary', {}, 'See the numbers'), table()))

  function table() {
    const rows = Array.from({ length: months + 1 }, (_, m) => m).filter(m => m % 3 === 0)
    const keys = both ? ['before', 'after'] : ['before']
    return h('div', { class: 'scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Month'), keys.map(key => h('th', {}, names[key])))),
      h('tbody', {}, rows.map(m => h('tr', {}, h('th', { scope: 'row' }, String(m)), keys.map(key =>
        h('td', {}, money(currency, Math.round(cash[key].middle[m])), h('small', {}, ` ${money(currency, Math.round(cash[key].low[m]))} to ${money(currency, Math.round(cash[key].high[m]))}`))))))))
  }

  const shape = { left: 48, right: 8, top: 26, bottom: 26, height: 240 }
  let scale = null

  function draw() {
    const width = plot.clientWidth
    if (!width) return
    const most = Math.max(1, ...cash.before.high, ...(both ? cash.after.high : []))
    const step = niceStep(most / 5)
    const top = Math.ceil(most / step) * step
    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
    const x = m => shape.left + (m / months) * (width - shape.left - shape.right)
    const y = value => shape.top + (1 - value / top) * (shape.height - shape.top - shape.bottom)
    scale = { x, y, width }
    const line = list => list.map((value, m) => `${m ? 'L' : 'M'}${x(m).toFixed(1)} ${y(value).toFixed(1)}`).join('')
    const band = ({ low, high }) => `${line(high)}${[...low.keys()].reverse().map(m => `L${x(m).toFixed(1)} ${y(low[m]).toFixed(1)}`).join('')}Z`
    const other = showing === 'after' ? 'before' : 'after'

    plot.replaceChildren(s('svg', { width, height: shape.height, role: 'img', 'aria-label': `Cash over ${months} months. ${names[showing]}, the middle future ends at ${money(currency, Math.round(cash[showing].middle[months]))}.` },
      ticks.map(value => [
        s('path', { class: value ? 'grid' : 'grid zero', d: `M${shape.left} ${y(value)}H${width}` }),
        s('text', { class: 'tick', x: shape.left - 8, y: y(value) + 4, 'text-anchor': 'end' }, short(currency, value)),
      ]),
      [0, 6, 12, 18, 24, 30, 36].filter(m => m <= months).map(m =>
        s('text', { class: 'tick', x: x(m), y: shape.height - 6, 'text-anchor': m === 0 ? 'start' : m === months ? 'end' : 'middle' }, m === 0 ? 'Start' : `Month ${m}`.replace('Month ', width < 420 && m !== months ? '' : 'Month '))),
      s('path', { class: `band ${showing}`, d: band(cash[showing]) }),
      both && s('path', { class: `line ${other} quiet`, d: line(cash[other].middle) }),
      s('path', { class: `line ${showing}`, d: line(cash[showing].middle) }),
      s('circle', { class: `dot ${showing}`, cx: x(months), cy: y(cash[showing].middle[months]), r: 5 }),
      s('text', { class: 'end-value', x: x(months), y: y(cash[showing].middle[months]) - 12 }, money(currency, Math.round(cash[showing].middle[months]))),
      at !== null && [s('path', { class: 'cross', d: `M${x(at)} ${shape.top}V${shape.height - shape.bottom}` }), s('circle', { class: `dot ${showing}`, cx: x(at), cy: y(cash[showing].middle[at]), r: 5 })]))
  }

  function point(month) {
    at = month
    draw()
    tip.hidden = month === null
    if (month === null) return
    const { low, middle, high } = cash[showing]
    tip.replaceChildren(
      h('strong', {}, month ? `Month ${month}` : 'Start'),
      h('span', {}, `${names[showing]}: ${money(currency, Math.round(middle[month]))}`),
      h('span', {}, `Most futures: ${money(currency, Math.round(low[month]))} to ${money(currency, Math.round(high[month]))}`),
      both && h('span', {}, `${names[showing === 'after' ? 'before' : 'after']}: ${money(currency, Math.round(cash[showing === 'after' ? 'before' : 'after'].middle[month]))}`))
    const spot = scale.x(month)
    tip.style.left = `${Math.min(Math.max(0, spot - tip.offsetWidth / 2), scale.width - tip.offsetWidth)}px`
  }

  const nearest = event => {
    const { left } = plot.getBoundingClientRect()
    return Math.min(months, Math.max(0, Math.round(((event.clientX - left - shape.left) / (scale.width - shape.left - shape.right)) * months)))
  }
  plot.addEventListener('pointermove', event => point(nearest(event)))
  plot.addEventListener('pointerdown', event => point(nearest(event)))
  plot.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') point(null) })
  new ResizeObserver(() => { if (plot.clientWidth !== scale?.width) draw() }).observe(plot)

  return {
    figure,
    show(key) {
      showing = key
      point(null)
    },
  }
}

// The next round number up: 1, 2, 2.5 or 5 with any number of zeros.
function niceStep(value) {
  const size = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 2.5, 5, 10].map(step => step * size).find(step => step >= value)
}

const short = (currency, value) =>
  value >= 1e6 ? `${currency}${Number((value / 1e6).toFixed(1))}M` : value >= 1e4 ? `${currency}${Number((value / 1e3).toFixed(1))}K` : money(currency, value)
