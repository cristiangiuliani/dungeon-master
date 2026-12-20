import { monsterType, POTIONS, trapType } from '../../data/rules'
import { squareLabel } from '../../engine/board/coords'
import type { DroppedItems, GameState, MonsterState, MovementPowers, SpellTarget } from '../../engine/game/game'
import type { QuestTrap } from '../../engine/quest/quest'
import type { PotionStats } from '../../engine/rules'

export const monsterName = (m: MonsterState) => `${monsterType(m.type).name} on ${squareLabel(m.position)}`

export function trapName(state: GameState, trap: QuestTrap): string {
  const name = trapType(trap.type).name
  if (trap.at) return `${name} on ${squareLabel(trap.at)}`
  const furniture = state.setup.quest.furniture.find((f) => f.id === trap.furnitureId)
  return furniture ? `${name} in the furniture on ${squareLabel(furniture.at)}` : name
}

export const heroName = (state: GameState, heroId: string) => state.heroes.find((h) => h.id === heroId)!.name

export function spellTargetName(state: GameState, target: SpellTarget): string {
  switch (target.kind) {
    case 'hero':
      return heroName(state, target.heroId)
    case 'monster':
      return `the ${monsterName(state.monsters.find((m) => m.id === target.monsterId)!)}`
    case 'door': {
      const door = state.setup.quest.doors.find((d) => d.id === target.doorId)!
      return `the door ${squareLabel(door.a)}–${squareLabel(door.b)}`
    }
  }
}

/** The reminder shown for a potion: the default pack's description, if the potion comes from it. */
export const potionDescription = (potion: PotionStats) => POTIONS.find((p) => p.id === potion.id)?.description ?? ''

export const dropText = (drop: Pick<DroppedItems, 'gold' | 'items'>) =>
  [...(drop.gold > 0 ? [`${drop.gold} gold`] : []), ...drop.items].join(', ')

/** What a spell lets the hero move through in this movement. */
export function powersText(powers: MovementPowers): string {
  const through = [...(powers.walls ? ['walls, closed doors and rubble'] : []), ...(powers.monsters ? ['monsters'] : [])].join(', and through ')
  const noStop = [...(powers.walls ? ['rubble'] : []), ...(powers.monsters ? ['a monster'] : [])].join(' or on ')
  return `In this movement the hero can move through ${through}, but cannot stop on ${noStop}.`
}

export const questEndTitle = (state: GameState): string =>
  state.phase === 'victory' ? 'Quest completed!' : state.phase === 'unfinished' ? 'Quest unfinished' : 'Quest lost'
