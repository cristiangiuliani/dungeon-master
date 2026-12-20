import { type Coord, sameSquare, squareKey } from '../board/coords'
import type { QuestNote } from '../quest/quest'
import { type GameEvent, type GameState, isQuestOver, livingHeroes, nobodyInPlay } from './state'

/**
 * Quest notes, objective and end of quest (docs/quest-editor.md, texts, and docs/rules/end-of-quest.md).
 * Checked after every action that was valid while the quest was still going on, so a note or the
 * objective is caught whatever caused it.
 */
export function followQuest(state: GameState, events: readonly GameEvent[]): [GameState, GameEvent[]] {
  const added: GameEvent[] = []
  let current = state

  if (!current.objectiveDone && objectiveMet(current, events)) {
    current = { ...current, objectiveDone: true }
    added.push({ type: 'objectiveAchieved' })
  }

  const triggered = (current.setup.quest.notes ?? []).filter((n) => !current.notesRead.has(n.id) && isTriggered(current, n))
  if (triggered.length > 0) {
    const notesRead = new Set(current.notesRead)
    for (const note of triggered) {
      notesRead.add(note.id)
      added.push({ type: 'noteShown', noteId: note.id })
    }
    current = { ...current, notesRead }
  }

  current = endQuestIfEmpty(current)
  if (isQuestOver(current)) {
    added.push({ type: 'questEnded', outcome: current.phase as 'victory' | 'unfinished' | 'defeat', rewardEach: rewardEach(current) })
  }
  return [current, added]
}

function objectiveMet(state: GameState, events: readonly GameEvent[]): boolean {
  const goal = state.setup.quest.objective?.goal
  if (goal?.kind === 'treasure') return events.some((e) => e.type === 'treasureFound' && e.treasureId === goal.treasureId)
  if (goal?.kind === 'monster') return events.some((e) => e.type === 'monsterKilled' && e.monsterId === goal.monsterId)
  return false
}

function isTriggered(state: GameState, note: QuestNote): boolean {
  const on = (c: Coord) => note.squares.some((s) => sameSquare(s, c))
  switch (note.shownWhen) {
    case 'seen':
      return note.squares.some((c) => state.revealedSquares.has(squareKey(c)))
    case 'stepped':
      return livingHeroes(state).some((h) => on(h.position))
    case 'doorOpened':
      return state.setup.quest.doors.some((d) => state.openDoors.has(d.id) && (on(d.a) || on(d.b)))
    case 'manual':
      return false
  }
}

/** Survivors: heroes not dead, whether still in the dungeon or gone. */
const survivors = (state: GameState) => state.heroes.filter((h) => !h.dead)

/** The item the heroes must bring out when the objective is a treasure: it is carried under its description. */
export function objectiveItem(state: GameState): string | undefined {
  const goal = state.setup.quest.objective?.goal
  if (goal?.kind !== 'treasure') return undefined
  return state.setup.quest.treasures.find((t) => t.id === goal.treasureId)?.description
}

/** A hero left through the exit with the objective achieved, carrying its treasure if it is one (decided with the user). */
function isVictory(state: GameState): boolean {
  if (!state.objectiveDone) return false
  const item = objectiveItem(state)
  return survivors(state).some((h) => h.left === 'exit' && (item === undefined || h.items.includes(item)))
}

/** Reward gold each surviving hero gets on victory, rounded down. */
export const rewardEach = (state: GameState): number =>
  state.phase === 'victory' ? Math.floor((state.setup.quest.rewardGold ?? 0) / Math.max(1, survivors(state).length)) : 0

/** With no hero left in the dungeon the quest ends: victory, unfinished or defeat. */
export function endQuestIfEmpty(state: GameState): GameState {
  if (isQuestOver(state) || !nobodyInPlay(state)) return state
  const ended = { ...state, movement: null, monsterQueue: [], monsterPlan: null }
  if (survivors(state).length === 0) return { ...ended, phase: 'defeat' }
  if (!isVictory(state)) return { ...ended, phase: 'unfinished' }
  const won: GameState = { ...ended, phase: 'victory' }
  const each = rewardEach(won)
  return { ...won, heroes: won.heroes.map((h) => (h.dead ? h : { ...h, gold: h.gold + each })) }
}
