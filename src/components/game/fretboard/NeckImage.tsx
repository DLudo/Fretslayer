import { memo, type CSSProperties } from 'react'

import type { NeckLayout } from '@/game/fretboard/geometry'
import type { BoardProjection } from '@/game/fretboard/projection'
import { duration, ease } from '@/theme/motion'
import { NECK_IMAGE_FRAME, neckImageUrl } from './neck-image'

/** Débord de la pièce de bois autour d'un repère (mm) : elle couvre aussi son liseré. */
const PATCH_MARGIN_MM = 0.25
/** Opacité de la pièce : le repère recouvert garde 25 % de son éclat, comme dans le dessin SVG. */
const PATCH_OPACITY = 0.75

/** Estompage d'un repère sous le point, et retour quand le point repart (comme `NeckInlays`). */
const PATCH_FADE: CSSProperties = {
  transitionProperty: 'opacity',
  transitionDuration: `${duration.fast}s`,
  transitionTimingFunction: `cubic-bezier(${ease.outQuart.join(', ')})`,
}

interface NeckImageProps {
  layout: NeckLayout
  projection: BoardProjection
  /** Repères recouverts par le point à deviner (identifiants de `layout.inlays`). */
  covered: readonly string[]
}

/**
 * Le manche peint (voir `neck-image.ts`), posé sous les notes à la place du
 * dessin SVG, rogné au cadre du manche.
 *
 * Les repères sont peints dans l'image : pour estomper celui que recouvre le
 * point à deviner, une pastille de bois s'y pose, découpée dans la case
 * précédente du même visuel, à la même hauteur (veinage et éclairage
 * identiques, aucune corde ne la traverse).
 */
export const NeckImage = memo(function NeckImage({ layout, projection, covered }: NeckImageProps) {
  const frame = NECK_IMAGE_FRAME
  const k = projection.pxPerMm
  const origin = projection.toPx({ x: frame.x, y: frame.y })
  const size = { width: frame.width * k, height: frame.height * k }
  const src = neckImageUrl(size.width, window.devicePixelRatio || 1)

  return (
    <div
      data-slot="fretboard-image"
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <img
        data-slot="fretboard-image-board"
        src={src}
        alt=""
        decoding="async"
        draggable={false}
        className="absolute max-w-none"
        style={{ left: origin.x, top: origin.y, ...size }}
      />
      {layout.inlays.map(({ id, fret, center, r }) => {
        const radius = r + PATCH_MARGIN_MM
        const corner = projection.toPx({ x: center.x - radius, y: center.y - radius })
        // Bois de la case précédente, sans repère, au même endroit de sa largeur.
        const sourceX = center.x + layout.fretCenterX(fret - 1) - layout.fretCenterX(fret)
        return (
          <div
            key={id}
            data-slot="fretboard-image-inlay"
            data-inlay={id}
            data-state={covered.includes(id) ? 'covered' : undefined}
            className="absolute overflow-hidden rounded-full"
            style={{
              ...PATCH_FADE,
              left: corner.x,
              top: corner.y,
              width: radius * 2 * k,
              height: radius * 2 * k,
              opacity: covered.includes(id) ? PATCH_OPACITY : 0,
            }}
          >
            <img
              src={src}
              alt=""
              decoding="async"
              draggable={false}
              className="absolute max-w-none"
              style={{
                left: (frame.x - (sourceX - radius)) * k,
                top: (frame.y - (center.y - radius)) * k,
                ...size,
              }}
            />
          </div>
        )
      })}
    </div>
  )
})
