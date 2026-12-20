import { type ReactNode, useId } from 'react'
import { heroClass } from '../../data/rules'
import { mix } from './colors'
import { drawing, LARGE_MONSTERS, MONSTERS, PORTRAITS } from './figures'

/** Green like the monster symbols of the quest maps. */
const MONSTER_GREEN = '#4f6b3a'
const NIGHT = '#080b14'
const SHIELD = 'M-40 -42Q0 -52 40 -42Q46 10 0 48Q-46 10 -40 -42Z'
const CENTER = 'translate(50 50)'

const disc = (r: number, fill?: string) => <circle cx={50} cy={50} r={r} fill={fill} />
const shield = (r: number, fill?: string) => <path transform={`${CENTER} scale(${r / 46})`} d={SHIELD} fill={fill} />

function Token({ shape, color, label, children }: { shape: typeof disc; color: string; label: string; children?: ReactNode }) {
  const clip = useId()
  return (
    <>
      <clipPath id={clip}>{shape(40)}</clipPath>
      <g transform="translate(3 6)" opacity={0.45}>
        {shape(46, '#000000')}
      </g>
      {shape(47, mix(color, '#ffffff', 0.12))}
      {shape(40, mix(color, NIGHT, 0.35))}
      <g clipPath={`url(#${clip})`} stroke="#070a12" strokeWidth={1.8} strokeLinejoin="round">
        {children ?? <Letters x={50}>{label}</Letters>}
      </g>
    </>
  )
}

/** For what the app has no drawing of, as in a game with a rules pack of its own. */
function Letters({ x, children }: { x: number; children: string }) {
  return (
    <text x={x} y={64} textAnchor="middle" fontSize={38} fontWeight={700} fill="#ffffff" stroke="none">
      {children}
    </text>
  )
}

/** A hero on a 100 × 100 box, on a disc of the class colour. */
export function HeroToken({ classId, portrait, name }: { classId: string; portrait?: string; name: string }) {
  return (
    <Token shape={disc} color={heroClass(classId).color} label={name[0] ?? '?'}>
      {portrait === undefined ? undefined : drawing(drawing(PORTRAITS, classId), portrait)}
    </Token>
  )
}

/** A monster on a 100 × 100 box, on a green shield. */
export function MonsterToken({ type, label }: { type: string; label: string }) {
  return (
    <Token shape={shield} color={MONSTER_GREEN} label={label}>
      {drawing(MONSTERS, type)}
    </Token>
  )
}

/** A monster on two squares: a 200 × 100 box, the head on the left. */
export function LargeMonsterToken({ type, label }: { type: string; label: string }) {
  return (
    <>
      <rect x={8} y={11} width={190} height={90} rx={26} opacity={0.45} />
      <rect x={4} y={4} width={192} height={92} rx={26} fill={mix(MONSTER_GREEN, '#ffffff', 0.12)} />
      <rect x={10} y={10} width={180} height={80} rx={20} fill={mix(MONSTER_GREEN, NIGHT, 0.35)} />
      <g stroke="#070a12" strokeWidth={1.8} strokeLinejoin="round">
        {drawing(LARGE_MONSTERS, type) ?? <Letters x={100}>{label}</Letters>}
      </g>
    </>
  )
}

/** A hero's portrait outside the map. The name is next to it, so it is hidden from screen readers. */
export function HeroFace({ className, ...hero }: { classId: string; portrait?: string; name: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 104 106" aria-hidden>
      <HeroToken {...hero} />
    </svg>
  )
}

export function MonsterFace({ type, label, large, className }: { type: string; label: string; large: boolean; className?: string }) {
  return (
    <svg className={className} viewBox={large ? '0 0 202 104' : '0 0 104 106'} aria-hidden>
      {large ? <LargeMonsterToken type={type} label={label} /> : <MonsterToken type={type} label={label} />}
    </svg>
  )
}
