import type { HeroSetup } from '../../engine/game/game'
import { drawing, PORTRAITS } from './figures'

/** The portraits a class can have; none for a class the app has no drawings for. */
export const portraitIds = (heroClass: string): readonly string[] => Object.keys(drawing(PORTRAITS, heroClass) ?? {})

/**
 * The portrait of each hero by hero id: the chosen one, or the first free one of their class. Two
 * heroes of the same class never look alike (decided with the user): what a hero has chosen comes
 * before what another gets by default, and of two who chose the same one the later changes.
 */
export function portraitsOf(heroes: readonly Pick<HeroSetup, 'id' | 'heroClass' | 'portrait'>[]): ReadonlyMap<string, string> {
  const portraits = new Map<string, string>()
  const taken = new Set<string>()
  const give = (hero: { id: string; heroClass: string }, portrait: string) => {
    portraits.set(hero.id, portrait)
    taken.add(`${hero.heroClass}-${portrait}`)
  }
  const isFree = (heroClass: string, portrait: string) => !taken.has(`${heroClass}-${portrait}`)
  for (const hero of heroes) {
    const { heroClass, portrait } = hero
    if (portrait !== undefined && portraitIds(heroClass).includes(portrait) && isFree(heroClass, portrait)) give(hero, portrait)
  }
  for (const hero of heroes) {
    if (portraits.has(hero.id)) continue
    const all = portraitIds(hero.heroClass)
    const portrait = all.find((p) => isFree(hero.heroClass, p)) ?? all[0]
    if (portrait !== undefined) give(hero, portrait)
  }
  return portraits
}
