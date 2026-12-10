import { useMemo } from 'react'
import { type Coord, sameSquare } from '../engine/coords'
import { validSteps } from '../engine/game'
import { useGameStore } from '../store/gameStore'
import { BoardView } from './BoardView'
import { GamePanel } from './GamePanel'
import styles from './GameScreen.module.css'

export function GameScreen() {
  const { state, history, lastEvents, lastError, dispatch, undoLastStep, reset } = useGameStore()
  const steps = useMemo(() => validSteps(state), [state])

  const highlightIds = useMemo(() => {
    const ids = new Set<string>()
    for (const event of lastEvents) {
      if (event.type !== 'revealed') continue
      ;[...event.doorIds, ...event.monsterIds, ...event.furnitureIds].forEach((id) => ids.add(id))
    }
    return ids
  }, [lastEvents])

  const onSquare = (square: Coord, dragging: boolean) => {
    // Read the latest state: a single drag event can dispatch several steps in a row.
    const current = useGameStore.getState().state
    const movement = current.movement
    if (movement) {
      const position = movement.path[movement.path.length - 1]
      if (sameSquare(position, square)) return
      // While dragging, silently skip squares that are not a legal next step.
      if (dragging && !validSteps(current).some((c) => sameSquare(c, square))) return
      dispatch({ type: 'step', to: square })
      return
    }
    const hero = current.heroes.find((h) => sameSquare(h.position, square))
    if (hero && !dragging) dispatch({ type: 'selectHero', heroId: hero.id })
  }

  return (
    <div className={styles.screen}>
      <main className={styles.boardArea}>
        <BoardView state={state} validSteps={steps} highlightIds={highlightIds} onSquare={onSquare} />
      </main>
      <GamePanel
        state={state}
        history={history}
        lastEvents={lastEvents}
        lastError={lastError}
        onSelectHero={(heroId) => dispatch({ type: 'selectHero', heroId })}
        onStartMovement={(points) => dispatch({ type: 'startMovement', points })}
        onEndMovement={() => dispatch({ type: 'endMovement' })}
        onUndoStep={undoLastStep}
        onOpenDoor={(doorId) => dispatch({ type: 'openDoor', doorId })}
        onReset={reset}
      />
    </div>
  )
}
