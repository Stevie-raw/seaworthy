// All the luck in Seaworthy.
//
// Every roll has an address: a seed, a voyage and a slot. The same address always gives the
// same roll, so two plans can be tested in exactly the same weather. Any difference between
// them then comes from the plan and not from luck.

// A number between 0 and 1 (never exactly either).
export function roll(seed, voyage, slot) {
  let h = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1)
  h ^= h >>> 15
  h = Math.imul(h ^ voyage, 0x85ebca77)
  h ^= h >>> 13
  h = Math.imul(h ^ slot, 0xc2b2ae3d)
  h ^= h >>> 16
  h = Math.imul(h, 0x27d4eb2f)
  h ^= h >>> 15
  h = Math.imul(h, 0x165667b1)
  h ^= h >>> 14
  return ((h >>> 0) + 0.5) / 4294967296
}

// A draw from a triangle: never below low or above high, most often near likely.
export function triangular(low, likely, high, u) {
  if (high <= low) return likely
  const turn = (likely - low) / (high - low)
  return u < turn
    ? low + Math.sqrt(u * (high - low) * (likely - low))
    : high - Math.sqrt((1 - u) * (high - low) * (high - likely))
}

// The normal curve, read backwards (Acklam's approximation).
export function bell(u) {
  const tail = q =>
    (((((-7.784894002430293e-3 * q - 3.223964580411365e-1) * q - 2.400758277161838) * q - 2.549732539343734) * q +
      4.374664141464968) * q + 2.938163982698783) /
    ((((7.784695709041462e-3 * q + 3.224671290700398e-1) * q + 2.445134137142996) * q + 3.754408661907416) * q + 1)
  if (u < 0.02425) return tail(Math.sqrt(-2 * Math.log(u)))
  if (u > 1 - 0.02425) return -tail(Math.sqrt(-2 * Math.log(1 - u)))
  const q = u - 0.5
  const r = q * q
  return ((((((-3.969683028665376e1 * r + 2.209460984245205e2) * r - 2.759285104469687e2) * r + 1.38357751867269e2) * r -
    3.066479806614716e1) * r + 2.506628277459239) * q) /
    (((((-5.447609879822406e1 * r + 1.615858368580409e2) * r - 1.556989798598866e2) * r + 6.680131188771972e1) * r -
      1.328068155288572e1) * r + 1)
}

// How many buyers turn up when you expect `mean` of them.
export function poisson(mean, u) {
  if (!(mean > 0)) return 0
  if (mean >= 30) {
    const z = bell(u)
    return Math.max(0, Math.round(mean + Math.sqrt(mean) * z + (z * z - 1) / 6))
  }
  let chance = Math.exp(-mean)
  let total = chance
  let count = 0
  while (u > total && count < 200) {
    count++
    chance *= mean / count
    total += chance
  }
  return count
}

// How many out of `n` people do something each of them does with chance `p`.
export function binomial(n, p, u) {
  if (!(n > 0) || p <= 0) return 0
  if (p >= 1) return n
  const mean = n * p
  if (mean >= 30) {
    const z = bell(u)
    const count = Math.round(mean + Math.sqrt(mean * (1 - p)) * z + ((1 - 2 * p) * (z * z - 1)) / 6)
    return Math.min(n, Math.max(0, count))
  }
  const ratio = p / (1 - p)
  let chance = (1 - p) ** n
  let total = chance
  let count = 0
  while (u > total && count < n) {
    count++
    chance *= ((n - count + 1) / count) * ratio
    total += chance
  }
  return count
}

// Turns a name into a slot, so a move keeps its own luck wherever it sits in a plan.
export function slotFor(name) {
  let h = 2166136261
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619)
  return 1000 + ((h >>> 0) % 1000000000)
}
