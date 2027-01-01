// The form is built from the same table of numbers the simulator reads, so they cannot drift apart.

import { FIELDS, EVIDENCE } from '../src/fields.js'
import { h } from './dom.js'

const GROUPS = [
  { title: 'What you sell', numbers: ['price', 'costPerSale', 'storeFee'] },
  { title: 'Who finds you', numbers: ['visitors', 'growth', 'conversion', 'churn', 'repeat', 'market', 'adSpend', 'costPerClick'] },
  { title: 'What it costs to run', numbers: ['monthlyBills', 'cash', 'capacity'] },
]
const AFTER = { percent: '%', people: 'people', sales: '' }

export function buildForm(form, { onSubmit, onExample, examples }) {
  const number = name => {
    const field = FIELDS[name]
    const ask = typeof field.ask === 'string' ? { once: field.ask, monthly: field.ask } : field.ask
    const box = (key, label) => h('span', { class: 'box', 'data-unit': field.unit },
      field.unit === 'money' && h('span', { class: 'unit', 'data-currency': true }, '$'),
      h('input', { id: key, name: key, inputmode: 'text', autocomplete: 'off', 'aria-label': label, 'aria-describedby': `${name}-problem` }),
      AFTER[field.unit] && h('span', { class: 'unit' }, AFTER[field.unit]))
    const range = field.doubt && h('button', { type: 'button', class: 'link', 'aria-expanded': 'false', onclick: () => toggle(name) }, 'Not sure? Give a range')
    return h('div', { class: 'question', 'data-number': name, 'data-only': field.only, 'data-needed': field.needed },
      h('label', { for: name }, h('span', { 'data-sells': 'once' }, ask.once), h('span', { 'data-sells': 'monthly' }, ask.monthly), !field.needed && h('span', { class: 'optional' }, ' (optional)')),
      h('div', { class: 'boxes' },
        field.doubt && h('span', { class: 'end' }, box(`${name}-low`, `${field.label}, lowest`), h('small', {}, 'lowest')),
        h('span', { class: 'end main' }, box(name), h('small', {}, 'most likely')),
        field.doubt && h('span', { class: 'end' }, box(`${name}-high`, `${field.label}, highest`), h('small', {}, 'highest'))),
      range,
      h('p', { class: 'problem', id: `${name}-problem` }))
  }
  const text = (name, label, extra = {}) => h('div', { class: 'question', 'data-number': name },
    h('label', { for: name }, label, extra.optional && h('span', { class: 'optional' }, ' (optional)')),
    h('span', { class: 'box' }, h('input', { id: name, name, autocomplete: 'off', maxlength: extra.max ?? 120 })),
    h('p', { class: 'problem', id: `${name}-problem` }))
  const choice = (name, options) => h('select', { id: name, name }, Object.entries(options).map(([value, label]) => h('option', { value }, label)))
  const group = (title, ...children) => h('fieldset', {}, h('legend', {}, title), children)

  form.append(
    h('div', { class: 'examples' },
      h('p', { id: 'examples-label' }, 'See it work on one of these, or scroll down and use your own numbers.'),
      h('div', { role: 'group', 'aria-labelledby': 'examples-label' },
        examples.map(({ id, label }) => h('button', { type: 'button', class: 'pick', 'data-example': id, 'aria-pressed': 'false', onclick: () => onExample(id) }, label))),
      h('button', { class: 'go' }, 'Send the crew aboard')),
    group(GROUPS[0].title,
      h('div', { class: 'pair' },
        text('name', 'What is it called?', { max: 60 }),
        h('div', { class: 'question narrow' }, h('label', { for: 'currency' }, 'Currency'), choice('currency', { $: '$', '€': '€', '£': '£', R: 'R', '₹': '₹', '¥': '¥' }))),
      h('div', { class: 'question', role: 'radiogroup', 'aria-label': 'How do people pay?' },
        h('p', { class: 'label' }, 'How do people pay?'),
        h('div', { class: 'switch' },
          [['once', 'Once per sale'], ['monthly', 'Every month']].map(([value, label]) =>
            h('label', {}, h('input', { type: 'radio', name: 'sells', value }), h('span', {}, label))))),
      GROUPS[0].numbers.map(number)),
    group(GROUPS[1].title,
      h('div', { class: 'question' }, h('label', { for: 'evidence' }, 'How do you know people want it?'), h('span', { class: 'box' }, choice('evidence', EVIDENCE))),
      GROUPS[1].numbers.map(number)),
    group(GROUPS[2].title, GROUPS[2].numbers.map(number)),
    group('What would make it worth it',
      h('div', { class: 'question', 'data-number': 'goal' },
        h('label', { for: 'goal' }, 'How much profit do you want?'),
        h('div', { class: 'goal' },
          h('span', { class: 'box' }, h('span', { class: 'unit', 'data-currency': true }, '$'), h('input', { id: 'goal', name: 'goal', inputmode: 'decimal', autocomplete: 'off', 'aria-describedby': 'goal-problem' })),
          h('span', { class: 'box' }, h('select', { name: 'goalKind', 'aria-label': 'Each month or in total' }, h('option', { value: 'perMonth' }, 'a month'), h('option', { value: 'total' }, 'in total'))),
          h('span', { class: 'box' }, h('select', { name: 'months', 'aria-label': 'By when' }, [12, 18, 24, 36].map(n => h('option', { value: n }, `in ${n} months`))))),
        h('p', { class: 'problem', id: 'goal-problem' }))),
    group('What could go wrong',
      text('rivalName', 'What do people buy today instead?', { optional: true, max: 60 }),
      h('div', { class: 'question', 'data-number': 'rivalPrice' }, h('label', { for: 'rivalPrice' }, 'What does that cost?', h('span', { class: 'optional' }, ' (optional)')),
        h('span', { class: 'box' }, h('span', { class: 'unit', 'data-currency': true }, '$'), h('input', { id: 'rivalPrice', name: 'rivalPrice', inputmode: 'decimal', autocomplete: 'off' }))),
      text('dependsOn', 'What could you not replace if it vanished tomorrow?', { optional: true }),
      text('edge', 'What about it is hard to copy?', { optional: true, max: 300 })),
    h('p', { class: 'problem overall', role: 'alert' }),
    h('button', { class: 'go' }, 'Send the crew aboard'),
  )

  const field = name => form.querySelector(`[data-number="${name}"]`)
  const input = name => form.elements[name]

  function toggle(name, open = !field(name).classList.contains('ranged')) {
    field(name).classList.toggle('ranged', open)
    const button = field(name).querySelector('button.link')
    button.textContent = open ? 'Use one number' : 'Not sure? Give a range'
    button.setAttribute('aria-expanded', String(open))
    if (!open) for (const end of ['low', 'high']) input(`${name}-${end}`).value = ''
  }
  function refresh() {
    form.dataset.sells = input('sells').value
    form.dataset.ads = String(parseFloat(input('adSpend').value) > 0)
    for (const unit of form.querySelectorAll('[data-currency]')) unit.textContent = input('currency').value
  }

  form.addEventListener('input', refresh)
  form.addEventListener('submit', event => {
    event.preventDefault()
    onSubmit(Object.fromEntries(new FormData(form)))
  })

  return {
    fill(values, example) {
      for (const [name, value] of Object.entries(values)) if (input(name)) input(name).value = value
      for (const [name, { doubt }] of Object.entries(FIELDS)) if (doubt) toggle(name, values[`${name}-low`] !== '')
      for (const button of form.querySelectorAll('[data-example]')) button.setAttribute('aria-pressed', String(button.dataset.example === example))
      refresh()
    },
    // Puts each problem next to the box it belongs to, in plain words.
    complain(problems) {
      for (const spot of form.querySelectorAll('.problem')) spot.textContent = ''
      for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid')
      for (const problem of problems) {
        const [name, ...rest] = problem.split(': ')
        const spot = form.querySelector(`#${CSS.escape(name)}-problem`)
        if (!spot) {
          form.querySelector('.overall').textContent = problem
          continue
        }
        const says = name === 'goal' ? 'This needs an amount above 0.' : rest.join(': ').replace(/^missing\..*/, 'This needs a number.').replace(/: \[low, likely, high\]$/, '.')
        spot.textContent = says.charAt(0).toUpperCase() + says.slice(1)
        input(name)?.setAttribute('aria-invalid', 'true')
      }
      form.querySelector('[aria-invalid]')?.focus()
    },
  }
}
