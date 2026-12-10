/**
 * Deterministic pseudo-random numbers (mulberry32). The generator state lives in the game
 * state and starts from the seed stored in the game setup, so replaying the action log
 * always reproduces the same random choices.
 */
export function nextRandom(state: number): { value: number; state: number } {
  const next = (state + 0x6d2b79f5) | 0
  let r = Math.imul(next ^ (next >>> 15), 1 | next)
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
  return { value: ((r ^ (r >>> 14)) >>> 0) / 4294967296, state: next }
}

/** Picks one item; consumes randomness only when there is an actual choice. */
export function pickOne<T>(items: readonly T[], state: number): { item: T; state: number } {
  if (items.length === 0) throw new Error('Cannot pick from an empty list')
  if (items.length === 1) return { item: items[0], state }
  const { value, state: next } = nextRandom(state)
  return { item: items[Math.floor(value * items.length)], state: next }
}
