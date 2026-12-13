import { useId, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { motion, useIsPresent, useReducedMotion } from 'motion/react'
import { ArrowBigUp, House } from 'lucide-react'

import { formatScore } from '@/components/game/hud'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { NOTATION } from '@/game/config'
import type { FinalScore } from '@/game/items/penalty'
import { keyHint } from '@/game/input/keymap'
import { useKeyBindings } from '@/game/input/store'
import { NATURAL_PCS, noteName } from '@/game/music/notes'
import { cn } from '@/lib/utils'
import { spring } from '@/theme/motion'
import { blurThen } from './transitions'

/*
 * Briques communes aux écrans d'avant et d'après partie (niveau, boss).
 */

/**
 * Calque animé rendu inerte dès sa sortie : plus aucun clic sur ce qui s'efface.
 * `inert` ne suffit pas au clavier : le navigateur laisse le focus au bouton
 * quelques dizaines de ms, et un second Entrée ou Espace l'activerait encore
 * (double départ). Le focus est donc retiré dès que la sortie commence.
 */
export function PresenceLayer(props: Omit<ComponentProps<typeof motion.div>, 'ref'>) {
  const isPresent = useIsPresent()
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const focused = document.activeElement
    if (!isPresent && focused instanceof HTMLElement && ref.current?.contains(focused)) {
      focused.blur()
    }
  }, [isPresent])
  return <motion.div ref={ref} inert={!isPresent} {...props} />
}

/** Carte de dialogue commune : titre, description, contenu et actions. */
export function Panel({
  title,
  description,
  children,
  actions,
  describeContent = false,
}: {
  title: ReactNode
  description: ReactNode
  children?: ReactNode
  actions: ReactNode
  /** Le contenu complète la description lue à l'ouverture (texte court uniquement). */
  describeContent?: boolean
}) {
  const id = useId()
  const describedBy = `${id}-description` + (describeContent && children ? ` ${id}-content` : '')
  return (
    <Card
      role="dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={describedBy}
      className="shadow-lg short:gap-4 short:py-4"
    >
      <CardHeader>
        <CardTitle id={`${id}-title`} className="text-xl">
          {title}
        </CardTitle>
        <CardDescription id={`${id}-description`}>{description}</CardDescription>
      </CardHeader>
      {children && <CardContent id={`${id}-content`}>{children}</CardContent>}
      <CardFooter data-slot="level-overlay-actions" className="flex-col gap-2">
        {actions}
      </CardFooter>
    </Card>
  )
}

/** Score de la partie, mis en avant dans les écrans de fin. */
export function ScoreLine({
  score,
  penalty = null,
  className,
}: {
  score: number
  /**
   * Médiator neuf acheté qui a relevé le joueur : `score` est le score final,
   * et la pénalité se lit dessous, score marqué barré.
   */
  penalty?: FinalScore | null
  className?: string
}) {
  const line = (
    <p
      data-slot="level-overlay-score"
      className={cn('flex items-baseline gap-1.5 tabular-nums', !penalty?.penalty && className)}
    >
      <span className="text-3xl font-semibold tracking-tight">{formatScore(score)}</span>
      <span className="text-sm text-muted-foreground">points</span>
    </p>
  )
  if (!penalty?.penalty) return line
  return (
    <div data-slot="level-overlay-score-block" className={cn('flex flex-col gap-1', className)}>
      {line}
      <PickPenalty penalty={penalty} />
    </div>
  )
}

/** Pénalité du médiator neuf acheté : le score marqué, barré, et la part retirée. */
function PickPenalty({ penalty }: { penalty: FinalScore }) {
  const reduceMotion = useReducedMotion()
  const percent = `${Math.round(penalty.penaltyShare * 100)}\u00a0%`
  return (
    <p
      data-slot="level-overlay-score-penalty"
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground tabular-nums"
    >
      <span className="sr-only">
        {`Médiator neuf acheté : moins ${percent}, ${formatScore(penalty.penalty)} points retirés sur ${formatScore(penalty.base)}.`}
      </span>
      <s aria-hidden className="decoration-feedback-error/70">
        {formatScore(penalty.base)}
      </s>
      <motion.span
        aria-hidden
        className="rounded-full border border-feedback-error/40 bg-feedback-error/10 px-1.5 py-px font-semibold text-feedback-error"
        initial={reduceMotion ? false : { opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1, transition: { ...spring.pop, delay: 0.35 } }}
      >
        {`\u2212${percent}`}
      </motion.span>
      <span aria-hidden>médiator neuf acheté</span>
    </p>
  )
}

/** Statistique d'une grille de fin de partie (`<dl>`). */
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div data-slot="level-overlay-stat" className="flex flex-col justify-between gap-1 px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg leading-tight font-semibold whitespace-nowrap tabular-nums">
        {value}
      </dd>
    </div>
  )
}

/**
 * Correspondance clavier → notes (réglable ; par défaut q s d j k l m → Do …
 * Si) et rappel de la touche Maj pour les dièses. Masquée sur écran tactile, sauf `onTouch` : là
 * où le clavier est la seule façon de jouer (boss final), une tablette munie
 * d'un clavier physique doit la voir.
 */
export function KeyboardMap({ onTouch = false }: { onTouch?: boolean }) {
  const hideOnTouch = onTouch ? undefined : 'pointer-coarse:hidden'
  const bindings = useKeyBindings()
  return (
    <>
      <dl data-slot="level-overlay-keymap" className={cn('grid grid-cols-7 gap-1', hideOnTouch)}>
        {NATURAL_PCS.map((pc) => (
          <div key={pc} className="flex flex-col items-center gap-1.5">
            <dt>
              <Kbd className="h-6 min-w-6 font-mono text-foreground">
                {keyHint(pc, bindings) ?? '—'}
              </Kbd>
            </dt>
            <dd className="text-xs">{noteName(pc, NOTATION)}</dd>
          </div>
        ))}
      </dl>
      {bindings.shiftSharps && (
        <p className={hideOnTouch}>
          Maintiens{' '}
          <Kbd>
            <ArrowBigUp aria-hidden className="size-3.5" strokeWidth={2.25} />
            Maj
          </Kbd>{' '}
          pour jouer le dièse.
        </p>
      )}
    </>
  )
}

/** Retour à l'accueil, parmi les actions d'un écran de fin. */
export function HomeAction({
  onHome,
  variant = 'ghost',
  className,
}: {
  onHome: () => void
  variant?: 'ghost' | 'outline'
  className?: string
}) {
  return (
    <Button variant={variant} className={cn('w-full', className)} onClick={blurThen(onHome)}>
      <House aria-hidden />
      Retour à l’accueil
    </Button>
  )
}
