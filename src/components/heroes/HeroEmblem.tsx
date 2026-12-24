import type { ReactNode } from 'react'
import { Skull } from 'lucide-react'

import type { HeroId } from '@/game/heroes'
import { cn } from '@/lib/utils'
import { HERO_ART } from './art'

/**
 * Visage d'un héros rallié, sur le violet des boss, à glisser dans un cadre ;
 * à défaut de portrait, son emblème, la tête de mort. Purement décoratif : son
 * nom s'écrit toujours à côté.
 */
export function HeroEmblem({
  hero,
  iconClassName,
}: {
  hero: HeroId
  iconClassName?: string
}): ReactNode {
  const art = HERO_ART[hero]
  return (
    <span
      aria-hidden
      data-slot="hero-emblem"
      className="grid size-full place-items-center overflow-hidden bg-[radial-gradient(circle,var(--boss-violet-glow),var(--boss-violet-ink)_72%)] text-boss-violet-faint"
    >
      {art ? (
        <img src={art.vignette} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        <Skull className={cn('size-7', iconClassName)} />
      )}
    </span>
  )
}
