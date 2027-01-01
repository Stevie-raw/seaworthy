// The statistics behind the advice.

export function quantile(list, q) {
  const sorted = Float64Array.from(list).sort()
  const spot = (sorted.length - 1) * q
  const floor = Math.floor(spot)
  const next = Math.min(floor + 1, sorted.length - 1)
  return sorted[floor] + (sorted[next] - sorted[floor]) * (spot - floor)
}

// 95% margin of error on a share of `n` voyages.
export function margin(share, n) {
  const p = (share * n + 2) / (n + 4)
  return 1.96 * Math.sqrt((p * (1 - p)) / n)
}

function ranks(list) {
  const order = Array.from(list.keys()).sort((a, b) => list[a] - list[b])
  const out = new Float64Array(list.length)
  for (let i = 0; i < order.length; ) {
    let j = i
    while (j + 1 < order.length && list[order[j + 1]] === list[order[i]]) j++
    for (let k = i; k <= j; k++) out[order[k]] = (i + j) / 2
    i = j + 1
  }
  return out
}

// How tightly two lists rise and fall together, by rank: 1 always together, -1 always opposite.
export function rankLink(x, y) {
  const a = ranks(x)
  const b = ranks(y)
  const middle = (a.length - 1) / 2
  let ab = 0, aa = 0, bb = 0
  for (let i = 0; i < a.length; i++) {
    const da = a[i] - middle
    const db = b[i] - middle
    ab += da * db
    aa += da * da
    bb += db * db
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0
}

// The one line through `x` that best separates the voyages that made it from those that did not.
// Each side keeps at least a tenth of the voyages, so one freak result cannot draw the line.
export function bestLine(x, won) {
  const order = Array.from(x.keys()).sort((a, b) => x[a] - x[b])
  const wins = order.reduce((sum, i) => sum + (won[i] ? 1 : 0), 0)
  const losses = order.length - wins
  if (!wins || !losses) return null

  const edge = Math.max(1, Math.floor(order.length / 10))
  let best = null
  let winsBelow = 0
  for (let n = 1; n < order.length; n++) {
    if (won[order[n - 1]]) winsBelow++
    const left = x[order[n - 1]]
    const right = x[order[n]]
    if (n < edge || n > order.length - edge || left === right) continue
    const lossesBelow = n - winsBelow
    const gap = Math.abs(lossesBelow / losses - winsBelow / wins)
    if (!best || gap > best.gap) {
      best = { gap, line: (left + right) / 2, below: winsBelow / n, above: (wins - winsBelow) / (order.length - n) }
    }
  }
  return best && { line: best.line, above: best.above, below: best.below }
}

// The exact chance of `k` or more hits in `n` tries.
export function chanceOfAtLeast(k, n, p) {
  if (k <= 0) return 1
  if (k > n || p <= 0) return 0
  if (p >= 1) return 1
  const ratio = Math.log(p / (1 - p))
  let log = n * Math.log(1 - p)
  let fewer = Math.exp(log)
  for (let i = 1; i < k; i++) {
    log += Math.log((n - i + 1) / i) + ratio
    fewer += Math.exp(log)
  }
  return Math.max(0, 1 - fewer)
}

// The smallest real-world test that can tell a bad rate from a good one.
// Ask `people` people. If `pass` or more say yes (or `pass` or fewer, when lower is better), carry on.
// A bad idea slips through at most 1 time in 10. A good idea is stopped at most 1 time in 5.
export function countTest({ bad, good, slip = 0.1, miss = 0.2, most = 20000 }) {
  const lower = good < bad
  const spread = p => Math.sqrt(p * (1 - p))
  const rough = ((1.2816 * spread(bad) + 0.8416 * spread(good)) / (good - bad)) ** 2
  if (!(rough < most)) return null

  for (let people = Math.max(1, Math.floor(rough / 3)); people <= most; people++) {
    if (lower) {
      // The most cancellations we could see and still rule out the bad rate.
      let pass = -1
      while (1 - chanceOfAtLeast(pass + 2, people, bad) <= slip) pass++
      if (pass >= 0 && 1 - chanceOfAtLeast(pass + 1, people, good) >= 1 - miss) return { people, pass, atMost: true }
    } else {
      let pass = 1
      while (chanceOfAtLeast(pass, people, bad) > slip) pass++
      if (chanceOfAtLeast(pass, people, good) >= 1 - miss) return { people, pass, atMost: false }
    }
  }
  return null
}

// When there are too few people for a real test, this is what they can still tell you: the fewest
// that should say yes if the good rate is true. Under that, stop. A good idea falls short at most
// 1 time in 10. Reaching it proves nothing yet. Returns 0 if even silence would prove nothing.
export function stopRule({ people, good, miss = 0.1 }) {
  let least = 0
  while (chanceOfAtLeast(least + 1, people, good) >= 1 - miss) least++
  return least
}
