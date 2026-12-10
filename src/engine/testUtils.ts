import { parseBoard } from './board'
import { applyAction, createGame, type GameAction, type GameSetup, type GameState, type HeroSetup } from './game'
import type { Quest } from './quest'

/**
 * Small test board (8×5):
 *   x 01234567
 * y0 ........
 * y1 ........
 * y2 .AAA..BB
 * y3 .AAA..BB
 * y4 ........
 */
export const TEST_BOARD = parseBoard(['........', '........', '.AAA..BB', '.AAA..BB', '........'])

export const emptyQuest = (overrides: Partial<Quest> = {}): Quest => ({
  id: 'test',
  title: 'Test',
  stairs: { x: 0, y: 0 },
  doors: [],
  monsters: [],
  traps: [],
  furniture: [],
  blocked: [],
  ...overrides,
})

export const heroes = (count: number): HeroSetup[] =>
  ['h1', 'h2', 'h3', 'h4'].slice(0, count).map((id) => ({ id, name: id, heroClass: 'barbarian' }))

export const setupWith = (quest: Partial<Quest> = {}, heroCount = 1): GameSetup => ({
  board: TEST_BOARD,
  quest: emptyQuest(quest),
  heroes: heroes(heroCount),
})

/** Applies actions in order, failing the test on the first invalid one. */
export function play(setup: GameSetup, actions: GameAction[]): GameState {
  let { state } = createGame(setup)
  for (const action of actions) {
    const result = applyAction(state, action)
    if (!result.ok) throw new Error(`${action.type} failed: ${result.reason}`)
    state = result.state
  }
  return state
}

export const steps = (...coords: [number, number][]): GameAction[] =>
  coords.map(([x, y]) => ({ type: 'step', to: { x, y } }))
