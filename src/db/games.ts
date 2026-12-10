import type { GameAction, GameSetup } from '../engine/game'
import type { DungeonDatabase, SavedGame } from './database'

export function createSavedGame(id: string, setup: GameSetup, now: number): SavedGame {
  return { id, setup, log: [], createdAt: now, updatedAt: now }
}

export async function saveGame(db: DungeonDatabase, game: SavedGame): Promise<void> {
  await db.games.put(game)
}

export async function saveLog(db: DungeonDatabase, id: string, log: readonly GameAction[], now: number): Promise<void> {
  await db.games.update(id, { log: [...log], updatedAt: now })
}

/** The most recently played game, to resume it when the app opens. */
export async function latestGame(db: DungeonDatabase): Promise<SavedGame | undefined> {
  return db.games.orderBy('updatedAt').last()
}

export async function deleteGame(db: DungeonDatabase, id: string): Promise<void> {
  await db.games.delete(id)
}
