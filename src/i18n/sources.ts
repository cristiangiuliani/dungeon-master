// What each translation was made from. For every language but English, translations.json keeps a
// fingerprint of the English text each key had when it was translated: a key whose English text
// has changed since, or that is new, is out of date (i18n.test.ts fails, `npm run i18n` lists it).

type Entry = string | ((...args: never[]) => string) | { readonly [key: string]: Entry }

/** Every text of a catalogue by its path ("home.newGame"); a function counts by its source. */
export function flatten(texts: object, prefix = ''): Record<string, string | ((...args: never[]) => string)> {
  const out: Record<string, string | ((...args: never[]) => string)> = {}
  for (const [key, value] of Object.entries(texts as Record<string, Entry>)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string' || typeof value === 'function') out[path] = value
    else Object.assign(out, flatten(value, path))
  }
  return out
}

/** A short fingerprint (FNV-1a) of an English text, or of a function's source with its spacing evened out. */
export function fingerprint(value: string | ((...args: never[]) => string)): string {
  const text = typeof value === 'string' ? value : value.toString().replace(/\s+/g, ' ')
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/** The fingerprints of every English text, by path. */
export const sourceFingerprints = (english: object): Record<string, string> =>
  Object.fromEntries(Object.entries(flatten(english)).map(([path, value]) => [path, fingerprint(value)]))

/** The paths whose translation is missing or was made from an older English text, and those no longer in English. */
export function outdated(english: object, recorded: Readonly<Record<string, string>> | undefined) {
  const current = sourceFingerprints(english)
  return {
    changed: Object.keys(current).filter((path) => recorded?.[path] !== current[path]),
    removed: Object.keys(recorded ?? {}).filter((path) => !(path in current)),
  }
}
