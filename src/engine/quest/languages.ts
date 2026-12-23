/**
 * The languages a quest can be written in, by their ISO 639-1 code, each with its own name: the
 * choices of "Generate with AI" and the flag shown on a quest. The app's own texts come in some of
 * them (src/i18n).
 */
export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'it', name: 'Italiano' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'pt', name: 'Português' },
] as const

export type LanguageCode = (typeof LANGUAGES)[number]['code']

export const isLanguageCode = (v: unknown): v is LanguageCode => LANGUAGES.some((l) => l.code === v)

/** The code of a language tag such as "it-IT" or "IT", if the app knows the language. */
export function languageOf(tag: string): LanguageCode | undefined {
  const code = tag.trim().toLowerCase().split(/[-_]/)[0]
  return isLanguageCode(code) ? code : undefined
}

export const languageName = (code: LanguageCode): string => LANGUAGES.find((l) => l.code === code)!.name

/** The code of a language by its own name, as the brief of "Generate with AI" carries it. */
export const languageByName = (name: string): LanguageCode | undefined => LANGUAGES.find((l) => l.name === name)?.code
