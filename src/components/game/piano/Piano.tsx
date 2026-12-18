import { useCallback, type PointerEvent, type ReactNode } from 'react'

import { NOTATION } from '@/game/config'
import { keyHint } from '@/game/input/keymap'
import { useKeyBindings } from '@/game/input/store'
import { noteName, sharpOf, type Notation, type PitchClass } from '@/game/music/notes'
import { cn } from '@/lib/utils'
import { ariaShortcut, PIANO_KEYS, spokenNoteName, type PianoKeySlot } from './layout'
import { PianoKey, type PianoKeyFeedback } from './PianoKey'

/** Retour d'une réponse, affiché sur les touches. */
export interface PianoFeedback {
  id: number
  /** Touche jouée ; `null` quand le temps est écoulé (seule la bonne réponse s'allume). */
  guess: PitchClass | null
  answer: PitchClass
  correct: boolean
}

export interface PianoProps {
  /** Appui sur une touche (pointeur, ou touche focalisée + Entrée / Espace). */
  onPress: (pc: PitchClass) => void
  /** Touche relâchée par le pointeur (notes tenues du boss). */
  onRelease?: (pc: PitchClass) => void
  /** Notes maintenues au clavier d'ordinateur (état enfoncé). */
  pressed?: ReadonlySet<PitchClass>
  /** Maj maintenue : mode dièse. */
  sharpMode?: boolean
  /** Dernière réponse : chaque nouvel id rejoue le flash ; `null` l'efface (nouvelle partie). */
  feedback?: PianoFeedback | null
  /** Maj + Mi / Maj + Si (pas de touche noire) : chaque nouvel id fait trembler la touche naturelle. */
  nudge?: { id: number; pc: PitchClass } | null
  /** Aucune partie en cours : appuis ignorés, touches retirées du parcours Tab. */
  disabled?: boolean
  notation?: Notation
  /** Raccourcis clavier sur les touches (masqués sans pointeur fin, donc en tactile seul). */
  showKeyHints?: boolean
  className?: string
}

const NO_KEYS: ReadonlySet<PitchClass> = new Set()

function feedbackFor(pc: PitchClass, feedback: PianoFeedback | null): PianoKeyFeedback | null {
  if (!feedback) return null
  if (feedback.guess !== null && pc === feedback.guess)
    return feedback.correct ? 'correct' : 'wrong'
  if (!feedback.correct && pc === feedback.answer) return 'answer'
  return null
}

/**
 * Petit piano d'une octave (Do → Si) servant de pavé de réponse, aux touches
 * façon clavier d'ordinateur (voir `PianoKey`), sous un rebord sombre qui en
 * couvre le haut et y jette son ombre.
 *
 * Largeur : au plus ≈ 500 px, la marge latérale venant du parent ; en paysage,
 * le piano prend jusqu'à ≈ 2/3 de l'écran pour garder des touches larges.
 * Hauteur (`--keybed-h`) : suit la largeur (requêtes de conteneur), mais ne
 * dépasse pas 30 % de la hauteur d'écran, ce qui laisse la place au manche sur
 * mobile en paysage. Les étiquettes des touches suivent cette hauteur.
 *
 * Le rebord se règle depuis le parent, par variables CSS (posées sur le piano
 * ou un ancêtre) : `--piano-lip`, la part des touches qu'il couvre (10 % du lit
 * par défaut) ; `--piano-rail-rise`, la hauteur dont il monte au-dessus du
 * piano (pour passer sous le manche auquel le clavier est accroché) ;
 * `--piano-rail-overhang`, son débord de chaque côté ; `--piano-rail-radius`,
 * l'arrondi de ses coins.
 *
 * Les appuis sont transmis dès le `pointerdown` pour une latence nulle.
 */
export function Piano({
  onPress,
  onRelease,
  pressed = NO_KEYS,
  sharpMode = false,
  feedback = null,
  nudge = null,
  disabled = false,
  notation = NOTATION,
  showKeyHints = true,
  className,
}: PianoProps): ReactNode {
  const handlePress = useCallback(
    (pc: PitchClass) => {
      if (!disabled) onPress(pc)
    },
    [disabled, onPress],
  )

  // Une touche focalisée au clavier (Tab) ne doit pas garder le focus après un appui pointeur.
  const releaseFocus = (event: PointerEvent<HTMLDivElement>) => {
    const active = document.activeElement
    if (active instanceof HTMLElement && event.currentTarget.contains(active)) active.blur()
  }

  const bindings = useKeyBindings()
  const renderKey = ({ pc, color, box }: PianoKeySlot) => {
    const hint = showKeyHints ? keyHint(pc, bindings) : null
    return (
      <PianoKey
        key={pc}
        pc={pc}
        color={color}
        name={noteName(pc, notation)}
        label={spokenNoteName(pc, notation)}
        hint={hint}
        shortcut={ariaShortcut(keyHint(pc, bindings))}
        pressed={pressed.has(pc)}
        sharpMode={sharpMode}
        hintMuted={sharpMode && bindings.shiftSharps && color === 'white' && sharpOf(pc) === null}
        disabled={disabled}
        feedbackId={feedback?.id ?? null}
        feedbackKind={feedbackFor(pc, feedback)}
        nudgeId={nudge?.pc === pc ? nudge.id : null}
        onPress={handlePress}
        onRelease={onRelease}
        style={box}
      />
    )
  }

  return (
    <div
      data-slot="piano"
      data-sharp-mode={sharpMode ? 'on' : 'off'}
      data-disabled={disabled || undefined}
      role="group"
      aria-label="Clavier de piano"
      aria-disabled={disabled || undefined}
      onPointerDownCapture={releaseFocus}
      onContextMenu={(event) => event.preventDefault()}
      className={cn(
        '@container mx-auto w-full max-w-[min(31rem,max(86dvh,66vw))] touch-manipulation select-none [-webkit-touch-callout:none]',
        className,
      )}
    >
      <div data-slot="piano-case" className="relative">
        <div
          data-slot="piano-keybed"
          className="relative grid h-(--keybed-h) grid-cols-7 rounded-[clamp(4px,1cqw,8px)] bg-piano-keybed shadow-[0_18px_36px_-18px_color-mix(in_oklab,var(--key-border)_95%,transparent)] [--keybed-h:clamp(6.5rem,min(max(8.5rem,35cqw),30dvh),11rem)]"
        >
          {PIANO_KEYS.map(renderKey)}
          {/* Ombre portée du rebord sur le haut des touches. */}
          <span
            aria-hidden
            data-slot="piano-rail-shadow"
            className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[calc(var(--piano-lip,calc(var(--keybed-h)*0.1))+26%)] rounded-t-[inherit] bg-linear-to-b from-piano-rail-shadow to-transparent"
          />
          {/* Rebord : il couvre le haut des touches, et peut monter derrière le manche. */}
          <span
            aria-hidden
            data-slot="piano-rail"
            className="pointer-events-none absolute -inset-x-(--piano-rail-overhang,0px) -top-(--piano-rail-rise,0px) z-40 h-[calc(var(--piano-rail-rise,0px)+var(--piano-lip,calc(var(--keybed-h)*0.1)))] rounded-(--piano-rail-radius,clamp(4px,1cqw,8px)) bg-[linear-gradient(to_top,var(--piano-rail-edge),var(--piano-rail)_min(100%,2rem))]"
          />
        </div>
      </div>
    </div>
  )
}
