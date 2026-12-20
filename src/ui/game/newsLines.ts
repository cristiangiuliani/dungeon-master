import { furnitureType, monsterType, spellType } from '../../data/rules'
import { sameSquare, squareLabel } from '../../engine/board/coords'
import type { GameEvent, GameState } from '../../engine/game/game'
import { stairsSquares } from '../../engine/quest/quest'
import { potionNamed } from '../../engine/rules'
import type { NewsEntry } from '../../store/gameStore'
import { dropText, heroName, monsterName, potionDescription, spellTargetName, trapName } from './labels'

/** Something that happened, told to the players. */
export interface NewsLine {
  readonly key: string
  readonly text: string
  readonly alert?: boolean
  /** Set on a text to read aloud. */
  readonly title?: string
  /** Nothing to do at the table: shown for a moment at the bottom, not in the popup. */
  readonly minor?: boolean
}

/** What is there before the first action: the texts of the quest and where the heroes start. */
function startLines(state: GameState): NewsLine[] {
  const { quest } = state.setup
  const [stairs] = stairsSquares(quest)
  return [
    ...(quest.intro ? [{ key: 'intro', title: 'Read aloud', text: quest.intro }] : []),
    ...(quest.generalNotes ? [{ key: 'general', title: 'Notes', text: quest.generalNotes }] : []),
    quest.entranceDoor
      ? { key: 'start', text: `The heroes wait outside the entrance door on ${squareLabel(quest.entranceDoor)}` }
      : { key: 'start', text: `Stairs on ${squareLabel(stairs)}, with the heroes on them` },
  ]
}

/** The lines of everything not confirmed yet. */
export const newsLines = (state: GameState, news: readonly NewsEntry[]): NewsLine[] =>
  news.flatMap((n) => [...(n.at === 0 ? startLines(state) : []), ...eventLines(state, n.events)].map((l) => ({ ...l, key: `${n.at}-${l.key}` })))

export function eventLines(state: GameState, events: readonly GameEvent[]): NewsLine[] {
  const { quest } = state.setup
  const lines: NewsLine[] = []
  const trap = (id: string) => quest.traps.find((t) => t.id === id)!

  for (const event of events) {
    switch (event.type) {
      case 'trapDisarmed':
        lines.push({ key: `disarmed-${event.trapId}`, text: `${trapName(state, trap(event.trapId))} disarmed.`, minor: true })
        break
      case 'monsterKilled': {
        const monster = state.monsters.find((m) => m.id === event.monsterId)!
        lines.push({ key: `killed-${monster.id}`, text: `Remove the ${monsterName(monster)}: it is dead.` })
        break
      }
      case 'heroDied': {
        const fallen = state.heroes.find((h) => h.id === event.heroId)!
        const drop = state.droppedItems.find((d) => d.heroId === event.heroId && sameSquare(d.at, fallen.position))
        const left = drop ? ` Their things stay on ${squareLabel(drop.at)}: ${dropText(drop)}.` : ''
        lines.push({ key: `died-${event.heroId}`, text: `The ${heroName(state, event.heroId)} has fallen.${left}`, alert: true })
        break
      }
      case 'weaponThrown':
        lines.push({ key: `thrown-${event.item}`, text: `The ${event.item} lands on ${squareLabel(event.at)}.`, minor: true })
        break
      case 'potionDrunk': {
        const potion = potionNamed(state.setup.rules, event.item)
        const effect = event.body !== undefined ? `${event.body} body points back.` : potion ? potionDescription(potion) : ''
        lines.push({ key: `drunk-${event.heroId}`, text: `The ${heroName(state, event.heroId)} drinks ${event.item}: ${effect}`, minor: true })
        break
      }
      case 'hearthHealed':
        lines.push({ key: `hearth-${event.heroId}`, text: `The ${heroName(state, event.heroId)} heals 1 body point by the hearth.`, minor: true })
        break
      case 'itemGiven':
        lines.push({
          key: `given-${event.toHeroId}`,
          text: `The ${heroName(state, event.fromHeroId)} gives ${event.item} to the ${heroName(state, event.toHeroId)}.`,
          minor: true,
        })
        break
      case 'itemsPickedUp':
        lines.push({
          key: `picked-${event.fromHeroId}`,
          text: `The ${heroName(state, event.heroId)} picks up: ${dropText(event)}.`,
          minor: true,
        })
        break
      case 'treasureFound': {
        const treasure = quest.treasures.find((t) => t.id === event.treasureId)!
        const gold = treasure.gold ? ` (${treasure.gold} gold)` : ''
        lines.push({
          key: `found-${treasure.id}`,
          text: `The ${heroName(state, event.heroId)} finds: ${treasure.description}${gold}.`,
          alert: true,
        })
        break
      }
      case 'treasureDrawn': {
        const who = heroName(state, event.heroId)
        const { draw } = event
        const text =
          draw.kind === 'gold'
            ? `The ${who} gains ${draw.amount} gold.`
            : draw.kind === 'item'
              ? `The ${who} takes: ${draw.name}.`
              : draw.kind === 'hazard'
                ? `Hazard! Follow the card's instructions.`
                : `A wandering monster appears!`
        const minor = draw.kind === 'gold' || draw.kind === 'item'
        lines.push({ key: 'drawn', text, alert: !minor, minor })
        break
      }
      case 'wanderingMonster': {
        const monster = state.monsters.find((m) => m.id === event.monsterId)!
        lines.push({ key: `wander-${monster.id}`, text: `Place a ${monsterName(monster)}.`, alert: true })
        break
      }
      case 'searchResult': {
        const found = [
          ...event.trapIds.map((id) => trapName(state, trap(id))),
          ...event.doorIds.map((id) => {
            const door = quest.doors.find((d) => d.id === id)!
            return `Secret door between ${squareLabel(door.a)} and ${squareLabel(door.b)}: place it (closed)`
          }),
        ]
        if (found.length === 0) lines.push({ key: 'search-none', text: event.lookedFor === 'traps' ? 'No traps found.' : 'No secret doors found.' })
        found.forEach((text, i) => lines.push({ key: `search-${i}`, text, alert: true }))
        break
      }
      case 'spellCast': {
        const spell = spellType(event.spellId)
        const target = event.target.kind === 'hero' && event.target.heroId === event.heroId ? 'themself' : spellTargetName(state, event.target)
        const door = event.target.kind === 'door' ? ' Open it on the board.' : ''
        lines.push({
          key: `spell-${event.spellId}`,
          text: `The ${heroName(state, event.heroId)} casts ${spell.name} on ${target}. ${spell.description}${door}`,
          alert: true,
        })
        break
      }
      case 'monsterWoke': {
        const monster = state.monsters.find((m) => m.id === event.monsterId)!
        lines.push({ key: `woke-${monster.id}`, text: `The ${monsterName(monster)} wakes up.`, minor: true })
        break
      }
      case 'noteShown': {
        const note = quest.notes?.find((n) => n.id === event.noteId)
        if (note) lines.push({ key: `note-${note.id}`, text: note.text, title: `Read aloud, note ${note.letter}` })
        break
      }
      case 'objectiveAchieved':
        lines.push({ key: 'objective', text: 'The objective is achieved! Now the heroes can leave the dungeon.', alert: true })
        break
      case 'heroEntered':
        lines.push({
          key: `entered-${event.heroId}`,
          text: `The ${heroName(state, event.heroId)} comes in through the entrance door: place the miniature on ${squareLabel(event.at)}.`,
        })
        break
      case 'heroLeft':
        lines.push({
          key: `left-${event.heroId}`,
          text: `The ${heroName(state, event.heroId)} leaves the dungeon ${event.way === 'exit' ? 'through the exit' : 'back through the entrance'}: remove the miniature.`,
        })
        break
      case 'revealed':
        for (const id of event.doorIds) {
          const door = quest.doors.find((d) => d.id === id)!
          lines.push({ key: id, text: `Door between ${squareLabel(door.a)} and ${squareLabel(door.b)}` })
        }
        for (const id of event.furnitureIds) {
          const item = quest.furniture.find((f) => f.id === id)!
          lines.push({ key: id, text: `${furnitureType(item.type).name} on ${squareLabel(item.at)}` })
        }
        for (const id of event.monsterIds) {
          const monster = state.monsters.find((m) => m.id === id)!
          lines.push({ key: id, text: `${monsterType(monster.type).name} on ${squareLabel(monster.position)}`, alert: true })
        }
        break
    }
  }

  return lines
}
