import { entranceSquares, type Quest, squaresOf2x2 } from './quest/quest'
import { heroClassStats, type RulesPack } from './rules'
import type { HeroSetup } from './game/state'

export interface PartyOptions {
  /** House rule: two heroes may share a class (the base game has one hero per class). */
  readonly allowDuplicateClasses: boolean
}

/** Why this party cannot start the quest, or null if it can. The order of `heroes` is the turn order. */
export function partyError(quest: Quest, heroes: readonly HeroSetup[], rules: RulesPack, options: PartyOptions): string | null {
  if (heroes.length === 0) return 'Choose at least one hero'
  // Heroes outside an entrance door just line up: as many as the stairs would hold.
  const places = quest.entranceDoor ? squaresOf2x2(quest.stairs).length : entranceSquares(quest).length
  if (heroes.length > places) return `At most ${places} heroes can start this quest`
  if (new Set(heroes.map((h) => h.id)).size !== heroes.length) return 'A hero can be chosen only once'
  const unknown = heroes.find((h) => !rules.heroClasses.some((c) => c.id === h.heroClass))
  if (unknown) return `Unknown hero class: ${unknown.heroClass}`
  if (!options.allowDuplicateClasses && new Set(heroes.map((h) => h.heroClass)).size !== heroes.length) {
    return 'Each hero must have a different class'
  }
  return spellElementsError(heroes, rules)
}

/** Each spellcaster takes as many elements as their class allows; no element goes to two heroes. */
function spellElementsError(heroes: readonly HeroSetup[], rules: RulesPack): string | null {
  const known = rules.spellElements ?? []
  const taken = new Set<string>()
  for (const hero of heroes) {
    const groups = heroClassStats(rules, hero.heroClass).spellGroups ?? 0
    const elements = hero.spellElements ?? []
    if (elements.length !== groups) {
      return groups === 0 ? `The ${hero.name} casts no spells` : `The ${hero.name} needs ${groups} spell element${groups > 1 ? 's' : ''}`
    }
    for (const element of elements) {
      if (!known.includes(element)) return `Unknown spell element: ${element}`
      if (taken.has(element)) return `Two heroes cannot share the ${element} spells`
      taken.add(element)
    }
  }
  return null
}

/**
 * Suggested spell elements: casters with fewer groups choose first, taking elements in the rules
 * pack's order (with the base game pack, the Elf gets Earth and the Wizard the other three).
 */
export function suggestedSpellElements(heroes: readonly HeroSetup[], rules: RulesPack): Map<string, string[]> {
  const free = [...(rules.spellElements ?? [])]
  const casters = heroes
    .map((h) => ({ hero: h, groups: heroClassStats(rules, h.heroClass).spellGroups ?? 0 }))
    .filter((c) => c.groups > 0)
    .sort((a, b) => a.groups - b.groups)
  return new Map(casters.map((c) => [c.hero.id, free.splice(0, c.groups)]))
}

/** Spell elements chosen by hand, by hero id. */
export type ElementChoices = Readonly<Record<string, readonly string[]>>

/** The party with its spell elements: those chosen by hand, and for the other casters a suggestion among what is left. */
export function withSpellElements(heroes: readonly HeroSetup[], choices: ElementChoices, rules: RulesPack): HeroSetup[] {
  const taken = new Set(heroes.flatMap((h) => choices[h.id] ?? []))
  const left = { ...rules, spellElements: (rules.spellElements ?? []).filter((e) => !taken.has(e)) }
  const suggested = suggestedSpellElements(
    heroes.filter((h) => !choices[h.id]),
    left,
  )
  return heroes.map((h) => {
    const elements = choices[h.id] ?? suggested.get(h.id)
    return elements ? { ...h, spellElements: elements } : h
  })
}

/**
 * Adds or removes an element of one hero. A teammate who had chosen that element by hand goes back
 * to the suggestion, so it is never left with two heroes.
 */
export function toggleElement(party: readonly HeroSetup[], choices: ElementChoices, heroId: string, element: string): ElementChoices {
  const current = party.find((h) => h.id === heroId)?.spellElements ?? []
  if (current.includes(element)) return { ...choices, [heroId]: current.filter((e) => e !== element) }
  const others = Object.entries(choices).filter(([id, elements]) => id !== heroId && !elements.includes(element))
  return { ...Object.fromEntries(others), [heroId]: [...current, element] }
}
