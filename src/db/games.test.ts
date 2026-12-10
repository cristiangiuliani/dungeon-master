import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { replay } from '../engine/game'
import { setupWith } from '../engine/testUtils'
import { DungeonDatabase } from './database'
import { createSavedGame, deleteGame, latestGame, saveGame, saveLog } from './games'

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
    const log = [{ type: 'startMovement', points: 3 }, { type: 'step', to: { x: 1, y: 0 } }] as const
    await saveLog(db, 'g1', log, 2)

    const saved = (await latestGame(db))!
    expect(saved.log).toEqual(log)
    expect(replay(saved.setup, saved.log).state).toEqual(replay(setup, log).state)
  })

  it('the latest played game is the one resumed', async () => {
    openDb()
    await saveGame(db, createSavedGame('old', setupWith(), 1))
    await saveGame(db, createSavedGame('new', setupWith(), 2))
    await saveLog(db, 'old', [{ type: 'endTurn' }], 3)
    expect((await latestGame(db))?.id).toBe('old')

    await deleteGame(db, 'old')
    expect((await latestGame(db))?.id).toBe('new')
  })

  it('no saved game means a new one starts', async () => {
    openDb()
    expect(await latestGame(db)).toBeUndefined()
  })
})
