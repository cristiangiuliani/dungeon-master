import { create } from 'zustand'
import { STANDARD_BOARD } from '../data/board'
import { DEFAULT_HEROES, SAMPLE_QUEST } from '../data/sampleQuest'
import {
  applyAction,
  canUndoLastStep,
  createGame,
  type GameAction,
  type GameEvent,
  type GameSetup,
  type GameState,
  type HistoryEntry,
  replay,
} from '../engine/game'

interface GameStore {
  readonly setup: GameSetup
  /** The action log: the only thing that will need persisting. */
  readonly log: readonly GameAction[]
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  /** Events produced by the latest action (or by the game start), shown as "place on the board". */
  readonly lastEvents: readonly GameEvent[]
  /** Why the latest attempted action was refused. */
  readonly lastError: string | null
  dispatch(action: GameAction): boolean
  undoLastStep(): void
  reset(): void
}

const DEFAULT_SETUP: GameSetup = { board: STANDARD_BOARD, quest: SAMPLE_QUEST, heroes: DEFAULT_HEROES }

const freshGame = (setup: GameSetup) => {
  const { state, events } = createGame(setup)
  return { setup, log: [], state, history: [], lastEvents: events, lastError: null }
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...freshGame(DEFAULT_SETUP),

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

  undoLastStep() {
    const { setup, log, history } = get()
    if (!canUndoLastStep(history)) return
    const { state, history: newHistory } = replay(setup, log.slice(0, -1))
    set({ state, log: log.slice(0, -1), history: newHistory, lastEvents: [], lastError: null })
  },

  reset() {
    set(freshGame(get().setup))
  },
}))
