/**
 * A name for something new (a quest created, duplicated or imported; an imported hero) that
 * nothing else has: the name itself if free, else "Name (copy)", then "Name (copy 2)", "(copy 3)"…
 * Names are compared ignoring case and spaces at the ends; a copy of a copy counts from the
 * original name.
 */
export function uniqueName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((t) => t.trim().toLowerCase()))
  const free = (t: string) => !used.has(t.trim().toLowerCase())
  if (free(name)) return name
  const base = name.trim().replace(/ \(copy(?: \d+)?\)$/i, '')
  for (let n = 1; ; n++) {
    const candidate = `${base} (copy${n === 1 ? '' : ` ${n}`})`
    if (free(candidate)) return candidate
  }
}

