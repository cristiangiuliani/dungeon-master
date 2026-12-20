import { memo, useId } from 'react'
import { HERO_CLASSES } from '../../data/rules'
import { mix } from '../art/colors'
import { portraitIds } from '../art/portraits'
import { HeroToken } from '../art/tokens'

const INK = '#070a12'
const NIGHT = '#04060b'
const STONE = '#2c3858'
const STONE_DARK = '#1a233c'
const FIRE = '#ffb454'

/** 0–1, always the same for a stone. */
const tone = (a: number, b: number) => (((a * 37 + b * 61) % 17) + 17) % 17 / 17

const WALL = Array.from({ length: 12 }, (_, row) => Array.from({ length: 9 }, (_, i) => ({ row, x: (i - 1) * 90 + (row % 2) * 45, n: tone(row, i) }))).flat()
const ARCH = Array.from({ length: 11 }, (_, i) => {
  const angle = Math.PI * (1 - i / 10)
  return { x: 300 + 205 * Math.cos(angle), y: 330 - 205 * Math.sin(angle), turn: 90 - (angle * 180) / Math.PI, n: tone(i, 3) }
})
const PLACES = [
  { x: 190, y: 480, scale: 1.15 },
  { x: 312, y: 500, scale: 1.05 },
  { x: 345, y: 592, scale: 1.2 },
  { x: 135, y: 586, scale: 1.2 },
]
/** One portrait of each kind, so the home shows that they can be chosen. */
const PARTY = HERO_CLASSES.slice(0, PLACES.length).map((c, i) => ({ ...c, portrait: portraitIds(c.id)[[0, 2, 3, 1][i]] }))

/** The picture of the home: an archway with two torches, and the party on the stairs. */
export const Archway = memo(function Archway({ className }: { className?: string }) {
  const glow = useId()
  return (
    <svg className={className} viewBox="0 0 600 720" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id={glow}>
          <stop offset="0" stopColor={FIRE} stopOpacity={0.6} />
          <stop offset="1" stopColor={FIRE} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={600} height={720} fill={INK} />
      {WALL.map(({ row, x, n }) => (
        <rect key={`${row}-${x}`} x={x} y={row * 62} width={88} height={60} rx={5} fill={mix(STONE, STONE_DARK, n)} />
      ))}
      <path d="M128 720V330A172 172 0 0 1 472 330V720Z" fill={NIGHT} />
      {Array.from({ length: 8 }, (_, i) => 7 - i).map((i) => (
        <rect key={i} x={130 + i * 13} y={666 - i * 34} width={340 - i * 26} height={54} fill={mix('#a07c57', NIGHT, 0.1 + i / 8.6)} stroke={INK} strokeWidth={1.5} />
      ))}
      <g stroke={INK} strokeWidth={2}>
        {[61, 471].map((x) =>
          Array.from({ length: 6 }, (_, i) => (
            <rect key={`${x}-${i}`} x={x} y={334 + i * 66} width={68} height={64} rx={5} fill={mix(STONE, '#ffffff', 0.12 + tone(i, x) * 0.14)} />
          )),
        )}
        {ARCH.map(({ x, y, turn, n }) => (
          <rect key={x} x={-34} y={-27} width={68} height={54} rx={5} transform={`translate(${x} ${y}) rotate(${turn})`} fill={mix(STONE, '#ffffff', 0.12 + n * 0.14)} />
        ))}
      </g>
      {[95, 505].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <circle cx={0} cy={300} r={150} fill={`url(#${glow})`} />
          <path d="M-13 350h26l-7 92h-12z" fill="#6b4a3a" stroke={INK} strokeWidth={2} />
          <path d="M0 250Q34 300 20 340Q0 358 -20 340Q-34 310 -12 290Q-4 280 0 250Z" fill={FIRE} />
          <path d="M2 296Q14 322 6 342H-8Q-14 322 2 296Z" fill="#fff0b8" />
        </g>
      ))}
      {PARTY.map((c, i) => (
        <g key={c.id} transform={`translate(${PLACES[i].x} ${PLACES[i].y}) scale(${PLACES[i].scale})`}>
          <HeroToken classId={c.id} portrait={c.portrait} name={c.name} />
        </g>
      ))}
    </svg>
  )
})
