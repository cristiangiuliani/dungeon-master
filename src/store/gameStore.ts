import { create } from 'zustand'
import type { Message } from '../engine/messages'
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
} from '../engine/game/game'

/** What an action made happen, kept on screen until the players have dealt with it at the table. */
export interface NewsEntry {
  /** Length of the log after the action; 0 for what is there when the game starts. */
  readonly at: number
  readonly events: readonly GameEvent[]
}

/** The game being played: setup (seed included) and action log are what gets saved. */
export interface ActiveGame {
  readonly id: string
  readonly setup: GameSetup
  readonly log: readonly GameAction[]
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  /** Events produced by the latest action (or by the game start), shown to the players. */
  readonly lastEvents: readonly GameEvent[]
  /** Events the players have not confirmed yet ("Done"), oldest first. */
  readonly news: readonly NewsEntry[]
  /**
   * How many actions of the log each tap added, latest last: they are undone together. Not saved:
   * after resuming a game, the actions already in the log are undone one by one.
   */
  readonly taps: readonly number[]
  /** Why the latest attempted action was refused. */
  readonly lastError: Message | null
}

interface GameStore {
  readonly game: ActiveGame | null
  /** Starts and saves a new game with this quest, party and rules (a new seed is drawn). */
  startGame(setup: Omit<GameSetup, 'seed'>): void
  /** Opens a saved game. Returns why it could not be resumed, or null. */
  /** Null when the game is open; `missing`: deleted meanwhile; `tooOld`: its log no longer replays. */
  openGame(id: string): Promise<'missing' | 'tooOld' | null>
  closeGame(): void
  /** Applies the actions of one tap, all or none; they are also undone together. */
  dispatch(...actions: GameAction[]): boolean
  /** The players have read the news and placed the pieces. */
  dismissNews(): void
  undoLast(): void
  /** Starts the same quest again with the same party, replacing the saved game. */
  restart(): void
}

const lastTapSize = (game: ActiveGame) => game.taps.at(-1) ?? 1

/** The last tap can be undone only if none of its actions gave hidden information. */
export const canUndo = (game: ActiveGame): boolean =>
  Array.from({ length: lastTapSize(game) }, (_, i) => game.history.slice(0, game.history.length - i)).every(canUndoLast)

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

function newGame(setup: GameSetup): ActiveGame {
  const { state, events } = createGame(setup)
  return { id: crypto.randomUUID(), setup, log: [], state, history: [], lastEvents: events, news: [{ at: 0, events }], taps: [], lastError: null }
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
    if (!saved) return 'missing'
    try {
      const { state, history } = replay(saved.setup, saved.log)
      // A game left before its first action still has everything to place.
      const news = saved.log.length === 0 ? [{ at: 0, events: createGame(saved.setup).events }] : []
      set({ game: { id, setup: saved.setup, log: saved.log, state, history, lastEvents: [], news, taps: [], lastError: null } })
      return null
    } catch (error) {
      console.error('Could not resume the saved game', error)
      return 'tooOld'
    }
  },

  closeGame() {
    set({ game: null })
  },

  dispatch(...actions) {
    const game = get().game
    if (!game) return false
    let { state } = game
    const entries: HistoryEntry[] = []
    for (const action of actions) {
      const result = applyAction(state, action)
      if (!result.ok) {
        set({ game: { ...game, lastError: result.reason } })
        return false
      }
      state = result.state
      entries.push({ action, events: result.events })
    }
    const log = [...game.log, ...actions]
    const events = entries.flatMap((e) => e.events)
    const next: ActiveGame = {
      ...game,
      state,
      log,
      history: [...game.history, ...entries],
      lastEvents: events,
      news: events.length > 0 ? [...game.news, { at: log.length, events }] : game.news,
      taps: [...game.taps, actions.length],
      lastError: null,
    }
    set({ game: next })
    persistLog(next)
    return true
  },

  dismissNews() {
    const game = get().game
    if (game) set({ game: { ...game, news: [] } })
  },

  undoLast() {
    const game = get().game
    if (!game || !canUndo(game)) return
    const log = game.log.slice(0, game.log.length - lastTapSize(game))
    const { state, history } = replay(game.setup, log)
    const news = game.news.filter((n) => n.at <= log.length)
    const next: ActiveGame = { ...game, log, state, history, lastEvents: [], news, taps: game.taps.slice(0, -1), lastError: null }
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
