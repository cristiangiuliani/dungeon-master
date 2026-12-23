import { useState } from 'react'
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
import type { Message } from '../../engine/messages'
import { elementName, say, spellDescription, spellName, useT } from '../../i18n/i18n'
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
  const t = useT()
  if (leaveError(state) !== null) return null
  return (
    <button type="button" onClick={() => dispatch({ type: 'leaveDungeon' })}>
      {t.game.leaveDungeon}
    </button>
  )
}

function MovementRoll({ state, dispatch, onAct }: { state: GameState; dispatch: (action: GameAction) => void; onAct: () => void }) {
  const t = useT()
  const hero = activeHero(state)
  const powers = state.nextMovement.get(hero.id)
  const unthreatened = unthreatenedPoints(state)
  const { acted, twoAttacks } = state.heroTurn
  return (
    <>
      <p>
        {hero.outside ? t.turn.waitsOutside : t.turn.rollMovement}
      </p>
      {powers && <p className={styles.hint}>{powersText(t, powers)}</p>}
      {twoAttacks === 'second' && <p className={styles.hint}>{t.turn.movingGivesUp}</p>}
      <Numbers from={1} to={12} onPick={(points) => dispatch({ type: 'startMovement', points })} />
      {unthreatened !== null && (
        <button type="button" onClick={() => dispatch({ type: 'startMovement', points: unthreatened })}>
          {t.turn.moveWithoutRolling(unthreatened)}
        </button>
      )}
      {!hero.outside && (!acted || twoAttacks === 'second') && (
        <button type="button" onClick={onAct}>
          {t.turn.actBeforeMoving}
        </button>
      )}
      {/* At the start of the quest every hero stands on the entrance: leaving is offered with the actions. */}
      {(acted || state.objectiveDone) && <LeaveButton state={state} dispatch={dispatch} />}
    </>
  )
}

function HeroAction({ state, dispatch, onPick, onMonster, onTrap, onStep }: TurnPopupProps & { onStep: (step: TurnStep) => void }) {
  const t = useT()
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
      {second && <p>{targets.length > 0 ? t.turn.secondAttack : t.turn.noSecondTarget}</p>}
      {state.heroTurn.twoAttacks === 'ready' && <p className={styles.hint}>{t.turn.twoAttacks}</p>}
      {(canAct || second) && targets.length > 0 && (
        <button type="button" className={styles.primary} onClick={() => (targets.length === 1 ? onMonster(targets[0]) : onPick({ kind: 'attack' }))}>
          {t.turn.attack}
        </button>
      )}
      {spells.length > 0 && (
        <button type="button" onClick={() => onStep('spells')}>
          {t.turn.castSpell(spells.length)}
        </button>
      )}
      {canAct && (
        <Searches
          searches={[
            { name: t.turn.traps, error: trapSearchError(state), run: () => dispatch({ type: 'searchTraps' }) },
            { name: t.turn.secretDoors, error: secretDoorSearchError(state), run: () => dispatch({ type: 'searchSecretDoors' }) },
            { name: t.turn.treasure, error: treasureSearchError(state), run: searchTreasure },
          ]}
        />
      )}
      {trapOptions(state).map(({ trap }) => (
        <button key={trap.id} type="button" onClick={() => onTrap(trap.id)}>
          {t.turn.disarm(trapName(t, state, trap))}
        </button>
      ))}
      {reachableDrops(state).map((d) => (
        <button key={`${d.heroId}-${squareLabel(d.at)}`} type="button" onClick={() => dispatch({ type: 'pickUp', fromHeroId: d.heroId })}>
          {t.turn.pickUpOn(squareLabel(d.at), dropText(t, d))}
        </button>
      ))}
      <LeaveButton state={state} dispatch={dispatch} />
      {!state.heroTurn.moved && (
        <button type="button" onClick={() => onStep('roll')}>
          {t.turn.move}
        </button>
      )}
      <button type="button" onClick={() => dispatch({ type: 'endTurn' })}>
        {t.game.endTurn}
      </button>
    </>
  )
}

/** A search not allowed now looks disabled, and tells why when tapped. */
function Searches({ searches }: { searches: readonly { name: string; error: Message | null; run: () => void }[] }) {
  const t = useT()
  const [asked, setAsked] = useState<string | null>(null)
  const reason = searches.find((s) => s.name === asked)?.error
  return (
    <>
      <h3>{t.turn.searchFor}</h3>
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
          {say(t, reason)}.
        </p>
      )}
    </>
  )
}

function Spells({ state, onPick, onBack }: { state: GameState; onPick: (picking: Picking) => void; onBack: () => void }) {
  const t = useT()
  return (
    <>
      <div className={styles.dice}>
        {castableSpells(state).map((s) => (
          <button key={s.id} type="button" className={styles.spell} onClick={() => onPick({ kind: 'spell', spellId: s.id })}>
            <strong>{spellName(t, s.id, s.name)}</strong> <span className={styles.meta}>{elementName(t, s.element)}</span>
            <span className={styles.hint}>{spellDescription(t, s.id)}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={onBack}>
        {t.game.back}
      </button>
    </>
  )
}
