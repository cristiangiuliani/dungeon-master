import { activeHero, type GameState, isQuestOver } from '../../engine/game/game'

/** A popup that opens by itself. The key changes when there is something new to do, so a minimised one opens again. */
export interface AutoPopup {
  readonly kind: 'dying' | 'trap' | 'news' | 'monster' | 'turn' | 'end'
  readonly key: string
}

/**
 * The popups due now, the most urgent first: the first one not minimised is shown. None for the
 * hero's turn while they walk, or once they have moved and acted.
 */
export function autoPopups(state: GameState, newsKey: string | null): AutoPopup[] {
  const popups: AutoPopup[] = []
  if (state.pendingDeath) popups.push({ kind: 'dying', key: `dying-${state.round}-${state.pendingDeath.heroId}` })
  else if (state.pendingTrap) popups.push({ kind: 'trap', key: `trap-${state.round}-${state.pendingTrap.trapId}` })
  if (newsKey) popups.push({ kind: 'news', key: `news-${newsKey}` })
  if (state.pendingDeath || state.pendingTrap) return popups

  if (isQuestOver(state)) popups.push({ kind: 'end', key: 'end' })
  else if (state.phase === 'monsters') {
    if (state.monsterPlan) {
      const { monsterId, asleep } = state.monsterPlan
      popups.push({ kind: 'monster', key: `monster-${state.round}-${monsterId}-${asleep ?? false}` })
    }
  } else if (!state.movement && !isTurnDone(state)) {
    const { moved, acted, twoAttacks } = state.heroTurn
    popups.push({ kind: 'turn', key: `turn-${state.round}-${state.activeHeroId}-${moved}-${acted}-${twoAttacks ?? ''}` })
  }
  return popups
}

/** The active hero has nothing left but to end the turn. */
export function isTurnDone(state: GameState): boolean {
  const { moved, acted, twoAttacks } = state.heroTurn
  return state.phase === 'heroes' && !activeHero(state).outside && moved && acted && twoAttacks !== 'second'
}

/** The pages of the popup of the hero's turn. */
export type TurnStep = 'roll' | 'act' | 'spells' | 'treasure'

/** Where the turn starts from: the roll, unless the hero has moved or has an attack left from a Heroic Brew. */
export const firstStep = (state: GameState): TurnStep =>
  state.heroTurn.moved || state.heroTurn.twoAttacks === 'second' ? 'act' : 'roll'
