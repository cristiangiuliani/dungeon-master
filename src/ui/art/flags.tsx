import { useId } from 'react'
import type { LanguageCode } from '../../engine/quest/languages'

// A small flag for each language, drawn in a 3:2 box. A flag stands for a language, not a country:
// English has the British one, Portuguese the Portuguese one. Simplified, with no coat of arms.

/** Three bands, across (horizontal) or down (vertical). */
function Bands({ colors, vertical = false }: { colors: readonly string[]; vertical?: boolean }) {
  const size = (vertical ? 3 : 2) / colors.length
  return (
    <>
      {colors.map((color, i) =>
        vertical ? <rect key={i} x={i * size} y={0} width={size} height={2} fill={color} /> : <rect key={i} x={0} y={i * size} width={3} height={size} fill={color} />,
      )}
    </>
  )
}

function UnionFlag() {
  const clip = useId()
  return (
    <>
      <clipPath id={clip}>
        <rect width={3} height={2} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width={3} height={2} fill="#012169" />
        <path d="M0 0L3 2M3 0L0 2" stroke="#ffffff" strokeWidth={0.4} />
        <path d="M0 0L3 2M3 0L0 2" stroke="#c8102e" strokeWidth={0.14} />
        <path d="M1.5 0V2M0 1H3" stroke="#ffffff" strokeWidth={0.66} />
        <path d="M1.5 0V2M0 1H3" stroke="#c8102e" strokeWidth={0.4} />
      </g>
    </>
  )
}

const FLAGS: Record<LanguageCode, () => React.JSX.Element> = {
  en: UnionFlag,
  it: () => <Bands vertical colors={['#009246', '#ffffff', '#ce2b37']} />,
  es: () => (
    <>
      <rect width={3} height={2} fill="#aa151b" />
      <rect y={0.5} width={3} height={1} fill="#f1bf00" />
    </>
  ),
  fr: () => <Bands vertical colors={['#002395', '#ffffff', '#ed2939']} />,
  de: () => <Bands colors={['#000000', '#dd0000', '#ffce00']} />,
  nl: () => <Bands colors={['#ae1c28', '#ffffff', '#21468b']} />,
  pt: () => (
    <>
      <rect width={3} height={2} fill="#da291c" />
      <rect width={1.2} height={2} fill="#046a38" />
      <circle cx={1.2} cy={1} r={0.42} fill="#ffe900" stroke="#046a38" strokeWidth={0.06} />
    </>
  ),
}

/** The flag of a language; `title` names it for those who cannot see it. */
export function Flag({ code, title, className }: { code: LanguageCode; title?: string; className?: string }) {
  const Drawing = FLAGS[code]
  return (
    <svg className={className} viewBox="0 0 3 2" width={24} height={16} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <Drawing />
      <rect width={3} height={2} fill="none" stroke="#070a12" strokeOpacity={0.5} strokeWidth={0.08} />
    </svg>
  )
}
