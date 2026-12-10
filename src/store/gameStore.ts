import { create } from 'zustand'
import { STANDARD_BOARD } from '../data/board'
import { DEFAULT_RULES } from '../data/rules'
import { DEFAULT_HEROES, SAMPLE_QUEST } from '../data/sampleQuest'
import { db } from '../db'
import { createSavedGame, deleteGame, latestGame, saveGame, saveLog } from '../db/games'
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

interface GameStore {
  /** False until the saved game (if any) has been loaded. */
  readonly ready: boolean
  readonly gameId: string
  /** Setup (seed included) + action log: the only things persisted. */
  readonly setup: GameSetup
  readonly log: readonly GameAction[]
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  /** Events produced by the latest action (or by the game start), shown to the players. */
  readonly lastEvents: readonly GameEvent[]
  /** Why the latest attempted action was refused. */
  readonly lastError: string | null
  /** Loads the latest saved game, or starts and saves a new one. Safe to call more than once. */
  load(): Promise<void>
  dispatch(action: GameAction): boolean
  undoLast(): void
  reset(): void
}

const newSetup = (): GameSetup => ({
  board: STANDARD_BOARD,
  quest: SAMPLE_QUEST,
  heroes: DEFAULT_HEROES,
  rules: DEFAULT_RULES,
  seed: Math.floor(Math.random() * 2 ** 31),
})

const freshGame = (setup: GameSetup) => {
  const { state, events } = createGame(setup)
  return { gameId: crypto.randomUUID(), setup, log: [], state, history: [], lastEvents: events, lastError: null }
}

/** Writes happen in the background: a failed write must not stop the game at the table. */
const persist = (write: Promise<void>) => write.catch((error) => console.error('Could not save the game', error))

let loading: Promise<void> | null = null

export const useGameStore = create<GameStore>((set, get) => ({
  ready: false,
  ...freshGame(newSetup()),

  load() {
    loading ??= (async () => {
      const saved = await latestGame(db).catch(() => undefined)
      if (saved) {
        try {
          const { state, history } = replay(saved.setup, saved.log)
          set({ ready: true, gameId: saved.id, setup: saved.setup, log: saved.log, state, history, lastEvents: [], lastError: null })
          return
        } catch (error) {
          console.error('Could not resume the saved game', error)
        }
      }
      const game = freshGame(newSetup())
      set({ ...game, ready: true, lastError: saved ? 'The saved game could not be resumed: a new game was started.' : null })
      await persist(saveGame(db, createSavedGame(game.gameId, game.setup, Date.now())))
    })()
    return loading
  },

  dispatch(action) {
    const { gameId, state, log, history } = get()
    const result = applyAction(state, action)
    if (!result.ok) {
      set({ lastError: result.reason })
      return false
    }
    const newLog = [...log, action]
    set({
      state: result.state,
      log: newLog,
      history: [...history, { action, events: result.events }],
      lastEvents: result.events,
      lastError: null,
    })
    void persist(saveLog(db, gameId, newLog, Date.now()))
    return true
  },

  undoLast() {
    const { gameId, setup, log, history } = get()
    if (!canUndoLast(history)) return
    const newLog = log.slice(0, -1)
    const { state, history: newHistory } = replay(setup, newLog)
    set({ state, log: newLog, history: newHistory, lastEvents: [], lastError: null })
    void persist(saveLog(db, gameId, newLog, Date.now()))
  },

  reset() {
    const previous = get().gameId
    const game = freshGame(newSetup())
    set(game)
    void persist(
      deleteGame(db, previous).then(() => saveGame(db, createSavedGame(game.gameId, game.setup, Date.now()))),
    )
  },
}))
