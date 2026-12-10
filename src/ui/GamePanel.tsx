import { furnitureType, heroClass, monsterType, trapType } from '../data/rules'
import { squareLabel } from '../engine/coords'
import {
  canUndoLastStep,
  endMovementError,
  type GameEvent,
  type GameState,
  type HistoryEntry,
  openableDoors,
  stepsLeft,
} from '../engine/game'
import styles from './GamePanel.module.css'

interface GamePanelProps {
  readonly state: GameState
  readonly history: readonly HistoryEntry[]
  readonly lastEvents: readonly GameEvent[]
  readonly lastError: string | null
  readonly onSelectHero: (heroId: string) => void
  readonly onStartMovement: (points: number) => void
  readonly onEndMovement: () => void
  readonly onUndoStep: () => void
  readonly onOpenDoor: (doorId: string) => void
  readonly onReset: () => void
}

const MOVEMENT_VALUES = Array.from({ length: 12 }, (_, i) => i + 1)

export function GamePanel(props: GamePanelProps) {
  const { state, history, lastEvents, lastError } = props
  const { quest } = state.setup
  const movement = state.movement
  const endError = endMovementError(state)
  const doors = openableDoors(state)

  return (
    <aside className={styles.panel}>
      <h1 className={styles.title}>{quest.title}</h1>

      <section>
        <h2>Heroes</h2>
        <div className={styles.heroes}>
          {state.heroes.map((h) => (
            <button
              key={h.id}
              type="button"
              className={`${styles.hero} ${h.id === state.activeHeroId ? styles.active : ''}`}
              style={{ borderColor: heroClass(h.heroClass).color }}
              disabled={movement !== null}
              onClick={() => props.onSelectHero(h.id)}
            >
              {h.name}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Movement</h2>
        {movement ? (
          <>
            <p className={styles.big}>
              {movement.stoppedByTrap ? 'Stopped by a trap' : `${stepsLeft(movement)} steps left`}
            </p>
            {!movement.stoppedByTrap && (
              <p className={styles.hint}>Tap the highlighted squares, or drag your finger along the path.</p>
            )}
            <div className={styles.row}>
              <button type="button" disabled={!canUndoLastStep(history)} onClick={props.onUndoStep}>
                Undo step
              </button>
              <button type="button" disabled={endError !== null} onClick={props.onEndMovement}>
                End movement
              </button>
            </div>
            {endError && <p className={styles.hint}>{endError}</p>}
          </>
        ) : (
          <>
            <p className={styles.hint}>Roll the movement dice and tap the result.</p>
            <div className={styles.numbers}>
              {MOVEMENT_VALUES.map((n) => (
                <button key={n} type="button" onClick={() => props.onStartMovement(n)}>
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {doors.length > 0 && (
        <section>
          <h2>Doors</h2>
          <div className={styles.row}>
            {doors.map((d) => (
              <button key={d.id} type="button" onClick={() => props.onOpenDoor(d.id)}>
                Open door {squareLabel(d.a)}–{squareLabel(d.b)}
              </button>
            ))}
          </div>
        </section>
      )}

      <EventList state={state} events={lastEvents} />

      {lastError && <p className={styles.error}>{lastError}</p>}

      <button type="button" className={styles.reset} onClick={props.onReset}>
        Restart quest
      </button>
    </aside>
  )
}

function EventList({ state, events }: { state: GameState; events: readonly GameEvent[] }) {
  const { quest } = state.setup
  const lines: { key: string; text: string; alert?: boolean }[] = []

  for (const event of events) {
    if (event.type === 'trapSprung') {
      const trap = quest.traps.find((t) => t.id === event.trapId)!
      const hero = state.heroes.find((h) => h.id === event.heroId)!
      lines.push({
        key: `trap-${trap.id}`,
        text: `${trapType(trap.type).name}! ${hero.name} stops on ${squareLabel(trap.at)}. Apply the trap's effect.`,
        alert: true,
      })
      continue
    }
    for (const id of event.doorIds) {
      const door = quest.doors.find((d) => d.id === id)!
      lines.push({ key: id, text: `Door between ${squareLabel(door.a)} and ${squareLabel(door.b)}` })
    }
    for (const id of event.furnitureIds) {
      const item = quest.furniture.find((f) => f.id === id)!
      lines.push({ key: id, text: `${furnitureType(item.type).name} on ${squareLabel(item.at)}` })
    }
    for (const id of event.monsterIds) {
      const monster = quest.monsters.find((m) => m.id === id)!
      lines.push({ key: id, text: `${monsterType(monster.type).name} on ${squareLabel(monster.at)}`, alert: true })
    }
  }

  if (lines.length === 0) return null

  return (
    <section className={styles.events}>
      <h2>Place on the board</h2>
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
