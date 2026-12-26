import { useEffect, useId, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'

import { ContourBurst } from '@/components/game/rewards'
import { MetalFrame } from '@/components/inventory/MetalFrame'
import { Button } from '@/components/ui/button'
import { HERO_LEVEL_RULES } from '@/game/config'
import { heroBonusAt, heroInfo } from '@/game/heroes'
import { ease, spring } from '@/theme/motion'
import { HERO_ART } from './art'
import { HeroEmblem } from './HeroEmblem'
import type { LevelUp } from './useLevelUp'

export interface HeroLevelUpModalProps {
  /** Niveau que le héros vient d'atteindre ; `null` : la carte est fermée. */
  levelUp: LevelUp | null
  onClose: () => void
}

/**
 * Le héros passe un niveau : par-dessus l'écran de fin, une carte félicite le
 * joueur, avec le portrait du héros, son nom, son nouveau niveau et ce que son
 * bonus y gagne. Elle reprend l'habillage de la maquette de l'inventaire
 * (métal rayé, lueur violette montant du bas) et jaillit dans la même gerbe de
 * particules que le coffre d'un nouveau héros. En mouvement réduit, elle
 * apparaît simplement.
 */
export function HeroLevelUpModal({ levelUp, onClose }: HeroLevelUpModalProps): ReactNode {
  return (
    <AnimatePresence>
      {levelUp && (
        <LevelUpScene key={`${levelUp.hero}:${levelUp.to}`} levelUp={levelUp} onClose={onClose} />
      )}
    </AnimatePresence>
  )
}

function LevelUpScene({ levelUp, onClose }: { levelUp: LevelUp; onClose: () => void }) {
  const reduceMotion = useReducedMotion() ?? false
  const { hero, from, to } = levelUp
  const { name } = heroInfo(hero)
  const portrait = HERO_ART[hero]?.portrait
  const before = heroBonusAt(hero, from)
  const now = heroBonusAt(hero, to)
  const titleId = useId()
  const descriptionId = useId()
  const card = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  // Une seule fermeture : la carte reste cliquable le temps de s'effacer, et un
  // double appui ne doit pas relancer deux parties.
  const closed = useRef(false)
  const close = () => {
    if (closed.current) return
    closed.current = true
    onClose()
  }

  useEffect(() => {
    button.current?.focus({ preventScroll: true })
  }, [])

  return (
    <motion.div
      data-slot="hero-level-up"
      data-hero={hero}
      data-level={to}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-background/60 p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close()
      }}
    >
      {/* Particules sous la carte : elles partent de son contour, sans masquer son texte. */}
      {!reduceMotion && <ContourBurst target={card} />}
      <motion.div
        ref={card}
        className="hero-level-card relative flex max-h-full w-full max-w-[21rem] flex-col items-center overflow-hidden font-display short:max-w-[36rem] short:flex-row short:items-stretch"
        initial={reduceMotion ? { opacity: 0 } : { scale: 0.3, opacity: 0, rotate: -6 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={reduceMotion ? { duration: 0.2 } : spring.bouncy}
      >
        <span aria-hidden className="inventory-card-sheen pointer-events-none absolute inset-0" />
        <div className="relative grid h-72 w-full shrink place-items-center overflow-hidden short:h-auto short:min-h-60 short:w-[45%]">
          {portrait ? (
            <img
              src={portrait}
              alt=""
              draggable={false}
              className="hero-level-portrait absolute inset-x-0 top-5 mx-auto h-[125%] max-w-none object-contain object-top select-none"
            />
          ) : (
            <MetalFrame className="size-36 sm:size-36">
              <HeroEmblem hero={hero} iconClassName="size-16" />
            </MetalFrame>
          )}
        </div>
        <div className="relative flex w-full flex-col items-center gap-1 px-6 pb-6 text-center short:my-auto short:flex-1 short:py-5">
          <p className="text-sm text-boss-violet-faint">Félicitations !</p>
          <h2 id={titleId} className="flex flex-col items-center gap-1">
            <span className="text-xl leading-tight">{name}</span>
            <motion.span
              data-slot="hero-level-up-level"
              className="font-title text-5xl leading-none tracking-[-0.04em] uppercase short:text-4xl"
              initial={reduceMotion ? false : { scale: 2.2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.25, ease: ease.outExpo }}
            >
              Niveau {to}
            </motion.span>
          </h2>
          <div id={descriptionId} className="mt-2 flex flex-col items-center gap-1 text-sm">
            {before && now && (
              <p data-slot="hero-level-up-bonus" className="flex flex-col items-center">
                <span className="text-boss-violet-faint">{now.label}</span>
                <span className="inline-flex items-center gap-2 font-strong text-lg font-bold tabular-nums">
                  <span className="text-boss-violet-faint">{before.value}</span>
                  <ArrowRight aria-label="puis" className="size-4 text-boss-violet-faint" />
                  <span className="text-boss-violet-soft">{now.value}</span>
                </span>
              </p>
            )}
            {to === HERO_LEVEL_RULES.maxLevel && (
              <p className="text-muted-foreground">
                Le niveau ultime : son pouvoir est à son comble.
              </p>
            )}
          </div>
          <Button
            ref={button}
            variant="ghost"
            onClick={close}
            className="inventory-button mt-4 min-w-36 rounded-none text-base font-normal hover:bg-transparent short:mt-3 dark:hover:bg-transparent"
          >
            Continuer
          </Button>
        </div>
      </motion.div>
    </motion.div>
  )
}
