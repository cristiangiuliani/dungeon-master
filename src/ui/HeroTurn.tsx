import { useState } from 'react'
import { heroClass, monsterType } from '../data/rules'
import { squareLabel } from '../engine/coords'
import {
  actionError,
  activeHero,
  attackableMonsters,
  disarmableTraps,
  disarmMethod,
  endMovementError,
  type GameAction,
  jumpOptions,
  pitDice,
  type GameState,
  openableDoors,
  treasureSearchNeedsCard,
  stepsLeft,
  trapSearchError,
  type TreasureDraw,
  treasureSearchError,
} from '../engine/game'
import styles from './GamePanel.module.css'
import { monsterName, trapName } from './labels'

const MOVEMENT_VALUES = Array.from({ length: 12 }, (_, i) => i + 1)
const DAMAGE_VALUES = [0, 1, 2, 3, 4, 5, 6]

type Dispatch = (action: GameAction) => void

/** The active hero's turn: one movement, one action, free door opening, end of turn. */
export function HeroTurn({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const hero = activeHero(state)
  const doors = openableDoors(state)

  return (
    <>
      <section>
        <h2>{hero.name}&apos;s turn</h2>
        <Movement state={state} dispatch={dispatch} />
      </section>

      <section>
        <h3>Action</h3>
        <Action state={state} dispatch={dispatch} />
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
        disabled={state.movement !== null}
        onClick={() => dispatch({ type: 'endTurn' })}
      >
        End {hero.name}&apos;s turn
      </button>
    </>
  )
}

function Movement({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const movement = state.movement
  const endError = endMovementError(state)

  if (movement) {
    return (
      <>
        <h3>Movement</h3>
        <p className={styles.big}>{movement.stoppedByTrap ? 'Stopped by a trap' : `${stepsLeft(movement)} steps left`}</p>
        {stepsLeft(movement) > 0 && (
          <p className={styles.hint}>Tap the highlighted squares, or drag your finger along the path.</p>
        )}
        <JumpOptions state={state} dispatch={dispatch} />
        <button type="button" disabled={endError !== null} onClick={() => dispatch({ type: 'endMovement' })}>
          End movement
        </button>
        {endError && <p className={styles.hint}>{endError}</p>}
      </>
    )
  }

  return (
    <>
      <h3>Movement</h3>
      {state.heroTurn.moved ? (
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
    </>
  )
}

/** Known traps and sprung pits next to the hero can be jumped with two movement points left. */
function JumpOptions({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const options = jumpOptions(state)
  return options.map((o) => (
    <div key={o.trapId} className={styles.subgroup}>
      <p className={styles.hint}>
        Jump over {squareLabel(o.over)} to {squareLabel(o.landing)} (2 movement points): roll one combat die, a skull
        means the hero lands on the trap.
      </p>
      <div className={styles.row}>
        <button type="button" onClick={() => dispatch({ type: 'jump', over: o.over, success: true })}>
          Jumped
        </button>
        <button type="button" onClick={() => dispatch({ type: 'jump', over: o.over, success: false })}>
          Skull
        </button>
      </div>
    </div>
  ))
}

type ActionMode = { kind: 'attack'; monsterId: string } | { kind: 'treasure' } | null

function Action({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const [mode, setMode] = useState<ActionMode>(null)

  if (state.heroTurn.acted) return <p className={styles.done}>Action done</p>
  const error = actionError(state)
  if (error) return <p className={styles.hint}>{error}</p>

  const run = (action: GameAction) => {
    dispatch(action)
    setMode(null)
  }

  if (mode?.kind === 'attack') {
    const target = state.monsters.find((m) => m.id === mode.monsterId)!
    return (
      <>
        <p className={styles.hint}>
          Attack the {monsterName(target)}: roll {pitDice(state, activeHero(state).position, heroClass(activeHero(state).heroClass).attack)}{' '}
          combat dice (the monster defends with {pitDice(state, target.position, monsterType(target.type).defend)}) and tap
          the damage dealt.
        </p>
        <div className={styles.numbers}>
          {DAMAGE_VALUES.map((n) => (
            <button key={n} type="button" onClick={() => run({ type: 'attack', monsterId: target.id, damage: n })}>
              {n}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setMode(null)}>
          Cancel
        </button>
      </>
    )
  }

  if (mode?.kind === 'treasure') {
    return (
      <TreasureCardPicker
        onDraw={(draw) => run({ type: 'searchTreasure', draw })}
        onCancel={() => setMode(null)}
      />
    )
  }

  const monsters = attackableMonsters(state)
  const traps = disarmableTraps(state)
  const method = disarmMethod(state)
  const treasureError = treasureSearchError(state)
  const trapError = trapSearchError(state)

  const searchTreasure = () => {
    // A trapped piece of furniture springs, or a quest treasure is found, before any card is drawn.
    if (treasureSearchNeedsCard(state)) setMode({ kind: 'treasure' })
    else run({ type: 'searchTreasure' })
  }

  return (
    <div className={styles.column}>
      {monsters.map((m) => (
        <button key={m.id} type="button" onClick={() => setMode({ kind: 'attack', monsterId: m.id })}>
          Attack the {monsterName(m)}
        </button>
      ))}

      <button type="button" disabled={treasureError !== null} onClick={searchTreasure}>
        Search for treasure
      </button>
      {treasureError && <p className={styles.hint}>{treasureError}</p>}

      <button type="button" disabled={trapError !== null} onClick={() => run({ type: 'searchTraps' })}>
        Search for traps and secret doors
      </button>
      {trapError && <p className={styles.hint}>{trapError}</p>}

      {traps.map((t) => (
        <div key={t.id} className={styles.subgroup}>
          <p className={styles.hint}>
            Disarm the {trapName(state, t)}
            {t.at ? `: the ${activeHero(state).name} moves onto it and rolls one combat die.` : ': roll one combat die.'}{' '}
            {method === 'dwarf' ? 'It fails only on a black shield.' : method === 'toolKit' ? 'It fails on a skull.' : ''}
          </p>
          {method === 'impossible' ? (
            <p className={styles.hint}>Only the Dwarf, or a hero with a tool kit, can disarm traps.</p>
          ) : (
            <div className={styles.row}>
              <button type="button" onClick={() => run({ type: 'disarmTrap', trapId: t.id, success: true })}>
                Disarmed
              </button>
              <button type="button" onClick={() => run({ type: 'disarmTrap', trapId: t.id, success: false })}>
                {method === 'dwarf' ? 'Failed (black shield)' : 'Failed (skull)'}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

/** Asks which treasure card was drawn from the physical deck. */
function TreasureCardPicker({ onDraw, onCancel }: { onDraw: (draw: TreasureDraw) => void; onCancel: () => void }) {
  const [gold, setGold] = useState('')
  const [item, setItem] = useState('')
  const goldAmount = Number(gold)

  return (
    <div className={styles.column}>
      <p className={styles.hint}>Draw a treasure card and tell me what it is.</p>
      <div className={styles.row}>
        <input
          className={styles.input}
          type="number"
          inputMode="numeric"
          min={0}
          placeholder="Gold"
          value={gold}
          onChange={(e) => setGold(e.target.value)}
        />
        <button
          type="button"
          disabled={gold === '' || !Number.isInteger(goldAmount) || goldAmount < 0}
          onClick={() => onDraw({ kind: 'gold', amount: goldAmount })}
        >
          Gold
        </button>
      </div>
      <div className={styles.row}>
        <input
          className={styles.input}
          placeholder="Potion or item name"
          value={item}
          onChange={(e) => setItem(e.target.value)}
        />
        <button type="button" disabled={item.trim() === ''} onClick={() => onDraw({ kind: 'item', name: item })}>
          Item
        </button>
      </div>
      <button type="button" onClick={() => onDraw({ kind: 'hazard' })}>
        Hazard
      </button>
      <button type="button" onClick={() => onDraw({ kind: 'wanderingMonster' })}>
        Wandering monster
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </div>
  )
}
