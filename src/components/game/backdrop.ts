import forestUrl from '@/assets/backdrops/foret.webp'
import swampUrl from '@/assets/backdrops/marais.webp'

/**
 * Décor des combats et de l'entraînement : un marais brumeux, arbres morts et
 * pierres tombales, à 40 % d'opacité, en `cover` derrière tous les éléments de
 * l'écran (boss, challenges, Training camp). La classe pose l'image sur la racine
 * de l'écran (règle `.game-backdrop` de `index.css`) : ni élément, ni calque,
 * ni `z-index` de plus. L'accueil, le monde et les écrans secondaires restent
 * sur leur aplat.
 *
 * L'image (WebP 1200 × 675, ≈ 44 Ko) est statique : peinte une fois, elle ne
 * coûte ensuite que lorsque le navigateur repeint une zone de l'écran.
 */
export const GAME_BACKDROP_CLASS = 'game-backdrop'

/**
 * Décor des parties classiques (arcade et Custom practice comprises), dans la
 * nouvelle direction artistique : le Slayer dans sa forêt de racines (règle
 * `.forest-backdrop` de `index.css`). Une seule image statique, peinte en
 * plein éclat (WebP 2560 × 1600, ≈ 110 Ko, net sur écran Retina), son côté
 * gauche assombri.
 */
export const CLASSIC_BACKDROP_CLASS = 'forest-backdrop'

/** Images chargées d'avance, gardées en mémoire pour que le navigateur ne les évince pas. */
let warmed: readonly HTMLImageElement[] | null = null

/**
 * Charge et décode les décors en tâche de fond, le navigateur au repos : la
 * première partie s'ouvre ainsi sur sa forêt (ou son marais), sans apparition
 * tardive ni décodage au moment de la première image.
 */
export function preloadGameBackdrop(): void {
  if (warmed || typeof window === 'undefined') return
  const load = () => {
    if (warmed) return
    warmed = [forestUrl, swampUrl].map((url) => {
      const image = new Image()
      image.decoding = 'async'
      image.src = url
      // Décodage hors du fil principal ; un échec (réseau, format) n'a pas de suite :
      // la règle CSS retentera le chargement à l'ouverture de la partie.
      image.decode?.().catch(() => {})
      return image
    })
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 3000 })
  else globalThis.setTimeout(load, 1500)
}
