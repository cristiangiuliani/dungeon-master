import type { Quest } from '../engine/quest'
import type { DungeonDatabase, SavedQuest } from './database'

/** Quests made in the editor, the most recently edited first. */
export async function listQuests(db: DungeonDatabase): Promise<SavedQuest[]> {
  return db.quests.orderBy('updatedAt').reverse().toArray()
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
