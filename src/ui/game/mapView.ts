import type { Coord } from '../../engine/board/coords'

export const ZOOMS = [1, 2, 3] as const
export type Zoom = (typeof ZOOMS)[number]
export const DEFAULT_ZOOM: Zoom = 2

/** Where the map is looking: the board point at the top-left corner of the screen area, in squares. */
export interface View {
  readonly x: number
  readonly y: number
}

export interface Size {
  readonly width: number
  readonly height: number
}

/** A part of the screen area, in pixels. */
export interface Area {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** Squares left around the board at 1×, for the coordinates. */
const MARGIN = 0.8
/** Pixels kept free for the coordinates on the edges, and for one line at the bottom. */
export const LABEL_BAND = 24
export const BOTTOM_BAND = 84
/** Space around the squares brought into view, in squares: beside the popup, and with the map free to walk on. */
const PADDING = 0.2
const WIDE_PADDING = 2.5
/** A free strip beside the popup narrower than this many squares is of no use. */
const MIN_STRIP = 2

/** Pixels per square: at 1× the whole board fits. */
export const scaleOf = (size: Size, board: Size, zoom: Zoom): number =>
  Math.max(1, Math.min(size.width / (board.width + 2 * MARGIN), size.height / (board.height + 2 * MARGIN))) * zoom

/** The whole board in the middle of the screen area. */
export const centredView = (size: Size, board: Size, scale: number): View => ({
  x: (board.width - size.width / scale) / 2,
  y: (board.height - size.height / scale) / 2,
})

/** Keeps the middle of the screen area on the board, so the map can never be dragged out of sight. */
export function clampView(view: View, size: Size, board: Size, scale: number): View {
  const clamp = (value: number, length: number, shown: number) => Math.min(Math.max(value, -shown / 2), length - shown / 2)
  return { x: clamp(view.x, board.width, size.width / scale), y: clamp(view.y, board.height, size.height / scale) }
}

/** Moves the map to show as little as possible outside the board: where following the game starts from. */
export function fillView(view: View, size: Size, board: Size, scale: number): View {
  const centred = centredView(size, board, scale)
  const fill = (value: number, length: number, shown: number, middle: number) =>
    shown >= length + 2 * MARGIN ? middle : Math.min(Math.max(value, -MARGIN), length + MARGIN - shown)
  return {
    x: fill(view.x, board.width, size.width / scale, centred.x),
    y: fill(view.y, board.height, size.height / scale, centred.y),
  }
}

/** Changes the scale keeping the board point under `at` (pixels) where it is. */
export const zoomAround = (view: View, from: number, to: number, at: View): View => ({
  x: view.x + at.x / from - at.x / to,
  y: view.y + at.y / from - at.y / to,
})

/** The parts of the screen area where the map can be seen: above the lines at the bottom, and beside the popup in the middle, when there is one. */
export function freeAreas(size: Size, popupWidth: number | null, scale: number, bottomBand = BOTTOM_BAND): Area[] {
  const whole: Area = { left: LABEL_BAND, top: LABEL_BAND, right: size.width, bottom: Math.max(LABEL_BAND + scale, size.height - bottomBand) }
  if (popupWidth === null) return [whole]
  const side = (size.width - popupWidth) / 2
  // On a narrow screen nothing is free beside the popup.
  if (side - LABEL_BAND < MIN_STRIP * scale) return [whole]
  return [
    { ...whole, left: size.width - side },
    { ...whole, right: side },
  ]
}

/**
 * The smallest move of the map that shows `squares` in one of the free areas. When they do not all
 * fit, the last ones are left out: the most important square comes first.
 */
export function bringIntoView(view: View, scale: number, squares: readonly Coord[], areas: readonly Area[], board: Size): View {
  const paddings = areas.length === 1 ? [WIDE_PADDING, PADDING] : [PADDING]
  for (let count = squares.length; count > 0; count--) {
    const shown = squares.slice(0, count)
    for (const padding of paddings) {
      // There is nothing to see past the edges of the board.
      const left = Math.max(-PADDING, Math.min(...shown.map((c) => c.x)) - padding)
      const right = Math.min(board.width + PADDING, Math.max(...shown.map((c) => c.x)) + 1 + padding)
      const top = Math.max(-PADDING, Math.min(...shown.map((c) => c.y)) - padding)
      const bottom = Math.min(board.height + PADDING, Math.max(...shown.map((c) => c.y)) + 1 + padding)
      const last = count === 1 && padding === PADDING
      const moves = areas
        .filter((a) => last || ((right - left) * scale <= a.right - a.left && (bottom - top) * scale <= a.bottom - a.top))
        .map((a) => ({
          x: Math.min(Math.max(view.x, right - a.right / scale), left - a.left / scale),
          y: Math.min(Math.max(view.y, bottom - a.bottom / scale), top - a.top / scale),
        }))
      const distance = (v: View) => Math.abs(v.x - view.x) + Math.abs(v.y - view.y)
      if (moves.length > 0) return moves.reduce((best, v) => (distance(v) < distance(best) ? v : best))
    }
  }
  return view
}
