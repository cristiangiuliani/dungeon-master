import type { ReactNode } from 'react'

// Furniture seen from above, in board squares, as wide as in the rules pack; a turned piece is rotated.

const INK = '#070a12'
const WOOD = '#85582f'
const WOOD_DARK = '#5f3b20'
const IRON = '#aab0b8'
const GOLD = '#d9ad45'
const STONE = '#6b7390'

const box = (width: number, height: number, fill: string, inset = 0.1) => (
  <rect x={inset} y={inset} width={width - 2 * inset} height={height - 2 * inset} rx={0.08} fill={fill} stroke={INK} strokeWidth={0.05} />
)
const lines = (d: string, color = INK, width = 0.04) => <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" />
const shape = (d: string, fill: string, width = 0.035) => <path d={d} fill={fill} stroke={INK} strokeWidth={width} strokeLinejoin="round" />
const round = (cx: number, cy: number, r: number, fill: string) => <circle cx={cx} cy={cy} r={r} fill={fill} stroke={INK} strokeWidth={0.03} />
const candle = (x: number, y: number) => (
  <>
    <circle cx={x} cy={y} r={0.42} fill="#ffb347" opacity={0.25} />
    {round(x, y, 0.1, '#f3e6c0')}
    <circle cx={x} cy={y} r={0.045} fill="#f07a1e" />
  </>
)
const planks = lines('M0.14 0.55H2.86M0.14 1H2.86M0.14 1.45H2.86', WOOD_DARK, 0.05)

const BOOKS = ['#9c2f22', '#2e5f86', '#4d7a3a', '#c79a3a', '#6a3f78', '#9c2f22', '#3d7f86', '#b06a2c', '#4d7a3a', '#2e5f86', '#8a3a5e', '#c79a3a', '#4d5a8a']

/** By furniture type. */
export const FURNITURE_ART: Readonly<Record<string, ReactNode>> = {
  table: (
    <>
      {box(3, 2, WOOD)}
      {planks}
      {round(0.65, 0.6, 0.22, '#c3c8cf')}
      {round(0.65, 0.6, 0.12, '#a0a6ae')}
      {round(2.3, 1.4, 0.22, '#c3c8cf')}
      {shape('M2.2 1.42Q2.2 1.25 2.4 1.3Q2.5 1.4 2.36 1.52Q2.22 1.55 2.2 1.42Z', '#b5632c')}
      {round(1.05, 1.45, 0.12, '#8a6a3a')}
      {lines('M1.75 0.45L2.25 0.7', IRON, 0.06)}
      {candle(1.5, 0.95)}
    </>
  ),
  chest: (
    <>
      <rect x={0.12} y={0.2} width={0.76} height={0.6} rx={0.08} fill={WOOD} stroke={INK} strokeWidth={0.05} />
      {lines('M0.14 0.46H0.86')}
      {lines('M0.28 0.23V0.77M0.72 0.23V0.77', GOLD, 0.07)}
      <rect x={0.42} y={0.39} width={0.16} height={0.17} fill={GOLD} stroke={INK} strokeWidth={0.03} />
    </>
  ),
  bookcase: (
    <>
      {box(3, 1, WOOD_DARK)}
      {BOOKS.map((color, i) => (
        <rect
          key={i}
          x={0.2 + i * 0.2}
          y={0.2 + ((i * 7) % 5) * 0.025}
          width={0.18}
          height={0.6 - ((i * 7) % 5) * 0.025}
          fill={color}
          stroke={INK}
          strokeWidth={0.025}
        />
      ))}
      {lines('M0.24 0.36H0.34M1.04 0.4H1.14M1.84 0.36H1.94M2.44 0.4H2.54', GOLD, 0.04)}
    </>
  ),
  cupboard: (
    <>
      {box(3, 1, WOOD)}
      {[0.22, 1.12, 2.02].map((x) => (
        <rect key={x} x={x} y={0.22} width={0.76} height={0.56} rx={0.04} fill={WOOD_DARK} stroke={INK} strokeWidth={0.035} />
      ))}
      {lines('M0.3 0.3H0.9M1.2 0.3H1.8M2.1 0.3H2.7', '#a5733f', 0.03)}
      {round(0.86, 0.52, 0.05, GOLD)}
      {round(1.24, 0.52, 0.05, GOLD)}
      {round(2.14, 0.52, 0.05, GOLD)}
    </>
  ),
  throne: (
    <>
      {shape('M0.14 0.86V0.24L0.3 0.12L0.5 0.2L0.7 0.12L0.86 0.24V0.86Z', GOLD, 0.05)}
      <rect x={0.28} y={0.34} width={0.44} height={0.46} rx={0.05} fill="#9c2f22" stroke={INK} strokeWidth={0.035} />
      {lines('M0.36 0.44L0.64 0.7M0.64 0.44L0.36 0.7', '#6d1c14', 0.03)}
      {round(0.5, 0.26, 0.05, '#4fc3d9')}
    </>
  ),
  alchemistBench: (
    <>
      {box(3, 2, WOOD)}
      {planks}
      {shape('M0.55 0.3H0.75V0.55L0.98 0.95Q0.98 1.05 0.88 1.05H0.42Q0.32 1.05 0.32 0.95L0.55 0.55Z', '#58b070')}
      {shape('M1.25 0.4H1.4V0.62L1.58 0.9Q1.58 0.98 1.5 0.98H1.15Q1.07 0.98 1.07 0.9L1.25 0.62Z', '#b06ad6')}
      {round(2.35, 0.65, 0.3, '#3c4250')}
      {round(2.35, 0.65, 0.2, '#e0653a')}
      {round(2.29, 0.6, 0.05, '#ffc477')}
      {shape('M1.5 1.25L2.05 1.2L2.1 1.65L1.55 1.7Z', '#efe2bd')}
      {lines('M1.62 1.37L1.95 1.34M1.64 1.48L1.97 1.45M1.65 1.59L1.85 1.57', '#70512f', 0.025)}
      {round(0.6, 1.5, 0.14, '#d9705a')}
      {candle(2.6, 1.5)}
    </>
  ),
  sorcererTable: (
    <>
      {box(3, 2, WOOD_DARK)}
      <rect x={0.4} y={0.1} width={2.2} height={1.8} fill="#4b3a86" stroke={INK} strokeWidth={0.04} />
      <circle cx={1.5} cy={1} r={0.66} fill="none" stroke="#d9c9ff" strokeWidth={0.04} />
      {lines('M1.5 0.36L1.88 1.54L0.88 0.8H2.12L1.12 1.54Z', '#d9c9ff')}
      {round(1.5, 1, 0.24, '#8fd3e8')}
      <circle cx={1.43} cy={0.92} r={0.07} fill="#ffffff" opacity={0.8} />
      {candle(0.6, 0.4)}
      {candle(2.4, 0.4)}
      {candle(0.6, 1.6)}
      {candle(2.4, 1.6)}
    </>
  ),
  tomb: (
    <>
      {box(3, 2, '#4d5470')}
      {shape('M0.25 1L0.65 0.35H2.7V1.65H0.65Z', STONE, 0.045)}
      {shape('M0.42 1L0.74 0.48H2.57V1.52H0.74Z', '#7d86a5', 0.025)}
      {lines('M0.95 1H2.35M1.35 0.72V1.28', '#3b4260', 0.11)}
      {lines('M2.3 0.36L2.1 0.6L2.2 0.74M0.5 1.3L0.78 1.36', INK, 0.025)}
    </>
  ),
  rack: (
    <>
      {box(3, 2, WOOD_DARK)}
      <rect x={0.5} y={0.35} width={2} height={1.3} fill={WOOD} stroke={INK} strokeWidth={0.04} />
      {lines('M0.5 0.68H2.5M0.5 1H2.5M0.5 1.32H2.5', WOOD_DARK, 0.04)}
      {[0.32, 2.68].map((x) => (
        <g key={x}>
          <rect x={x - 0.1} y={0.2} width={0.2} height={1.6} rx={0.08} fill="#a5733f" stroke={INK} strokeWidth={0.04} />
          {lines(`M${x - 0.1} 0.6H${x + 0.1}M${x - 0.1} 0.7H${x + 0.1}M${x - 0.1} 1.3H${x + 0.1}M${x - 0.1} 1.4H${x + 0.1}`, '#e0d4ac', 0.05)}
        </g>
      ))}
      {lines('M0.42 0.65L0.95 0.8M0.42 1.35L0.95 1.2M2.58 0.65L2.05 0.8M2.58 1.35L2.05 1.2', '#e0d4ac', 0.05)}
      {[
        [1, 0.82],
        [1, 1.18],
        [2, 0.82],
        [2, 1.18],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={0.09} fill="none" stroke={IRON} strokeWidth={0.05} />
      ))}
    </>
  ),
  fireplace: (
    <>
      {box(3, 1, STONE)}
      {lines('M0.5 0.12V0.4M1 0.12V0.28M1.5 0.12V0.28M2 0.12V0.28M2.5 0.12V0.4M0.12 0.5H0.5M2.5 0.5H2.88', '#3b4260')}
      {shape('M0.5 0.9V0.42Q0.5 0.28 0.7 0.28H2.3Q2.5 0.28 2.5 0.42V0.9Z', '#1a0d0a')}
      <ellipse cx={1.5} cy={0.65} rx={0.95} ry={0.32} fill="#ff8a2a" opacity={0.35} />
      {lines('M0.95 0.82L2.05 0.7M0.95 0.7L2.05 0.82', '#6b4120', 0.11)}
      {shape('M1 0.78Q0.95 0.5 1.15 0.42Q1.15 0.55 1.28 0.5Q1.35 0.35 1.5 0.32Q1.48 0.48 1.65 0.5Q1.75 0.48 1.8 0.4Q2.02 0.55 1.96 0.78Z', '#ff9a35', 0.02)}
      {shape('M1.25 0.78Q1.22 0.62 1.4 0.6Q1.5 0.6 1.52 0.5Q1.72 0.62 1.7 0.78Z', '#ffe08a', 0)}
    </>
  ),
  weaponsRack: (
    <>
      {box(3, 1, WOOD)}
      {lines('M0.2 0.3H2.8M0.2 0.7H2.8', WOOD_DARK, 0.09)}
      {shape('M0.35 0.45L1.15 0.45L1.28 0.5L1.15 0.55H0.35Z', '#d3d8de', 0.025)}
      {lines('M0.38 0.34V0.66', GOLD, 0.06)}
      {lines('M1.45 0.2V0.84', '#c58d4e', 0.06)}
      {shape('M1.45 0.2Q1.75 0.14 1.8 0.32Q1.75 0.5 1.45 0.44Z', '#c3c8cf', 0.03)}
      {lines('M2 0.82L2.62 0.3', '#c58d4e', 0.05)}
      {shape('M2.54 0.28L2.76 0.18L2.68 0.4Z', '#d3d8de', 0.03)}
      {round(2.55, 0.68, 0.16, '#9c2f22')}
      {round(2.55, 0.68, 0.05, GOLD)}
    </>
  ),
}
