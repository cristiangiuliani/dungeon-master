import { create } from 'zustand'
import { db } from '../db'
import { createSavedGame, deleteGame, getGame, saveGame, saveLog } from '../db/games'
import {
  applyAction,
  canUndoLast,
  createGame,
  type GameAction,
  type GameEvent,
  type GameSetup,
  type GameState,
  type HistoryEntry,
  replay,
} from '../engine/game'

/** The game being played: setup (seed included) and action log are what gets saved. */
export interface ActiveGame {
  readonly id: string
  readonly setup: GameSetup
  readonly log: readonly GameAction[]
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  /** Events produced by the latest action (or by the game start), shown to the players. */
  readonly lastEvents: readonly GameEvent[]
  /** Why the latest attempted action was refused. */
  readonly lastError: string | null
}

interface GameStore {
  readonly game: ActiveGame | null
  /** Starts and saves a new game with this quest, party and rules (a new seed is drawn). */
  startGame(setup: Omit<GameSetup, 'seed'>): void
  /** Opens a saved game. Returns why it could not be resumed, or null. */
  openGame(id: string): Promise<string | null>
  closeGame(): void
  dispatch(action: GameAction): boolean
  undoLast(): void
  /** Starts the same quest again with the same party, replacing the saved game. */
  restart(): void
}

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

function newGame(setup: GameSetup): ActiveGame {
  const { state, events } = createGame(setup)
  return { id: crypto.randomUUID(), setup, log: [], state, history: [], lastEvents: events, lastError: null }
}

/** Writes happen in the background: a failed write must not stop the game at the table. */
const persist = (write: Promise<unknown>) => void write.catch((error) => console.error('Could not save the game', error))

const persistLog = (game: ActiveGame) =>
  persist(saveLog(db, game.id, game.log, { round: game.state.round, phase: game.state.phase }, Date.now()))

export const useGameStore = create<GameStore>((set, get) => ({
  game: null,

  startGame(setup) {
    const game = newGame({ ...setup, seed: newSeed() })
    set({ game })
    persist(saveGame(db, createSavedGame(game.id, game.setup, Date.now())))
  },

  async openGame(id) {
    const saved = await getGame(db, id)
    if (!saved) return 'This game no longer exists'
    try {
      const { state, history } = replay(saved.setup, saved.log)
      set({ game: { id, setup: saved.setup, log: saved.log, state, history, lastEvents: [], lastError: null } })
      return null
    } catch (error) {
      console.error('Could not resume the saved game', error)
      return 'This game was saved by an older version of the app and cannot be resumed'
    }
  },

  closeGame() {
    set({ game: null })
  },

  dispatch(action) {
    const game = get().game
    if (!game) return false
    const result = applyAction(game.state, action)
    if (!result.ok) {
      set({ game: { ...game, lastError: result.reason } })
      return false
    }
    const next: ActiveGame = {
      ...game,
      state: result.state,
      log: [...game.log, action],
      history: [...game.history, { action, events: result.events }],
      lastEvents: result.events,
      lastError: null,
    }
    set({ game: next })
    persistLog(next)
    return true
  },

  undoLast() {
    const game = get().game
    if (!game || !canUndoLast(game.history)) return
    const log = game.log.slice(0, -1)
    const { state, history } = replay(game.setup, log)
    const next: ActiveGame = { ...game, log, state, history, lastEvents: [], lastError: null }
    set({ game: next })
    persistLog(next)
  },

  restart() {
    const previous = get().game
    if (!previous) return
    const game = newGame({ ...previous.setup, seed: newSeed() })
    set({ game })
    persist(deleteGame(db, previous.id).then(() => saveGame(db, createSavedGame(game.id, game.setup, Date.now()))))
  },
}))
