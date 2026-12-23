import { memo } from 'react'
import { monsterType } from '../../data/rules'
import { hasBoardWall, isOnBoard } from '../../engine/board/board'
import { type Coord, edgeKey, sameSquare, squareKey } from '../../engine/board/coords'
import { type DroppedItems, type GameState, type HeroState, isInDungeon, rubbleSquares } from '../../engine/game/game'
import { trapStats, weaponNamed } from '../../engine/rules'
import { exitSquares, type QuestDoor, stairsSquares } from '../../engine/quest/quest'
import {
  DoorShape,
  EdgeDoorShape,
  FurnitureShape,
  HeroShape,
  MonsterShape,
  RoomName,
  RubbleShape,
  StairsShape,
  TitleStrip,
  TrapShape,
  Walls,
} from '../art/boardShapes'
import styles from '../art/BoardView.module.css'
import { Floor, TorchLight } from '../art/Floor'
import { dropText } from './labels'
import { useT } from '../../i18n/i18n'
import { portraitsOf } from '../art/portraits'

interface BoardPiecesProps {
  readonly state: GameState
  readonly validSteps: readonly Coord[]
  /** Ids of doors, monsters, furniture and traps to highlight as "place on the board". */
  readonly highlightIds: ReadonlySet<string>
  /** Known traps the hero can jump or disarm now: shown only then, otherwise the players must remember them. */
  readonly trapIds: ReadonlySet<string>
  /** Squares and doors that can be tapped to pick a target. */
  readonly tapSquares: readonly Coord[]
  readonly tapDoorIds: ReadonlySet<string>
  /** Squares of what the open popup is about. */
  readonly selected: readonly Coord[]
}

/** Everything on the board as the players know it, in board squares. Redrawn only when the game changes, not when the map moves. */
export const BoardPieces = memo(function BoardPieces({ state, validSteps, highlightIds, trapIds, tapSquares, tapDoorIds, selected }: BoardPiecesProps) {
  const t = useT()
  const { board, quest } = state.setup

  const revealed = (c: Coord) => state.revealedSquares.has(squareKey(c))
  const doorByEdge = new Map(quest.doors.map((d) => [edgeKey(d.a, d.b), d]))
  const visibleDoor = (d: QuestDoor | undefined) => (d && state.revealedDoors.has(d.id) ? d : undefined)

  const squares: Coord[] = board.areaIds.flatMap((row, y) => row.map((_, x) => ({ x, y })))

  // Walls are always drawn so the whole layout is readable, as on the physical board.
  // Walls touching only unexplored squares are drawn dimmed.
  let walls = ''
  let dimWalls = ''
  const doors: { door: QuestDoor; vertical: boolean; x: number; y: number }[] = []
  const addWall = (x1: number, y1: number, x2: number, y2: number, explored: boolean) => {
    const d = `M${x1} ${y1}L${x2} ${y2}`
    if (explored) walls += d
    else dimWalls += d
  }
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
        addWall(x, y, vertical ? x : x + 1, vertical ? y + 1 : y, explored)
      }
    }
    if (c.x === 0) addWall(0, c.y, 0, c.y + 1, revealed(c))
    if (c.y === 0) addWall(c.x, 0, c.x + 1, 0, revealed(c))
  }

  const plan = state.monsterPlan
  const movement = state.movement
  // As at the table, a trap found by searching is only pointed at: it flashes until the next action and
  // then the players must remember it. Once sprung, a pit stays, a falling block becomes rubble and
  // other traps are removed after the action. A disarmed trap is gone (First Light). Furniture traps are drawn on the furniture.
  const visibleTraps = quest.traps.flatMap((trap) => {
    const whenSprung = trapStats(state.setup.rules, trap.type).whenSprung
    const sprung = state.sprungTraps.has(trap.id)
    const justNow = highlightIds.has(trap.id)
    const look = sprung
      ? whenSprung === 'stays' || (whenSprung === 'removed' && justNow)
        ? styles.trapSprung
        : null
      : justNow && !state.disarmedTraps.has(trap.id)
        ? styles.trapFound
        : trapIds.has(trap.id)
          ? styles.trapKnown
          : null
    if (!look) return []
    const at = trap.at ?? quest.furniture.find((f) => f.id === trap.furnitureId)?.at
    return at ? [{ trap, at, look }] : []
  })

  const portraits = portraitsOf(state.setup.heroes)
  const inDungeon = state.heroes.filter(isInDungeon)
  const isActive = (h: HeroState) => state.phase === 'heroes' && h.id === state.activeHeroId
  const furniture = quest.furniture.filter((f) => state.revealedFurniture.has(f.id))
  const piece = (f: (typeof furniture)[number], className?: string) => (
    <FurnitureShape key={f.id} type={f.type} at={f.at} width={f.width} height={f.height} className={className} />
  )

  return (
    <>
      <Floor board={board} revealed={state.revealedSquares} />

      {stairsSquares(quest).some(revealed) && (
        <StairsShape at={quest.stairs} label={quest.exit || quest.exitDoor ? t.game.in : undefined} />
      )}
      {quest.exit && exitSquares(quest).some(revealed) && <StairsShape at={quest.exit} label={t.game.out} />}

      {rubbleSquares(state).filter(revealed).map((c) => (
        <RubbleShape key={squareKey(c)} at={c} />
      ))}

      {furniture.filter((f) => !highlightIds.has(f.id)).map((f) => piece(f))}
      <Walls d={dimWalls} dim />
      <Walls d={walls} />
      <TorchLight board={board} revealed={state.revealedSquares} torches={inDungeon.map((h) => ({ at: h.position, active: isActive(h) }))} />

      {quest.entranceDoor && <EdgeDoorShape board={board} at={quest.entranceDoor} label={t.game.in} />}
      {quest.exitDoor && revealed(quest.exitDoor) && <EdgeDoorShape board={board} at={quest.exitDoor} label={t.game.out} />}

      {/* Above the dark: what the players must see or tap. */}
      {furniture.filter((f) => highlightIds.has(f.id)).map((f) => piece(f, styles.highlight))}
      {Object.entries(quest.roomNames ?? {})
        .filter(([room]) => board.areas.get(room)?.squares.some(revealed))
        .map(([room, name]) => (
          <RoomName key={`name-${room}`} board={board} room={room} name={name} />
        ))}

      {visibleTraps.map(({ trap, at, look }) => (
        <g key={trap.id} className={look === styles.trapFound ? styles.flash : undefined}>
          {trap.at && <TrapShape at={at} type={trap.type} />}
          <rect className={look} x={at.x + 0.06} y={at.y + 0.06} width={0.88} height={0.88} rx={0.12} />
        </g>
      ))}

      {validSteps.map((c) => (
        <rect key={squareKey(c)} className={styles.validStep} x={c.x + 0.04} y={c.y + 0.04} width={0.92} height={0.92} rx={0.1} />
      ))}

      {doors.map(({ door, vertical, x, y }) => {
        const open = state.openDoors.has(door.id)
        const className = `${highlightIds.has(door.id) ? styles.highlight : ''} ${tapDoorIds.has(door.id) ? styles.tapDoor : ''}`
        return <DoorShape key={door.id} x={x} y={y} vertical={vertical} open={open} className={className} />
      })}

      {movement && movement.path.length > 1 && (
        <polyline
          className={styles.path}
          points={movement.path.map((c) => `${c.x + 0.5},${c.y + 0.5}`).join(' ')}
        />
      )}

      {plan && (
        <g className={styles.plan}>
          {[plan.to, ...(plan.tailTo ? [plan.tailTo] : [])].map((c) => (
            <rect key={squareKey(c)} x={c.x + 0.06} y={c.y + 0.06} width={0.88} height={0.88} rx={0.1} />
          ))}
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
            <MonsterShape type={m.type} at={m.position} tail={m.tail} label={monsterType(m.type).abbreviation} />
          </g>
        ))}

      {[...inDungeon]
        .sort((a, b) => Number(a.id === state.activeHeroId) - Number(b.id === state.activeHeroId))
        .map((h) => {
          const active = isActive(h)
          // Heroes in the same pit stand around its middle, smaller.
          const here = inDungeon.filter((o) => sameSquare(o.position, h.position))
          const shared = here.length > 1
          const angle = Math.PI * (1.25 + (2 * here.indexOf(h)) / here.length)
          const aside = shared ? { x: 0.25 * Math.cos(angle), y: 0.25 * Math.sin(angle) } : { x: 0, y: 0 }
          const ring = plan?.targetHeroId === h.id ? styles.ringTargeted : active ? styles.ringActive : undefined
          return (
            <HeroShape key={h.id} classId={h.heroClass} portrait={portraits.get(h.id)} name={h.name} at={{ x: h.position.x + aside.x, y: h.position.y + aside.y }} size={shared ? (here.length > 2 ? 0.5 : 0.62) : 1} ring={ring} />
          )
        })}

      {/* Above the pits and the heroes, which would cover them. */}
      {state.droppedItems.map((d) => (
        <DropShape key={`drop-${d.heroId}-${squareKey(d.at)}`} drop={d} weaponsOnly={d.gold === 0 && d.items.every((i) => weaponNamed(state.setup.rules, i))} />
      ))}

      <TitleStrip board={board} />
      {selected.map((c) => (
        <rect key={squareKey(c)} className={styles.selected} x={c.x} y={c.y} width={1} height={1} rx={0.15} />
      ))}
      {tapSquares.map((c) => (
        <rect key={squareKey(c)} className={styles.tapTarget} x={c.x} y={c.y} width={1} height={1} rx={0.15} />
      ))}
    </>
  )
})

/**
 * Something left on the floor, in the corner of its square: a blade for thrown weapons, a bag for a
 * fallen hero's gold and things, so it is not mistaken for treasure.
 */
function DropShape({ drop, weaponsOnly }: { drop: DroppedItems; weaponsOnly: boolean }) {
  const t = useT()
  const { x, y } = drop.at
  return (
    <g className={styles.drop}>
      <title>{t.labels.onFloor(dropText(t, drop))}</title>
      {weaponsOnly ? (
        <>
          <line className={styles.dropBlade} x1={x + 0.58} y1={y + 0.94} x2={x + 0.94} y2={y + 0.58} />
          <line className={styles.dropGuard} x1={x + 0.62} y1={y + 0.76} x2={x + 0.76} y2={y + 0.9} />
          <line className={styles.dropHilt} x1={x + 0.56} y1={y + 0.96} x2={x + 0.66} y2={y + 0.86} />
        </>
      ) : (
        <>
          <path className={styles.dropBag} d={`M ${x + 0.68} ${y + 0.66} h 0.16 l 0.08 0.26 h -0.32 z`} />
          <line className={styles.dropGuard} x1={x + 0.66} y1={y + 0.66} x2={x + 0.86} y2={y + 0.66} />
        </>
      )}
    </g>
  )
}
