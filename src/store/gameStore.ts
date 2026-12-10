import { create } from 'zustand'
import { STANDARD_BOARD } from '../data/board'
import { DEFAULT_RULES } from '../data/rules'
import { DEFAULT_HEROES, SAMPLE_QUEST } from '../data/sampleQuest'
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
  /** Setup (seed included) + action log: the only things that will need persisting. */
  readonly setup: GameSetup
  readonly log: readonly GameAction[]
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  /** Events produced by the latest action (or by the game start), shown to the players. */
  readonly lastEvents: readonly GameEvent[]
  /** Why the latest attempted action was refused. */
  readonly lastError: string | null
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
  return { setup, log: [], state, history: [], lastEvents: events, lastError: null }
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...freshGame(newSetup()),

  dispatch(action) {
    const { state, log, history } = get()
    const result = applyAction(state, action)
    if (!result.ok) {
      set({ lastError: result.reason })
      return false
    }
    set({
      state: result.state,
      log: [...log, action],
      history: [...history, { action, events: result.events }],
      lastEvents: result.events,
      lastError: null,
    })
    return true
  },

  undoLast() {
    const { setup, log, history } = get()
    if (!canUndoLast(history)) return
    const { state, history: newHistory } = replay(setup, log.slice(0, -1))
    set({ state, log: log.slice(0, -1), history: newHistory, lastEvents: [], lastError: null })
  },

  reset() {
    set(freshGame(newSetup()))
  },
}))
