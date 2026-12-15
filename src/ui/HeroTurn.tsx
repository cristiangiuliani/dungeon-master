import { useState } from 'react'
import { elementName, spellType } from '../data/rules'
import { squareLabel } from '../engine/coords'
import { monsterStats } from '../engine/rules'
import {
  actionError,
  activeHero,
  attackError,
  type AttackOption,
  attackOptions,
  castableSpells,
  disarmableTraps,
  disarmMethod,
  endMovementError,
  type GameAction,
  jumpOptions,
  leaveError,
  pitDice,
  spellNeedsDamage,
  type SpellTarget,
  spellTargets,
  type GameState,
  type MovementPowers,
  openableDoors,
  hearthAvailable,
  treasureSearchDrawsTwo,
  treasureSearchNeedsCard,
  unthreatenedPoints,
  secretDoorSearchError,
  stepsLeft,
  trapSearchError,
  type TreasureDraw,
  treasureSearchError,
} from '../engine/game'
import styles from './GamePanel.module.css'
import { monsterName, spellTargetName, trapName } from './labels'
import { DroppedItemsPicker } from './Potions'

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

      {!hero.outside && (
        <section>
          <h3>Action</h3>
          <Action state={state} dispatch={dispatch} />
        </section>
      )}

      <DroppedItemsPicker state={state} dispatch={dispatch} />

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

      {leaveError(state) === null && (
        <button type="button" onClick={() => dispatch({ type: 'leaveDungeon' })}>
          {hero.name} leaves the dungeon
        </button>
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

/** What a spell lets the hero move through in this movement. */
function powersText(powers: MovementPowers): string {
  const through = [
    ...(powers.walls ? ['walls, closed doors and rubble'] : []),
    ...(powers.monsters ? ['monsters'] : []),
  ].join(', and through ')
  const noStop = [...(powers.walls ? ['rubble'] : []), ...(powers.monsters ? ['a monster'] : [])].join(' or on ')
  return `In this movement the hero can move through ${through}, but cannot stop on ${noStop}.`
}

function Movement({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const movement = state.movement
  const endError = endMovementError(state)
  const nextPowers = state.nextMovement.get(activeHero(state).id)
  const unthreatened = unthreatenedPoints(state)

  if (movement) {
    return (
      <>
        <h3>Movement</h3>
        <p className={styles.big}>{movement.stoppedByTrap ? 'Stopped by a trap' : `${stepsLeft(movement)} steps left`}</p>
        {stepsLeft(movement) > 0 && (
          <p className={styles.hint}>Tap the highlighted squares, or drag your finger along the path.</p>
        )}
        {movement.through && <p className={styles.hint}>{powersText(movement.through)}</p>}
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
          <p className={styles.hint}>
            {activeHero(state).outside
              ? 'The hero waits outside the entrance door. Roll the movement dice and tap the result: the first step brings the hero in.'
              : 'Roll the movement dice and tap the result.'}
          </p>
          {nextPowers && <p className={styles.hint}>{powersText(nextPowers)}</p>}
          <div className={styles.numbers}>
            {MOVEMENT_VALUES.map((n) => (
              <button key={n} type="button" onClick={() => dispatch({ type: 'startMovement', points: n })}>
                {n}
              </button>
            ))}
          </div>
          {unthreatened !== null && (
            <>
              <p className={styles.hint}>No monster on the board: the heroes may count each die as a 4 instead of rolling.</p>
              <button type="button" onClick={() => dispatch({ type: 'startMovement', points: unthreatened })}>
                Move {unthreatened} without rolling
              </button>
            </>
          )}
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

type ActionMode =
  | { kind: 'attack'; monsterId: string; option?: AttackOption }
  | { kind: 'treasure' }
  | { kind: 'spells' }
  | { kind: 'spell'; spellId: string; target?: SpellTarget }
  | null

function Action({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const [mode, setMode] = useState<ActionMode>(null)

  // With a Heroic Brew the first attack leaves a second one to make.
  const secondAttack = state.heroTurn.twoAttacks === 'second'
  if (state.heroTurn.acted && !secondAttack) return <p className={styles.done}>Action done</p>
  const error = secondAttack ? attackError(state) : actionError(state)
  if (error) return <p className={styles.hint}>{error}</p>

  const run = (action: GameAction) => {
    dispatch(action)
    setMode(null)
  }

  if (mode?.kind === 'attack') {
    const target = state.monsters.find((m) => m.id === mode.monsterId)!
    const choices = attackOptions(state).filter((o) => o.monsterId === target.id)
    const option = mode.option ?? (choices.length === 1 ? choices[0] : undefined)
    if (!option) {
      return (
        <div className={styles.column}>
          <p className={styles.hint}>Attack the {monsterName(target)} with which weapon?</p>
          {choices.map((o) => (
            <button key={o.weapon ?? '-'} type="button" onClick={() => setMode({ ...mode, option: o })}>
              {weaponLabel(o)}
            </button>
          ))}
          <button type="button" onClick={() => setMode(null)}>
            Cancel
          </button>
        </div>
      )
    }
    const dice = pitDice(state, activeHero(state).position, option.dice)
    return (
      <>
        <p className={styles.hint}>
          {option.thrown
            ? `Throw the ${option.weapon} at the ${monsterName(target)}`
            : `${option.ranged ? 'Shoot' : 'Attack'} the ${monsterName(target)}${option.weapon ? ` with the ${option.weapon}` : ''}`}
          : roll {dice} combat {dice === 1 ? 'die' : 'dice'} (the monster
          defends with {pitDice(state, target.position, monsterStats(state.setup.rules, target.type).defend)}) and tap the damage dealt.
          {option.thrown ? ` The ${option.weapon} lands on the monster's square.` : ''}
        </p>
        <div className={styles.numbers}>
          {DAMAGE_VALUES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => run({ type: 'attack', monsterId: target.id, damage: n, weapon: option.weapon })}
            >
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
    return <TreasureSearch state={state} run={run} onCancel={() => setMode(null)} />
  }

  if (mode?.kind === 'spells' || mode?.kind === 'spell') {
    return <SpellCasting state={state} mode={mode} setMode={setMode} run={run} />
  }

  const options = attackOptions(state)
  const monsters = state.monsters.filter((m) => options.some((o) => o.monsterId === m.id))
  const attackButtons = monsters.map((m) => (
    <button key={m.id} type="button" onClick={() => setMode({ kind: 'attack', monsterId: m.id })}>
      Attack the {monsterName(m)}
      {options.every((o) => o.monsterId !== m.id || o.ranged) ? ' (from a distance)' : ''}
    </button>
  ))

  if (secondAttack) {
    return (
      <div className={styles.column}>
        <p className={styles.hint}>
          {monsters.length > 0
            ? 'Second attack: choose the monster.'
            : 'A second attack is left, but there is no monster to attack.'}
          {state.heroTurn.moved ? '' : ' Moving now gives it up.'}
        </p>
        {attackButtons}
      </div>
    )
  }

  const spells = castableSpells(state)
  const traps = disarmableTraps(state)
  const method = disarmMethod(state)
  const treasureError = treasureSearchError(state)
  const trapError = trapSearchError(state)
  const doorError = secretDoorSearchError(state)

  const searchTreasure = () => {
    // A trapped piece of furniture springs, or a quest treasure is found, before any card is drawn.
    if (treasureSearchNeedsCard(state)) setMode({ kind: 'treasure' })
    else run({ type: 'searchTreasure' })
  }

  return (
    <div className={styles.column}>
      {state.heroTurn.twoAttacks === 'ready' && <p className={styles.hint}>Two attacks instead of one this turn.</p>}
      {attackButtons}

      {spells.length > 0 && (
        <button type="button" onClick={() => setMode({ kind: 'spells' })}>
          Cast a spell ({spells.length} left)
        </button>
      )}

      <button type="button" disabled={treasureError !== null} onClick={searchTreasure}>
        Search for treasure
      </button>
      {treasureError && <p className={styles.hint}>{treasureError}</p>}

      <button type="button" disabled={trapError !== null} onClick={() => run({ type: 'searchTraps' })}>
        Search for traps
      </button>
      {trapError && <p className={styles.hint}>{trapError}</p>}

      <button type="button" disabled={doorError !== null} onClick={() => run({ type: 'searchSecretDoors' })}>
        Search for secret doors
      </button>
      {doorError && doorError !== trapError && <p className={styles.hint}>{doorError}</p>}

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

/** Choose a spell, then its target in line of fire, then (for an attack) the damage rolled. */
function SpellCasting({
  state,
  mode,
  setMode,
  run,
}: {
  state: GameState
  mode: { kind: 'spells' } | { kind: 'spell'; spellId: string; target?: SpellTarget }
  setMode: (mode: ActionMode) => void
  run: (action: GameAction) => void
}) {
  const cancel = (
    <button type="button" onClick={() => setMode(null)}>
      Cancel
    </button>
  )

  if (mode.kind === 'spells') {
    return (
      <div className={styles.column}>
        {castableSpells(state).map((s) => (
          <button key={s.id} type="button" className={styles.spell} onClick={() => setMode({ kind: 'spell', spellId: s.id })}>
            <strong>{s.name}</strong> <span className={styles.meta}>{elementName(s.element)}</span>
            <span className={styles.hint}>{spellType(s.id).description}</span>
          </button>
        ))}
        {cancel}
      </div>
    )
  }

  const spell = castableSpells(state).find((s) => s.id === mode.spellId)!
  const description = spellType(spell.id).description
  const target = mode.target

  if (target) {
    const monster = target.kind === 'monster' ? state.monsters.find((m) => m.id === target.monsterId)! : null
    return (
      <>
        <p className={styles.hint}>
          {spell.name} on {spellTargetName(state, target)}: {description}
          {monster && ` It defends with ${pitDice(state, monster.position, monsterStats(state.setup.rules, monster.type).defend)} combat dice where the spell allows it.`}{' '}
          Tap the damage dealt.
        </p>
        <div className={styles.numbers}>
          {DAMAGE_VALUES.map((n) => (
            <button key={n} type="button" onClick={() => run({ type: 'castSpell', spellId: spell.id, target, damage: n })}>
              {n}
            </button>
          ))}
        </div>
        {cancel}
      </>
    )
  }

  const targets = spellTargets(state, spell)
  return (
    <div className={styles.column}>
      <p className={styles.hint}>
        <strong>{spell.name}</strong>: {description} Choose the target (in line of fire: walls, closed doors and other figures block it).
      </p>
      {targets.length === 0 && <p className={styles.hint}>Nothing in line of fire.</p>}
      {targets.map((t) => (
        <button
          key={`${t.kind}-${t.kind === 'hero' ? t.heroId : t.kind === 'monster' ? t.monsterId : t.doorId}`}
          type="button"
          onClick={() =>
            spellNeedsDamage(spell, t)
              ? setMode({ kind: 'spell', spellId: spell.id, target: t })
              : run({ type: 'castSpell', spellId: spell.id, target: t })
          }
        >
          {t.kind === 'hero' && t.heroId === activeHero(state).id ? 'Yourself' : spellTargetName(state, t)}
        </button>
      ))}
      {cancel}
    </div>
  )
}

/** Asks which treasure card was drawn from the physical deck. */
/**
 * A treasure search that draws from the physical deck: by a fireplace a wounded hero may heal
 * instead; by a cupboard not yet searched, two cards are drawn and entered in order.
 */
function TreasureSearch({ state, run, onCancel }: { state: GameState; run: (action: GameAction) => void; onCancel: () => void }) {
  const [first, setFirst] = useState<TreasureDraw | null>(null)
  const potions = (state.setup.rules.potions ?? []).map((p) => p.name)
  const two = treasureSearchDrawsTwo(state)

  if (first) {
    return (
      <TreasureCardPicker
        key="second"
        prompt="Now draw the second card from the cupboard and tell me what it is."
        potions={potions}
        onDraw={(secondDraw) => run({ type: 'searchTreasure', draw: first, secondDraw })}
        onCancel={onCancel}
      />
    )
  }
  return (
    <div className={styles.column}>
      {hearthAvailable(state) && (
        <>
          <p className={styles.hint}>There is a fireplace here: the hero may heal 1 body point instead of drawing a card.</p>
          <button type="button" onClick={() => run({ type: 'searchTreasure', hearth: true })}>
            Heal 1 body point by the hearth
          </button>
        </>
      )}
      <TreasureCardPicker
        key="first"
        prompt={
          two
            ? 'The cupboard hides more: draw two treasure cards. Tell me the first one.'
            : 'Draw a treasure card and tell me what it is.'
        }
        potions={potions}
        onDraw={(draw) => (two ? setFirst(draw) : run({ type: 'searchTreasure', draw }))}
        onCancel={onCancel}
      />
    </div>
  )
}

function TreasureCardPicker({
  prompt,
  potions,
  onDraw,
  onCancel,
}: {
  prompt: string
  potions: readonly string[]
  onDraw: (draw: TreasureDraw) => void
  onCancel: () => void
}) {
  const [gold, setGold] = useState('')
  const [item, setItem] = useState('')
  const goldAmount = Number(gold)

  return (
    <div className={styles.column}>
      <p className={styles.hint}>{prompt}</p>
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
          placeholder="Other item name"
          value={item}
          onChange={(e) => setItem(e.target.value)}
        />
        <button type="button" disabled={item.trim() === ''} onClick={() => onDraw({ kind: 'item', name: item })}>
          Item
        </button>
      </div>
      {potions.length > 0 && (
        <div className={styles.row}>
          {potions.map((name) => (
            <button key={name} type="button" onClick={() => onDraw({ kind: 'item', name })}>
              {name}
            </button>
          ))}
        </div>
      )}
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

function weaponLabel(o: AttackOption): string {
  const dice = `${o.dice} ${o.dice === 1 ? 'die' : 'dice'}`
  if (!o.weapon) return `No weapon (${dice})`
  return `${o.weapon}${o.thrown ? ', thrown' : o.ranged ? ', shot' : ''} (${dice})`
}
