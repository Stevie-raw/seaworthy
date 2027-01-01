// Two small helpers for building the page. Text always goes in as text, never as HTML.

const fill = (el, props, children) => {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
    else el.setAttribute(key, value === true ? '' : value)
  }
  el.append(...children.flat(3).filter(child => child !== null && child !== undefined && child !== false && child !== ''))
  return el
}

export const h = (tag, props, ...children) => fill(document.createElement(tag), props, children)
export const s = (tag, props, ...children) => fill(document.createElementNS('http://www.w3.org/2000/svg', tag), props, children)
export const flag = (name, alt = '') => h('img', { class: 'flag', src: `web/flags/${name.toLowerCase()}.svg`, alt, width: 24, height: 18 })
