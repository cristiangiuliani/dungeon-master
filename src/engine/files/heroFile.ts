import type { Message } from '../messages'
import { damaged, FileError, list, optStr, readFile, record, str, withOptional } from './fileRead'

/** Marks a file as the heroes' roster exported by this app. */
export const HEROES_FILE_FORMAT = 'dungeon-master-heroes'
export const HEROES_FILE_VERSION = 1

/** A hero of the roster as written in a file: ids and dates stay on the device. */
export interface HeroEntry {
  readonly name: string
  readonly heroClass: string
  /** The picture chosen for the hero, if any. */
  readonly portrait?: string
}

export function heroesToFile(heroes: readonly HeroEntry[]): string {
  const entries = heroes.map(({ name, heroClass, portrait }) => ({ name, heroClass, portrait }))
  return JSON.stringify({ format: HEROES_FILE_FORMAT, version: HEROES_FILE_VERSION, heroes: entries }, null, 2)
}

export type HeroesFileResult = { readonly ok: true; readonly heroes: HeroEntry[] } | { readonly ok: false; readonly reason: Message }

/** Reads a heroes file; every hero must have a name and one of `classIds`. */
export function parseHeroesFile(text: string, classIds: readonly string[]): HeroesFileResult {
  const result = readFile(text, HEROES_FILE_FORMAT, HEROES_FILE_VERSION, 'heroes')
  if (!result.ok) return result
  try {
    const heroes = list(result.data.heroes, 'A hero', (v, what) => {
      const r = record(v, what)
      const name = str(r.name, 'A hero name').trim()
      const heroClass = str(r.heroClass, 'A hero class')
      if (name === '' || name.length > 100) throw new FileError('A hero has no valid name')
      if (!classIds.includes(heroClass)) throw new FileError(`the class "${heroClass}" is unknown`)
      return withOptional({ name, heroClass }, { portrait: optStr(r.portrait, 'A hero portrait') })
    })
    return { ok: true, heroes }
  } catch (e) {
    return damaged(e, 'heroes')
  }
}
