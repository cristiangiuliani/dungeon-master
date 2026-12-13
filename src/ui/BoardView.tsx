import { type PointerEvent, useRef } from 'react'
import { CORRIDOR_COLOR, ROOM_COLORS } from '../data/board'
import { heroClass, monsterType, trapType } from '../data/rules'
import { hasBoardWall, isOnBoard } from '../engine/board'
import { type Coord, edgeKey, fromSquareKey, sameSquare, squareKey } from '../engine/coords'
import { type GameState, isInDungeon, rubbleSquares } from '../engine/game'
import { exitSquares, type QuestDoor, stairsSquares } from '../engine/quest'
import { EdgeDoorShape, RoomName, StairsShape } from './editorShapes'
import styles from './BoardView.module.css'
import { dropText } from './labels'

interface BoardViewProps {
  readonly state: GameState
  readonly validSteps: readonly Coord[]
  /** Ids of doors, monsters and furniture to highlight as "place on the board". */
  readonly highlightIds: ReadonlySet<string>
  /** Called on tap, and while dragging a finger across squares. */
  readonly onSquare: (square: Coord, dragging: boolean) => void
}

const COLUMN_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
/** Width of the title strip on the right of column Z, as on the physical board. */
const TITLE_STRIP = 2.2

export function BoardView({ state, validSteps, highlightIds, onSquare }: BoardViewProps) {
  const { board, quest } = state.setup
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ last: string } | null>(null)

  const revealed = (c: Coord) => state.revealedSquares.has(squareKey(c))
  const doorByEdge = new Map(quest.doors.map((d) => [edgeKey(d.a, d.b), d]))
  const visibleDoor = (d: QuestDoor | undefined) => (d && state.revealedDoors.has(d.id) ? d : undefined)

  const squareFromEvent = (e: PointerEvent<SVGSVGElement>): Coord | null => {
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    const c = { x: Math.floor(p.x), y: Math.floor(p.y) }
    return isOnBoard(board, c) ? c : null
  }

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    const c = squareFromEvent(e)
    if (!c) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { last: squareKey(c) }
    onSquare(c, false)
  }

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return
    const c = squareFromEvent(e)
    if (!c || squareKey(c) === drag.current.last) return
    // Fast drags can skip squares between two pointer events: walk through them in order.
    for (const square of orthogonalWalk(fromSquareKey(drag.current.last), c)) onSquare(square, true)
    drag.current.last = squareKey(c)
  }

  const endDrag = () => {
    drag.current = null
  }

  const squares: Coord[] = board.areaIds.flatMap((row, y) => row.map((_, x) => ({ x, y })))

  // Walls are always drawn so the whole layout is readable, as on the physical board.
  // Walls touching only unexplored squares are drawn dimmed.
  const walls: { key: string; x1: number; y1: number; x2: number; y2: number; explored: boolean }[] = []
  const doors: { door: QuestDoor; vertical: boolean; x: number; y: number }[] = []
  const addWall = (key: string, x1: number, y1: number, x2: number, y2: number, explored: boolean) =>
    walls.push({ key, x1, y1, x2, y2, explored })
  for (const c of squares) {
    const right = { x: c.x + 1, y: c.y }
    const down = { x: c.x, y: c.y + 1 }
    for (const [n, vertical] of [
      [right, true],
      [down, false],
    ] as const) {
      const explored = revealed(c) || (isOnBoard(board, n) && revealed(n))
      const x = vertical ? c.x + 1 : c.x
      const y = vertical ? c.y : c.y + 1
      const door = explored && isOnBoard(board, n) ? visibleDoor(doorByEdge.get(edgeKey(c, n))) : undefined
      if (door) {
        doors.push({ door, vertical, x, y })
        continue
      }
      if (!isOnBoard(board, n) || hasBoardWall(board, c, n)) {
        addWall(`${squareKey(c)}${vertical ? 'r' : 'd'}`, x, y, vertical ? x : x + 1, vertical ? y + 1 : y, explored)
      }
    }
    if (c.x === 0) addWall(`${squareKey(c)}l`, 0, c.y, 0, c.y + 1, revealed(c))
    if (c.y === 0) addWall(`${squareKey(c)}u`, c.x, 0, c.x + 1, 0, revealed(c))
  }

  const plan = state.monsterPlan
  const movement = state.movement
  const mover = movement ? state.heroes.find((h) => h.id === movement.heroId) : undefined
  // As at the table, a trap found by searching is only pointed at: it flashes until the next action and
  // then the players must remember it. Once sprung, a pit stays, a falling block becomes rubble and
  // other traps are removed after the action. Disarmed traps stay visible. Furniture traps are drawn on the furniture.
  const visibleTraps = quest.traps.flatMap((trap) => {
    const whenSprung = trapType(trap.type).whenSprung
    const sprung = state.sprungTraps.has(trap.id)
    const justNow = highlightIds.has(trap.id)
    const look = sprung
      ? whenSprung === 'stays' || (whenSprung === 'removed' && justNow)
        ? styles.trapSprung
        : null
      : state.disarmedTraps.has(trap.id)
        ? styles.trapDisarmed
        : justNow
          ? styles.trapFound
          : null
    if (!look) return []
    const at = trap.at ?? quest.furniture.find((f) => f.id === trap.furnitureId)?.at
    return at ? [{ trap, at, look }] : []
  })

  return (
    <svg
      ref={svgRef}
      className={styles.board}
      viewBox={`-0.8 -0.8 ${board.width + TITLE_STRIP + 1} ${board.height + 1}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {[...COLUMN_LABELS.slice(0, board.width)].map((label, x) => (
        <text key={label} className={styles.coordLabel} x={x + 0.5} y={-0.3}>
          {label}
        </text>
      ))}
      {Array.from({ length: board.height }, (_, y) => (
        <text key={y} className={styles.coordLabel} x={-0.4} y={y + 0.62}>
          {y + 1}
        </text>
      ))}

      {squares.map((c) => {
        const areaId = board.areaIds[c.y][c.x]
        const fill = !revealed(c) ? undefined : (ROOM_COLORS[areaId] ?? CORRIDOR_COLOR)
        return (
          <rect
            key={squareKey(c)}
            className={revealed(c) ? styles.square : styles.hidden}
            fill={fill}
            x={c.x}
            y={c.y}
            width={1}
            height={1}
          />
        )
      })}

      {Object.entries(quest.roomNames ?? {})
        .filter(([room]) => board.areas.get(room)?.squares.some(revealed))
        .map(([room, name]) => (
          <RoomName key={`name-${room}`} board={board} room={room} name={name} />
        ))}

      {stairsSquares(quest).some(revealed) && (
        <StairsShape at={quest.stairs} label={quest.exit || quest.exitDoor ? 'In' : undefined} />
      )}
      {quest.entranceDoor && <EdgeDoorShape board={board} at={quest.entranceDoor} label="In" />}
      {quest.exit && exitSquares(quest).some(revealed) && <StairsShape at={quest.exit} label="Out" />}
      {quest.exitDoor && revealed(quest.exitDoor) && <EdgeDoorShape board={board} at={quest.exitDoor} label="Out" />}

      {rubbleSquares(state).filter(revealed).map((c) => (
        <g key={squareKey(c)} className={styles.rubble}>
          <rect x={c.x + 0.08} y={c.y + 0.08} width={0.84} height={0.84} />
        </g>
      ))}

      {state.droppedItems.map((d) => (
        <rect key={`drop-${d.heroId}`} className={styles.drop} x={d.at.x + 0.6} y={d.at.y + 0.6} width={0.32} height={0.32}>
          <title>{dropText(d)}</title>
        </rect>
      ))}

      {quest.furniture
        .filter((f) => state.revealedFurniture.has(f.id))
        .map((f) => (
          <rect
            key={f.id}
            className={`${styles.furniture} ${highlightIds.has(f.id) ? styles.highlight : ''}`}
            x={f.at.x + 0.1}
            y={f.at.y + 0.1}
            width={f.width - 0.2}
            height={f.height - 0.2}
            rx={0.1}
          />
        ))}

      {visibleTraps.map(({ trap, at, look }) => (
        <path
          key={trap.id}
          className={look}
          d={`M ${at.x + 0.5} ${at.y + 0.15} L ${at.x + 0.85} ${at.y + 0.8} L ${at.x + 0.15} ${at.y + 0.8} Z`}
        />
      ))}

      {validSteps.map((c) => (
        <rect key={squareKey(c)} className={styles.validStep} x={c.x + 0.04} y={c.y + 0.04} width={0.92} height={0.92} rx={0.1} />
      ))}

      {walls.map((w) => (
        <line
          key={w.key}
          className={w.explored ? styles.wall : styles.wallUnexplored}
          x1={w.x1}
          y1={w.y1}
          x2={w.x2}
          y2={w.y2}
        />
      ))}

      {doors.map(({ door, vertical, x, y }) => {
        const open = state.openDoors.has(door.id)
        const className = `${open ? styles.doorOpen : styles.doorClosed} ${highlightIds.has(door.id) ? styles.highlight : ''}`
        return vertical ? (
          <rect key={door.id} className={className} x={x - 0.12} y={y + 0.1} width={0.24} height={0.8} />
        ) : (
          <rect key={door.id} className={className} x={x + 0.1} y={y - 0.12} width={0.8} height={0.24} />
        )
      })}

      {movement && mover && movement.path.length > 1 && (
        <polyline
          className={styles.path}
          stroke={heroClass(mover.heroClass).color}
          points={movement.path.map((c) => `${c.x + 0.5},${c.y + 0.5}`).join(' ')}
        />
      )}

      {plan && (
        <g className={styles.plan}>
          <rect x={plan.to.x + 0.06} y={plan.to.y + 0.06} width={0.88} height={0.88} rx={0.1} />
          {!sameSquare(plan.from, plan.to) && (
            <line x1={plan.from.x + 0.5} y1={plan.from.y + 0.5} x2={plan.to.x + 0.5} y2={plan.to.y + 0.5} />
          )}
        </g>
      )}

      {state.monsters
        .filter((m) => !m.dead && state.revealedMonsters.has(m.id))
        .map((m) => (
          <g
            key={m.id}
            className={highlightIds.has(m.id) || plan?.monsterId === m.id ? styles.highlight : undefined}
          >
            <circle className={styles.monster} cx={m.position.x + 0.5} cy={m.position.y + 0.5} r={0.38} />
            <text className={styles.tokenLabel} x={m.position.x + 0.5} y={m.position.y + 0.62}>
              {monsterType(m.type).abbreviation}
            </text>
          </g>
        ))}

      {state.heroes
        .filter(isInDungeon)
        .sort((a, b) => Number(a.id === state.activeHeroId) - Number(b.id === state.activeHeroId))
        .map((h) => {
          const active = state.phase === 'heroes' && h.id === state.activeHeroId
          const sharing = state.heroes.some((o) => isInDungeon(o) && o.id !== h.id && sameSquare(o.position, h.position))
          const targeted = plan?.targetHeroId === h.id
          const r = sharing && !active ? 0.25 : 0.38
          return (
            <g key={h.id}>
              <circle
                className={targeted ? styles.heroTargeted : active ? styles.heroActive : styles.hero}
                fill={heroClass(h.heroClass).color}
                cx={h.position.x + 0.5}
                cy={h.position.y + 0.5}
                r={r}
              />
              <text className={styles.tokenLabel} x={h.position.x + 0.5} y={h.position.y + 0.62}>
                {h.name[0]}
              </text>
            </g>
          )
        })}

      <g className={styles.titleStrip}>
        <rect x={board.width + 0.3} y={0} width={TITLE_STRIP - 0.3} height={board.height} rx={0.15} />
        <text
          x={board.width + 0.15 + TITLE_STRIP / 2}
          y={board.height / 2}
          transform={`rotate(90 ${board.width + 0.15 + TITLE_STRIP / 2} ${board.height / 2})`}
        >
          Dungeon Master
        </text>
      </g>
    </svg>
  )
}

/** Squares from `from` (excluded) to `to` (included), one orthogonal step at a time, close to the straight line. */
function orthogonalWalk(from: Coord, to: Coord): Coord[] {
  const squares: Coord[] = []
  let { x, y } = from
  while (x !== to.x || y !== to.y) {
    const dx = to.x - x
    const dy = to.y - y
    if (Math.abs(dx) >= Math.abs(dy)) x += Math.sign(dx)
    else y += Math.sign(dy)
    squares.push({ x, y })
  }
  return squares
}
