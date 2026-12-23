import type { SavedGame } from '../../db/database'
import type { Quest } from '../../engine/quest/quest'
import type { Texts } from '../../i18n/en'

const ENDED_PHASES = ['victory', 'defeat', 'unfinished'] as const
type EndedPhase = (typeof ENDED_PHASES)[number]

const endedPhase = (phase: string): EndedPhase | undefined => ENDED_PHASES.find((p) => p === phase)

/** How a game ended, or undefined for a game in progress. */
export function endedName(t: Texts, phase: string): string | undefined {
  const ended = endedPhase(phase)
  return ended && { victory: t.games.won, defeat: t.games.lost, unfinished: t.games.unfinished }[ended]
}

export const isEnded = (game: SavedGame) => endedPhase(game.summary.phase) !== undefined

/** A quest with its saved games, the most recently played first. */
export interface QuestGames {
  readonly quest: Quest
  readonly inProgress: readonly SavedGame[]
  readonly ended: readonly SavedGame[]
}

/** Games belong to a quest by its id; a shuffled or duplicated quest has an id, and so a history, of its own. */
export function questGames(quest: Quest, games: readonly SavedGame[]): QuestGames {
  const own = games.filter((g) => g.setup.quest.id === quest.id)
  return { quest, inProgress: own.filter((g) => !isEnded(g)), ended: own.filter(isEnded) }
}

export const QUEST_FILTERS = [
  { id: 'all', name: (t: Texts) => t.chooseQuest.all, has: () => true },
  { id: 'never', name: (t: Texts) => t.chooseQuest.neverPlayed, has: (q: QuestGames) => q.inProgress.length + q.ended.length === 0 },
  { id: 'progress', name: (t: Texts) => t.chooseQuest.inProgress, has: (q: QuestGames) => q.inProgress.length > 0 },
  { id: 'finished', name: (t: Texts) => t.chooseQuest.finished, has: (q: QuestGames) => q.ended.length > 0 },
] as const

export type QuestFilter = (typeof QUEST_FILTERS)[number]['id']

/** "Won 2 times · Lost 1 time", or null when no game has ended. */
export function endedText(t: Texts, ended: readonly SavedGame[]): string | null {
  const parts = ENDED_PHASES.flatMap((phase) => {
    const count = ended.filter((g) => g.summary.phase === phase).length
    return count > 0 ? [t.games.times(endedName(t, phase)!, count)] : []
  })
  return parts.length > 0 ? parts.join(' · ') : null
}

/** The text that presents a quest: its short description, or the start of its introduction. */
export const questDescription = (quest: Quest): string => quest.description?.trim() || quest.intro?.trim() || ''
