import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Lock, UserRound } from 'lucide-react'

import { HeroEmblem } from '@/components/heroes/HeroEmblem'
import {
  chooseHero,
  heroOrigin,
  heroUnlockHint,
  unlockHeroForTesting,
  useHeroes,
  type HeroId,
  type OwnedHero,
} from '@/game/heroes'
import { readProgress } from '@/game/progress'
import { cn } from '@/lib/utils'
import { HeroCard } from './HeroCard'
import { MetalFrame } from './MetalFrame'

/** Appuis rapides sur un héros verrouillé qui le débloquent pour les essais. */
const TEST_TAPS = 5
/** Écart maximal entre deux de ces appuis (ms). */
const TEST_TAP_GAP_MS = 600
/** Flèches qui passent au héros voisin. */
const STEPS: Partial<Record<string, -1 | 1>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
}

/** Nom d'une vignette, pour les lecteurs d'écran : elle ne montre qu'un visage. */
const labelOf = (hero: OwnedHero) =>
  hero.tier === 0
    ? hero.name
    : hero.unlocked
      ? `${hero.name}, niveau ${hero.progress.level}`
      : `${hero.name}, verrouillé : ${heroUnlockHint(hero)}`

/** Légende sous la vignette : le niveau d'un héros rallié, d'où viennent les autres. */
const captionOf = (hero: OwnedHero) =>
  hero.tier === 0 ? 'Aucun' : hero.unlocked ? `Niv. ${hero.progress.level}` : heroOrigin(hero)

/**
 * Choix du héros, dans l'inventaire : la grande carte du héros choisi, puis une
 * rangée de vignettes, une par boss, précédées de « Aucun héros ». Comme dans
 * Mega Man, chaque boss vaincu rejoint le joueur avec son pouvoir : un appui
 * sur sa vignette le choisit, et la carte le montre. Celle d'un héros encore
 * verrouillé ouvre sa carte, qui dit comment le rallier, sans rien changer au
 * choix. Le héros choisi joue toutes les parties classiques, jusqu'à ce qu'on
 * en change.
 */
export function HeroPicker({ className }: { className?: string }): ReactNode {
  const { selected, heroes } = useHeroes()
  const list = useRef<HTMLDivElement>(null)
  // Héros verrouillé dont le joueur regarde la carte ; `null` : celle du héros choisi.
  const [peeked, setPeeked] = useState<HeroId | null>(null)
  const shownId = peeked ?? selected
  const shown = heroes.find((hero) => hero.id === shownId) ?? heroes[0]

  const choose = (id: HeroId) => {
    setPeeked(null)
    chooseHero(readProgress(), id)
  }

  // Essais : cinq appuis rapides sur un héros verrouillé le débloquent.
  const taps = useRef<{ id: HeroId; count: number; at: number } | null>(null)
  const tapLocked = (hero: OwnedHero, now: number) => {
    const last = taps.current
    const count =
      last && last.id === hero.id && now - last.at < TEST_TAP_GAP_MS ? last.count + 1 : 1
    taps.current = { id: hero.id, count, at: now }
    if (count < TEST_TAPS) return setPeeked(hero.id)
    taps.current = null
    unlockHeroForTesting(hero)
    choose(hero.id)
  }

  // Flèches du clavier : on passe au héros voisin, comme dans un groupe de
  // boutons radio ; débloqué, il est choisi, verrouillé, sa carte se montre.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const at = heroes.findIndex((hero) => hero.id === shown.id)
    const next = heroes[(at + step + heroes.length) % heroes.length]
    if (next.unlocked) choose(next.id)
    else setPeeked(next.id)
    list.current?.querySelector<HTMLElement>(`[data-hero="${next.id}"]`)?.focus()
  }

  return (
    <div data-slot="hero-picker" className={cn('flex flex-col gap-4', className)}>
      <HeroCard hero={shown} />
      <div
        ref={list}
        role="radiogroup"
        aria-label="Choix du héros"
        onKeyDown={onKeyDown}
        className="grid grid-cols-5 gap-x-2 gap-y-3 sm:grid-cols-9 lg:grid-cols-5 xl:grid-cols-9"
      >
        {heroes.map((hero) => {
          const checked = hero.id === selected
          const Icon = hero.tier === 0 ? UserRound : Lock
          const rallied = hero.unlocked && hero.tier > 0
          return (
            <button
              key={hero.id}
              type="button"
              role="radio"
              data-hero={hero.id}
              aria-label={labelOf(hero)}
              aria-checked={checked}
              data-locked={!hero.unlocked || undefined}
              data-shown={hero.id === shown.id || undefined}
              tabIndex={hero.id === shown.id ? 0 : -1}
              onClick={(event) =>
                hero.unlocked ? choose(hero.id) : tapLocked(hero, event.timeStamp)
              }
              className="group flex min-w-0 flex-col items-center gap-1.5 outline-none"
            >
              <span
                className={cn(
                  'block aspect-square w-full max-w-16 ring-1 ring-transparent transition-[opacity,box-shadow] group-hover:ring-foreground/30 group-focus-visible:ring-2 group-focus-visible:ring-ring group-data-[shown]:ring-foreground/50 group-aria-checked:shadow-[0_0_18px_-2px_var(--boss-violet-glow)] group-aria-checked:ring-boss-violet motion-reduce:transition-none',
                  !hero.unlocked && 'opacity-55 group-data-[shown]:opacity-100',
                )}
              >
                <MetalFrame className="size-full sm:size-full">
                  {rallied ? (
                    <HeroEmblem hero={hero.id} iconClassName="size-1/2" />
                  ) : (
                    <span className="grid size-full place-items-center bg-muted text-muted-foreground">
                      <Icon className="size-1/2" />
                    </span>
                  )}
                </MetalFrame>
              </span>
              <span
                aria-hidden
                className={cn(
                  'text-[11px] leading-4 whitespace-nowrap tabular-nums xl:text-[10.5px] xl:tracking-tight',
                  checked ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {captionOf(hero)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
