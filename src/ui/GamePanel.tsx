import { useState } from 'react'
import { furnitureType, heroClass, monsterType, spellType } from '../data/rules'
import { sameSquare, squareLabel } from '../engine/coords'
import {
  canUndoLast,
  removableMonsters,
  type GameAction,
  type GameEvent,
  type GameState,
  heroSpells,
  type HeroState,
  type HistoryEntry,
  isSpellCast,
} from '../engine/game'
import { canUseWeapon, heroClassStats, potionNamed, weaponNamed } from '../engine/rules'
import styles from './GamePanel.module.css'
import { HeroTurn } from './HeroTurn'
import { dropText, heroName, monsterName, potionDescription, spellTargetName, trapName } from './labels'
import { MonsterTurn } from './MonsterTurn'
import { DyingHero, GiveItems, HeroPotions } from './Potions'
import { QuestEnd, QuestInfo } from './QuestInfo'
import { TrapEffect } from './TrapEffect'

interface GamePanelProps {
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  readonly lastEvents: readonly GameEvent[]
  readonly lastError: string | null
  readonly dispatch: (action: GameAction) => void
  readonly onUndo: () => void
  readonly onRestart: () => void
  readonly onClose: () => void
}

export function GamePanel({ state, history, lastEvents, lastError, dispatch, onUndo, onRestart, onClose }: GamePanelProps) {
  return (
    <aside className={styles.panel}>
      <header>
        <h1 className={styles.title}>{state.setup.quest.title}</h1>
        <p className={styles.hint}>Round {state.round}</p>
      </header>

      <QuestInfo state={state} started={history.length > 0} dispatch={dispatch} />

      <HeroList state={state} dispatch={dispatch} />

      {state.pendingDeath ? (
        <DyingHero state={state} dispatch={dispatch} />
      ) : state.pendingTrap ? (
        <TrapEffect state={state} dispatch={dispatch} />
      ) : state.phase === 'monsters' ? (
        <MonsterTurn state={state} dispatch={dispatch} />
      ) : (
        state.phase === 'heroes' && (
          <HeroTurn key={`${state.round}-${state.activeHeroId}`} state={state} dispatch={dispatch} />
        )
      )}
      <QuestEnd state={state} />

      <EventList state={state} events={lastEvents} />

      <RemoveMonster state={state} dispatch={dispatch} />

      {lastError && <p className={styles.error}>{lastError}</p>}

      <div className={`${styles.row} ${styles.footer}`}>
        <button type="button" disabled={!canUndoLast(history)} onClick={onUndo}>
          Undo last action
        </button>
        <RestartButton onRestart={onRestart} />
      </div>
      <button type="button" onClick={onClose}>
        Saved games
      </button>
    </aside>
  )
}

/**
 * Takes a monster off the board, always available: when a situation comes up that the app does not
 * cover, the players decide at the table and this unblocks the game. It asks for a second tap.
 */
function RemoveMonster({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState<string | null>(null)
  const monsters = removableMonsters(state)
  if (monsters.length === 0) return null
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}>
        Remove a monster…
      </button>
    )
  }
  const close = () => {
    setOpen(false)
    setChosen(null)
  }
  const monster = monsters.find((m) => m.id === chosen)
  return (
    <section className={styles.confirm}>
      {monster ? (
        <>
          <p>Remove the {monsterName(monster)}? It counts as killed.</p>
          <div className={styles.row}>
            <button
              type="button"
              className={styles.danger}
              onClick={() => {
                dispatch({ type: 'removeMonster', monsterId: monster.id })
                close()
              }}
            >
              Yes, remove it
            </button>
            <button type="button" onClick={() => setChosen(null)}>
              Back
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={styles.hint}>For a case the app does not cover: take a monster off the board.</p>
          <div className={styles.row}>
            {monsters.map((m) => (
              <button key={m.id} type="button" onClick={() => setChosen(m.id)}>
                {monsterName(m)}
              </button>
            ))}
            <button type="button" onClick={close}>
              Cancel
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/** Restarting deletes the saved game, so it asks for a second tap. */
function RestartButton({ onRestart }: { onRestart: () => void }) {
  const [confirming, setConfirming] = useState(false)
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)}>
        Restart quest
      </button>
    )
  }
  return (
    <div className={styles.confirm}>
      <p>Restart the quest? This game will be lost.</p>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.danger}
          onClick={() => {
            setConfirming(false)
            onRestart()
          }}
        >
          Yes, restart
        </button>
        <button type="button" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}

/** An item on the hero sheet, with a warning on a weapon the hero's class may not use. */
function itemText(state: GameState, hero: HeroState, item: string): string {
  const weapon = weaponNamed(state.setup.rules, item)
  return weapon && !canUseWeapon(weapon, hero.heroClass) ? `${item} (cannot use it)` : item
}

function HeroList({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  return (
    <section>
      <h2>Heroes</h2>
      <ul className={styles.heroes}>
        {state.heroes.map((h) => {
          const cls = heroClass(h.heroClass)
          const max = heroClassStats(state.setup.rules, h.heroClass)
          const active = state.phase === 'heroes' && h.id === state.activeHeroId
          return (
            <li
              key={h.id}
              className={`${styles.hero} ${active ? styles.active : ''} ${h.dead ? styles.dead : ''}`}
              style={{ borderColor: cls.color }}
            >
              <div className={styles.heroLine}>
                <span>{h.name}</span>
                <span className={styles.stats}>
                  {h.dead ? 'Dead' : h.left ? `Left the dungeon · ${h.gold} gold` : h.outside ? 'Waiting outside the entrance door' : `Body ${h.body}/${max.body} · Mind ${h.mind}/${max.mind} · ${h.gold} gold`}
                </span>
              </div>
              {h.items.length > 0 && <div className={styles.items}>{h.items.map((i) => itemText(state, h, i)).join(', ')}</div>}
              {!h.dead && heroSpells(state, h).length > 0 && (
                <div className={styles.items}>
                  Spells:{' '}
                  {heroSpells(state, h).map((s, i) => (
                    <span key={s.id}>
                      {i > 0 && ', '}
                      <span className={isSpellCast(state, h.id, s.id) ? styles.used : undefined}>{s.name}</span>
                    </span>
                  ))}
                </div>
              )}
              <HeroPotions state={state} hero={h} dispatch={dispatch} />
              <GiveItems state={state} hero={h} dispatch={dispatch} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function EventList({ state, events }: { state: GameState; events: readonly GameEvent[] }) {
  const { quest } = state.setup
  const lines: { key: string; text: string; alert?: boolean }[] = []
  const trap = (id: string) => quest.traps.find((t) => t.id === id)!

  for (const event of events) {
    switch (event.type) {
      case 'trapSprung':
        lines.push({
          key: `sprung-${event.trapId}`,
          text: `${trapName(state, trap(event.trapId))}! It hits the ${heroName(state, event.heroId)}.`,
          alert: true,
        })
        break
      case 'trapDisarmed':
        lines.push({ key: `disarmed-${event.trapId}`, text: `${trapName(state, trap(event.trapId))} disarmed.` })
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
        lines.push({ key: `thrown-${event.item}`, text: `The ${event.item} lands on ${squareLabel(event.at)}.` })
        break
      case 'heroDying':
        lines.push({ key: `dying-${event.heroId}`, text: `The ${heroName(state, event.heroId)} is at 0 body points!`, alert: true })
        break
      case 'potionDrunk': {
        const potion = potionNamed(state.setup.rules, event.item)
        const effect = event.body !== undefined ? `${event.body} body points back.` : potion ? potionDescription(potion) : ''
        lines.push({ key: `drunk-${event.heroId}`, text: `The ${heroName(state, event.heroId)} drinks ${event.item}: ${effect}` })
        break
      }
      case 'hearthHealed':
        lines.push({ key: `hearth-${event.heroId}`, text: `The ${heroName(state, event.heroId)} heals 1 body point by the hearth.` })
        break
      case 'itemGiven':
        lines.push({
          key: `given-${event.toHeroId}`,
          text: `The ${heroName(state, event.fromHeroId)} gives ${event.item} to the ${heroName(state, event.toHeroId)}.`,
        })
        break
      case 'itemsPickedUp':
        lines.push({
          key: `picked-${event.fromHeroId}`,
          text: `The ${heroName(state, event.heroId)} picks up: ${dropText(event)}.`,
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
        lines.push({ key: 'drawn', text, alert: draw.kind !== 'gold' && draw.kind !== 'item' })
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
        lines.push({ key: `woke-${monster.id}`, text: `The ${monsterName(monster)} wakes up.`, alert: true })
        break
      }
      case 'noteShown': {
        const note = quest.notes?.find((n) => n.id === event.noteId)
        if (note) lines.push({ key: `note-${note.id}`, text: `Note ${note.letter}: ${note.text}`, alert: true })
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

  if (lines.length === 0) return null

  return (
    <section className={styles.events}>
      <h2>On the board</h2>
      <ul>
        {lines.map((l) => (
          <li key={l.key} className={l.alert ? styles.alert : undefined}>
            {l.text}
          </li>
        ))}
      </ul>
    </section>
  )
}
