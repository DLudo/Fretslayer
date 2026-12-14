import neck1200 from '@/assets/neck/manche-1200.webp'
import neck2400 from '@/assets/neck/manche-2400.webp'
import neck3600 from '@/assets/neck/manche-3600.webp'
import { DEFAULT_NECK, type Box, type NeckLayout } from '@/game/fretboard/geometry'
import { BOARD_MAX_WIDTH } from '../useBoardFit'

/**
 * Visuel peint du manche (touche en ébène, frettes de métal usé, repères,
 * sillet et cordes), à la place du dessin SVG. Il a été retouché sur un export
 * du manche du jeu : ses frettes, ses cordes et son sillet tombent donc là où
 * la géométrie (`createNeckLayout`) place notes, cibles et cordes à vide.
 *
 * L'original mesure 5 755 × 878 px, à 16,488 px par mm ; le bord gauche du
 * sillet (x = −5 mm) et l'axe du manche (y = 0) y ont été relevés au pixel,
 * puis vérifiés sur les douze frettes et les six cordes (écart < 1 px).
 */
const SOURCE = { width: 5755, height: 878, pxPerMm: 16.488, origin: { x: 236.76, y: 439.05 } }

/** Cadre du visuel dans l'espace du manche (mm). */
export const NECK_IMAGE_FRAME: Box = {
  x: -SOURCE.origin.x / SOURCE.pxPerMm,
  y: -SOURCE.origin.y / SOURCE.pxPerMm,
  width: SOURCE.width / SOURCE.pxPerMm,
  height: SOURCE.height / SOURCE.pxPerMm,
}

/** Déclinaisons WebP, de la plus légère à la plus fine (largeur en px). */
const VARIANTS = [
  { width: 1200, url: neck1200 },
  { width: 2400, url: neck2400 },
  { width: 3600, url: neck3600 },
] as const

/** Part d'agrandissement tolérée avant de passer à la déclinaison suivante (invisible à l'œil). */
const UPSCALE_TOLERANCE = 0.85

/**
 * Déclinaison à charger pour un visuel large de `cssWidth` px à l'écran : la
 * plus légère qui couvre les pixels physiques (à 15 % près), la plus fine à défaut.
 */
export function neckImageUrl(cssWidth: number, pixelRatio: number): string {
  const needed = cssWidth * Math.max(1, pixelRatio) * UPSCALE_TOLERANCE
  return (VARIANTS.find((v) => v.width >= needed) ?? VARIANTS[VARIANTS.length - 1]).url
}

/**
 * Le visuel ne vaut que pour le manche qu'il représente : diapason et profil
 * par défaut, six cordes, aiguës en haut. Tout autre manche garde son dessin SVG.
 */
export function hasNeckImage(layout: NeckLayout): boolean {
  return (
    layout.spec === DEFAULT_NECK && layout.highStringOnTop && layout.tuning.strings.length === 6
  )
}

/** Largeur maximale du manche (rem de 16 px), pour deviner la déclinaison à charger. */
const BOARD_MAX_PX = parseFloat(BOARD_MAX_WIDTH) * 16

/** Image chargée d'avance, gardée en mémoire pour que le navigateur ne l'évince pas. */
let warmed: HTMLImageElement | null = null

/**
 * Charge et décode le visuel en tâche de fond, le navigateur au repos : le
 * premier manche s'affiche aussitôt, sans décodage pendant une partie. La
 * déclinaison se devine d'après la fenêtre ; celle du manche réel en diffère
 * rarement (voir `neckImageUrl`).
 */
export function preloadNeckImage(): void {
  if (warmed || typeof window === 'undefined') return
  const load = () => {
    if (warmed) return
    const board = Math.min(window.innerWidth, BOARD_MAX_PX)
    const image = new Image()
    image.decoding = 'async'
    image.src = neckImageUrl(board, window.devicePixelRatio || 1)
    image.decode?.().catch(() => {})
    warmed = image
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 3000 })
  else globalThis.setTimeout(load, 1500)
}
