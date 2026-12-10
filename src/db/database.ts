import Dexie, { type EntityTable } from 'dexie'
import type { GameAction, GameSetup } from '../engine/game'

/**
 * A saved game is its setup plus the action log: the state is rebuilt by replaying the log.
 * The setup is stored whole (board, quest, heroes, rules, seed) so that later edits to a quest
 * or to the rules pack never change a game already in progress.
 */
export interface SavedGame {
  readonly id: string
  readonly setup: GameSetup
  readonly log: readonly GameAction[]
  readonly createdAt: number
  readonly updatedAt: number
}

export class DungeonDatabase extends Dexie {
  games!: EntityTable<SavedGame, 'id'>

  constructor(name = 'dungeon-master') {
    super(name)
    this.version(1).stores({ games: 'id, updatedAt' })
  }
}
