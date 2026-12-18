import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { ArrowBigUp } from 'lucide-react'
import { motion, useAnimate, useReducedMotion, type Transition } from 'motion/react'

import { Kbd } from '@/components/ui/kbd'
import { GAME_FEEL } from '@/game/config'
import type { PitchClass } from '@/game/music/notes'
import { cn } from '@/lib/utils'
import { duration, ease } from '@/theme/motion'
import { BLACK_KEY_HEIGHT, splitHint, type PianoKeyColor } from './layout'

/** Rôle d'une touche dans le dernier retour : touche jouée (juste / fausse) ou bonne réponse. */
export type PianoKeyFeedback = 'correct' | 'wrong' | 'answer'

export interface PianoKeyProps {
  pc: PitchClass
  color: PianoKeyColor
  /** Nom affiché (« Do♯ »). */
  name: string
  /** Nom accessible (« Do dièse »). */
  label: string
  /** Raccourci clavier affiché (« ⇧Q »), ou `null`. */
  hint: string | null
  shortcut?: string
  /** Enfoncée au clavier d'ordinateur. */
  pressed: boolean
  /** Maj maintenue : mode dièse. */
  sharpMode: boolean
  /** Raccourci estompé (Mi et Si en mode dièse : pas de touche noire). */
  hintMuted: boolean
  /** Appuis ignorés et touche retirée du parcours Tab. */
  disabled: boolean
  /**
   * Identifiant du dernier retour du piano. Un nouvel id rejoue le flash si
   * `feedbackKind` concerne cette touche ; `null` (nouvelle partie) l'efface aussitôt.
   */
  feedbackId: number | null
  /** Rôle de la touche dans ce retour, ou `null` si elle n'est pas concernée. */
  feedbackKind: PianoKeyFeedback | null
  /** Chaque nouvel id fait trembler la touche. */
  nudgeId: number | null
  onPress: (pc: PitchClass) => void
  /** Dernier pointeur levé de la touche (notes tenues du boss). */
  onRelease?: (pc: PitchClass) => void
  style?: CSSProperties
  className?: string
}

interface Flash {
  id: number
  kind: PianoKeyFeedback
}

/** Flash de la touche jouée : allumage franc, retour en ease-out. */
const HIT_TRANSITION: Transition = {
  duration: duration.slow,
  times: [0, 0.1, 1],
  ease: ['linear', [...ease.outQuart]],
}

/** Pulsation de la bonne réponse : dure le temps du blocage après une erreur. */
const ANSWER_TRANSITION: Transition = {
  duration: GAME_FEEL.holdAfterWrongMs / 1000,
  times: [0, 0.1, 0.36, 0.58, 1],
  // Une courbe par segment (une courbe unique s'appliquerait à toute la timeline).
  ease: [[...ease.outQuart], [...ease.inOut], [...ease.inOut], [...ease.outQuart]],
}

const FLASH_KEYFRAMES: Record<PianoKeyFeedback, number[]> = {
  correct: [1, 1, 0],
  wrong: [1, 1, 0],
  answer: [0, 1, 0.4, 1, 0],
}

const FLASH_CLASS: Record<PianoKeyFeedback, string> = {
  correct: 'bg-feedback-success shadow-[0_0_22px_2px_var(--feedback-success)]',
  wrong: 'bg-feedback-error',
  answer:
    'bg-feedback-success/20 shadow-[0_0_18px_var(--feedback-success)] inset-ring-[3px] inset-ring-feedback-success',
}

const NUDGE_KEYFRAMES = [0, -3, 3, -2, 2, -1, 0]

/** Tremblement de refus : bref et amorti. */
const NUDGE_TRANSITION: Transition = { duration: 0.25, ease: 'easeOut' }

/** Transitions CSS de la surface : enfoncement quasi instantané, relâchement en `duration.fast`. */
const SURFACE_PRESS_DURATION = 'duration-40'
const SURFACE_RELEASE_DURATION = 'duration-180'

/*
 * Touche façon clavier d'ordinateur : une jupe biseautée (`piano-key-surface`,
 * dégradé conique, plus claire sur le devant), sous un plateau (`piano-key-cap`)
 * en léger retrait, qui porte le nom de la note. Proportions relevées sur la
 * maquette (touche blanche de 107 × 121 px, plateau de 80 × 101 px) ; tailles
 * de texte et arrondis suivent la largeur du piano (cqw) et la hauteur du lit
 * de touches (`--keybed-h`, défini par <Piano>).
 */
const WHITE_SIDE =
  'bg-[conic-gradient(var(--key-side-dim)_-13.9%,var(--key-side-shadow)_1.3%,var(--key-side-light)_37%,var(--key-side-mid)_61.5%,var(--key-side-dim)_86.1%,var(--key-side-shadow)_101.3%)]'
const WHITE_CAP =
  'inset-x-[12.5%] top-0 bottom-[16.5%] rounded-b-[clamp(4px,1cqw,8px)] border-[length:clamp(1px,0.26cqw,2px)] border-key-cap-rim bg-[linear-gradient(-35deg,var(--key-cap-light)_26%,var(--key-cap-dark)_90%)]'
const BLACK_SIDE =
  'bg-[conic-gradient(from_-29deg,var(--key-black-side-dark),var(--key-black-side-light)_49%,var(--key-black-side-dark))]'
const BLACK_CAP =
  'inset-x-[19%] top-0 bottom-[24%] rounded-b-[clamp(3px,0.65cqw,5px)] border border-key-black-cap-rim'

/*
 * Nom de la note, sur le plateau, au-dessus du flash de retour. Blanche : centré
 * entre le bas des noires et le bord du plateau (le solfège, plus large que les
 * lettres de la maquette, ne tiendrait pas entre deux noires). Noire : au bas
 * de son plateau.
 */
const WHITE_NAME =
  'bottom-[16.5%] items-center text-[length:min(3.6cqw,calc(var(--keybed-h)*0.2))] text-key-cap-label'
const WHITE_NAME_STYLE: CSSProperties = { top: `calc(${BLACK_KEY_HEIGHT * 100}% + 2px)` }
const BLACK_NAME =
  'bottom-[33%] text-[length:clamp(11px,min(2.4cqw,calc(var(--keybed-h)*0.14)),18.5px)] text-key-black-cap-label'

/** Raccourci clavier, gravé sur le devant de la jupe, sous le plateau. */
const HINT =
  'h-auto min-w-0 gap-[0.1em] bg-transparent p-0 font-mono text-[length:clamp(8px,calc(var(--keybed-h)*0.085),11px)] leading-none font-medium'

/** Fenêtre pendant laquelle un `click` est attribué au `pointerdown` qui le précède. */
const CLICK_AFTER_POINTER_MS = 1000

/**
 * Une touche de piano. Le bouton occupe toute la case (zone de clic sans
 * interstice) ; la surface visible, légèrement en retrait, porte les états.
 */
export function PianoKey({
  pc,
  color,
  name,
  label,
  hint,
  shortcut,
  pressed,
  sharpMode,
  hintMuted,
  disabled,
  feedbackId,
  feedbackKind,
  nudgeId,
  onPress,
  onRelease,
  style,
  className,
}: PianoKeyProps): ReactNode {
  const white = color === 'white'
  const reduceMotion = useReducedMotion()

  // — Appui pointeur (souris, doigts multiples, stylet) —
  const pointers = useRef(new Set<number>())
  const lastPointerDownAt = useRef(Number.NEGATIVE_INFINITY)
  const [held, setHeld] = useState(false)
  const down = pressed || held

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    // Pas de focus sur la touche : Entrée / Espace restent des raccourcis globaux.
    event.preventDefault()
    lastPointerDownAt.current = event.timeStamp
    if (disabled) return
    pointers.current.add(event.pointerId)
    setHeld(true)
    onPress(pc)
  }

  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pointers.current.delete(event.pointerId)) return
    setHeld(pointers.current.size > 0)
    if (pointers.current.size === 0) onRelease?.(pc)
  }

  // Activation au clavier (touche focalisée + Entrée / Espace). Les clics issus
  // d'un pointeur ont déjà été transmis au `pointerdown` : on les écarte. Un tap
  // tactile produit un clic avec `detail === 0`, d'où les deux garde-fous suivants.
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const { pointerType } = event.nativeEvent as globalThis.MouseEvent & { pointerType?: string }
    const fromPointer =
      event.detail !== 0 ||
      !!pointerType ||
      event.timeStamp - lastPointerDownAt.current < CLICK_AFTER_POINTER_MS
    if (fromPointer || disabled) return
    onPress(pc)
  }

  // Entrée maintenue sur une touche focalisée : le navigateur synthétiserait un
  // clic à chaque répétition. Espace, lui, ne s'active qu'au relâchement.
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.repeat && event.key === 'Enter') event.preventDefault()
  }

  // — Flash de retour : chaque nouvel id le rejoue, même sur la même touche —
  // Un retour qui ne concerne pas cette touche laisse finir le flash en cours ;
  // `null` (nouvelle partie) l'efface pour ne rien laisser deviner.
  const [flash, setFlash] = useState<Flash | null>(null)
  const [seenFeedbackId, setSeenFeedbackId] = useState<number | null>(null)
  if (feedbackId !== seenFeedbackId) {
    setSeenFeedbackId(feedbackId)
    if (feedbackId === null) setFlash(null)
    else if (feedbackKind !== null) setFlash({ id: feedbackId, kind: feedbackKind })
  }

  // — Refus (Maj + Mi / Maj + Si) : tremblement amorti —
  const [surface, animate] = useAnimate<HTMLSpanElement>()
  useEffect(() => {
    if (nudgeId === null || reduceMotion || !surface.current) return
    animate(surface.current, { x: NUDGE_KEYFRAMES }, NUDGE_TRANSITION)
  }, [nudgeId, reduceMotion, animate, surface])

  return (
    <button
      type="button"
      data-slot="piano-key"
      data-color={color}
      data-state={down ? 'pressed' : 'idle'}
      data-feedback={flash?.kind}
      data-pc={pc}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onMouseDown={(event) => event.preventDefault()}
      onClick={handleClick}
      style={style}
      className={cn(
        'group touch-manipulation outline-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]',
        white ? 'relative h-full' : 'absolute top-0 z-10',
        flash && (white ? 'z-[1]' : 'z-20'),
        disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        className,
      )}
    >
      <span
        ref={surface}
        data-slot="piano-key-surface"
        className={cn(
          'absolute transition-[translate] ease-out',
          down ? SURFACE_PRESS_DURATION : SURFACE_RELEASE_DURATION,
          white
            ? [
                'inset-x-[1.5px] inset-y-0 rounded-b-[clamp(4px,1cqw,8px)]',
                WHITE_SIDE,
                down && 'translate-y-[2px]',
              ]
            : [
                'inset-0 rounded-b-[clamp(5px,1.3cqw,10px)] shadow-[0_3px_4px_color-mix(in_oklab,var(--key-border)_60%,transparent)]',
                BLACK_SIDE,
                down && 'translate-y-[1.5px]',
              ],
        )}
      >
        <span
          data-slot="piano-key-cap"
          className={cn(
            'absolute transition-[background-color,box-shadow] duration-120',
            white
              ? [
                  WHITE_CAP,
                  'group-focus-visible:inset-ring-[3px] group-focus-visible:inset-ring-key-white-foreground/45',
                ]
              : [
                  BLACK_CAP,
                  'group-focus-visible:inset-ring-2 group-focus-visible:inset-ring-key-black-foreground/80',
                  // Maj maintenue : les plateaux des dièses s'éclairent.
                  sharpMode
                    ? 'bg-[color-mix(in_oklab,var(--key-black-cap)_72%,var(--key-black-cap-label))] inset-ring-1 inset-ring-key-black-cap-label/70'
                    : 'bg-key-black-cap',
                ],
          )}
        />

        {/* Voile d'état : la touche s'assombrit enfoncée, s'éclaire au survol. */}
        <span
          aria-hidden
          data-slot="piano-key-veil"
          className={cn(
            'pointer-events-none absolute inset-0 rounded-[inherit] transition-colors',
            down
              ? 'bg-key-border/18'
              : !disabled &&
                  (white
                    ? 'group-hover:bg-key-cap-rim/22'
                    : !sharpMode && 'group-hover:bg-key-black-cap-label/12'),
          )}
        />

        {flash && (
          <motion.span
            key={flash.id}
            aria-hidden
            data-slot="piano-key-flash"
            className={cn(
              'pointer-events-none absolute inset-0 rounded-[inherit]',
              FLASH_CLASS[flash.kind],
            )}
            initial={{ opacity: FLASH_KEYFRAMES[flash.kind][0] }}
            animate={{ opacity: FLASH_KEYFRAMES[flash.kind] }}
            transition={flash.kind === 'answer' ? ANSWER_TRANSITION : HIT_TRANSITION}
            onAnimationComplete={() =>
              setFlash((current) => (current?.id === flash.id ? null : current))
            }
          />
        )}

        <span
          data-slot="piano-key-label"
          className={cn(
            'pointer-events-none absolute inset-x-0 flex justify-center leading-none',
            white ? WHITE_NAME : BLACK_NAME,
          )}
          style={white ? WHITE_NAME_STYLE : undefined}
        >
          <span data-slot="piano-key-name" className="font-bold whitespace-nowrap">
            <NoteName name={name} />
          </span>
        </span>

        {hint && (
          <span
            data-slot="piano-key-hint-slot"
            className={cn(
              'pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center',
              white ? 'h-[16.5%]' : 'h-[24%]',
            )}
          >
            <Kbd
              data-slot="piano-key-hint"
              className={cn(
                // Raccourcis inutiles sans clavier : masqués quand aucun pointeur fin n'est disponible.
                'hidden transition-[opacity,color] duration-120 any-pointer-fine:inline-flex',
                HINT,
                white
                  ? 'text-key-side-shadow'
                  : sharpMode
                    ? 'text-key-black-foreground'
                    : 'text-key-black-cap-label',
                hintMuted && 'opacity-25',
              )}
            >
              <HintLabel hint={hint} />
            </Kbd>
          </span>
        )}
      </span>
    </button>
  )
}

/** Nom d'une note, son dièse en plus petit (« Do♯ »). */
function NoteName({ name }: { name: string }): ReactNode {
  const sharp = name.indexOf('♯')
  if (sharp < 0) return name
  return (
    <>
      {name.slice(0, sharp)}
      <span data-slot="piano-key-sharp" className="text-[0.64em]">
        ♯
      </span>
    </>
  )
}

/**
 * Contenu d'un raccourci. Le glyphe ⇧ manque aux polices du projet (repli
 * minuscule selon la plateforme) : il est dessiné en icône, à la taille du texte.
 */
function HintLabel({ hint }: { hint: string }): ReactNode {
  const { shift, key } = splitHint(hint)
  if (!shift) return key
  return (
    <>
      <ArrowBigUp
        aria-hidden
        data-slot="piano-key-hint-shift"
        className="size-[1.05em] shrink-0"
        strokeWidth={2.4}
      />
      {key}
    </>
  )
}
