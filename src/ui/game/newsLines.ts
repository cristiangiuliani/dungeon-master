import { sameSquare, squareLabel } from '../../engine/board/coords'
import type { GameEvent, GameState } from '../../engine/game/game'
import { stairsSquares } from '../../engine/quest/quest'
import { potionNamed } from '../../engine/rules'
import type { NewsEntry } from '../../store/gameStore'
import type { Texts } from '../../i18n/en'
import { furnitureName, itemName, monsterName as typeName, spellDescription, spellName } from '../../i18n/i18n'
import { dropText, heroName as nameOf, monsterName as nameOn, potionDescription, spellTargetName, trapName as trapOf } from './labels'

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
function startLines(t: Texts, state: GameState): NewsLine[] {
  const { quest } = state.setup
  const [stairs] = stairsSquares(quest)
  return [
    ...(quest.intro ? [{ key: 'intro', title: t.game.readAloud, text: quest.intro }] : []),
    ...(quest.generalNotes ? [{ key: 'general', title: t.news.notes, text: quest.generalNotes }] : []),
    quest.entranceDoor
      ? { key: 'start', text: t.news.heroesOutside(squareLabel(quest.entranceDoor)) }
      : { key: 'start', text: t.news.heroesOnStairs(squareLabel(stairs)) },
  ]
}

/** The lines of everything not confirmed yet. */
export const newsLines = (t: Texts, state: GameState, news: readonly NewsEntry[]): NewsLine[] =>
  news.flatMap((n) => [...(n.at === 0 ? startLines(t, state) : []), ...eventLines(t, state, n.events)].map((l) => ({ ...l, key: `${n.at}-${l.key}` })))

export function eventLines(t: Texts, state: GameState, events: readonly GameEvent[]): NewsLine[] {
  const { quest } = state.setup
  const heroName = (id: string) => nameOf(t, state, id)
  const monsterName = (m: Parameters<typeof nameOn>[1]) => nameOn(t, m)
  const trapName = (trap: Parameters<typeof trapOf>[2]) => trapOf(t, state, trap)
  const lines: NewsLine[] = []
  const trap = (id: string) => quest.traps.find((t) => t.id === id)!

  for (const event of events) {
    switch (event.type) {
      case 'trapDisarmed':
        lines.push({ key: `disarmed-${event.trapId}`, text: t.news.disarmed(trapName(trap(event.trapId))), minor: true })
        break
      case 'monsterKilled': {
        const monster = state.monsters.find((m) => m.id === event.monsterId)!
        lines.push({ key: `killed-${monster.id}`, text: t.news.removeDead(monsterName(monster)) })
        break
      }
      case 'heroDied': {
        const fallen = state.heroes.find((h) => h.id === event.heroId)!
        const drop = state.droppedItems.find((d) => d.heroId === event.heroId && sameSquare(d.at, fallen.position))
        const left = drop ? t.news.thingsStay(squareLabel(drop.at), dropText(t, drop)) : ''
        lines.push({ key: `died-${event.heroId}`, text: `${t.news.heroFallen(heroName(event.heroId))}${left}`, alert: true })
        break
      }
      case 'weaponThrown':
        lines.push({ key: `thrown-${event.item}`, text: t.news.lands(itemName(t, event.item), squareLabel(event.at)), minor: true })
        break
      case 'potionDrunk': {
        const potion = potionNamed(state.setup.rules, event.item)
        const effect = event.body !== undefined ? t.news.bodyBack(event.body) : potion ? potionDescription(t, potion) : ''
        lines.push({ key: `drunk-${event.heroId}`, text: t.news.drinks(heroName(event.heroId), itemName(t, event.item), effect), minor: true })
        break
      }
      case 'hearthHealed':
        lines.push({ key: `hearth-${event.heroId}`, text: t.news.hearth(heroName(event.heroId)), minor: true })
        break
      case 'itemGiven':
        lines.push({
          key: `given-${event.toHeroId}`,
          text: t.news.gives(heroName(event.fromHeroId), itemName(t, event.item), heroName(event.toHeroId)),
          minor: true,
        })
        break
      case 'itemsPickedUp':
        lines.push({
          key: `picked-${event.fromHeroId}`,
          text: t.news.picksUp(heroName(event.heroId), dropText(t, event)),
          minor: true,
        })
        break
      case 'treasureFound': {
        const treasure = quest.treasures.find((t) => t.id === event.treasureId)!
        lines.push({
          key: `found-${treasure.id}`,
          text: t.news.finds(heroName(event.heroId), treasure.description, treasure.gold),
          alert: true,
        })
        break
      }
      case 'treasureDrawn': {
        const who = heroName(event.heroId)
        const { draw } = event
        const text =
          draw.kind === 'gold'
            ? t.news.gainsGold(who, draw.amount)
            : draw.kind === 'item'
              ? t.news.takes(who, itemName(t, draw.name))
              : draw.kind === 'hazard'
                ? t.news.hazard
                : t.news.wanderingMonster
        const minor = draw.kind === 'gold' || draw.kind === 'item'
        lines.push({ key: 'drawn', text, alert: !minor, minor })
        break
      }
      case 'wanderingMonster': {
        const monster = state.monsters.find((m) => m.id === event.monsterId)!
        lines.push({ key: `wander-${monster.id}`, text: t.news.place(monsterName(monster)), alert: true })
        break
      }
      case 'searchResult': {
        const found = [
          ...event.trapIds.map((id) => trapName(trap(id))),
          ...event.doorIds.map((id) => {
            const door = quest.doors.find((d) => d.id === id)!
            return t.news.secretDoor(squareLabel(door.a), squareLabel(door.b))
          }),
        ]
        if (found.length === 0) lines.push({ key: 'search-none', text: event.lookedFor === 'traps' ? t.news.noTraps : t.news.noSecretDoors })
        found.forEach((text, i) => lines.push({ key: `search-${i}`, text, alert: true }))
        break
      }
      case 'spellCast': {
        const target = event.target.kind === 'hero' && event.target.heroId === event.heroId ? t.news.themself : spellTargetName(t, state, event.target)
        const door = event.target.kind === 'door' ? t.news.openDoor : ''
        lines.push({
          key: `spell-${event.spellId}`,
          text: `${t.news.casts(heroName(event.heroId), spellName(t, event.spellId), target, spellDescription(t, event.spellId))}${door}`,
          alert: true,
        })
        break
      }
      case 'monsterWoke': {
        const monster = state.monsters.find((m) => m.id === event.monsterId)!
        lines.push({ key: `woke-${monster.id}`, text: t.news.wakesUp(monsterName(monster)), minor: true })
        break
      }
      case 'noteShown': {
        const note = quest.notes?.find((n) => n.id === event.noteId)
        if (note) lines.push({ key: `note-${note.id}`, text: note.text, title: t.news.readNote(note.letter) })
        break
      }
      case 'objectiveAchieved':
        lines.push({ key: 'objective', text: t.news.objective, alert: true })
        break
      case 'heroEntered':
        lines.push({
          key: `entered-${event.heroId}`,
          text: t.news.entered(heroName(event.heroId), squareLabel(event.at)),
        })
        break
      case 'heroLeft':
        lines.push({
          key: `left-${event.heroId}`,
          text: event.way === 'exit' ? t.news.leftExit(heroName(event.heroId)) : t.news.leftEntrance(heroName(event.heroId)),
        })
        break
      case 'revealed':
        for (const id of event.doorIds) {
          const door = quest.doors.find((d) => d.id === id)!
          lines.push({ key: id, text: t.news.door(squareLabel(door.a), squareLabel(door.b)) })
        }
        for (const id of event.furnitureIds) {
          const item = quest.furniture.find((f) => f.id === id)!
          lines.push({ key: id, text: t.news.pieceOn(furnitureName(t, item.type), squareLabel(item.at)) })
        }
        for (const id of event.monsterIds) {
          const monster = state.monsters.find((m) => m.id === id)!
          lines.push({ key: id, text: t.news.pieceOn(typeName(t, monster.type), squareLabel(monster.position)), alert: true })
        }
        break
    }
  }

  return lines
}
