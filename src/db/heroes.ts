import type { DungeonDatabase, SavedHero } from './database'

/** The roster in creation order. */
export async function listHeroes(db: DungeonDatabase): Promise<SavedHero[]> {
  return db.heroes.orderBy('createdAt').toArray()
}

export async function addHero(db: DungeonDatabase, hero: SavedHero): Promise<void> {
  if (hero.name.trim() === '') throw new Error('A hero needs a name')
  await db.heroes.add({ ...hero, name: hero.name.trim() })
}

/** Games already started keep the portrait they began with. */
export async function setHeroPortrait(db: DungeonDatabase, id: string, portrait: string): Promise<void> {
  await db.heroes.update(id, { portrait })
}

/** Removes a hero from the roster. Games already started keep their own copy of the hero. */
export async function deleteHero(db: DungeonDatabase, id: string): Promise<void> {
  await db.heroes.delete(id)
}
