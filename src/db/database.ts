import Dexie, { type EntityTable, type Transaction } from 'dexie'
import { HERO_CLASSES } from '../data/rules'
import { type GameAction, type GameSetup, type Phase, replay } from '../engine/game/game'
import type { Quest } from '../engine/quest/quest'
import { acceptOldDeaths, dropWanderingAttacks, upgradeLog } from './migrations'

/** What the game list shows without replaying the log. */
export interface GameSummary {
  readonly round: number
  readonly phase: Phase
}

/**
 * A saved game is its setup plus the action log: the state is rebuilt by replaying the log.
 * The setup is stored whole (board, quest, heroes, rules, seed) so that later edits to a quest,
 * a hero or the rules pack never change a game already in progress.
 */
export interface SavedGame {
  readonly id: string
  readonly setup: GameSetup
  readonly log: readonly GameAction[]
  readonly summary: GameSummary
  readonly createdAt: number
  readonly updatedAt: number
}

/** A hero of the players' roster, chosen for each new game. */
export interface SavedHero {
  readonly id: string
  readonly name: string
  readonly heroClass: string
  /** The picture chosen for the hero; without one, the first of the class. */
  readonly portrait?: string
  readonly createdAt: number
}

/** A quest made in the editor. Saved as it is edited: an invalid quest is a draft that cannot be played yet. */
export interface SavedQuest {
  readonly id: string
  readonly quest: Quest
  readonly createdAt: number
  readonly updatedAt: number
}

export const DEFAULT_ROSTER: readonly SavedHero[] = HERO_CLASSES.map((c, i) => ({
  id: `default-${c.id}`,
  name: c.name,
  heroClass: c.id,
  createdAt: i,
}))

export class DungeonDatabase extends Dexie {
  games!: EntityTable<SavedGame, 'id'>
  heroes!: EntityTable<SavedHero, 'id'>
  quests!: EntityTable<SavedQuest, 'id'>

  constructor(name = 'dungeon-master') {
    super(name)
    this.version(1).stores({ games: 'id, updatedAt' })
    this.version(2)
      .stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
      .upgrade((tx) =>
        tx
          .table('games')
          .toCollection()
          .modify((game: { setup: GameSetup; log: GameAction[]; summary?: GameSummary }) => {
            try {
              const { state } = replay(game.setup, game.log)
              game.summary = { round: state.round, phase: state.phase }
            } catch {
              game.summary = { round: 1, phase: 'heroes' }
            }
          }),
      )
    // Versions 3 and 4 upgraded old logs to rules that have changed since: version 5 does it for
    // the First Light rules, starting from whatever an older version left (see upgradeLog).
    this.version(3).stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
    this.version(4).stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
    this.version(5)
      .stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
      .upgrade((tx: Transaction) =>
        tx
          .table('games')
          .toCollection()
          .modify((game: { setup: GameSetup; log: GameAction[] }) => {
            try {
              game.log = upgradeLog(game.setup, game.log)
            } catch {
              // Left as it is: the game list will say it cannot be resumed.
            }
          }),
      )
    // A new database starts with one hero per base class, named after it.
    this.on('populate', (tx: Transaction) =>
      tx.table('heroes').bulkAdd(DEFAULT_ROSTER),
    )
    // First Light wandering monster: it no longer attacks when it appears.
    this.version(6)
      .stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
      .upgrade((tx: Transaction) =>
        tx
          .table('games')
          .toCollection()
          .modify((game: { setup: GameSetup; log: GameAction[] }) => {
            try {
              game.log = dropWanderingAttacks(game.setup, game.log)
            } catch {
              // Left as it is: the game list will say it cannot be resumed.
            }
          }),
      )
    // Rosters created before the default heroes existed get them too.
    this.version(7)
      .stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
      .upgrade(async (tx: Transaction) => {
        const heroes = tx.table('heroes')
        const existing = new Set(await heroes.toCollection().primaryKeys())
        await heroes.bulkAdd(DEFAULT_ROSTER.filter((h) => !existing.has(h.id)))
      })
    // First Light death: a hero who could still heal is no longer killed at once.
    this.version(8)
      .stores({ games: 'id, updatedAt', heroes: 'id, createdAt' })
      .upgrade((tx: Transaction) =>
        tx
          .table('games')
          .toCollection()
          .modify((game: { setup: GameSetup; log: GameAction[] }) => {
            try {
              game.log = acceptOldDeaths(game.setup, game.log)
            } catch {
              // Left as it is: the game list will say it cannot be resumed.
            }
          }),
      )
    // Quests made in the editor.
    this.version(9).stores({ games: 'id, updatedAt', heroes: 'id, createdAt', quests: 'id, updatedAt' })
  }
}
