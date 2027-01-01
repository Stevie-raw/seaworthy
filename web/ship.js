// The ship is the gauge. The hull is marked from 0 at the deck to 100 at the keel, so the number
// at the waterline is the odds: a doomed business sits with its deck awash, a safe one rides high.

import { s } from './dom.js'

const WATER = 214 // where the sea meets the hull, in drawing units
const HULL = 120
const mark = share => 6 + share * (HULL - 12)
const FLAGS = ['Lookout', 'Quartermaster', 'Purser', 'Bosun', 'Pirate', 'Navigator', 'Captain']

export function drawShip(holder) {
  const shape = 'M14 2Q180 11 346-12L306 110Q302 120 291 120H46Q34 120 31 109Z'
  const line = t => [84 + 222 * t, (1 - t) ** 2 * -92 + 2 * (1 - t) * t * -60 + t ** 2 * -68]

  const name = s('text', { class: 'hull-name', x: 52, y: 40 })
  const flags = Object.fromEntries(FLAGS.map((who, i) => {
    const [x, y] = line(0.13 + i * 0.13)
    return [who, s('image', { class: 'hoist', href: `web/flags/${who.toLowerCase()}.svg`, x: x - 12, y: y + 1, width: 24, height: 18 })]
  }))

  const marks = Array.from({ length: 9 }, (_, i) => (i + 1) / 10).map(share => {
    const y = mark(share)
    return [
      s('path', { class: 'mark', d: `M${262} ${y}h${share * 10 % 2 ? 5 : 9}` }),
      Math.round(share * 10) % 2 === 0 && s('text', { class: 'mark-number', x: 283, y: y + 3.6 }, String(Math.round(share * 100))),
    ]
  })

  const ship = s('g', { class: 'vessel' },
    s('path', { class: 'rope', d: 'M84-92Q195-60 306-68M84-92L40-34' }),
    s('path', { class: 'mast', d: 'M84-52V-94M306-8V-70' }),
    s('path', { class: 'funnel', d: 'M44-74h18v40H44z' }),
    s('path', { class: 'funnel-band', d: 'M44-64h18v9H44z' }),
    s('path', { class: 'house', d: 'M36-36H118V8L36 5zM62-54h44v18H62z' }),
    s('path', { class: 'windows', d: 'M67-49h7v7h-7zM79-49h7v7h-7zM91-49h7v7h-7zM46-26h6v6h-6zM60-26h6v6h-6zM74-26h6v6h-6zM88-26h6v6h-6zM102-26h6v6h-6z' }),
    s('clipPath', { id: 'hull-shape' }, s('path', { d: shape })),
    s('g', { 'clip-path': 'url(#hull-shape)' },
      s('rect', { class: 'topsides', x: 0, y: -14, width: 360, height: 76 }),
      s('rect', { class: 'boot', x: 0, y: 58, width: 360, height: 5 }),
      s('rect', { class: 'bottom', x: 0, y: 63, width: 360, height: 60 }),
    ),
    marks, name, Object.values(flags),
  )
  holder.append(s('svg', { viewBox: '0 0 360 284', role: 'img', 'aria-label': 'A ship. The higher it floats, the better the odds.' }, ship))

  return {
    // How high it floats: 0 is deck awash, 1 is riding high.
    float(share) {
      ship.style.transform = `translateY(${WATER - mark(share)}px)`
    },
    paint(text) {
      name.textContent = text.length > 22 ? `${text.slice(0, 21)}…` : text
      name.style.fontSize = ''
      const width = name.getComputedTextLength()
      if (width > 196) name.style.fontSize = `${(22 * 196) / width}px`
    },
    hoist: who => flags[who]?.classList.remove('down'),
    hoistAll: () => Object.values(flags).forEach(el => el.classList.remove('down')),
    lowerAll: () => Object.values(flags).forEach(el => el.classList.add('down')),
  }
}
