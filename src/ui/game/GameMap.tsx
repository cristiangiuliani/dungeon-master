import { useT } from '../../i18n/i18n'
import { type PointerEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type Board, isOnBoard } from '../../engine/board/board'
import { type Coord, sameSquare, squareKey } from '../../engine/board/coords'
import boardStyles from '../art/BoardView.module.css'
import styles from './Game.module.css'
import { type BoardPoint, squareOf } from './mapTaps'
import {
  bringIntoView,
  clampView,
  DEFAULT_ZOOM,
  fillView,
  freeAreas,
  LABEL_BAND,
  scaleOf,
  type Size,
  type View,
  type Zoom,
  zoomAround,
  ZOOMS,
} from './mapView'

const COLUMN_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const ZOOM_KEY = 'dungeon-master.zoom'
/** Pixels a pointer moves before a tap becomes a drag. */
const DRAG_START = 8
const MOVE_MS = 260
/** Pause after a zoom step, so one turn of the wheel does not go through every step. */
const WHEEL_PAUSE_MS = 300

function savedZoom(): Zoom {
  try {
    const saved = Number(localStorage.getItem(ZOOM_KEY))
    return ZOOMS.find((z) => z === saved) ?? DEFAULT_ZOOM
  } catch {
    return DEFAULT_ZOOM
  }
}

function saveZoom(zoom: Zoom) {
  try {
    localStorage.setItem(ZOOM_KEY, String(zoom))
  } catch {
    // Without storage the zoom is only forgotten.
  }
}

type Gesture =
  /** Not moved yet: a tap, or the start of a drag of the map. */
  | { readonly kind: 'press'; readonly x: number; readonly y: number }
  | { readonly kind: 'pan'; readonly x: number; readonly y: number; readonly view: View }
  /** Started on the moving hero: traces the movement. */
  | { readonly kind: 'walk'; readonly last: Coord; readonly moved: boolean }
  | { readonly kind: 'pinch'; readonly distance: number }

interface GameMapProps {
  readonly board: Board
  /** Squares to keep in sight, the most important first. */
  readonly focus: readonly Coord[]
  /** Width of the popup in the middle, which hides the map; null without one. */
  readonly popupWidth: number | null
  /** Pixels at the bottom hidden by the lines there. */
  readonly bottomBand: number
  /** The square of the hero who is moving: dragging from there traces the path. */
  readonly walker: Coord | null
  readonly onTap: (point: BoardPoint) => void
  readonly onWalk: (square: Coord) => void
  readonly children: ReactNode
}

/** The board on the screen: zoom, dragging, and following what is going on. */
export function GameMap({ board, focus, popupWidth, bottomBand, walker, onTap, onWalk, children }: GameMapProps) {
  const t = useT()
  const boxRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size | null>(null)
  const [zoom, setZoom] = useState<Zoom>(savedZoom)
  const [view, setView] = useState<View>({ x: 0, y: 0 })
  const viewRef = useRef(view)
  const frame = useRef(0)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<Gesture | null>(null)
  const [walking, setWalking] = useState(false)
  /** The finger has left the hero's square: the lines at the bottom hide, the path may go under them. */
  const [tracing, setTracing] = useState(false)

  const scale = size ? scaleOf(size, board, zoom) : 1

  const show = useCallback((next: View) => {
    viewRef.current = next
    setView(next)
  }, [])

  const moveTo = useCallback(
    (target: View) => {
      cancelAnimationFrame(frame.current)
      const from = viewRef.current
      if (Math.abs(from.x - target.x) + Math.abs(from.y - target.y) < 0.01) return
      const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : MOVE_MS
      const start = performance.now()
      const tick = (now: number) => {
        const t = duration === 0 ? 1 : Math.min(1, Math.max(0, (now - start) / duration))
        const eased = 1 - (1 - t) ** 3
        show({ x: from.x + (target.x - from.x) * eased, y: from.y + (target.y - from.y) * eased })
        if (t < 1) frame.current = requestAnimationFrame(tick)
      }
      frame.current = requestAnimationFrame(tick)
    },
    [show],
  )
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  useLayoutEffect(() => {
    const box = boxRef.current!
    const measure = () => setSize({ width: box.clientWidth, height: box.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  // Follows the game: only when there is something else to look at, so the players can look around freely.
  // Not while a finger traces a path: the squares would move under it.
  const focusKey = focus.map(squareKey).join(' ')
  const focusRef = useRef(focus)
  useEffect(() => {
    focusRef.current = focus
  })
  useEffect(() => {
    if (!size || walking) return
    const start = fillView(viewRef.current, size, board, scale)
    // Also at 1×, where the whole board fits: the lines at the bottom would cover its last rows.
    moveTo(clampView(bringIntoView(start, scale, focusRef.current, freeAreas(size, popupWidth, scale, bottomBand), board), size, board, scale))
  }, [board, bottomBand, focusKey, moveTo, popupWidth, scale, size, walking])

  const changeZoom = useCallback(
    (next: Zoom, at?: { x: number; y: number }) => {
      if (!size || next === zoom) return
      cancelAnimationFrame(frame.current)
      const to = scaleOf(size, board, next)
      show(clampView(zoomAround(viewRef.current, scale, to, at ?? { x: size.width / 2, y: size.height / 2 }), size, board, to))
      setZoom(next)
      saveZoom(next)
    },
    [board, scale, show, size, zoom],
  )
  const stepZoom = useCallback(
    (delta: 1 | -1, at: { x: number; y: number }) => {
      const next = ZOOMS[ZOOMS.indexOf(zoom) + delta]
      if (next) changeZoom(next, at)
    },
    [changeZoom, zoom],
  )

  const inBox = (e: { clientX: number; clientY: number }) => {
    const box = boxRef.current!.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  // Not React's onWheel, which is passive: the browser would zoom the page on a trackpad pinch.
  const lastWheel = useRef(0)
  useEffect(() => {
    const box = boxRef.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const now = performance.now()
      if (e.deltaY === 0 || now - lastWheel.current < WHEEL_PAUSE_MS) return
      lastWheel.current = now
      stepZoom(e.deltaY < 0 ? 1 : -1, inBox(e))
    }
    box.addEventListener('wheel', onWheel, { passive: false })
    return () => box.removeEventListener('wheel', onWheel)
  }, [stepZoom])

  const pointAt = (p: { x: number; y: number }): BoardPoint => ({
    x: viewRef.current.x + p.x / scale,
    y: viewRef.current.y + p.y / scale,
  })
  const fingers = () => {
    const [a, b] = [...pointers.current.values()]
    return { distance: Math.hypot(a.x - b.x, a.y - b.y), middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    const p = inBox(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, p)
    if (pointers.current.size === 2) {
      gesture.current = { kind: 'pinch', distance: fingers().distance }
      setWalking(false)
      setTracing(false)
      return
    }
    if (pointers.current.size > 2) return
    cancelAnimationFrame(frame.current)
    if (walker && sameSquare(squareOf(pointAt(p)), walker)) {
      gesture.current = { kind: 'walk', last: walker, moved: false }
      setWalking(true)
    } else gesture.current = { kind: 'press', ...p }
  }

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const current = gesture.current
    if (!current || !pointers.current.has(e.pointerId) || !size) return
    const p = inBox(e)
    pointers.current.set(e.pointerId, p)
    switch (current.kind) {
      case 'pinch': {
        if (pointers.current.size < 2) return
        const { distance, middle } = fingers()
        const ratio = distance / current.distance
        if (ratio > 0.75 && ratio < 1.35) return
        stepZoom(ratio > 1 ? 1 : -1, middle)
        gesture.current = { kind: 'pinch', distance }
        return
      }
      case 'press':
        if (Math.hypot(p.x - current.x, p.y - current.y) < DRAG_START) return
        gesture.current = { kind: 'pan', x: current.x, y: current.y, view: viewRef.current }
        return
      case 'pan':
        show(clampView({ x: current.view.x - (p.x - current.x) / scale, y: current.view.y - (p.y - current.y) / scale }, size, board, scale))
        return
      case 'walk': {
        const square = squareOf(pointAt(p))
        if (sameSquare(square, current.last) || !isOnBoard(board, square)) return
        // Fast drags can skip squares between two pointer events: walk through them in order.
        for (const c of orthogonalWalk(current.last, square)) onWalk(c)
        gesture.current = { kind: 'walk', last: square, moved: true }
        setTracing(true)
      }
    }
  }

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const current = gesture.current
    if (!pointers.current.delete(e.pointerId)) return
    if (pointers.current.size > 0) return
    gesture.current = null
    setWalking(false)
    setTracing(false)
    const isTap = current?.kind === 'press' || (current?.kind === 'walk' && !current.moved)
    if (isTap && e.type === 'pointerup') onTap(pointAt(inBox(e)))
  }

  const shown = size ? { width: size.width / scale, height: size.height / scale } : { width: 1, height: 1 }
  return (
    <div ref={boxRef} className={styles.map} data-tracing={tracing || undefined}>
      {size && (
        <svg
          className={boardStyles.board}
          viewBox={`${view.x} ${view.y} ${shown.width} ${shown.height}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {children}
          <Coordinates board={board} view={view} shown={shown} scale={scale} />
        </svg>
      )}
      <div className={styles.zoom} role="group" aria-label={t.game.zoom}>
        {ZOOMS.map((z) => (
          <button key={z} type="button" aria-pressed={z === zoom} className={z === zoom ? styles.zoomOn : undefined} onClick={() => changeZoom(z)}>
            {z}×
          </button>
        ))}
      </div>
    </div>
  )
}

/** Column letters and row numbers along the edges of the screen, at any zoom. */
function Coordinates({ board, view, shown, scale }: { board: Board; view: View; shown: Size; scale: number }) {
  const band = LABEL_BAND / scale
  const font = 13 / scale
  const inRange = (value: number, from: number, length: number) => value > from + band && value < from + length
  return (
    <g className={styles.labels} fontSize={font}>
      <rect x={view.x} y={view.y} width={shown.width} height={band} />
      <rect x={view.x} y={view.y} width={band} height={shown.height} />
      {[...COLUMN_LABELS.slice(0, board.width)].map(
        (label, x) =>
          inRange(x + 0.5, view.x, shown.width) && (
            <text key={label} x={x + 0.5} y={view.y + band * 0.7}>
              {label}
            </text>
          ),
      )}
      {Array.from(
        { length: board.height },
        (_, y) =>
          inRange(y + 0.5, view.y, shown.height) && (
            <text key={y} x={view.x + band / 2} y={y + 0.5 + font * 0.35}>
              {y + 1}
            </text>
          ),
      )}
    </g>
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
