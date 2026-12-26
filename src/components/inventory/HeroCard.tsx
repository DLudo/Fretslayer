import type { ReactNode } from 'react'
import { Lock, UserRound } from 'lucide-react'

import cornerUrl from '@/assets/inventory/coin-metal.webp'
import { formatScore } from '@/components/game/hud'
import { HERO_ART } from '@/components/heroes/art'
import { HeroEmblem } from '@/components/heroes/HeroEmblem'
import { heroUnlockHint, type OwnedHero } from '@/game/heroes'
import { cn } from '@/lib/utils'
import { MetalFrame } from './MetalFrame'

/** Ce que la carte dit d'un héros : son effet à son niveau, ou comment le rallier. */
const describe = (hero: OwnedHero) =>
  hero.unlocked
    ? hero.effect
    : `${heroUnlockHint(hero)} pour le rallier. Son pouvoir : « ${hero.power} ».`

/** Bas de la carte : le niveau et ce qui manque pour le suivant ; rien sans héros. */
function status({ tier, unlocked, progress }: OwnedHero): string | null {
  if (tier === 0) return null
  if (!unlocked) return 'Verrouillé'
  return progress.max
    ? `Niveau ${progress.level} (le dernier)`
    : `Niveau ${progress.level} (encore ${formatScore(progress.left)} XP)`
}

/**
 * Grande carte d'un héros, dans l'inventaire (maquette « Inventaire ·
 * Ordinateur ») : son nom et son effet, son portrait sur une lueur violette,
 * son niveau et l'XP qui manque pour le suivant, deux coins de métal ciselé.
 * À défaut de portrait, son emblème serti du cadre des objets. Dressée dans sa
 * colonne sur ordinateur, elle se couche sur un écran plus étroit, le texte à
 * gauche et le portrait à droite.
 */
export function HeroCard({ hero }: { hero: OwnedHero }): ReactNode {
  const rallied = hero.unlocked && hero.tier > 0
  const portrait = rallied ? HERO_ART[hero.id]?.portrait : undefined
  const line = status(hero)

  return (
    <article
      data-slot="hero-card"
      data-hero={hero.id}
      data-locked={!hero.unlocked || undefined}
      className="inventory-hero-card relative flex min-h-60 overflow-hidden lg:h-[528px] lg:flex-col"
    >
      {rallied && (
        <span
          aria-hidden
          className="inventory-hero-halo absolute top-0 right-[-8%] aspect-square w-[62%] lg:top-[198px] lg:right-auto lg:left-[5%] lg:w-[104%]"
        />
      )}
      <div
        aria-live="polite"
        className="relative z-10 flex w-[58%] flex-col gap-1 p-6 leading-5 lg:w-full lg:px-8 lg:pt-8 lg:pb-2.5"
      >
        <h3 className="text-base leading-5">{hero.name}</h3>
        <p className="text-sm leading-5 text-muted-foreground">{describe(hero)}</p>
        {line && (
          <p
            data-slot="hero-level"
            className="mt-auto pt-4 text-xl leading-5 tabular-nums lg:absolute lg:top-[476px] lg:left-8 lg:pt-0 lg:text-2xl lg:leading-5"
          >
            {line}
          </p>
        )}
      </div>
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 w-[42%] lg:relative lg:min-h-0 lg:w-full lg:flex-1"
      >
        {portrait ? (
          <span className="inventory-hero-portrait absolute inset-x-0 top-4 h-[125%] lg:top-auto lg:bottom-0 lg:left-[18.8%] lg:h-full lg:w-[70.5%]">
            <img src={portrait} alt="" draggable={false} />
            <img src={portrait} alt="" draggable={false} />
          </span>
        ) : (
          <span className="absolute inset-0 grid place-items-center lg:pb-14">
            <MetalFrame className="size-32 sm:size-32 lg:size-52">
              {rallied ? (
                <HeroEmblem hero={hero.id} iconClassName="size-14 lg:size-24" />
              ) : (
                <span className="grid size-full place-items-center bg-muted text-muted-foreground">
                  {hero.tier === 0 ? (
                    <UserRound className="size-14 lg:size-20" />
                  ) : (
                    <Lock className="size-12 lg:size-16" />
                  )}
                </span>
              )}
            </MetalFrame>
          </span>
        )}
      </div>
      {rallied && (
        <span aria-hidden className="inventory-hero-rise absolute inset-x-0 bottom-0 h-[162px]" />
      )}
      {['top-0 left-0', 'right-0 bottom-0 rotate-180'].map((place) => (
        <img
          key={place}
          src={cornerUrl}
          alt=""
          draggable={false}
          className={cn('pointer-events-none absolute w-[61px] select-none', place)}
        />
      ))}
    </article>
  )
}
