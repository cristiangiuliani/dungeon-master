import { create } from 'zustand'
import { HERO_CLASSES, POTIONS, WEAPONS, DEFAULT_RULES, FURNITURE_TYPES, MONSTER_TYPES, SPELLS, TRAP_TYPES } from '../data/rules'
import { type Message, messageText } from '../engine/messages'
import { type LanguageCode, languageOf } from '../engine/quest/languages'
import { en, type Texts } from './en'
import { de } from './de'
import { es } from './es'
import { fr } from './fr'
import { it } from './it'
import { nl } from './nl'
import { pt } from './pt'

/** The languages of the app's own texts, English first: the default. */
export const CATALOGUES: Readonly<Partial<Record<LanguageCode, Texts>>> = { en, it, es, fr, de, nl, pt }
export const UI_LANGUAGES = Object.keys(CATALOGUES) as LanguageCode[]

/** Where the language the players chose is kept: only a choice made by hand, never the browser's. */
export const LANGUAGE_KEY = 'dungeon-master.language'

/**
 * The language to show: the one chosen by hand on this device, else the first of the browser's that
 * the app has, else English.
 */
export function pickLanguage(saved: string | null, browser: readonly string[]): LanguageCode {
  const known = (tag: string | null) => {
    const code = tag === null ? undefined : languageOf(tag)
    return code && CATALOGUES[code] ? code : undefined
  }
  return known(saved) ?? browser.map(known).find((c) => c !== undefined) ?? 'en'
}

function readSaved(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_KEY)
  } catch {
    return null
  }
}

const browserLanguages = (): readonly string[] =>
  typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]

const showLanguage = (code: LanguageCode) => {
  if (typeof document !== 'undefined') document.documentElement.lang = code
}

interface LanguageStore {
  readonly language: LanguageCode
  readonly setLanguage: (code: LanguageCode) => void
}

export const useLanguage = create<LanguageStore>((set) => {
  const language = pickLanguage(readSaved(), browserLanguages())
  showLanguage(language)
  return {
    language,
    setLanguage: (code) => {
      try {
        localStorage.setItem(LANGUAGE_KEY, code)
      } catch {
        // A browser that keeps nothing still shows the language until the page is closed.
      }
      showLanguage(code)
      set({ language: code })
    },
  }
})

const textsOf = (code: LanguageCode): Texts => CATALOGUES[code] ?? en

/** The texts in the players' language; the component draws again when it changes. */
export const useT = (): Texts => textsOf(useLanguage((s) => s.language))

/** The texts in the players' language, for what cannot use hooks (the error screen). */
export const currentTexts = (): Texts => textsOf(useLanguage.getState().language)

// --- The default rules pack ------------------------------------------------
// A rules pack holds names in English. Those of the default pack are shown in the players' language;
// a name the user changed (a pack of their own, a renamed class) is shown as it is.

const lookup = <T,>(table: object, id: string): T | undefined => (table as Record<string, T | undefined>)[id]

/** The name of a piece of the default pack, if `name` is still its default name. */
function packName<T extends { id: string; name: string }>(list: readonly T[], id: string, name: string, translated: (id: string) => string | undefined) {
  return list.some((x) => x.id === id && x.name === name) ? (translated(id) ?? name) : name
}

export const heroClassName = (t: Texts, id: string, name = HERO_CLASSES.find((c) => c.id === id)?.name ?? id) =>
  packName(HERO_CLASSES, id, name, (i) => lookup(t.rules.heroClasses, i))
export const monsterName = (t: Texts, id: string, name = MONSTER_TYPES.find((m) => m.id === id)?.name ?? id) =>
  packName(MONSTER_TYPES, id, name, (i) => lookup(t.rules.monsters, i))
export const trapName = (t: Texts, id: string, name = TRAP_TYPES.find((x) => x.id === id)?.name ?? id) =>
  packName(TRAP_TYPES, id, name, (i) => lookup<{ name: string }>(t.rules.traps, i)?.name)
export const trapEffect = (t: Texts, id: string) => lookup<{ effect: string }>(t.rules.traps, id)?.effect ?? TRAP_TYPES.find((x) => x.id === id)?.effect ?? ''
export const furnitureName = (t: Texts, id: string, name = FURNITURE_TYPES.find((f) => f.id === id)?.name ?? id) =>
  packName(FURNITURE_TYPES, id, name, (i) => lookup(t.rules.furniture, i))
export const spellName = (t: Texts, id: string, name = SPELLS.find((s) => s.id === id)?.name ?? id) =>
  packName(SPELLS, id, name, (i) => lookup<{ name: string }>(t.rules.spells, i)?.name)
export const spellDescription = (t: Texts, id: string) =>
  lookup<{ description: string }>(t.rules.spells, id)?.description ?? SPELLS.find((s) => s.id === id)?.description ?? ''
export const potionDescription = (t: Texts, id: string) =>
  lookup<{ description: string }>(t.rules.potions, id)?.description ?? POTIONS.find((p) => p.id === id)?.description ?? ''
export const elementName = (t: Texts, id: string) => lookup<string>(t.rules.elements, id) ?? id.charAt(0).toUpperCase() + id.slice(1)

/**
 * An item a hero carries, held under its English name: potions, weapons and the tool kit of the
 * default pack are translated, anything else (a card's item, a quest's treasure) is shown as written.
 */
export function itemName(t: Texts, name: string): string {
  const potion = POTIONS.find((p) => p.name === name)
  if (potion) return lookup<{ name: string }>(t.rules.potions, potion.id)?.name ?? name
  const weapon = WEAPONS.find((w) => w.name === name)
  if (weapon) return lookup<string>(t.rules.weapons, weapon.id) ?? name
  return name === DEFAULT_RULES.toolKitItem ? t.rules.toolKit : name
}

/** A hero's name: the default heroes are named after their class, and so are translated with it. */
export function heroName(t: Texts, name: string): string {
  const cls = HERO_CLASSES.find((c) => c.name === name)
  return cls ? heroClassName(t, cls.id) : name
}

// --- What the engine says --------------------------------------------------

/** How the names of the default rules pack in a message's values are shown. */
const VALUE_NAMES: Readonly<Record<string, (t: Texts, name: string) => string>> = {
  name: heroName,
  tool: itemName,
  element: elementName,
}

/** A message of the engine in the language of `t`, with the default pack's names in it translated too. */
export function say(t: Texts, message: Message): string {
  const values = message.values && Object.fromEntries(
    Object.entries(message.values).map(([key, value]) => [key, typeof value === 'string' && VALUE_NAMES[key] ? VALUE_NAMES[key](t, value) : value]),
  )
  return messageText(t.engine, values ? { ...message, values } : message)
}
