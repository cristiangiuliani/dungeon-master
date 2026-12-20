import { describe, expect, it } from 'vitest'
import { FURNITURE_TYPES, HERO_CLASSES, MONSTER_TYPES } from '../../data/rules'
import { FURNITURE_ART } from './furnitureArt'
import { drawing, LARGE_MONSTERS, MONSTERS, PORTRAITS } from './figures'
import { portraitIds, portraitsOf } from './portraits'

const hero = (id: string, heroClass: string, portrait?: string) => ({ id, heroClass, portrait })

describe('portraits', () => {
  it('gives the chosen portrait, or the first of the class', () => {
    expect([...portraitsOf([hero('a', 'elf', 'f2'), hero('b', 'dwarf')])]).toEqual([
      ['a', 'f2'],
      ['b', 'm1'],
    ])
  })

  it('never gives two heroes of the same class the same portrait', () => {
    expect([...portraitsOf([hero('a', 'elf'), hero('b', 'elf'), hero('c', 'elf')]).values()]).toEqual(['m1', 'm2', 'f1'])
    expect(portraitsOf([hero('a', 'elf', 'f1'), hero('b', 'elf', 'f1')]).get('b')).toBe('m1')
  })

  it('keeps a chosen portrait from a hero of the same class who has chosen none', () => {
    const both = portraitsOf([hero('a', 'elf'), hero('b', 'elf', 'm1')])
    expect([both.get('a'), both.get('b')]).toEqual(['m2', 'm1'])
  })

  it('falls back on the first one for a portrait the app does not know', () => {
    expect(portraitsOf([hero('a', 'wizard', 'x9')]).get('a')).toBe('m1')
    expect(portraitsOf([hero('a', 'bard')]).size).toBe(0)
  })
})

describe('drawings', () => {
  it('are only those of the app, whatever id an imported file has', () => {
    for (const id of ['__proto__', 'constructor', 'toString', 'x9']) {
      expect(drawing(PORTRAITS.elf, id)).toBeUndefined()
      expect(portraitsOf([hero('a', id, id)]).size).toBe(0)
      expect(portraitsOf([hero('a', 'elf', id)]).get('a')).toBe('m1')
    }
  })

  it('cover every class, monster and piece of furniture of the rules pack', () => {
    for (const c of HERO_CLASSES) expect(portraitIds(c.id), c.id).toHaveLength(4)
    for (const m of MONSTER_TYPES) expect((m.size === 2 ? LARGE_MONSTERS : MONSTERS)[m.id], m.id).toBeDefined()
    for (const f of FURNITURE_TYPES) expect(FURNITURE_ART[f.id], f.id).toBeDefined()
  })
})
