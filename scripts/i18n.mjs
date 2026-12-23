// The translations of the app's texts (src/i18n), for the `translate` skill and the translator agent.
//
//   npm run i18n                     which texts each language has to translate again, and why
//   npm run i18n -- --lang it        the same for one language, with the English and the current text
//   npm run i18n -- --done it        records that the Italian texts match the English ones as they are now
//
// A text is out of date when its English text changed after it was translated, or is new.
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const args = process.argv.slice(2)
const option = (name) => {
  const i = args.indexOf(name)
  return i < 0 ? undefined : args[i + 1]
}
const done = option('--done')
const only = option('--lang')
const RECORD = new URL('../src/i18n/translations.json', import.meta.url)

// Vite loads the TypeScript sources as the app sees them, so the script needs no build step.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const [{ en }, { CATALOGUES }, sources] = await Promise.all([
    server.ssrLoadModule('/src/i18n/en.ts'),
    server.ssrLoadModule('/src/i18n/i18n.ts'),
    server.ssrLoadModule('/src/i18n/sources.ts'),
  ])
  const recorded = JSON.parse(await readFile(RECORD, 'utf8'))
  const languages = Object.keys(CATALOGUES).filter((code) => code !== 'en')

  if (done) {
    if (!languages.includes(done)) throw new Error(`Unknown language "${done}": the app has ${languages.join(', ')}`)
    recorded[done] = sources.sourceFingerprints(en)
    await writeFile(RECORD, `${JSON.stringify(recorded, null, 2)}\n`)
    console.log(`${done}: every text recorded as translated from the current English`)
  } else {
    if (only && !languages.includes(only)) throw new Error(`Unknown language "${only}": the app has ${languages.join(', ')}`)
    let pending = 0
    for (const code of only ? [only] : languages) {
      const { changed, removed } = sources.outdated(en, recorded[code])
      pending += changed.length + removed.length
      console.log(`${code}: ${changed.length} to translate${removed.length ? `, ${removed.length} no longer in English` : ''}`)
      if (!only) continue
      const english = sources.flatten(en)
      const translated = sources.flatten(CATALOGUES[code])
      for (const path of changed) {
        console.log(`\n${path}\n  en: ${String(english[path])}\n  ${code}: ${translated[path] === undefined ? '(missing)' : String(translated[path])}`)
      }
      if (removed.length) console.log(`\nNo longer in English (only the record changes): ${removed.join(', ')}`)
    }
    process.exitCode = pending > 0 ? 1 : 0
  }
} finally {
  await server.close()
}
