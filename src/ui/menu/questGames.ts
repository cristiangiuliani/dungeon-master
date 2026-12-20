import type { SavedGame } from '../../db/database'
import type { Quest } from '../../engine/quest/quest'

/** How a game ended, by phase; the other phases are games in progress. */
export const ENDED: Partial<Record<string, string>> = { defeat: 'Lost', victory: 'Won', unfinished: 'Unfinished' }

export const isEnded = (game: SavedGame) => ENDED[game.summary.phase] !== undefined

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
  { id: 'all', name: 'All', has: () => true },
  { id: 'never', name: 'Never played', has: (q: QuestGames) => q.inProgress.length + q.ended.length === 0 },
  { id: 'progress', name: 'In progress', has: (q: QuestGames) => q.inProgress.length > 0 },
  { id: 'finished', name: 'Finished', has: (q: QuestGames) => q.ended.length > 0 },
] as const

export type QuestFilter = (typeof QUEST_FILTERS)[number]['id']

const times = (n: number) => `${n} time${n === 1 ? '' : 's'}`

/** "Won 2 times · Lost 1 time", or null when no game has ended. */
export function endedText(ended: readonly SavedGame[]): string | null {
  const parts = ['victory', 'defeat', 'unfinished'].flatMap((phase) => {
    const count = ended.filter((g) => g.summary.phase === phase).length
    return count > 0 ? [`${ENDED[phase]} ${times(count)}`] : []
  })
  return parts.length > 0 ? parts.join(' · ') : null
}

/** The text that presents a quest: its short description, or the start of its introduction. */
export const questDescription = (quest: Quest): string => quest.description?.trim() || quest.intro?.trim() || ''
