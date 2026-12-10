import { useState } from 'react'
import { furnitureType, heroClass, monsterType, trapType } from '../data/rules'
import { squareLabel } from '../engine/coords'
import {
  actionError,
  activeHero,
  attackableMonsters,
  canUndoLast,
  endMovementError,
  type GameAction,
  type GameEvent,
  type GameState,
  type HistoryEntry,
  type MonsterState,
  openableDoors,
  stepsLeft,
} from '../engine/game'
import styles from './GamePanel.module.css'

interface GamePanelProps {
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  readonly lastEvents: readonly GameEvent[]
  readonly lastError: string | null
  readonly dispatch: (action: GameAction) => void
  readonly onUndo: () => void
  readonly onReset: () => void
}

const MOVEMENT_VALUES = Array.from({ length: 12 }, (_, i) => i + 1)
const DAMAGE_VALUES = [0, 1, 2, 3, 4, 5, 6]

const monsterName = (m: MonsterState) => `${monsterType(m.type).name} on ${squareLabel(m.position)}`

export function GamePanel({ state, history, lastEvents, lastError, dispatch, onUndo, onReset }: GamePanelProps) {
  return (
    <aside className={styles.panel}>
      <header>
        <h1 className={styles.title}>{state.setup.quest.title}</h1>
        <p className={styles.hint}>Round {state.round}</p>
      </header>

      <HeroList state={state} />

      {state.phase === 'heroes' && (
        <HeroTurn key={`${state.round}-${state.activeHeroId}`} state={state} dispatch={dispatch} />
      )}
      {state.phase === 'monsters' && <MonsterTurn state={state} dispatch={dispatch} />}
      {state.phase === 'defeat' && (
        <section className={styles.defeat}>
          <h2>Quest lost</h2>
          <p>All heroes have fallen.</p>
        </section>
      )}

      <EventList state={state} events={lastEvents} />

      {lastError && <p className={styles.error}>{lastError}</p>}

      <div className={`${styles.row} ${styles.footer}`}>
        <button type="button" disabled={!canUndoLast(history)} onClick={onUndo}>
          Undo last action
        </button>
        <button type="button" onClick={onReset}>
          Restart quest
        </button>
      </div>
    </aside>
  )
}

function HeroList({ state }: { state: GameState }) {
  return (
    <section>
      <h2>Heroes</h2>
      <ul className={styles.heroes}>
        {state.heroes.map((h) => {
          const cls = heroClass(h.heroClass)
          const active = state.phase === 'heroes' && h.id === state.activeHeroId
          return (
            <li
              key={h.id}
              className={`${styles.hero} ${active ? styles.active : ''} ${h.dead ? styles.dead : ''}`}
              style={{ borderColor: cls.color }}
            >
              <span>{h.name}</span>
              <span className={styles.stats}>
                {h.dead ? 'Dead' : `Body ${h.body}/${cls.body} · Mind ${h.mind}/${cls.mind}`}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function HeroTurn({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const [target, setTarget] = useState<string | null>(null)
  const hero = activeHero(state)
  const movement = state.movement
  const endError = endMovementError(state)
  const actError = actionError(state)
  const monsters = attackableMonsters(state)
  const doors = openableDoors(state)
  const targetMonster = monsters.find((m) => m.id === target)

  return (
    <>
      <section>
        <h2>{hero.name}&apos;s turn</h2>
        <h3>Movement</h3>
        {movement ? (
          <>
            <p className={styles.big}>
              {movement.stoppedByTrap ? 'Stopped by a trap' : `${stepsLeft(movement)} steps left`}
            </p>
            {!movement.stoppedByTrap && (
              <p className={styles.hint}>Tap the highlighted squares, or drag your finger along the path.</p>
            )}
            <button type="button" disabled={endError !== null} onClick={() => dispatch({ type: 'endMovement' })}>
              End movement
            </button>
            {endError && <p className={styles.hint}>{endError}</p>}
          </>
        ) : state.heroTurn.moved ? (
          <p className={styles.done}>Movement done</p>
        ) : (
          <>
            <p className={styles.hint}>Roll the movement dice and tap the result.</p>
            <div className={styles.numbers}>
              {MOVEMENT_VALUES.map((n) => (
                <button key={n} type="button" onClick={() => dispatch({ type: 'startMovement', points: n })}>
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section>
        <h3>Action</h3>
        {state.heroTurn.acted ? (
          <p className={styles.done}>Action done</p>
        ) : actError ? (
          <p className={styles.hint}>{actError}</p>
        ) : targetMonster ? (
          <>
            <p className={styles.hint}>
              Attack the {monsterName(targetMonster)}: roll the dice (the monster defends with{' '}
              {monsterType(targetMonster.type).defend}) and tap the damage dealt.
            </p>
            <div className={styles.numbers}>
              {DAMAGE_VALUES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'attack', monsterId: targetMonster.id, damage: n })
                    setTarget(null)
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setTarget(null)}>
              Cancel
            </button>
          </>
        ) : monsters.length > 0 ? (
          <div className={styles.column}>
            {monsters.map((m) => (
              <button key={m.id} type="button" onClick={() => setTarget(m.id)}>
                Attack the {monsterName(m)}
              </button>
            ))}
          </div>
        ) : (
          <p className={styles.hint}>No monster within reach. Searches and spells are coming next.</p>
        )}
      </section>

      {doors.length > 0 && (
        <section>
          <h3>Doors</h3>
          <div className={styles.column}>
            {doors.map((d) => (
              <button key={d.id} type="button" onClick={() => dispatch({ type: 'openDoor', doorId: d.id })}>
                Open door {squareLabel(d.a)}–{squareLabel(d.b)}
              </button>
            ))}
          </div>
        </section>
      )}

      <button
        type="button"
        className={styles.primary}
        disabled={movement !== null}
        onClick={() => dispatch({ type: 'endTurn' })}
      >
        End {hero.name}&apos;s turn
      </button>
    </>
  )
}

function MonsterTurn({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const plan = state.monsterPlan
  if (!plan) return null
  const monster = state.monsters.find((m) => m.id === plan.monsterId)!
  const name = monsterType(monster.type).name
  const target = state.heroes.find((h) => h.id === plan.targetHeroId)
  const moves = plan.from.x !== plan.to.x || plan.from.y !== plan.to.y

  return (
    <section className={styles.monsterTurn}>
      <h2>Monsters&apos; turn</h2>
      <p className={styles.big}>
        {name} on {squareLabel(plan.from)}
      </p>
      {moves && <p>Move it to {squareLabel(plan.to)} (highlighted on the map).</p>}
      {target ? (
        <>
          <p>
            It attacks the <strong>{target.name}</strong> with {plan.attackDice} combat dice. Roll the attack and the{' '}
            {target.name}&apos;s defense ({heroClass(target.heroClass).defend} dice), then tap the damage taken.
          </p>
          <div className={styles.numbers}>
            {DAMAGE_VALUES.map((n) => (
              <button key={n} type="button" onClick={() => dispatch({ type: 'resolveMonster', damage: n })}>
                {n}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" className={styles.primary} onClick={() => dispatch({ type: 'resolveMonster', damage: 0 })}>
          Done
        </button>
      )}
      {state.monsterQueue.length > 0 && <p className={styles.hint}>Monsters still to act: {state.monsterQueue.length}</p>}
    </section>
  )
}

function EventList({ state, events }: { state: GameState; events: readonly GameEvent[] }) {
  const { quest } = state.setup
  const lines: { key: string; text: string; alert?: boolean }[] = []
  const heroName = (id: string) => state.heroes.find((h) => h.id === id)!.name

  for (const event of events) {
    switch (event.type) {
      case 'trapSprung': {
        const trap = quest.traps.find((t) => t.id === event.trapId)!
        lines.push({
          key: `trap-${trap.id}`,
          text: `${trapType(trap.type).name}! ${heroName(event.heroId)} stops on ${squareLabel(trap.at)}. Apply the trap's effect.`,
          alert: true,
        })
        break
      }
      case 'monsterKilled': {
        const monster = state.monsters.find((m) => m.id === event.monsterId)!
        lines.push({ key: `killed-${monster.id}`, text: `Remove the ${monsterName(monster)}: it is dead.` })
        break
      }
      case 'heroDied':
        lines.push({ key: `died-${event.heroId}`, text: `The ${heroName(event.heroId)} has fallen.`, alert: true })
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
