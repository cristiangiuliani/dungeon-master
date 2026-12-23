import { describe, expect, it } from 'vitest'
import { STANDARD_BOARD } from '../../data/board'
import { QUESTS } from '../../data/quests'
import { DEFAULT_RULES, FURNITURE_TYPES } from '../../data/rules'
import type { GameAction, GameSetup } from '../game/game'
import { GAME_FILE_FORMAT, gameFileName, gameToFile, parseGameFile } from './gameFile'
import { parseHeroesFile, heroesToFile } from './heroFile'
import { setupWith, steps, TEST_BOARD, inEnglish } from '../testUtils'

const log: GameAction[] = [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0]), { type: 'endMovement' }, { type: 'endTurn' }]
const createdAt = Date.UTC(2026, 11, 13)

const realSetup: GameSetup = {
  board: STANDARD_BOARD,
  quest: QUESTS[0],
  heroes: [
    { id: 'b', name: 'Barbarian', heroClass: 'barbarian', portrait: 'f1' },
    { id: 'w', name: 'Wizard', heroClass: 'wizard', spellElements: ['fire', 'water', 'air'] },
  ],
  rules: DEFAULT_RULES,
  seed: 12345,
}

/** A test game the app could have started: its quest passes validation. */
const testSetup = () => setupWith({ objective: { text: 'Explore', goal: { kind: 'other' } } })
const TEST = { board: TEST_BOARD, furniture: FURNITURE_TYPES }
const REAL = { board: STANDARD_BOARD, furniture: FURNITURE_TYPES }

const withGame = (game: unknown) => JSON.stringify({ format: GAME_FILE_FORMAT, version: 1, game })

describe('saved game files', () => {
  it('a saved game exported to a file reads back the same, with its summary', () => {
    const setup = { ...testSetup(), heroes: setupWith({}, 2).heroes }
    const result = parseGameFile(gameToFile({ setup, log, createdAt }), TEST)
    expect(result).toEqual({ ok: true, game: { setup, log, createdAt }, summary: { round: 1, phase: 'heroes' } })
  })

  it('the real board, a built-in quest and the default rules pack read back the same', () => {
    const result = parseGameFile(gameToFile({ setup: realSetup, log: [], createdAt }), REAL)
    expect(result).toEqual({ ok: true, game: { setup: realSetup, log: [], createdAt }, summary: { round: 1, phase: 'heroes' } })
  })

  it('the file name comes from the quest title and the start date', () => {
    expect(gameFileName(testSetup(), createdAt)).toBe('test-2026-12-13.game.json')
  })

  it('a game whose log cannot be replayed is refused', () => {
    const file = JSON.parse(gameToFile({ setup: testSetup(), log, createdAt }))
    file.game.log = [{ type: 'endMovement' }]
    expect(inEnglish(parseGameFile(JSON.stringify(file), TEST))).toEqual({
      ok: false,
      reason: 'The saved game cannot be resumed by this version of the app',
    })
  })

  it('unknown actions and damaged setups are refused', () => {
    const file = JSON.parse(gameToFile({ setup: testSetup(), log, createdAt }))
    expect(inEnglish(parseGameFile(withGame({ ...file.game, log: [{ type: 'deleteEverything' }] }), TEST))).toEqual({
      ok: false,
      reason: 'The saved game file is damaged: An action is unknown',
    })
    expect(inEnglish(parseGameFile(withGame({ ...file.game, setup: { ...file.game.setup, boardRows: ['..', '.'] } }), TEST))).toEqual({
      ok: false,
      reason: 'The saved game file is damaged: The board is not valid',
    })
    expect(inEnglish(parseGameFile(gameToFile({ setup: testSetup(), log, createdAt }).replace('dungeon-master-game', 'other'), TEST)).ok).toBe(false)
  })
})

describe('saved game files from outside the app', () => {
  const file = () => JSON.parse(gameToFile({ setup: testSetup(), log, createdAt }))

  it('a game on another board is refused', () => {
    expect(inEnglish(parseGameFile(gameToFile({ setup: testSetup(), log, createdAt }), REAL))).toEqual({
      ok: false,
      reason: 'The saved game was played on a board this app does not have',
    })
  })

  it('a quest with a type the rules pack does not know is refused', () => {
    const f = file()
    f.game.setup.quest.wanderingMonster = 'troll'
    expect(inEnglish(parseGameFile(JSON.stringify(f), TEST))).toEqual({
      ok: false,
      reason: 'The saved game file is damaged: The wandering monster is of unknown type "troll"',
    })
  })

  it('a wandering monster missing from the game rules pack is refused', () => {
    const f = file()
    f.game.setup.rules.monsters = f.game.setup.rules.monsters.filter((m: { id: string }) => m.id !== 'orc')
    expect(inEnglish(parseGameFile(JSON.stringify(f), TEST))).toEqual({
      ok: false,
      reason: 'The saved game file is damaged: The wandering monster is of unknown type "orc"',
    })
  })

  it('a party the app could not have started is refused', () => {
    const f = file()
    f.game.setup.heroes = [{ id: 'h', name: 'Ghost', heroClass: 'ghost' }]
    expect(inEnglish(parseGameFile(JSON.stringify(f), TEST))).toEqual({ ok: false, reason: 'The saved game file is damaged: Unknown hero class: ghost' })
  })

  it('a start date later than any date can hold is refused', () => {
    expect(inEnglish(parseGameFile(withGame({ ...file().game, createdAt: 9e15 }), TEST)).ok).toBe(false)
  })
})

describe('heroes files', () => {
  it('the roster exported to a file reads back as names and classes', () => {
    const roster = [
      { id: 'x', name: 'Grom', heroClass: 'dwarf', createdAt: 1 },
      { id: 'y', name: 'Lia', heroClass: 'elf', createdAt: 2 },
    ]
    expect(inEnglish(parseHeroesFile(heroesToFile(roster), ['dwarf', 'elf']))).toEqual({
      ok: true,
      heroes: [
        { name: 'Grom', heroClass: 'dwarf' },
        { name: 'Lia', heroClass: 'elf' },
      ],
    })
  })

  it('a hero of an unknown class, or without a name, is refused', () => {
    expect(inEnglish(parseHeroesFile(heroesToFile([{ name: 'Grom', heroClass: 'paladin' }]), ['dwarf']))).toEqual({
      ok: false,
      reason: 'The heroes file is damaged: the class "paladin" is unknown',
    })
    expect(inEnglish(parseHeroesFile(heroesToFile([{ name: ' ', heroClass: 'dwarf' }]), ['dwarf'])).ok).toBe(false)
    expect(inEnglish(parseHeroesFile('[]', ['dwarf']))).toEqual({ ok: false, reason: 'The file is not a heroes file' })
  })
})
