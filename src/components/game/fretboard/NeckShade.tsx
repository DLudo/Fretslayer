import { useReducedMotion } from 'motion/react'
import { memo, useId, useState, type CSSProperties } from 'react'

import type { NeckZone } from '@/game/engine/zone'
import type { NeckLayout } from '@/game/fretboard/geometry'
import { duration, ease } from '@/theme/motion'
import { NECK_IMAGE_FRAME, neckImageUrl } from './neck-image'

/**
 * Fondu des bords de la zone : écart type du flou (mm), plus large le long du
 * manche, où les cases sont amples, qu'en travers, où les cordes se serrent.
 */
const FEATHER_MM = { along: 2.4, across: 1.3 }
/** Débord des bandes au-delà du cadre (mm) : le flou ne s'éteint pas sur ses bords. */
const BLEED_MM = 4 * FEATHER_MM.along + 2
/** Recouvrement de deux bandes voisines (mm) : aucune couture entre deux cordes allumées. */
const SEAM_MM = 0.3

/** Clé d'une zone : elle ne se redessine que si ses cordes ou ses cases changent. */
const zoneKey = (zone: NeckZone | null) =>
  zone && `${zone.strings.join(',')}:${zone.frets.min}-${zone.frets.max}`

interface NeckShadeProps {
  layout: NeckLayout
  /** Manche peint (voir `hasNeckImage`) : sa silhouette est celle du visuel, cordes à vide comprises. */
  painted: boolean
  /** Échelle du manche à l'écran (px par mm) : elle choisit la déclinaison du visuel peint. */
  pxPerMm: number
  /** Zone de la devinette, laissée en pleine lumière ; `null` : tout le manche l'est. */
  zone: NeckZone | null
}

/**
 * Trame posée sur le manche, entre le bois et les notes : tout ce qui sort de
 * la zone de la devinette (une corde, une position) passe en retrait derrière
 * un voile sombre (`--neck-shade`, à `--neck-shade-opacity`), aux bords fondus.
 * Le voile épouse la silhouette du manche (le visuel peint, ou le contour du
 * dessin) : le décor alentour reste intact. Quand la zone change (section
 * d'une révision, octave du tuner), la lumière glisse d'une plage à l'autre et
 * les cordes s'allument ou s'éteignent en fondu ; d'un coup en mouvement réduit.
 *
 * Dessiné une fois, il ne bouge plus de la partie : un calque à part le garde
 * à l'écart des notes, qui s'animent au-dessus.
 */
export const NeckShade = memo(
  function NeckShade({ layout, painted, pxPerMm, zone }: NeckShadeProps) {
    const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
    const reduceMotion = useReducedMotion() ?? false
    // La dernière zone reste dessinée le temps que le voile s'efface.
    const [kept, setKept] = useState(zone)
    if (zone && zoneKey(zone) !== zoneKey(kept)) setKept(zone)
    if (!kept) return null

    const vb = layout.viewBox
    const left = vb.x - BLEED_MM
    const right = vb.x + vb.width + BLEED_MM
    const top = vb.y - BLEED_MM
    const bottom = vb.y + vb.height + BLEED_MM
    const stringCount = layout.tuning.strings.length

    // Plage de cases éclairée : d'une frette à l'autre, que le fondu laisse en
    // lumière en mordant sur les cases voisines ; ouverte à gauche avec les
    // cordes à vide, à droite avec la dernière case.
    const x0 = kept.frets.min <= 0 ? left : layout.fretX(kept.frets.min - 1) - FEATHER_MM.along
    const x1 =
      kept.frets.max >= layout.spec.lastFret
        ? right
        : layout.fretX(kept.frets.max) + FEATHER_MM.along

    // Bande de chaque corde, d'un milieu à l'autre avec ses voisines ; les
    // cordes du bord la prolongent jusqu'au-delà du cadre.
    const bands = Array.from({ length: stringCount }, (_, s) => {
      const edge = (x: number, neighbour: number) => {
        const y = layout.stringY(s, x)
        if (neighbour < 0 || neighbour >= stringCount) {
          const other = layout.stringY(s - (neighbour - s), x)
          return y > other ? bottom : top
        }
        const mid = (y + layout.stringY(neighbour, x)) / 2
        return mid + Math.sign(mid - y) * SEAM_MM
      }
      const points = [
        [left, edge(left, s - 1)],
        [right, edge(right, s - 1)],
        [right, edge(right, s + 1)],
        [left, edge(left, s + 1)],
      ]
      return { s, points: points.map(([x, y]) => `${x},${y}`).join(' ') }
    })

    const fade = (seconds: number, property: string): CSSProperties =>
      reduceMotion
        ? {}
        : {
            transitionProperty: property,
            transitionDuration: `${seconds}s`,
            transitionTimingFunction: `cubic-bezier(${ease.inOut.join(', ')})`,
          }
    const box = { x: left, y: top, width: right - left, height: bottom - top }
    const frame = NECK_IMAGE_FRAME
    const silhouette = `${uid}-neck-shade-silhouette`
    const outside = `${uid}-neck-shade-outside`
    const lit = `${uid}-neck-shade-lit`
    const feather = `${uid}-neck-shade-feather`

    return (
      <svg
        data-slot="fretboard-shade"
        data-zone={zone ? zoneKey(zone) : undefined}
        aria-hidden
        viewBox={`${vb.x} ${vb.y} ${vb.width} ${vb.height}`}
        preserveAspectRatio="xMidYMid meet"
        // Calque à part : les notes qui s'animent au-dessus ne le font pas repeindre.
        className="pointer-events-none absolute inset-0 h-full w-full will-change-transform"
      >
        <defs>
          {/* Silhouette du manche : seul le bois (et ses cordes) passe en retrait. */}
          <mask id={silhouette} maskUnits="userSpaceOnUse" {...box} style={{ maskType: 'alpha' }}>
            {painted ? (
              <image
                href={neckImageUrl(frame.width * pxPerMm, window.devicePixelRatio || 1)}
                x={frame.x}
                y={frame.y}
                width={frame.width}
                height={frame.height}
                preserveAspectRatio="none"
              />
            ) : (
              <>
                <polygon points={layout.outline.map((p) => `${p.x},${p.y}`).join(' ')} />
                <rect
                  x={layout.nut.x0}
                  y={-layout.nut.halfWidth}
                  width={layout.nut.x1 - layout.nut.x0}
                  height={layout.nut.halfWidth * 2}
                />
              </>
            )}
          </mask>
          <clipPath id={lit}>
            {/* Rectangle unité étiré sur la plage : la transition le fait glisser d'une position à l'autre. */}
            <rect
              x={0}
              y={top}
              width={1}
              height={bottom - top}
              style={{
                transform: `translateX(${x0}px) scaleX(${x1 - x0})`,
                ...fade(duration.slow, 'transform'),
              }}
            />
          </clipPath>
          {/* Les bandes allumées, fondues sur leurs bords, puis inversées : la zone devient le trou du voile. */}
          <filter id={feather} filterUnits="userSpaceOnUse" {...box}>
            <feGaussianBlur stdDeviation={`${FEATHER_MM.along} ${FEATHER_MM.across}`} />
            <feComponentTransfer>
              <feFuncA type="table" tableValues="1 0" />
            </feComponentTransfer>
          </filter>
          {/* Masque du voile : partout, sauf sur la zone, aux bords fondus. */}
          <mask id={outside} maskUnits="userSpaceOnUse" {...box} style={{ maskType: 'alpha' }}>
            <g filter={`url(#${feather})`}>
              {/* WebKit (Safari) borne le filtre à l'emprise de son contenu : ce cadre
                  transparent la porte au manche entier, sans quoi l'inversion ne voile
                  qu'un liseré autour de la zone. */}
              <rect {...box} fillOpacity={0} />
              <g clipPath={`url(#${lit})`}>
                {bands.map(({ s, points }) => (
                  <polygon
                    key={s}
                    data-string={s}
                    points={points}
                    style={{
                      opacity: kept.strings.includes(s) ? 1 : 0,
                      ...fade(duration.slow, 'opacity'),
                    }}
                  />
                ))}
              </g>
            </g>
          </mask>
        </defs>
        <g
          mask={`url(#${outside})`}
          style={{ opacity: zone ? 1 : 0, ...fade(duration.slow, 'opacity') }}
        >
          <rect
            {...box}
            mask={`url(#${silhouette})`}
            style={{ fill: 'var(--neck-shade)', fillOpacity: 'var(--neck-shade-opacity)' }}
          />
        </g>
      </svg>
    )
  },
  (a, b) =>
    a.layout === b.layout &&
    a.painted === b.painted &&
    a.pxPerMm === b.pxPerMm &&
    zoneKey(a.zone) === zoneKey(b.zone),
)
