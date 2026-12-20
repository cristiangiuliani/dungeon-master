import type { GameAction, GameSetup } from '../engine/game/game'
import type { DungeonDatabase, GameSummary, SavedGame } from './database'

export function createSavedGame(id: string, setup: GameSetup, now: number): SavedGame {
  return { id, setup, log: [], summary: { round: 1, phase: 'heroes' }, createdAt: now, updatedAt: now }
}

export async function saveGame(db: DungeonDatabase, game: SavedGame): Promise<void> {
  await db.games.put(game)
}

export async function saveLog(
  db: DungeonDatabase,
  id: string,
  log: readonly GameAction[],
  summary: GameSummary,
  now: number,
): Promise<void> {
  await db.games.update(id, { log: [...log], summary, updatedAt: now })
}

export async function getGame(db: DungeonDatabase, id: string): Promise<SavedGame | undefined> {
  return db.games.get(id)
}

/** Saved games, the most recently played first. */
export async function listGames(db: DungeonDatabase): Promise<SavedGame[]> {
  return db.games.orderBy('updatedAt').reverse().toArray()
}

export async function deleteGame(db: DungeonDatabase, id: string): Promise<void> {
  await db.games.delete(id)
}
