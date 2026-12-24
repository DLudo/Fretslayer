import nailButcher from '@/assets/heroes/nail-butcher.webp'
import nailButcherVignette from '@/assets/heroes/nail-butcher-vignette.webp'
import type { HeroId } from '@/game/heroes'

/** Portrait d'un héros : en pied, détouré, et son visage au carré pour les vignettes. */
export interface HeroArt {
  portrait: string
  vignette: string
}

/**
 * Portraits des héros, tirés de la maquette Figma. Un héros qui n'a pas encore
 * le sien garde son emblème, la tête de mort (voir `HeroEmblem`) : il suffit
 * d'ajouter ici ses deux images (600 px de large et 220 px de côté).
 */
export const HERO_ART: Partial<Record<HeroId, HeroArt>> = {
  'nail-butcher': { portrait: nailButcher, vignette: nailButcherVignette },
}

/** Charge et décode les images d'un héros avant la partie, pour que rien n'attende à sa fin. */
export function preloadHeroArt(hero: HeroId): void {
  const art = HERO_ART[hero]
  if (!art) return
  for (const src of [art.portrait, art.vignette]) {
    const image = new Image()
    image.src = src
    // Une image illisible ne gêne pas la partie : elle se rechargera à l'affichage.
    image.decode().catch(() => undefined)
  }
}
