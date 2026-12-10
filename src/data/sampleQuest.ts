import type { HeroSetup } from '../engine/game'
import type { Quest } from '../engine/quest'
import { furnitureType } from './rules'

const furniture = (id: string, type: string, x: number, y: number) => {
  const { width, height } = furnitureType(type)
  return { id, type, at: { x, y }, width, height }
}

/** A small original quest used to try out movement and reveal until the editor exists. */
export const SAMPLE_QUEST: Quest = {
  id: 'sample-cellar',
  title: 'The Forgotten Cellar',
  stairs: { x: 12, y: 1 },
  doors: [
    { id: 'door-west', a: { x: 11, y: 3 }, b: { x: 12, y: 3 } },
    { id: 'door-east', a: { x: 13, y: 4 }, b: { x: 14, y: 4 } },
    { id: 'door-hall', a: { x: 12, y: 6 }, b: { x: 12, y: 7 } },
    { id: 'door-secret', a: { x: 16, y: 3 }, b: { x: 17, y: 3 }, secret: true },
  ],
  monsters: [
    { id: 'goblin-1', type: 'goblin', at: { x: 10, y: 2 } },
    { id: 'orc-1', type: 'orc', at: { x: 15, y: 4 } },
    { id: 'skeleton-1', type: 'skeleton', at: { x: 11, y: 9 } },
    { id: 'skeleton-2', type: 'skeleton', at: { x: 14, y: 9 } },
  ],
  traps: [
    { id: 'pit-1', type: 'pit', at: { x: 13, y: 5 } },
    { id: 'spear-1', type: 'spear', at: { x: 15, y: 6 } },
    { id: 'chest-trap', type: 'spear', furnitureId: 'chest-1' },
  ],
  furniture: [
    furniture('chest-1', 'chest', 9, 1),
    furniture('table-1', 'table', 14, 1),
    furniture('throne-1', 'throne', 13, 11),
  ],
  blocked: [
    { x: 11, y: 0 },
    { x: 14, y: 0 },
  ],
  treasures: [{ id: 'cellar-gold', room: 'F', description: 'Pouch of old coins', gold: 60 }],
  wanderingMonster: 'orc',
}

export const DEFAULT_HEROES: readonly HeroSetup[] = [
  { id: 'barbarian', name: 'Barbarian', heroClass: 'barbarian' },
  { id: 'dwarf', name: 'Dwarf', heroClass: 'dwarf' },
  { id: 'elf', name: 'Elf', heroClass: 'elf' },
  { id: 'wizard', name: 'Wizard', heroClass: 'wizard' },
]
