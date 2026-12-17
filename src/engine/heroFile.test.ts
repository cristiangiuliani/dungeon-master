import { describe, expect, it } from 'vitest'
import { heroesToFile, parseHeroesFile } from './heroFile'

describe('heroes file', () => {
  it('keeps the portrait, and reads heroes saved without one', () => {
    const heroes = [
      { name: 'Runa', heroClass: 'barbarian', portrait: 'f1' },
      { name: 'Old hero', heroClass: 'elf' },
    ]
    expect(parseHeroesFile(heroesToFile(heroes), ['barbarian', 'elf'])).toEqual({ ok: true, heroes })
  })

  it('refuses a portrait that is not a text', () => {
    const text = heroesToFile([{ name: 'Runa', heroClass: 'elf', portrait: 'f1' }]).replace('"f1"', '7')
    expect(parseHeroesFile(text, ['elf']).ok).toBe(false)
  })
})
