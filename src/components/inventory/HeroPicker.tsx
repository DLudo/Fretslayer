import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Check, Lock, UserRound } from 'lucide-react'

import { formatScore } from '@/components/game/hud'
import { HeroEmblem } from '@/components/heroes/HeroEmblem'
import {
  chooseHero,
  heroOrigin,
  heroUnlockHint,
  unlockHeroForTesting,
  useHeroes,
  type HeroId,
  type HeroInfo,
} from '@/game/heroes'
import { readProgress } from '@/game/progress'
import { cn } from '@/lib/utils'
import { MetalFrame } from './MetalFrame'

/** Appuis rapides sur un héros verrouillé qui le débloquent pour les essais. */
const TEST_TAPS = 5
/** Écart maximal entre deux de ces appuis (ms). */
const TEST_TAP_GAP_MS = 600
/** Flèches qui passent au héros débloqué voisin (la liste est verticale). */
const STEPS: Partial<Record<string, -1 | 1>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
}

/**
 * Choix du héros, onglet de l'inventaire : une carte par boss, plus « Aucun
 * héros », habillées comme celles des objets. Comme dans Mega Man, chaque boss
 * vaincu rejoint le joueur avec son pouvoir ; les autres restent verrouillés,
 * leur palier (ou leur challenge) rappelé. Un héros rallié montre son niveau,
 * la jauge d'XP qui mène au suivant, et son effet à ce niveau. Le héros choisi,
 * dont la carte reste allumée, joue toutes les parties classiques, jusqu'à ce
 * qu'on en change.
 */
export function HeroPicker({ className }: { className?: string }): ReactNode {
  const { selected, heroes } = useHeroes()
  const list = useRef<HTMLDivElement>(null)

  // Essais : cinq appuis rapides sur un héros verrouillé le débloquent.
  const taps = useRef<{ id: HeroId; count: number; at: number } | null>(null)
  const tapLocked = (hero: HeroInfo, now: number) => {
    const last = taps.current
    const count =
      last && last.id === hero.id && now - last.at < TEST_TAP_GAP_MS ? last.count + 1 : 1
    taps.current = { id: hero.id, count, at: now }
    if (count < TEST_TAPS) return
    taps.current = null
    unlockHeroForTesting(hero)
    choose(hero.id)
  }

  const choose = (id: HeroId) => chooseHero(readProgress(), id)

  // Flèches du clavier : on passe au héros débloqué voisin, comme dans un groupe de boutons radio.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEPS[event.key]
    if (!step) return
    event.preventDefault()
    const open = heroes.filter((hero) => hero.unlocked)
    const at = open.findIndex((hero) => hero.id === selected)
    const next = open[(at + step + open.length) % open.length]
    if (!next) return
    choose(next.id)
    list.current?.querySelector<HTMLElement>(`[data-hero="${next.id}"]`)?.focus()
  }

  return (
    <div
      ref={list}
      data-slot="hero-picker"
      role="radiogroup"
      aria-label="Héros"
      onKeyDown={onKeyDown}
      className={cn('mx-auto flex w-full max-w-[670px] flex-col gap-4', className)}
    >
      {heroes.map((hero) => {
        const checked = hero.id === selected
        const Icon = hero.tier === 0 ? UserRound : Lock
        // Rallié, un vrai héros a son visage et son niveau.
        const rallied = hero.unlocked && hero.tier > 0
        const { level, left, share, max } = hero.progress
        return (
          <button
            key={hero.id}
            type="button"
            role="radio"
            data-hero={hero.id}
            aria-checked={checked}
            aria-disabled={!hero.unlocked}
            data-locked={!hero.unlocked || undefined}
            data-lit={checked || undefined}
            tabIndex={checked ? 0 : -1}
            onClick={(event) =>
              hero.unlocked ? choose(hero.id) : tapLocked(hero, event.timeStamp)
            }
            className={cn(
              'inventory-card relative flex w-full items-center gap-4 p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-[22px] sm:px-[22px] sm:py-[19px]',
              !hero.unlocked && 'opacity-55',
            )}
          >
            <span
              aria-hidden
              className="inventory-card-sheen pointer-events-none absolute inset-0"
            />
            <MetalFrame className="relative">
              {rallied ? (
                <HeroEmblem hero={hero.id} iconClassName="sm:size-9" />
              ) : (
                <span className="grid size-full place-items-center bg-muted text-muted-foreground">
                  <Icon aria-hidden className="size-7 sm:size-9" />
                </span>
              )}
            </MetalFrame>

            <span className="relative flex min-w-0 flex-1 flex-col gap-[11px]">
              <span className="flex flex-col gap-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4 text-base leading-5">
                  {hero.name}
                  {rallied && (
                    <span data-slot="hero-level" className="text-boss-violet-soft">
                      Niveau {level}
                    </span>
                  )}
                </span>
                <span className="text-sm leading-5 text-muted-foreground">
                  {hero.unlocked ? hero.effect : `${heroUnlockHint(hero)}.`}
                </span>
              </span>
              {/* Le filet de la carte devient la jauge d'XP d'un héros rallié. */}
              {rallied ? (
                <span aria-hidden className="h-[3px] bg-muted">
                  <span
                    data-slot="hero-xp-bar"
                    className="block h-full origin-left bg-boss-violet"
                    style={{ transform: `scaleX(${share})` }}
                  />
                </span>
              ) : (
                <span aria-hidden className="h-px bg-muted" />
              )}
              <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm leading-5">
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-[31px] gap-y-1">
                  <span>{hero.power}</span>
                  {hero.tier > 0 && (
                    <span className="text-muted-foreground">{heroOrigin(hero)}</span>
                  )}
                  {rallied && (
                    <span data-slot="hero-xp-left" className="text-muted-foreground tabular-nums">
                      {max
                        ? 'Niveau maximal'
                        : `${formatScore(left)} XP avant le niveau ${level + 1}`}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 px-2.5 [&>svg]:size-4',
                    hero.unlocked ? 'inventory-button' : 'text-muted-foreground',
                  )}
                >
                  {checked ? (
                    <>
                      <Check aria-hidden />
                      Choisi
                    </>
                  ) : hero.unlocked ? (
                    'Choisir'
                  ) : (
                    <>
                      <Lock aria-hidden />
                      Verrouillé
                    </>
                  )}
                </span>
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
