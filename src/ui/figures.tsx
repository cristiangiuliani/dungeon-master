import { createElement, Fragment, type ReactNode, type SVGProps } from 'react'

// Every hero and monster, drawn for this app: busts on a 100 × 100 box (the dragon on 200 × 100).
// The outline colour comes from the token around them (see tokens.tsx).

const DARK = '#1a0f08'
const group = (...shapes: ReactNode[]) => createElement(Fragment, null, ...shapes)
const area = (d: string, fill: string, more?: SVGProps<SVGPathElement>) => <path d={d} fill={fill} {...more} />
/** The side of a shape away from the light. */
const shade = (d: string, fill: string, opacity: number) => <path d={d} fill={fill} stroke="none" opacity={opacity} />
const line = (d: string, width = 2.5, color = DARK) => <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" />
const eye = (x: number, y: number, r = 2.8) => <circle cx={x} cy={y} r={r} fill={DARK} stroke="none" />

/** A drawing by id, or undefined. Ids may come from imported files: only the drawings' own ids count, never "__proto__". */
export const drawing = <T,>(drawings: Readonly<Record<string, T>> | undefined, id: string): T | undefined =>
  drawings && Object.hasOwn(drawings, id) ? drawings[id] : undefined

// --- Parts shared by the portraits ------------------------------------------

type Skin = readonly [light: string, dark: string]
const SKIN = {
  fair: ['#f0c9a4', '#cf9c74'],
  tan: ['#d9a074', '#b4754b'],
  brown: ['#a9714a', '#7f4f30'],
  dark: ['#7b4c31', '#57331f'],
} satisfies Record<string, Skin>
type SkinName = keyof typeof SKIN

function head(skin: SkinName, woman = false, brow = DARK) {
  const [a, b] = SKIN[skin]
  return woman
    ? group(
        area('M35 37Q50 27 65 37L64.5 54Q61 67 50 76Q39 67 35.5 54Z', a),
        shade('M50 31Q60 31 65 37L64.5 54Q61 67 50 76Z', b, 0.45),
        line('M37.5 51Q42.5 46.5 47.5 51M52.5 51Q57.5 46.5 62.5 51', 2.4),
        eye(43, 52.5),
        eye(57, 52.5),
        line('M38 45.5Q43 42.5 47 45M62 45.5Q57 42.5 53 45', 2, brow),
        area('M44 65.5Q47.5 63 50 64.5Q52.5 63 56 65.5Q50 70.5 44 65.5Z', '#a8443c', { strokeWidth: 1 }),
        line('M50 54V59.5L48.5 60', 1.4, b),
      )
    : group(
        area('M34 37Q50 28 66 37L65 58Q60 73 50 76Q40 73 35 58Z', a),
        shade('M50 31Q60 32 66 37L65 58Q60 73 50 76Z', b, 0.5),
        eye(43, 52),
        eye(57, 52),
        line('M37 46 47 48M63 46 53 48', 3, brow),
        line('M44 66.5Q50 64 56 66.5', 2.4),
        line('M50 52V59L47.5 60', 1.6, b),
      )
}

const body = (c: string, d: string) =>
  group(
    area('M5 102Q10 77 36 71H64Q90 77 95 102Z', c),
    shade('M50 71H64Q90 77 95 102H50Z', d, 0.55),
  )

const neck = (skin: SkinName) => area('M41 66H59V80Q50 86 41 80Z', SKIN[skin][1])
const pointedEars = (skin: SkinName) => area('M36 47 13 35 35 61ZM64 47 87 35 65 61Z', SKIN[skin][0])

const wizardHat = (a: string, b: string, c: string) =>
  group(
    area('M34 42Q36 12 62 -4Q56 14 67 42Z', a),
    shade('M62 -4Q56 14 67 42H52Q50 14 62 -4Z', b, 0.7),
    area('M8 46Q50 24 92 46Q50 40 8 46Z', a),
    area('M33 39Q50 33 67 39V34Q50 28 34 34Z', c),
  )

const helmet = group(
  area('M21 46Q22 13 50 11Q78 13 79 46Q50 36 21 46Z', '#9aa5ad'),
  shade('M50 11Q78 13 79 46Q66 41 50 40Z', '#68737c', 0.7),
  area('M20 47Q50 36 80 47V40Q50 29 20 40Z', '#c79a3a'),
)

const braid = (x: number, color: string, top: number, knots: number) =>
  group(...Array.from({ length: knots }, (_, i) => <ellipse key={i} cx={x} cy={top + i * 10} rx={7.5 - i * 0.5} ry={6.5} fill={color} />))

// --- Heroes -----------------------------------------------------------------

/** The portraits of each class, by id: two men and two women. The first is the default. */
export const PORTRAITS: Readonly<Record<string, Readonly<Record<string, ReactNode>>>> = {
  barbarian: {
    m1: group(
      area('M25 100 78 18 84 22 38 100Z', '#b9c2c9'),
      area('M70 22 91 34 88 39 67 27Z', '#8a6a2f'),
      area('M27 56Q20 18 50 15Q80 18 73 56L80 82 64 76H36L20 82Z', '#5b3217'),
      body('#c98a5e', '#a2673f'),
      area('M6 102Q10 78 30 72L44 102Z', '#6b4a2c'),
      neck('tan'),
      head('tan'),
      area('M33 44Q32 22 50 20Q68 22 67 44Q60 31 50 31Q40 31 33 44Z', '#5b3217'),
      area('M31 39Q50 31 69 39V33Q50 25 31 33Z', '#a52a1f'),
    ),
    m2: group(
      body('#7b4c31', '#57331f'),
      area('M4 102Q8 74 34 72L50 92L66 72Q92 74 96 102Z', '#8f8a80'),
      line('M16 84 20 92M30 78 33 88M84 84 80 92M70 78 67 88', 3, '#5f5b54'),
      neck('dark'),
      area('M33 48Q30 18 50 17Q70 18 67 48L66 58H34Z', SKIN.dark[0]),
      head('dark'),
      area('M34 53Q33 80 50 88Q67 80 66 53Q62 64 57 63Q50 60 43 63Q38 64 34 53Z', '#1d1613'),
      line('M45 67.5Q50 66 55 67.5', 2.4, '#a8443c'),
      area('M36 30 46 24 45 29 37 35ZM36 38 45 33 44 38 37 42Z', '#d8d2c0', { stroke: 'none' }),
    ),
    f1: group(
      area('M26 60Q18 16 50 13Q82 16 74 60L70 76H30Z', '#b5431c'),
      body('#d9a074', '#b4754b'),
      area('M2 102Q6 72 34 72Q42 84 50 84Q58 84 66 72Q94 72 98 102Z', '#8a7358'),
      line('M14 88 18 80M26 84 29 76M86 88 82 80M74 84 71 76', 3, '#5e4a35'),
      neck('fair'),
      head('fair', true, '#8a3212'),
      area('M33 48Q32 22 50 19Q68 22 67 48Q63 36 50 30Q37 36 33 48Z', '#c9521f'),
      braid(27, '#c9521f', 58, 4),
      braid(73, '#a53d15', 58, 4),
      line('M38 57 46 59M38 61 45 62.5', 2.6, '#2e5f86'),
    ),
    f2: group(
      area('M38 24Q34 2 50 2Q66 2 62 24Z', '#1d1613'),
      area('M40 20H60V14H40Z', '#c79a3a'),
      body('#7b4c31', '#57331f'),
      area('M14 102 34 74 44 78 34 102ZM86 102 66 74 56 78 66 102Z', '#6b4a2c'),
      neck('dark'),
      head('dark', true),
      area('M33 46Q32 19 50 18Q68 19 67 46Q62 31 50 30Q38 31 33 46Z', '#1d1613'),
      line('M42 20Q38 28 37 34M50 19V29M58 20Q62 28 63 34', 1.5, '#4a3a30'),
      <circle cx={33} cy={63} r={4.5} fill="none" stroke="#e0b64a" strokeWidth={2.5} />,
      <circle cx={67} cy={63} r={4.5} fill="none" stroke="#e0b64a" strokeWidth={2.5} />,
      line('M50 33V41M45 35 46 41M55 35 54 41', 2, '#e8e2d0'),
    ),
  },
  dwarf: {
    m1: group(
      body('#7a5a32', '#523a1d'),
      area('M28 44H72V62H28Z', '#dda47b'),
      area('M24 48Q18 88 50 101Q82 88 76 48Q66 62 50 60Q34 62 24 48Z', '#c9601d'),
      shade('M50 60Q66 62 76 48Q82 88 50 101Z', '#94400f', 0.6),
      area('M34 60Q42 54 50 60Q58 54 66 60Q60 70 50 65Q40 70 34 60Z', '#e0803a'),
      helmet,
      area('M45 34H55V54H45Z', '#c79a3a'),
      eye(38, 50),
      eye(62, 50),
    ),
    m2: group(
      body('#59616b', '#3b424b'),
      area('M26 46Q24 18 50 17Q76 18 74 46V62H26Z', SKIN.brown[0]),
      shade('M50 17Q76 18 74 46V62H50Z', SKIN.brown[1], 0.5),
      area('M24 44Q16 88 36 98L50 92L64 98Q84 88 76 44Q68 60 50 58Q32 60 24 44Z', '#d5d3cc'),
      shade('M50 58Q68 60 76 44Q84 88 64 98L50 92Z', '#98979a', 0.6),
      area('M32 60Q42 53 50 59Q58 53 68 60Q60 71 50 65Q40 71 32 60Z', '#eceae2'),
      eye(39, 48),
      eye(61, 48),
      line('M32 41 45 44M68 41 55 44', 5, '#d5d3cc'),
      area('M50 46 44 56H56Z', SKIN.brown[1], { strokeWidth: 1 }),
      line('M42 80V94M58 80V94', 3, '#8a6a2f'),
      line('M38 26 44 34M46 23 49 31', 2.4, '#3d6a8a'),
    ),
    f1: group(
      body('#7a5a32', '#523a1d'),
      neck('fair'),
      area('M29 42Q50 30 71 42L70 58Q64 74 50 77Q36 74 30 58Z', SKIN.fair[0]),
      shade('M50 34Q62 34 71 42L70 58Q64 74 50 77Z', SKIN.fair[1], 0.45),
      shade('M34 58a5 4 0 1 0 8 0a5 4 0 1 0-8 0M58 58a5 4 0 1 0 8 0a5 4 0 1 0-8 0', '#e08d76', 0.7),
      line('M35 51Q41 46 46 51M54 51Q59 46 65 51', 2.4),
      eye(41, 52.5),
      eye(59, 52.5),
      area('M43 66Q47 63.5 50 65Q53 63.5 57 66Q50 72 43 66Z', '#a8443c', { strokeWidth: 1 }),
      line('M50 55Q47 60 51 60.5', 1.6, SKIN.fair[1]),
      braid(24, '#a8481f', 54, 5),
      braid(76, '#85350f', 54, 5),
      helmet,
    ),
    f2: group(
      area('M24 60Q10 46 22 32Q22 12 42 12Q50 4 60 12Q80 12 79 32Q90 46 76 60L70 72H30Z', '#231a17'),
      body('#8c3b2a', '#5f2419'),
      neck('dark'),
      area('M30 42Q50 30 70 42L69 58Q64 73 50 77Q36 73 31 58Z', SKIN.dark[0]),
      shade('M50 34Q62 34 70 42L69 58Q64 73 50 77Z', SKIN.dark[1], 0.5),
      line('M35 51Q41 46 46 51M54 51Q59 46 65 51', 2.4),
      eye(41, 52.5),
      eye(59, 52.5),
      area('M43 66Q47 63.5 50 65Q53 63.5 57 66Q50 72 43 66Z', '#b4524a', { strokeWidth: 1 }),
      area('M28 44Q28 24 50 24Q72 24 72 44Q62 33 50 33Q38 33 28 44Z', '#231a17'),
      area('M24 32Q50 18 76 32V26Q50 12 24 26Z', '#c79a3a'),
      <circle cx={40} cy={24} r={7} fill="#8fc3cf" />,
      <circle cx={60} cy={24} r={7} fill="#8fc3cf" />,
      line('M37 23Q39 20 42 20M57 23Q59 20 62 20', 1.6, '#fff'),
    ),
  },
  elf: {
    m1: group(
      body('#2f6b3c', '#1f4b29'),
      area('M20 80Q12 16 50 7Q88 16 80 80L64 86H36Z', '#3c8a4d'),
      shade('M50 7Q88 16 80 80L64 86Z', '#23592f', 0.7),
      area('M28 74Q24 26 50 24Q76 26 72 74L62 72H38Z', '#e3c36b'),
      pointedEars('fair'),
      neck('fair'),
      head('fair', false, '#a8842f'),
      area('M50 24Q35 28 33 54Q41 46 50 32Q59 46 67 54Q65 28 50 24Z', '#e3c36b'),
    ),
    m2: group(
      area('M24 94Q20 16 50 14Q80 16 76 94H62V70H38V94Z', '#d9dde2'),
      body('#5c4a7a', '#3f3159'),
      neck('brown'),
      pointedEars('brown'),
      head('brown', false, '#8e9298'),
      area('M50 15Q32 18 33 50Q37 34 50 28Q63 34 67 50Q68 18 50 15Z', '#eef0f2'),
      line('M33 37Q50 29 67 37', 3, '#e0b64a'),
      area('M50 29 54 34 50 40 46 34Z', '#4fb3a0', { strokeWidth: 1.5 }),
      area('M24 94Q22 60 30 48L36 76 34 96ZM76 94Q78 60 70 48L64 76 66 96Z', '#d9dde2'),
    ),
    f1: group(
      area('M22 96Q14 14 50 12Q86 14 78 96H62V70H38V96Z', '#8f3a1c'),
      body('#3c8a4d', '#23592f'),
      neck('fair'),
      pointedEars('fair'),
      head('fair', true, '#6e2c14'),
      area('M50 13Q30 16 33 52Q39 36 56 27Q63 36 67 52Q70 16 50 13Z', '#a8481f'),
      area('M30 38 24 28 36 31ZM36 32 36 20 43 28ZM45 28 50 16 54 27ZM57 28 64 20 63 32ZM64 32 76 28 70 38Z', '#6fae54', { strokeWidth: 1.3 }),
      area('M22 96Q20 62 30 50L36 78 33 98ZM78 96Q80 62 70 50L64 78 67 98Z', '#a8481f'),
    ),
    f2: group(
      body('#2a5560', '#193a43'),
      area('M27 60Q22 15 50 14Q78 15 73 60L68 74H32Z', '#1b1a22'),
      neck('brown'),
      pointedEars('tan'),
      head('tan', true),
      area('M33 50Q31 18 50 17Q69 18 67 50L63 38H37Z', '#23222c'),
      line('M42 20V36M50 18V36M58 20V36', 1.2, '#4b4a5c'),
      braid(72, '#23222c', 62, 5),
      area('M66 98h12v5H66Z', '#e0b64a'),
      area('M24 102Q28 80 42 76L50 88L58 76Q72 80 76 102L64 102 50 94 36 102Z', '#3f7a86'),
      <circle cx={50} cy={90} r={4} fill="#e0b64a" />,
      line('M37 57 33 60M37 60 34 63.5', 1.8, '#2d8a6a'),
    ),
  },
  wizard: {
    m1: group(
      body('#24588a', '#163a5e'),
      area('M33 44H67V64H33Z', '#e3b48f'),
      area('M28 50Q22 80 50 104Q78 80 72 50Q64 64 50 62Q36 64 28 50Z', '#eceae2'),
      shade('M50 62Q64 64 72 50Q78 80 50 104Z', '#b5b7bd', 0.7),
      area('M36 62Q43 56 50 62Q57 56 64 62Q57 69 50 65Q43 69 36 62Z', '#fff'),
      wizardHat('#2e73b0', '#1c4a77', '#e0b64a'),
      line('M36 47 46 49M64 47 54 49', 5, '#eceae2'),
      eye(43, 53),
      eye(57, 53),
    ),
    m2: group(
      area('M16 102Q10 14 50 9Q90 14 84 102Z', '#4a3a86'),
      shade('M50 9Q90 14 84 102H50Z', '#33276a', 0.7),
      area('M28 82Q22 26 50 22Q78 26 72 82Z', '#1a1533'),
      body('#4a3a86', '#33276a'),
      neck('dark'),
      head('dark'),
      area('M35 56Q37 80 50 86Q63 80 65 56Q61 66 56 63.5Q50 61 44 63.5Q39 66 35 56Z', '#1d1613'),
      line('M46 67.5Q50 66.5 54 67.5', 2, '#a8443c'),
      area('M34 44Q33 27 50 26Q67 27 66 44Q60 34 50 34Q40 34 34 44Z', '#1d1613'),
      area('M50 84 55 91 50 98 45 91Z', '#4fc3d9'),
      line('M36 79 47 89M64 79 53 89', 2, '#e0b64a'),
    ),
    f1: group(
      area('M24 100Q18 34 50 30Q82 34 76 100H62V70H38V100Z', '#dcdde0'),
      body('#7a2f5c', '#54203f'),
      neck('fair'),
      head('fair', true, '#b5b7bd'),
      line('M38.5 58 35 60M61.5 58 65 60M41 61Q40 65 41.5 68M59 61Q60 65 58.5 68', 1.3, SKIN.fair[1]),
      area('M33 54Q33 38 50 36Q67 38 67 54Q60 42 50 41Q40 42 33 54Z', '#eceae2'),
      area('M24 100Q20 66 32 50L36 80 33 100ZM76 100Q80 66 68 50L64 80 67 100Z', '#eceae2'),
      wizardHat('#8f3a6e', '#632549', '#d6c04a'),
      area('M55 14 57 18 61 18.5 58 21.5 59 26 55 23.5 51 26 52 21.5 49 18.5 53 18Z', '#f1dc7a', { strokeWidth: 1 }),
    ),
    f2: group(
      area('M24 72Q18 16 50 13Q82 16 76 72L66 76H34Z', '#17161d'),
      body('#1f6f78', '#124a51'),
      area('M22 102 38 74 50 90 62 74 78 102H66L50 98 34 102Z', '#d9b04a'),
      neck('fair'),
      head('fair', true),
      area('M32 56Q30 17 50 16Q70 17 68 56L65 42Q50 36 35 42Z', '#22212b'),
      line('M40 22Q38 32 38 39M50 18V38M60 22Q62 32 62 39', 1.2, '#47465a'),
      area('M24 72Q24 54 32 44L36 70 32 78ZM76 72Q76 54 68 44L64 70 68 78Z', '#22212b'),
      line('M32 34Q50 26 68 34', 3, '#d9dde2'),
      <circle cx={50} cy={30} r={5} fill="#b06ad6" />,
      <circle cx={50} cy={90} r={5} fill="#b06ad6" />,
    ),
  },
}

// --- Monsters ---------------------------------------------------------------

/** By monster type; the fimir is called abomination in the app. */
export const MONSTERS: Readonly<Record<string, ReactNode>> = {
  goblin: group(
    area('M12 102Q18 82 38 78H62Q82 82 88 102Z', '#6d4a2a'),
    area('M30 42 0 26Q6 56 32 62ZM70 42 100 26Q94 56 68 62Z', '#7fa03f'),
    area('M26 44Q28 16 50 16Q72 16 74 44Q74 70 50 88Q26 70 26 44Z', '#94b74c'),
    shade('M50 16Q72 16 74 44Q74 70 50 88Q60 50 50 16Z', '#5f7d2c', 0.6),
    line('M28 36 46 44M72 36 54 44', 4, '#26330f'),
    <ellipse cx={39} cy={48} rx={6} ry={5} fill="#f3d54a" />,
    <ellipse cx={61} cy={48} rx={6} ry={5} fill="#f3d54a" />,
    eye(40, 48),
    eye(60, 48),
    area('M50 46 43 64Q50 70 57 64Z', '#7fa03f'),
    area('M36 70Q50 76 64 70Q58 82 50 82Q42 82 36 70Z', '#3a1713'),
    area('M41 72 43 77 46 73ZM54 73 57 77 59 72Z', '#f6efd0'),
  ),
  orc: group(
    body('#5a5f66', '#3b3f45'),
    area('M22 46 10 38Q12 56 24 60ZM78 46 90 38Q88 56 76 60Z', '#6f8f45'),
    area('M22 42Q24 15 50 14Q76 15 78 42L76 66Q66 86 50 87Q34 86 24 66Z', '#7fa350'),
    shade('M50 14Q76 15 78 42L76 66Q66 86 50 87Z', '#51702f', 0.6),
    area('M42 14Q50 -4 58 14L56 28H44Z', '#1d1613'),
    line('M27 40 46 46M73 40 54 46', 5, '#26330f'),
    <circle cx={38} cy={49} r={4.5} fill="#e8552d" />,
    <circle cx={62} cy={49} r={4.5} fill="#e8552d" />,
    eye(38, 49, 2),
    eye(62, 49, 2),
    area('M44 57Q50 52 56 57L58 63H42Z', '#6f8f45'),
    area('M30 69Q50 64 70 69Q64 80 50 80Q36 80 30 69Z', '#3a1713'),
    area('M33 74 35 58 41 73ZM67 74 65 58 59 73Z', '#f3ecd0'),
  ),
  fimir: group(
    body('#6f7a4a', '#4c5532'),
    area('M20 40Q26 10 50 10Q74 10 80 40Q82 62 66 72L58 90H42L34 72Q18 62 20 40Z', '#a7a35c'),
    shade('M50 10Q74 10 80 40Q82 62 66 72L58 90H50Z', '#6f6d36', 0.6),
    area('M30 18 18 4 38 12ZM70 18 82 4 62 12Z', '#7a7740'),
    <ellipse cx={50} cy={40} rx={17} ry={13} fill="#f2e9c4" />,
    <circle cx={50} cy={40} r={9} fill="#d9752a" />,
    <ellipse cx={50} cy={40} rx={2.8} ry={8} fill="#1a0f08" />,
    line('M30 30Q50 18 70 30', 4, '#4c4a22'),
    area('M38 68Q50 62 62 68L57 84H43Z', '#3a1713'),
    area('M41 67 43 74 46 66ZM54 66 57 74 59 67ZM44 84 47 78 49 84ZM51 84 53 78 56 84Z', '#f3ecd0'),
    line('M46 57 45 60M54 57 55 60', 2.6),
  ),
  skeleton: group(
    area('M14 102Q18 86 38 84H62Q82 86 86 102Z', '#6f6a58'),
    area('M50 12Q82 13 82 45Q82 60 69 64L67 82Q50 90 33 82L31 64Q18 60 18 45Q18 13 50 12Z', '#ece3c8'),
    shade('M50 12Q82 13 82 45Q82 60 69 64L67 82Q60 86 50 86Q66 60 50 12Z', '#a89c78', 0.6),
    area('M26 46Q28 36 40 38Q47 42 44 54Q34 60 27 55ZM74 46Q72 36 60 38Q53 42 56 54Q66 60 73 55Z', '#1c140d'),
    area('M50 55 45 65H55Z', '#1c140d'),
    line('M34 73H66M40 68V81M46 69V83M54 69V83M60 68V81', 2.5, '#1c140d'),
  ),
  zombie: group(
    area('M6 102Q8 78 32 74H68Q92 82 92 102Z', '#5a4a3c'),
    area('M24 40Q26 12 53 13Q79 15 77 44L73 70Q64 88 48 86Q32 84 28 68Z', '#8fa06c'),
    shade('M53 13Q79 15 77 44L73 70Q64 88 48 86Q66 60 53 13Z', '#5c6d44', 0.65),
    area('M24 40Q22 18 40 12L38 24 47 10 50 22 58 10Q50 26 34 30Z', '#3b3328'),
    <ellipse cx={39} cy={46} rx={9} ry={8} fill="#2a2a1b" />,
    <ellipse cx={63} cy={48} rx={7} ry={5} fill="#e8e2b8" />,
    area('M36 68Q50 60 66 69Q60 79 50 78Q40 78 36 68Z', '#3a1713'),
    line('M42 66V71M56 65V70M60 28 72 38M63 34 67 29M68 39 72 33M49 52 47 59H53', 2.5, '#2a2a1b'),
    eye(63, 48, 2.5),
  ),
  mummy: group(
    body('#cbbd94', '#9a8c66'),
    area('M22 44Q22 12 50 12Q78 12 78 44L74 70Q66 88 50 88Q34 88 26 70Z', '#e0d4ac'),
    shade('M50 12Q78 12 78 44L74 70Q66 88 50 88Z', '#a5976d', 0.6),
    area('M24 42Q50 50 77 38L76 52Q50 62 25 55Z', '#2a2118'),
    <circle cx={39} cy={50} r={4.5} fill="#ffb03a" stroke="none" />,
    <circle cx={62} cy={48} r={4.5} fill="#ffb03a" stroke="none" />,
    line('M25 32Q50 38 72 22M30 22Q46 26 60 13M26 62Q52 70 76 58M29 72Q52 79 73 70M36 82Q50 86 64 81M10 92Q40 84 88 96', 2, '#7d7049'),
    area('M74 66 92 76 88 82 72 74Z', '#e0d4ac'),
  ),
  chaosWarrior: group(
    body('#3d434d', '#23272e'),
    area('M4 102 8 78 24 72 32 90ZM96 102 92 78 76 72 68 90Z', '#59616d'),
    area('M26 34Q6 26 10 2Q18 18 34 20ZM74 34Q94 26 90 2Q82 18 66 20Z', '#d8cba4'),
    area('M24 42Q24 12 50 10Q76 12 76 42L72 76 50 92 28 76Z', '#5a6270'),
    shade('M50 10Q76 12 76 42L72 76 50 92Z', '#353b45', 0.75),
    area('M47 10H53V50L50 60 47 50Z', '#8b2a20'),
    area('M29 44 46 50V56L31 52ZM71 44 54 50V56L69 52Z', '#0c0a0c'),
    <circle cx={39} cy={50.5} r={2.8} fill="#ff5a2a" stroke="none" />,
    <circle cx={61} cy={50.5} r={2.8} fill="#ff5a2a" stroke="none" />,
    line('M38 66V78M44 68V83M56 68V83M62 66V78', 3, '#0c0a0c'),
  ),
  gargoyle: group(
    area('M2 88Q-2 40 20 24Q18 46 34 62L26 94ZM98 88Q102 40 80 24Q82 46 66 62L74 94Z', '#5f6670'),
    body('#7d848d', '#565c65'),
    area('M32 28Q24 12 34 0Q36 14 46 18ZM68 28Q76 12 66 0Q64 14 54 18Z', '#c9c2ae'),
    area('M26 42Q28 16 50 15Q72 16 74 42L69 66Q62 86 50 88Q38 86 31 66Z', '#959da7'),
    shade('M50 15Q72 16 74 42L69 66Q62 86 50 88Z', '#5d646e', 0.65),
    line('M28 38 46 45M72 38 54 45', 5, '#33383f'),
    <ellipse cx={39} cy={49} rx={5} ry={3.5} fill="#f3d54a" />,
    <ellipse cx={61} cy={49} rx={5} ry={3.5} fill="#f3d54a" />,
    eye(39, 49, 1.8),
    eye(61, 49, 1.8),
    area('M45 55H55L58 63H42Z', '#747b85'),
    area('M35 70Q50 66 65 70L60 80H40Z', '#26191a'),
    area('M38 70 40 78 43 70ZM57 70 60 78 62 70Z', '#f3ecd0'),
    line('M62 24 66 32 62 36', 1.6, '#474d56'),
  ),
  dreadSorcerer: group(
    area('M14 102Q6 16 50 4Q94 16 86 102Z', '#5a1f4a'),
    shade('M50 4Q94 16 86 102H50Z', '#3a1230', 0.75),
    area('M26 84Q20 28 50 20Q80 28 74 84Z', '#120812'),
    area('M35 42Q50 32 65 42L63 62Q58 76 50 82Q42 76 37 62Z', '#c9c3b4'),
    shade('M50 37Q60 37 65 42L63 62Q58 76 50 82Z', '#857f78', 0.6),
    line('M37 46 47 50M63 46 53 50', 3, '#2a1a26'),
    <circle cx={43.5} cy={54} r={3.2} fill="#c65bff" stroke="none" />,
    <circle cx={56.5} cy={54} r={3.2} fill="#c65bff" stroke="none" />,
    area('M46 72 50 98 54 72Z', '#2a1a26'),
    line('M45 68H55', 2.2, '#2a1a26'),
    area('M50 22 55 28 50 34 45 28Z', '#c65bff'),
    line('M22 88Q50 108 78 88', 4, '#c79a3a'),
  ),
}

/** Monsters on two squares, the head on the left. */
export const LARGE_MONSTERS: Readonly<Record<string, ReactNode>> = {
  dragon: group(
    area('M84 72 78 92H98L100 76ZM138 72 136 92H156L154 70Z', '#86251a'),
    line('M82 92V88M88 92V88M140 92V88M146 92V88', 2, '#e6d8ae'),
    area('M96 52Q92 10 130 6Q120 20 136 22Q132 32 150 32Q142 42 158 48L112 66Z', '#7d2417'),
    line('M98 50 130 8M102 52 135 23M106 54 149 33', 1.8, '#4a120b'),
    area('M62 46Q98 34 132 50Q160 62 172 50Q180 42 172 34Q190 36 188 54Q184 76 154 78Q110 92 70 78Z', '#b03a22'),
    shade('M70 78Q110 92 154 78Q184 76 188 54Q176 68 150 66Q110 74 66 64Z', '#6e1d12', 0.6),
    area('M172 34 168 22 182 30 196 28 188 42Z', '#e08a2c'),
    area('M58 30Q62 14 78 10Q72 24 80 34ZM46 26Q44 10 56 2Q54 16 62 26Z', '#e6d8ae'),
    area('M14 56Q18 40 38 34Q54 20 72 34Q88 46 80 70Q70 86 52 82L38 74 16 72Q8 64 14 56Z', '#c9472b'),
    shade('M16 72Q8 64 14 56L46 62Q62 64 80 60V70Q70 86 52 82L38 74Z', '#86251a', 0.6),
    area('M16 65 44 67 40 73 18 71Z', '#2a0c08'),
    area('M20 65 22 70 25 65.5ZM29 66 31 71 34 66.5Z', '#f6efd0', { strokeWidth: 1 }),
    <ellipse cx={48} cy={47} rx={7} ry={5} fill="#ffd24a" />,
    <ellipse cx={47} cy={47} rx={1.8} ry={5} fill="#1a0f08" />,
    line('M38 40Q48 36 57 43', 3.5, '#5a160d'),
    eye(19, 57, 2),
  ),
}
