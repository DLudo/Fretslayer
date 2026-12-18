import { useReducedMotion } from 'motion/react'
import { memo, type CSSProperties } from 'react'

import type { NeckLayout } from '@/game/fretboard/geometry'
import type { FretRange } from '@/game/levels/levels'
import { duration, ease } from '@/theme/motion'

/** Écart entre le bord de la touche et les chiffres (mm). */
const GAP_MM = 1.4
/** Opacité des numéros sans repère ; la hiérarchie tient surtout à la graisse. */
const UNMARKED_OPACITY = 0.75

interface FretNumbersProps {
  layout: NeckLayout
  /** Corps du texte visé, en mm (ajusté par le parent pour rester lisible à l'écran). */
  fontSize: number
  /**
   * Cases de la devinette : les autres numéros passent en retrait, comme le
   * manche sous sa trame (`--neck-shade-opacity`). `null` ou absent : tous en lumière.
   */
  lit?: FretRange | null
}

/** Numéro hors de la zone : atténué comme le bois qu'il désigne, en fondu. */
const SHADED: CSSProperties = { opacity: 'calc(1 - var(--neck-shade-opacity))' }

/**
 * Numéros de cases, centrés sur chaque case et alignés sous le manche ; les
 * cases à repère sont accentuées.
 */
export const FretNumbers = memo(function FretNumbers({
  layout,
  fontSize,
  lit = null,
}: FretNumbersProps) {
  const reduceMotion = useReducedMotion() ?? false
  const fade: CSSProperties = reduceMotion
    ? {}
    : {
        transitionProperty: 'opacity',
        transitionDuration: `${duration.slow}s`,
        transitionTimingFunction: `cubic-bezier(${ease.inOut.join(', ')})`,
      }
  const marked = new Set(layout.spec.inlays.map((i) => i.fret))
  // Bord bas du cadre : la marge des numéros.
  const outer = layout.viewBox.y + layout.viewBox.height

  return (
    <g
      data-slot="fretboard-fret-numbers"
      aria-hidden
      className="fill-fret-number tabular-nums select-none"
      fontSize={fontSize}
      textAnchor="middle"
    >
      {layout.frets.map(({ n }) => {
        const x = layout.fretCenterX(n)
        const edge = layout.halfWidthAt(x) + GAP_MM
        const strong = marked.has(n)
        return (
          <text
            key={n}
            data-slot="fretboard-fret-number"
            data-marked={strong || undefined}
            x={x}
            y={Math.min(edge + fontSize * 0.5, outer - fontSize * 0.5)}
            dominantBaseline="central"
            fontWeight={strong ? 600 : 400}
            fillOpacity={strong ? 1 : UNMARKED_OPACITY}
            style={lit && (n < lit.min || n > lit.max) ? { ...SHADED, ...fade } : fade}
          >
            {n}
          </text>
        )
      })}
    </g>
  )
})
