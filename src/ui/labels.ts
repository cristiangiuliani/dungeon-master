import { monsterType, trapType } from '../data/rules'
import { squareLabel } from '../engine/coords'
import type { GameState, MonsterState, SpellTarget } from '../engine/game'
import type { QuestTrap } from '../engine/quest'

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
