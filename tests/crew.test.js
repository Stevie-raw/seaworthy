import test from 'node:test'
import assert from 'node:assert/strict'
import { inspect } from '../src/index.js'
import { launch } from '../src/ship.js'
import { measure } from '../src/measure.js'
import { FIXES, effect } from '../src/fixes.js'
import { FIELDS } from '../src/fields.js'
import { roll } from '../src/dice.js'
import { lookout } from '../src/crew/lookout.js'
import { quartermaster } from '../src/crew/quartermaster.js'
import { purser } from '../src/crew/purser.js'
import { bosun } from '../src/crew/bosun.js'
import { pirate } from '../src/crew/pirate.js'
import { shop, club } from './helpers.js'

const look = (member, file) => {
  const ship = launch(file)
  return member.inspect(ship, measure(ship)).flaws
}
const has = (flaws, level, words) =>
  assert.ok(flaws.some(f => f.level === level && words.test(f.title)), `no ${level} matching ${words} in: ${flaws.map(f => `${f.level}: ${f.title}`).join(' | ') || 'nothing'}`)
const quick = { voyages: 2000 }

// --- Round one: does each agent spot the flaw it is there to spot?

test('Quartermaster: selling at a loss is a hole', () => {
  has(look(quartermaster, shop({ price: 5, costPerSale: 6 })), 'hole', /loses money/)
})

test('Quartermaster: paying more for a customer than they are worth is a hole', () => {
  has(look(quartermaster, club({ churn: 40, adSpend: 200, costPerClick: 1, conversion: 2 })), 'hole', /You pay \$50 to win a customer worth \$25/)
})

test('Quartermaster: keeping too little of the price is a leak', () => {
  has(look(quartermaster, shop({ price: 10, costPerSale: 7 })), 'leak', /You keep only 20%/)
})

test('Lookout: no proof of demand is a leak, and proof removes it', () => {
  has(look(lookout, shop({}, { evidence: 'none' })), 'leak', /Nobody has said yes/)
  assert.ok(!look(lookout, shop({}, { evidence: 'sales' })).some(f => /said yes/.test(f.title)))
})

test('Lookout: a goal far beyond the sales you expect is a hole', () => {
  has(look(lookout, shop({}, { goal: { perMonth: 2000 } })), 'hole', /You need 256 sales a month.*about 20/)
})

test('Lookout: needing half the market is a hole', () => {
  has(look(lookout, club({ market: 30 })), 'hole', /everyone who could ever buy/)
})

test('Lookout: a much cheaper rival is noticed', () => {
  has(look(lookout, shop({}, { rivals: [{ name: 'Acme', price: 4 }] })), 'leak', /Acme/)
})

test('Lookout: visitors that fade are noticed', () => {
  has(look(lookout, shop({ growth: -8 })), 'leak', /fade/)
})

test('Purser: a voyage that runs out of money is a hole, and the month is named', () => {
  const flaws = look(purser, shop({ visitors: 100, monthlyBills: 200, cash: 900 }))
  has(flaws, 'hole', /run out of money/)
  assert.match(flaws[0].why, /month \d+/)
})

test('Bosun: a bucket that leaks as fast as it fills is a hole', () => {
  has(look(bosun, club({ churn: 40, monthlyBills: 900 })), 'hole', /leaks/)
})

test('Bosun: a full calendar that still misses the goal is a hole', () => {
  has(look(bosun, shop({ capacity: 15 }, { goal: { perMonth: 500 } })), 'hole', /fully booked/i)
})

test('Bosun: turning buyers away is a leak', () => {
  has(look(bosun, shop({ capacity: 15 }, { goal: { perMonth: 20 } })), 'leak', /turn/)
})

test('Pirate: leaning on one platform gets used against you', () => {
  has(look(pirate, shop({}, { dependsOn: ['BigStore'] })), 'creak', /BigStore/)
})

test('a healthy business has no holes', async () => {
  const report = await inspect(club({ churn: 4, visitors: 3000, growth: 2, cash: 5000 }, { rivals: [{ name: 'Acme', price: 12 }], edge: 'Ten years of data' }), quick)
  assert.deepEqual(report.flaws.filter(f => f.level === 'hole'), [])
})

// --- Round two: nothing is free.

test('every fix is challenged by someone who did not suggest it', async () => {
  const crew = { lookout, quartermaster, purser, bosun, pirate }
  const everything = [
    club({ adSpend: 100, costPerClick: 1, costPerSale: 2, capacity: 100 }),
    shop({ adSpend: 100, costPerClick: 1, capacity: 100 }),
  ].map(launch)
  for (const fix of Object.values(FIXES)) {
    const ship = everything.find(s => fix.fits(s))
    assert.ok(ship, `${fix.id} never fits`)
    const voices = Object.values(crew).filter(m => m.name !== fix.by && m.argue?.[fix.id]?.(ship, measure(ship)))
    assert.ok(voices.length > 0, `nobody challenges ${fix.id}`)
    for (const voice of voices) assert.ok(voice.argue[fix.id](ship, measure(ship)).says.length > 10)
  }
})

test('every fix only touches numbers that exist', () => {
  const ship = launch(club({ adSpend: 100, costPerClick: 1, costPerSale: 2, capacity: 100 }))
  for (const fix of Object.values(FIXES)) {
    for (const key of Object.keys(effect(fix, ship, measure(ship)))) {
      assert.ok(key in FIELDS || ['spend', 'delay', 'from'].includes(key), `${fix.id} touches ${key}`)
    }
  }
})

test('a fix helps more where there is more room to improve', () => {
  const likely = (id, file, field) => {
    const ship = launch(file)
    return effect(FIXES[id], ship, measure(ship))[field][1]
  }
  assert.ok(likely('fixPage', shop({ conversion: 0.5 }), 'conversion') > likely('fixPage', shop({ conversion: 12 }), 'conversion'))
  assert.ok(likely('freeChannel', shop({ visitors: 100 }), 'visitors') > likely('freeChannel', shop({ visitors: 50000 }), 'visitors'))
  assert.ok(likely('keepCustomers', club({ churn: 20 }), 'churn') < likely('keepCustomers', club({ churn: 2 }), 'churn'))
})

test('raising the price hurts more when rivals are cheaper', () => {
  const loss = price => {
    const ship = launch(shop({}, { rivals: [{ name: 'Acme', price }] }))
    return lookout.argue.raisePrice(ship, measure(ship)).does.conversion[1]
  }
  assert.ok(loss(5) < loss(12) && loss(12) < loss(30))
})

// --- Round three: the plan.

test('a plan beats doing nothing, keeps to three moves and never fights itself', async () => {
  const report = await inspect(club({ churn: 15, visitors: 900, conversion: 1.5, monthlyBills: 90, adSpend: 60, costPerClick: 0.8 }, { evidence: 'talked', goal: { perMonth: 900 } }), quick)
  const ids = report.plan.moves.map(m => m.id)
  assert.ok(ids.length >= 1 && ids.length <= 3)
  assert.ok(report.odds.after > report.odds.before + 0.02)
  for (const [a, b] of [['raisePrice', 'lowerPrice'], ['moreAds', 'stopAds']]) assert.ok(!(ids.includes(a) && ids.includes(b)))
})

test('every move in the plan earns its place', async () => {
  const report = await inspect(club({ churn: 15, visitors: 900, monthlyBills: 90 }, { evidence: 'talked', goal: { perMonth: 1100 } }), quick)
  assert.ok(report.plan.moves.length > 0)
  for (const move of report.plan.moves) assert.ok(move.gain > 0, `${move.id} adds ${move.gain}`)
})

test('a safe business gets a plan to grow, and every move still earns its place', async () => {
  const report = await inspect(shop({ visitors: 20000, cash: 50000 }), quick)
  assert.equal(report.verdict.word, 'Sail')
  assert.ok(report.odds.after > 0.94)
  assert.ok(report.plan.moves.length > 0)
  assert.ok(report.typical.after > report.typical.before * 1.15)
  for (const move of report.plan.moves) assert.ok(move.gainMoney > 0, `${move.id} adds ${move.gainMoney}`)
})

test('a hopeless business gets no false hope', async () => {
  const report = await inspect(shop({ visitors: 40, monthlyBills: 800, cash: 500 }, { goal: { perMonth: 5000 } }), quick)
  assert.equal(report.verdict.word, 'Do not sail')
  assert.ok(report.odds.after < 0.02)
  assert.deepEqual(report.plan.moves, [])
})

test('ads that burn money are switched off', async () => {
  const report = await inspect(club({ visitors: 1500, adSpend: 900, costPerClick: 3, churn: 20, cash: 4000 }, { goal: { perMonth: 500 } }), quick)
  assert.ok(report.plan.moves.some(m => m.id === 'stopAds'), report.plan.moves.map(m => m.id).join())
})

test('each flaw says whether the plan closes it', async () => {
  const report = await inspect(club({ visitors: 1500, adSpend: 900, costPerClick: 3, churn: 20, cash: 4000 }, { goal: { perMonth: 500 } }), quick)
  const ads = report.flaws.find(f => /to win a customer/.test(f.title))
  assert.equal(ads.level, 'hole')
  assert.equal(ads.after, 'closed')
  for (const flaw of report.flaws) assert.ok(['closed', 'smaller', 'open'].includes(flaw.after), `${flaw.title}: ${flaw.after}`)
})

test('missing proof stays open until the first test is done', async () => {
  const report = await inspect(shop({}, { evidence: 'none' }), quick)
  assert.equal(report.flaws.find(f => /said yes/.test(f.title)).after, 'open')
})

test('only fixes that really do nothing get thrown out', async () => {
  // Capped at 45 jobs: more buyers cannot help, but lower bills can.
  const report = await inspect(shop({ price: 45, costPerSale: 11, visitors: 350, conversion: 20, capacity: 45, monthlyBills: 550, cash: 2500 }, { goal: { perMonth: 1500 } }), quick)
  const out = report.plan.thrownOut.map(fix => fix.id)
  assert.ok(out.includes('fixPage'), 'more buyers are no use when you are full')
  assert.ok(!out.includes('trimBills'), 'lower bills do help')
})

test('the damage an attack does is measured against the real plan', async () => {
  const report = await inspect(shop({}, { dependsOn: ['BigStore'], evidence: 'talked', goal: { perMonth: 140 } }), quick)
  const attack = report.flaws.find(f => f.id === 'attack')
  const worst = Math.min(...report.attacks.map(a => a.left.after))
  const share = 1 - worst / report.odds.after
  assert.equal(attack.after, share >= 0.6 && attack.level === 'hole' ? 'open' : share < 0.1 ? 'closed' : attack.after)
  assert.ok(attack.after !== 'open' || share >= (attack.level === 'hole' ? 0.6 : attack.level === 'leak' ? 0.3 : 0.1))
})

test('the odds today are the same number everywhere in the report', async () => {
  const report = await inspect(shop({}, { dependsOn: ['BigStore'], evidence: 'talked', goal: { perMonth: 140 } }), quick)
  const attack = report.flaws.find(f => f.id === 'attack')
  assert.ok(attack.title.includes(`from ${Math.round(report.odds.before * 100)}% to`), `${attack.title} but today is ${report.odds.before}`)
})

test('advice on how to do it fits what you sell', async () => {
  const text = async file => JSON.stringify((await inspect(file, quick)).plan.moves)
  assert.doesNotMatch(await text(shop({ visitors: 20000, cash: 50000 }, { rivals: [{ name: 'Acme', price: 40 }] })), /already pay/)
})

test('text reads properly whether you depend on one thing or many', async () => {
  const report = await inspect(shop({ conversion: 1.5, adSpend: 90, costPerClick: 0.9 }, { dependsOn: ['the app stores'], rivals: [{ name: 'the big one', price: 5 }] }), quick)
  const text = JSON.stringify(report)
  assert.doesNotMatch(text, /stores changes|\+\$0|\+0%/)
  assert.match(text, /1\.5% of them buy/)
  assert.ok(report.flaws.some(f => f.title.startsWith('The big one costs')))
})

test('every move shows what was assumed, good and bad', async () => {
  const report = await inspect(club({ churn: 15, visitors: 900, monthlyBills: 90 }, { evidence: 'talked', goal: { perMonth: 1100 } }), quick)
  for (const move of report.plan.moves) {
    assert.ok(move.assumes.length >= 1, move.id)
    for (const line of move.assumes) assert.match(line, /\d/)
  }
})

test('the same file always gets the same report', async () => {
  const file = club({}, { evidence: 'none' })
  assert.deepEqual(await inspect(file, quick), await inspect(file, quick))
})

// --- The first test and what the odds hang on.

test('the biggest unknown comes out on top', async () => {
  const report = await inspect(shop({ conversion: [0.2, 2, 6], visitors: [950, 1000, 1050] }), quick)
  assert.equal(report.drivers[0].name, 'conversion')
  assert.ok(report.drivers[0].share > 0.8)
  assert.ok(Math.abs(report.drivers.reduce((sum, d) => sum + d.share, 0) - 1) < 0.05)
})

test('the first test is about the biggest unknown and can be acted on', async () => {
  const report = await inspect(shop({ conversion: [0.2, 2, 6], visitors: [950, 1000, 1050] }), quick)
  const { test: first } = report
  assert.equal(first.name, 'conversion')
  assert.ok(first.people > 10 && first.pass >= 1)
  assert.ok(first.hit > first.missed)
  assert.match(first.says, new RegExp(`${first.pass} or more`))
  assert.match(first.says, /takes about \d+ weeks|takes about a week|less than a week/)
})

test('a small business is never told to find a crowd', async () => {
  const report = await inspect(shop({ conversion: [1, 2, 4], visitors: [58, 60, 62], price: 90, monthlyBills: 20 }, { goal: { perMonth: 70 } }), quick)
  const { test: first } = report
  assert.equal(first.name, 'conversion')
  assert.ok(first.people <= 3 * 60 * 1.9, `${first.people} people, from about 60 a month`)
  assert.match(first.says, /stop/)
  assert.doesNotMatch(first.says, /or more buy, carry on/, 'this few people cannot prove it works')
})

test('the crew does not count the same plan twice', async () => {
  const report = await inspect(shop(), quick)
  const n = report.plan.tried
  assert.ok(n <= 14 + (14 * 13) / 2 + 12 * 12, `${n} plans`)
})

test('when people cancelling is the unknown, the test counts how few leave', async () => {
  const report = await inspect(club({ churn: [2, 10, 50], visitors: [990, 1000, 1010], conversion: [1.9, 2, 2.1] }, { goal: { perMonth: 800 } }), quick)
  assert.equal(report.test.name, 'churn')
  assert.equal(report.test.atMost, true)
  assert.match(report.test.says, /or fewer/)
  assert.match(report.test.says, /in total/)
  assert.match(report.test.says, /takes about \d+ (weeks|months)|takes about a (week|month)/)
})

test('a safe business still gets a test: how wrong can you be before it breaks?', async () => {
  const report = await inspect(shop({ visitors: 20000, cash: 50000, conversion: 2 }), quick)
  assert.ok(report.test, 'no test')
  assert.equal(report.test.hit, undefined)
  const { line } = report.test
  const broken = await inspect(shop({ visitors: 20000, cash: 50000, [report.test.name]: report.test.name === 'conversion' ? line * 80 : line * 0.8 }), quick)
  assert.ok(broken.odds.before < report.odds.before)
})

test('the sample for a safe business is small, because the gap is wide', async () => {
  const report = await inspect(shop({ visitors: [19900, 20000, 20100], cash: 50000, conversion: [1, 2, 3] }), quick)
  assert.equal(report.test.name, 'conversion')
  assert.ok(report.test.people < 400, `${report.test.people} people`)
})

// --- The Pirate.

test('no attack ever helps you', async () => {
  const report = await inspect(club({ adSpend: 50, costPerClick: 0.5 }, { dependsOn: ['BigStore'], evidence: 'talked' }), quick)
  assert.ok(report.attacks.length >= 4)
  for (const { title, left } of report.attacks) {
    assert.ok(left.before <= report.odds.before && left.after <= report.odds.after, `${title} helps`)
    assert.ok(left.before >= 0 && left.after >= 0)
  }
})

// --- Anything a person might type should give a sane report.

test('fifty strange businesses all get a readable report', async () => {
  const between = (i, slot, low, high) => low + roll(99, i, slot) * (high - low)
  for (let i = 0; i < 50; i++) {
    const monthly = i % 2
    const numbers = {
      price: between(i, 1, 0.5, 300),
      costPerSale: i % 3 ? between(i, 2, 0, 200) : 0,
      storeFee: between(i, 3, 0, 40),
      visitors: Math.round(between(i, 4, 0, 9000)),
      growth: between(i, 5, -30, 20),
      conversion: between(i, 6, 0, 20),
      monthlyBills: i % 4 ? between(i, 7, 0, 3000) : 0,
      cash: between(i, 8, 0, 20000),
      market: Math.round(between(i, 9, 10, 1e6)),
      adSpend: i % 5 ? 0 : between(i, 10, 1, 900),
      costPerClick: between(i, 11, 0.01, 5),
    }
    if (monthly) numbers.churn = between(i, 12, 0, 100)
    else numbers.repeat = between(i, 12, 0, 40)
    if (i % 3 === 0) numbers.capacity = Math.round(between(i, 13, 1, 400))
    const report = await inspect({
      name: `Odd ${i}`, sells: monthly ? 'monthly' : 'once', numbers,
      evidence: ['none', 'talked', 'signups', 'sales'][i % 4],
      goal: i % 3 ? { perMonth: between(i, 14, 1, 4000) } : { total: between(i, 14, 1, 90000) },
    }, { voyages: 400, screen: 60 })
    const text = JSON.stringify(report)
    assert.doesNotMatch(text, /NaN|undefined|Infinity/, `business ${i}: ${text.match(/.{60}(NaN|undefined|Infinity).{30}/)?.[0]}`)
    for (const p of [report.odds.before, report.odds.after, report.sunk.before, report.sunk.after]) assert.ok(p >= 0 && p <= 1)
  }
})
