import { type Quest, stairsSquares } from './quest'
import type { RulesPack } from './rules'
import type { HeroSetup } from './state'

export interface PartyOptions {
  /** House rule: two heroes may share a class (the base game has one hero per class). */
  readonly allowDuplicateClasses: boolean
}

/** Why this party cannot start the quest, or null if it can. The order of `heroes` is the turn order. */
export function partyError(quest: Quest, heroes: readonly HeroSetup[], rules: RulesPack, options: PartyOptions): string | null {
  if (heroes.length === 0) return 'Choose at least one hero'
  const places = stairsSquares(quest).length
  if (heroes.length > places) return `At most ${places} heroes can start this quest`
  if (new Set(heroes.map((h) => h.id)).size !== heroes.length) return 'A hero can be chosen only once'
  const unknown = heroes.find((h) => !rules.heroClasses.some((c) => c.id === h.heroClass))
  if (unknown) return `Unknown hero class: ${unknown.heroClass}`
  if (!options.allowDuplicateClasses && new Set(heroes.map((h) => h.heroClass)).size !== heroes.length) {
    return 'Each hero must have a different class'
  }
  return null
}
