import { useMemo } from 'react'
import { type Coord, sameSquare } from '../engine/coords'
import { validSteps } from '../engine/game'
import { type ActiveGame, useGameStore } from '../store/gameStore'
import { BoardView } from './BoardView'
import { GamePanel } from './GamePanel'
import styles from './GameScreen.module.css'

export function GameScreen({ game }: { game: ActiveGame }) {
  const { dispatch, undoLast, restart, closeGame } = useGameStore()
  const { state, history, lastEvents, lastError } = game
  const steps = useMemo(() => validSteps(state), [state])

  const highlightIds = useMemo(() => {
    const ids = new Set<string>()
    for (const event of lastEvents) {
      if (event.type === 'revealed') {
        ;[...event.doorIds, ...event.monsterIds, ...event.furnitureIds].forEach((id) => ids.add(id))
      } else if (event.type === 'searchResult') {
        event.trapIds.forEach((id) => ids.add(id))
      } else if (event.type === 'trapSprung') {
        ids.add(event.trapId)
      }
    }
    return ids
  }, [lastEvents])

  const onSquare = (square: Coord, dragging: boolean) => {
    // Read the latest state: a single drag event can dispatch several steps in a row.
    const current = useGameStore.getState().game?.state
    if (!current) return
    const movement = current.movement
    if (!movement) return
    const position = movement.path[movement.path.length - 1]
    if (sameSquare(position, square)) return
    // While dragging, silently skip squares that are not a legal next step.
    if (dragging && !validSteps(current).some((c) => sameSquare(c, square))) return
    dispatch({ type: 'step', to: square })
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
        dispatch={dispatch}
        onUndo={undoLast}
        onRestart={restart}
        onClose={closeGame}
      />
    </div>
  )
}
