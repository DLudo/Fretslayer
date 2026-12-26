import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'motion/react'

import { formatScore } from '@/components/game/hud'
import { HERO_LEVEL_RULES } from '@/game/config'
import { heroInfo, heroProgress, type XpReceipt } from '@/game/heroes'
import { cn } from '@/lib/utils'
import { ease, spring } from '@/theme/motion'
import { HeroEmblem } from './HeroEmblem'

/** Remplissage de la jauge (s) : plus il y a d'XP, plus il dure, dans des bornes. */
const fillSeconds = (xp: number) => Math.min(1.8, 0.7 + Math.log10(Math.max(1, xp)) * 0.2)

export interface HeroXpGainProps {
  /** Versement de la partie : score, XP qu'il vaut, réserve du héros avant et après. */
  receipt: XpReceipt
  /** Attente avant le remplissage (s), le temps que l'écran de fin se pose. */
  delay?: number
  /** La jauge a fini de se remplir : la carte d'un nouveau niveau peut paraître. */
  onFilled?: () => void
  className?: string
}

/**
 * XP du héros, à la fin d'une partie : le calcul (« 18 240 points ÷ 10 », et
 * « sans lampes » si elles gonflaient le score), le gain, et la jauge de son niveau qui se remplit de l'ancienne réserve à la
 * nouvelle, quitte à passer un niveau ou plusieurs. En mouvement réduit, tout
 * est posé d'emblée. L'XP est versée ailleurs (`useHeroXpReward`), avant
 * l'animation : la passer ne coûte rien.
 */
export function HeroXpGain({
  receipt,
  delay = 0.4,
  onFilled,
  className,
}: HeroXpGainProps): ReactNode {
  const reduceMotion = useReducedMotion() ?? false
  const { hero, score, withoutLamps, earned, before, after } = receipt
  const points = `${formatScore(score)} points${withoutLamps ? ' sans les lampes' : ''}`
  // Le même, abrégé pour tenir sur une ligne à côté du reste.
  const shortPoints = `${formatScore(score)} ${withoutLamps ? 'pts sans lampes' : 'points'}`
  const { name } = heroInfo(hero)
  const xp = useMotionValue(reduceMotion ? after : before)
  // Un seul nombre s'anime, l'XP cumulée : niveau, jauge et reste s'en déduisent.
  const fill = useTransform(xp, (value) => heroProgress(value).share)
  const gain = useTransform(xp, (value) =>
    formatScore(after > before ? ((value - before) / (after - before)) * earned : earned),
  )
  const left = useTransform(xp, (value) => formatScore(Math.ceil(heroProgress(value).left)))
  const [level, setLevel] = useState(() => heroProgress(reduceMotion ? after : before).level)
  useMotionValueEvent(xp, 'change', (value) => setLevel(heroProgress(value).level))
  const max = level === HERO_LEVEL_RULES.maxLevel

  const filled = useEffectEvent(() => onFilled?.())
  useEffect(() => {
    if (reduceMotion) {
      xp.set(after)
      filled()
      return
    }
    xp.set(before)
    const controls = animate(xp, after, {
      delay,
      duration: after > before ? fillSeconds(after - before) : 0,
      ease: ease.outQuart,
      onComplete: () => filled(),
    })
    return () => controls.stop()
  }, [reduceMotion, delay, before, after, xp])

  const reached = heroProgress(after)
  // Réserve déjà pleine au départ : plus rien à gagner, la jauge le dit.
  const spent = heroProgress(before).max
  const summary = spent
    ? `${name}, niveau ${reached.level}, le dernier : il ne gagne plus d’XP.`
    : `${name} gagne ${formatScore(earned)} XP : ${points} divisés par ${HERO_LEVEL_RULES.pointsPerXp}. Niveau ${reached.level}` +
      (reached.max ? ', le dernier.' : `, encore ${formatScore(reached.left)} XP avant le suivant.`)

  return (
    <div
      data-slot="hero-xp-gain"
      data-hero={hero}
      data-level={level}
      className={cn('flex items-center gap-3', className)}
    >
      <p className="sr-only">{summary}</p>
      <span className="size-11 shrink-0 overflow-hidden rounded-md">
        <HeroEmblem hero={hero} iconClassName="size-6" />
      </span>
      <div aria-hidden className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex items-baseline justify-between gap-2 text-sm leading-tight tabular-nums">
          <span className="truncate">
            <span className="font-semibold">{name}</span>{' '}
            {/* Chaque niveau passé fait bondir son numéro. */}
            <motion.span
              key={level}
              data-slot="hero-xp-level"
              className="inline-block text-boss-violet"
              initial={level > heroProgress(before).level && !reduceMotion ? { scale: 1.5 } : false}
              animate={{ scale: 1 }}
              transition={spring.pop}
            >
              niveau {level}
            </motion.span>
          </span>
          {!spent && (
            <span className="shrink-0 font-semibold text-boss-violet">
              +<motion.span data-slot="hero-xp-earned">{gain}</motion.span> XP
            </span>
          )}
        </p>
        <span className="h-1.5 overflow-hidden rounded-full bg-boss-violet/20">
          <motion.span
            data-slot="hero-xp-fill"
            className="block h-full origin-left rounded-full bg-boss-violet"
            style={{ scaleX: fill }}
          />
        </span>
        <p className="flex flex-wrap justify-between gap-x-2 text-xs leading-tight text-muted-foreground tabular-nums">
          <span data-slot="hero-xp-formula">
            {spent ? 'Réserve d’XP pleine' : `${shortPoints} ÷ ${HERO_LEVEL_RULES.pointsPerXp}`}
          </span>
          <span>
            {max ? (
              'niveau maximal'
            ) : (
              <>
                encore <motion.span>{left}</motion.span> XP
              </>
            )}
          </span>
        </p>
      </div>
    </div>
  )
}
