import { squareLabel } from '../../engine/board/coords'
import type { DroppedItems, GameState, MonsterState, MovementPowers, SpellTarget } from '../../engine/game/game'
import type { QuestTrap } from '../../engine/quest/quest'
import type { PotionStats } from '../../engine/rules'
import type { Texts } from '../../i18n/en'
import { heroName as shownHeroName, itemName, monsterName as typeName, potionDescription as packPotionDescription, trapName as trapTypeName } from '../../i18n/i18n'

export const monsterName = (t: Texts, m: MonsterState) => t.labels.on(typeName(t, m.type), squareLabel(m.position))

export function trapName(t: Texts, state: GameState, trap: QuestTrap): string {
  const name = trapTypeName(t, trap.type)
  if (trap.at) return t.labels.on(name, squareLabel(trap.at))
  const furniture = state.setup.quest.furniture.find((f) => f.id === trap.furnitureId)
  return furniture ? t.labels.inFurniture(name, squareLabel(furniture.at)) : name
}

export const heroName = (t: Texts, state: GameState, heroId: string) => shownHeroName(t, state.heroes.find((h) => h.id === heroId)!.name)

export function spellTargetName(t: Texts, state: GameState, target: SpellTarget): string {
  switch (target.kind) {
    case 'hero':
      return heroName(t, state, target.heroId)
    case 'monster':
      return t.labels.theMonster(monsterName(t, state.monsters.find((m) => m.id === target.monsterId)!))
    case 'door': {
      const door = state.setup.quest.doors.find((d) => d.id === target.doorId)!
      return t.labels.theDoor(squareLabel(door.a), squareLabel(door.b))
    }
  }
}

/** The reminder shown for a potion: the default pack's description, if the potion comes from it. */
export const potionDescription = (t: Texts, potion: PotionStats) => packPotionDescription(t, potion.id)

export const dropText = (t: Texts, drop: Pick<DroppedItems, 'gold' | 'items'>) =>
  [...(drop.gold > 0 ? [t.common.gold(drop.gold)] : []), ...drop.items.map((i) => itemName(t, i))].join(', ')

/** What a spell lets the hero move through in this movement. */
export const powersText = (t: Texts, powers: MovementPowers): string => t.labels.powers(!!powers.walls, !!powers.monsters)

export const questEndTitle = (t: Texts, state: GameState): string =>
  state.phase === 'victory' ? t.questInfo.completed : state.phase === 'unfinished' ? t.questInfo.unfinished : t.questInfo.lost
