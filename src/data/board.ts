import { parseBoard } from '../engine/board/board'

/**
 * Layout of the standard 26×19 board. '.' is corridor, each letter is a room.
 * Columns are labelled A–Z and rows 1–19 in the UI.
 * Reconstructed from the HeroScribe board outline and checked against a photo of the physical board.
 */
export const BOARD_ROWS: readonly string[] = [
  '..........................',
  '.AAAABBBBEEE..FFFGGGGHHHH.',
  '.AAAABBBBEEE..FFFGGGGHHHH.',
  '.AAAABBBBEEE..FFFGGGGHHHH.',
  '.CCCCDDDDEEE..FFFGGGGHHHH.',
  '.CCCCDDDDEEE..FFFIIIIJJJJ.',
  '.CCCCDDDD........IIIIJJJJ.',
  '.CCCCDDDD.KKKKKK.IIIIJJJJ.',
  '.CCCCDDDD.KKKKKK.IIIIJJJJ.',
  '..........KKKKKK..........',
  '.LLLLMMNN.KKKKKK.VVVVUUUU.',
  '.LLLLMMNN.KKKKKK.VVVVUUUU.',
  '.LLLLMMNN........VVVVUUUU.',
  '.LLLLPPPPQQQ..RRRRVVVUUUU.',
  '.OOOOPPPPQQQ..RRRRSSSTTTT.',
  '.OOOOPPPPQQQ..RRRRSSSTTTT.',
  '.OOOOPPPPQQQ..RRRRSSSTTTT.',
  '.OOOOPPPPQQQ..RRRRSSSTTTT.',
  '..........................',
]

export const STANDARD_BOARD = parseBoard(BOARD_ROWS)

/** Floor colour of each room, matching the physical board so players can find rooms at a glance. */
export const ROOM_COLORS: Readonly<Record<string, string>> = {
  A: '#7f5d44',
  B: '#91473e',
  C: '#656666',
  D: '#a5bd4f',
  E: '#6fa8a6',
  F: '#944a38',
  G: '#b0adbb',
  H: '#bb935c',
  I: '#a88040',
  J: '#b5b260',
  K: '#857367',
  L: '#b79f59',
  M: '#7fb0b8',
  N: '#6f9a8e',
  O: '#7d8aa0',
  P: '#9b5945',
  Q: '#9f854a',
  R: '#8f6457',
  S: '#996d41',
  T: '#6fa84a',
  U: '#b8a04f',
  V: '#a7a8ae',
}

export const CORRIDOR_COLOR = '#d8d2c6'
