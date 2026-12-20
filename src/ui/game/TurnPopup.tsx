import { useState } from 'react'
import { elementName, spellType } from '../../data/rules'
import { squareLabel } from '../../engine/board/coords'
import {
  activeHero,
  attackOptions,
  castableSpells,
  type GameAction,
  type GameState,
  leaveError,
  reachableDrops,
  secretDoorSearchError,
  trapSearchError,
  treasureSearchError,
  treasureSearchNeedsCard,
  unthreatenedPoints,
} from '../../engine/game/game'
import type { TurnStep } from './gamePopups'
import { dropText, powersText, trapName } from './labels'
import { type Picking, trapOptions } from './mapTaps'
import { Numbers } from './Numbers'
import styles from '../Panel.module.css'
import { TreasureSearch } from './TreasureSearch'

interface TurnPopupProps {
  readonly state: GameState
  readonly dispatch: (action: GameAction) => void
  /** The popup gives way to the map, to pick a target. */
  readonly onPick: (picking: Picking) => void
  readonly onMonster: (monsterId: string) => void
  readonly onTrap: (trapId: string) => void
}

/** The active hero's turn while they are not walking: the movement roll, or the action. */
export function TurnPopup({ step, onStep, ...props }: TurnPopupProps & { step: TurnStep; onStep: (step: TurnStep) => void }) {
  const { state, dispatch, onPick } = props
  switch (step) {
    case 'roll':
      return <MovementRoll state={state} dispatch={dispatch} onAct={() => onStep('act')} />
    case 'spells':
      return <Spells state={state} onPick={onPick} onBack={() => onStep('act')} />
    case 'treasure':
      return <TreasureSearch state={state} run={dispatch} onCancel={() => onStep('act')} />
    case 'act':
      return <HeroAction {...props} onStep={onStep} />
  }
}

function LeaveButton({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  if (leaveError(state) !== null) return null
  return (
    <button type="button" onClick={() => dispatch({ type: 'leaveDungeon' })}>
      Leave the dungeon
    </button>
  )
}

function MovementRoll({ state, dispatch, onAct }: { state: GameState; dispatch: (action: GameAction) => void; onAct: () => void }) {
  const hero = activeHero(state)
  const powers = state.nextMovement.get(hero.id)
  const unthreatened = unthreatenedPoints(state)
  const { acted, twoAttacks } = state.heroTurn
  return (
    <>
      <p>
        {hero.outside
          ? 'The hero waits outside the entrance door. Roll the movement dice and tap the result: the first step brings the hero in.'
          : 'Roll the movement dice and tap the result.'}
      </p>
      {powers && <p className={styles.hint}>{powersText(powers)}</p>}
      {twoAttacks === 'second' && <p className={styles.hint}>Moving now gives up the second attack.</p>}
      <Numbers from={1} to={12} onPick={(points) => dispatch({ type: 'startMovement', points })} />
      {unthreatened !== null && (
        <button type="button" onClick={() => dispatch({ type: 'startMovement', points: unthreatened })}>
          Move {unthreatened} without rolling
        </button>
      )}
      {!hero.outside && (!acted || twoAttacks === 'second') && (
        <button type="button" onClick={onAct}>
          Act before moving
        </button>
      )}
      {/* At the start of the quest every hero stands on the entrance: leaving is offered with the actions. */}
      {(acted || state.objectiveDone) && <LeaveButton state={state} dispatch={dispatch} />}
    </>
  )
}

function HeroAction({ state, dispatch, onPick, onMonster, onTrap, onStep }: TurnPopupProps & { onStep: (step: TurnStep) => void }) {
  const second = state.heroTurn.twoAttacks === 'second'
  const canAct = !state.heroTurn.acted
  const targets = [...new Set(attackOptions(state).map((o) => o.monsterId))]
  const spells = canAct ? castableSpells(state) : []

  const searchTreasure = () => {
    // A trapped piece of furniture springs, or a quest treasure is found, before any card is drawn.
    if (treasureSearchNeedsCard(state)) onStep('treasure')
    else dispatch({ type: 'searchTreasure' })
  }

  return (
    <>
      {second && <p>{targets.length > 0 ? 'Second attack: choose the monster.' : 'A second attack is left, but there is no monster to attack.'}</p>}
      {state.heroTurn.twoAttacks === 'ready' && <p className={styles.hint}>Two attacks instead of one this turn.</p>}
      {(canAct || second) && targets.length > 0 && (
        <button type="button" className={styles.primary} onClick={() => (targets.length === 1 ? onMonster(targets[0]) : onPick({ kind: 'attack' }))}>
          Attack
        </button>
      )}
      {spells.length > 0 && (
        <button type="button" onClick={() => onStep('spells')}>
          Cast a spell ({spells.length} left)
        </button>
      )}
      {canAct && (
        <Searches
          searches={[
            { name: 'Traps', error: trapSearchError(state), run: () => dispatch({ type: 'searchTraps' }) },
            { name: 'Secret doors', error: secretDoorSearchError(state), run: () => dispatch({ type: 'searchSecretDoors' }) },
            { name: 'Treasure', error: treasureSearchError(state), run: searchTreasure },
          ]}
        />
      )}
      {trapOptions(state).map(({ trap }) => (
        <button key={trap.id} type="button" onClick={() => onTrap(trap.id)}>
          Disarm the {trapName(state, trap)}
        </button>
      ))}
      {reachableDrops(state).map((d) => (
        <button key={`${d.heroId}-${squareLabel(d.at)}`} type="button" onClick={() => dispatch({ type: 'pickUp', fromHeroId: d.heroId })}>
          Pick up on {squareLabel(d.at)}: {dropText(d)}
        </button>
      ))}
      <LeaveButton state={state} dispatch={dispatch} />
      {!state.heroTurn.moved && (
        <button type="button" onClick={() => onStep('roll')}>
          Move
        </button>
      )}
      <button type="button" onClick={() => dispatch({ type: 'endTurn' })}>
        End turn
      </button>
    </>
  )
}

/** A search not allowed now looks disabled, and tells why when tapped. */
function Searches({ searches }: { searches: readonly { name: string; error: string | null; run: () => void }[] }) {
  const [asked, setAsked] = useState<string | null>(null)
  const reason = searches.find((s) => s.name === asked)?.error
  return (
    <>
      <h3>Search for</h3>
      <div className={styles.row}>
        {searches.map((s) => (
          <button
            key={s.name}
            type="button"
            aria-disabled={s.error !== null}
            className={s.error === null ? undefined : styles.blocked}
            onClick={() => (s.error === null ? s.run() : setAsked(s.name))}
          >
            {s.name}
          </button>
        ))}
      </div>
      {reason && (
        <p className={styles.hint} role="status">
          {reason}.
        </p>
      )}
    </>
  )
}

function Spells({ state, onPick, onBack }: { state: GameState; onPick: (picking: Picking) => void; onBack: () => void }) {
  return (
    <>
      <div className={styles.dice}>
        {castableSpells(state).map((s) => (
          <button key={s.id} type="button" className={styles.spell} onClick={() => onPick({ kind: 'spell', spellId: s.id })}>
            <strong>{s.name}</strong> <span className={styles.meta}>{elementName(s.element)}</span>
            <span className={styles.hint}>{spellType(s.id).description}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={onBack}>
        Back
      </button>
    </>
  )
}
