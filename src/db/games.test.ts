import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import type { GameAction } from '../engine/game/game'
import { replay } from '../engine/game/game'
import { setupWith } from '../engine/testUtils'
import { DEFAULT_ROSTER, DungeonDatabase } from './database'
import { createSavedGame, deleteGame, getGame, listGames, saveGame, saveLog } from './games'
import { addHero, deleteHero, listHeroes } from './heroes'
import { acceptOldDeaths, dropWanderingAttacks, upgradeLog } from './migrations'
import { deleteQuest, listQuests, saveQuest } from './quests'
import { newQuest } from '../engine/quest/questEdit'

let db: DungeonDatabase
let count = 0
const openDb = () => (db = new DungeonDatabase(`test-${++count}`))

afterEach(async () => {
  await db.delete()
})

describe('saved games', () => {
  it('a saved game resumes exactly where it was left', async () => {
    openDb()
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 0 } }] })
    await saveGame(db, createSavedGame('g1', setup, 1))
    const log: GameAction[] = [
      { type: 'startMovement', points: 3 },
      { type: 'step', to: { x: 1, y: 0 } },
    ]
    await saveLog(db, 'g1', log, { round: 1, phase: 'heroes' }, 2)

    const saved = (await getGame(db, 'g1'))!
    expect(saved.log).toEqual(log)
    expect(replay(saved.setup, saved.log).state).toEqual(replay(setup, log).state)
  })

  it('games are listed from the most recently played', async () => {
    openDb()
    await saveGame(db, createSavedGame('old', setupWith(), 1))
    await saveGame(db, createSavedGame('new', setupWith(), 2))
    await saveLog(db, 'old', [{ type: 'endTurn' }], { round: 2, phase: 'heroes' }, 3)
    const games = await listGames(db)
    expect(games.map((g) => g.id)).toEqual(['old', 'new'])
    expect(games[0].summary.round).toBe(2)

    await deleteGame(db, 'old')
    expect((await listGames(db)).map((g) => g.id)).toEqual(['new'])
  })

  it('games saved before the summary existed get one when the database is upgraded', async () => {
    const name = `test-${++count}`
    const v1 = new Dexie(name)
    v1.version(1).stores({ games: 'id, updatedAt' })
    await v1.table('games').put({ id: 'g', setup: setupWith(), log: [{ type: 'endTurn' }], createdAt: 1, updatedAt: 1 })
    v1.close()

    db = new DungeonDatabase(name)
    expect((await getGame(db, 'g'))?.summary).toEqual({ round: 2, phase: 'heroes' })
  })
})

describe('saved game upgrades', () => {
  it('old saved games are upgraded when the database opens', async () => {
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 0 } }] })
    const oldLog: GameAction[] = [
      { type: 'startMovement', points: 3 },
      { type: 'step', to: { x: 1, y: 0 } },
      { type: 'endMovement' },
      { type: 'endTurn' },
    ]
    const name = `test-${++count}`
    const v2 = new Dexie(name)
    v2.version(2).stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
    await v2.table('games').put({ id: 'g', setup, log: oldLog, summary: { round: 1, phase: 'heroes' }, createdAt: 1, updatedAt: 1 })
    v2.close()

    db = new DungeonDatabase(name)
    const saved = (await getGame(db, 'g'))!
    expect(saved.log.map((a) => a.type)).toEqual(['startMovement', 'step', 'resolveTrap'])
    expect(replay(saved.setup, saved.log).state.round).toBe(2)
  })
})

describe('log upgrades to the First Light rules', () => {
  it('a sprung trap ends the turn: the rest of that hero\'s old turn is dropped', () => {
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 0 } }] })
    const oldLog: GameAction[] = [
      { type: 'startMovement', points: 3 },
      { type: 'step', to: { x: 1, y: 0 } },
      { type: 'resolveTrap', damage: 1 },
      { type: 'endMovement' },
      { type: 'searchTraps' },
      { type: 'endTurn' },
      { type: 'startMovement', points: 2 },
      { type: 'step', to: { x: 2, y: 0 } },
    ]
    expect(upgradeLog(setup, oldLog)).toEqual([
      { type: 'startMovement', points: 3 },
      { type: 'step', to: { x: 1, y: 0 } },
      { type: 'resolveTrap', damage: 1 },
      { type: 'startMovement', points: 2 },
      { type: 'step', to: { x: 2, y: 0 } },
    ])
  })

  it('a secret door found is opened by hand before stepping through it', () => {
    const secret = { id: 'secret', a: { x: 2, y: 1 }, b: { x: 2, y: 2 }, secret: true }
    const setup = setupWith({ doors: [secret] })
    // Real old logs found the door with searchTraps, which now finds traps only: such games are
    // deleted, not upgraded (DESIGN.md, Technical choices). This checks the door step alone.
    const oldLog: GameAction[] = [
      { type: 'searchSecretDoors' },
      { type: 'endTurn' },
      { type: 'startMovement', points: 4 },
      ...[{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }].map((to): GameAction => ({ type: 'step', to })),
    ]
    const upgraded = upgradeLog(setup, oldLog)
    expect(upgraded.slice(-2)).toEqual([
      { type: 'openDoor', doorId: 'secret' },
      { type: 'step', to: { x: 2, y: 2 } },
    ])
    expect(replay(setup, upgraded).state.heroes[0].position).toEqual({ x: 2, y: 2 })
  })

  it('a falling block moves the hero out from under it', () => {
    const setup = setupWith({ traps: [{ id: 'block', type: 'block', at: { x: 1, y: 0 } }] })
    const oldLog: GameAction[] = [
      { type: 'startMovement', points: 3 },
      { type: 'step', to: { x: 1, y: 0 } },
      { type: 'endMovement' },
      { type: 'endTurn' },
    ]
    const upgraded = upgradeLog(setup, oldLog)
    expect(upgraded[2]).toMatchObject({ type: 'resolveTrap', damage: 0 })
    expect(upgraded[2]).toHaveProperty('moveTo')
  })
})

describe('log upgrades to the First Light wandering monster', () => {
  it('the damage entered for a wandering monster attack is dropped', () => {
    const setup = setupWith({ doors: [{ id: 'door-a', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }] })
    const oldLog: GameAction[] = [
      { type: 'startMovement', points: 4 },
      ...[{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }].map((to): GameAction => ({ type: 'step', to })),
      { type: 'openDoor', doorId: 'door-a' },
      { type: 'step', to: { x: 2, y: 2 } },
      { type: 'endMovement' },
      { type: 'searchTreasure', draw: { kind: 'wanderingMonster' } },
      { type: 'resolveMonster', damage: 2 },
      { type: 'endTurn' },
    ]
    const upgraded = dropWanderingAttacks(setup, oldLog)
    expect(upgraded).toEqual([...oldLog.slice(0, 8), { type: 'endTurn' }])
    expect(replay(setup, upgraded).state.monsterPlan).toMatchObject({ monsterId: 'wandering-1' })
  })
})

describe('log upgrades to the First Light death rule', () => {
  it('a hero who could heal with a spell, killed at once by an old version, dies on upgrade', () => {
    const setup = {
      ...setupWith({ traps: [{ id: 't1', type: 'spear', at: { x: 0, y: 1 } }] }),
      heroes: [
        { id: 'mage', name: 'Mage', heroClass: 'mage', spellElements: ['earth', 'fire'] },
        { id: 'h2', name: 'Fighter', heroClass: 'hero' },
      ],
    }
    const oldLog: GameAction[] = [
      { type: 'startMovement', points: 3 },
      { type: 'step', to: { x: 0, y: 1 } },
      { type: 'resolveTrap', damage: 4 },
      { type: 'endTurn' },
    ]
    const upgraded = acceptOldDeaths(setup, oldLog)
    expect(upgraded).toEqual([...oldLog.slice(0, 3), { type: 'acceptDeath' }, { type: 'endTurn' }])
    const { state } = replay(setup, upgraded)
    expect(state.heroes[0].dead).toBe(true)
    expect(state.round).toBe(2)
    expect(state.activeHeroId).toBe('h2')
  })
})

describe('hero roster', () => {
  it('a new roster starts with one hero per base class', async () => {
    openDb()
    expect((await listHeroes(db)).map((h) => h.name)).toEqual(['Barbarian', 'Dwarf', 'Elf', 'Wizard'])
  })

  it('a roster saved before the default heroes existed gets them on upgrade', async () => {
    const name = `test-${++count}`
    const old = new Dexie(name)
    old.version(6).stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
    await old.table('heroes').add({ id: 'g', name: 'Grom', heroClass: 'barbarian', createdAt: 5000 })
    old.close()

    db = new DungeonDatabase(name)
    expect((await listHeroes(db)).map((h) => h.name)).toEqual(['Barbarian', 'Dwarf', 'Elf', 'Wizard', 'Grom'])
  })

  it('heroes are kept in the order they were created', async () => {
    openDb()
    await addHero(db, { id: 'b', name: ' Grom ', heroClass: 'barbarian', createdAt: 2000 })
    await addHero(db, { id: 'a', name: 'Lia', heroClass: 'elf', createdAt: 1000 })
    const defaults = DEFAULT_ROSTER.map((h) => h.name)
    expect((await listHeroes(db)).map((h) => h.name)).toEqual([...defaults, 'Lia', 'Grom'])

    await deleteHero(db, 'a')
    expect((await listHeroes(db)).map((h) => h.id)).toEqual([...DEFAULT_ROSTER.map((h) => h.id), 'b'])
  })

  it('a hero needs a name', async () => {
    openDb()
    await expect(addHero(db, { id: 'x', name: '  ', heroClass: 'elf', createdAt: 1 })).rejects.toThrow(/name/)
  })
})

describe('saved quests', () => {
  it('quests are saved as they are edited and listed from the most recent', async () => {
    openDb()
    const quest = newQuest('q1', 'First', 'orc')
    await saveQuest(db, quest, 1)
    await saveQuest(db, newQuest('q2', 'Second', 'orc'), 2)
    await saveQuest(db, { ...quest, title: 'First, edited' }, 3)
    const saved = await listQuests(db)
    expect(saved.map((q) => q.quest.title)).toEqual(['First, edited', 'Second'])
    expect(saved[0]).toMatchObject({ createdAt: 1, updatedAt: 3 })
    await deleteQuest(db, 'q1')
    expect((await listQuests(db)).map((q) => q.id)).toEqual(['q2'])
  })
})
