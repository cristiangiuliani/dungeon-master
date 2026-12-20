import { describe, expect, it } from 'vitest'
import { bringIntoView, centredView, clampView, fillView, freeAreas, scaleOf, zoomAround } from './mapView'

const board = { width: 26, height: 19 }
const size = { width: 1280, height: 736 }

describe('map view', () => {
  it('shows the whole board at 1× and squares twice as large at 2×', () => {
    const scale = scaleOf(size, board, 1)
    const view = centredView(size, board, scale)
    expect(view.x).toBeLessThan(0)
    expect(view.y).toBeLessThan(0)
    expect(view.x + size.width / scale).toBeGreaterThan(board.width)
    expect(view.y + size.height / scale).toBeGreaterThan(board.height)
    expect(scaleOf(size, board, 2)).toBeCloseTo(scale * 2)
  })

  it('does not move when the squares are already in sight', () => {
    const view = { x: 5, y: 5 }
    expect(bringIntoView(view, 70, [{ x: 10, y: 8 }], freeAreas(size, null, 70), board)).toEqual(view)
  })

  it('moves the squares out from under the popup, for every square of the board', () => {
    const scale = scaleOf(size, board, 2)
    const popup = 420
    for (const at of [{ x: 0, y: 0 }, { x: 13, y: 9 }, { x: 25, y: 18 }]) {
      const view = bringIntoView({ x: 4, y: 4 }, scale, [at], freeAreas(size, popup, scale), board)
      const left = (at.x - view.x) * scale
      const right = left + scale
      expect(right <= (size.width - popup) / 2 || left >= (size.width + popup) / 2).toBe(true)
      expect(left).toBeGreaterThanOrEqual(0)
      expect(right).toBeLessThanOrEqual(size.width)
    }
  })

  it('keeps every square of the board above the lines at the bottom at 1×', () => {
    const scale = scaleOf(size, board, 1)
    for (const band of [84, 200]) {
      for (let y = 0; y < board.height; y++) {
        const view = bringIntoView(centredView(size, board, scale), scale, [{ x: 13, y }], freeAreas(size, null, scale, band), board)
        expect((y - view.y) * scale).toBeGreaterThanOrEqual(0)
        expect((y + 1 - view.y) * scale).toBeLessThanOrEqual(size.height - band)
      }
    }
  })

  it('keeps the first square in sight when they do not all fit', () => {
    const view = bringIntoView({ x: 0, y: 0 }, 70, [{ x: 20, y: 15 }, { x: 0, y: 0 }], freeAreas(size, 420, 70), board)
    expect((20 - view.x) * 70).toBeGreaterThan(0)
    expect((21 - view.x) * 70).toBeLessThanOrEqual(size.width)
  })

  it('uses the whole area when the popup fills a narrow screen', () => {
    expect(freeAreas({ width: 500, height: 800 }, 420, 60)).toHaveLength(1)
  })

  it('leaves no empty space beyond the board when it goes back to following the game', () => {
    const view = fillView({ x: 3, y: 40 }, size, board, 72)
    expect(view.x).toBe(3)
    expect(view.y + size.height / 72).toBeCloseTo(board.height + 0.8)
    expect(fillView({ x: 3, y: 40 }, size, board, 30)).toEqual(centredView(size, board, 30))
  })

  it('cannot be dragged out of sight', () => {
    const view = clampView({ x: 500, y: -500 }, size, board, 70)
    expect(view.x + size.width / 70 / 2).toBeCloseTo(board.width)
    expect(view.y + size.height / 70 / 2).toBeCloseTo(0)
  })

  it('zooms around the point under the pointer', () => {
    const at = { x: 300, y: 200 }
    const view = zoomAround({ x: 2, y: 3 }, 36, 72, at)
    expect(view.x + at.x / 72).toBeCloseTo(2 + at.x / 36)
    expect(view.y + at.y / 72).toBeCloseTo(3 + at.y / 36)
  })
})
