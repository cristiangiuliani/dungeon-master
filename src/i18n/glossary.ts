// Words the players use as they are in every language, chosen by the user: a translation must keep
// them wherever the English text has them (i18n.test.ts checks it). The English plural is allowed
// ("quests"), other words around them follow each language's grammar.
export const KEEP_IN_ENGLISH: readonly string[] = ['quest']

type Text = string | ((...args: never[]) => string)

/** The words of a text a player reads: for a function, its template and quoted strings without the `${...}` parts. */
export function wordsOf(value: Text): string {
  if (typeof value === 'string') return value
  const literals = value.toString().match(/`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g) ?? []
  return literals.map((l) => l.slice(1, -1).replace(/\$\{[^}]*\}/g, ' ')).join(' ')
}

/** Whether a text uses a word of the glossary, alone or in its English plural ("quests", not "questions"). */
export const hasWord = (text: string, word: string): boolean => new RegExp(`\\b${word}s?\\b`, 'i').test(text)
