import { STANDARD_BOARD } from '../data/board'
import { type Quest, upgradeQuest } from '../engine/quest/quest'
import type { DungeonDatabase, SavedQuest } from './database'

/** Quests made in the editor, the most recently edited first. */
export async function listQuests(db: DungeonDatabase): Promise<SavedQuest[]> {
  const saved = await db.quests.orderBy('updatedAt').reverse().toArray()
  return saved.map((s) => ({ ...s, quest: upgradeQuest(s.quest, (room) => STANDARD_BOARD.areas.get(room)?.squares ?? []) }))
}

/** Creates or updates a quest; its id is the quest's own. */
export async function saveQuest(db: DungeonDatabase, quest: Quest, now: number): Promise<void> {
  const existing = await db.quests.get(quest.id)
  await db.quests.put({ id: quest.id, quest, createdAt: existing?.createdAt ?? now, updatedAt: now })
}

/** Removes a quest. Games already started keep their own copy of it. */
export async function deleteQuest(db: DungeonDatabase, id: string): Promise<void> {
  await db.quests.delete(id)
}
