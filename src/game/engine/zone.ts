import { NECK_FRETS } from '@/game/fretboard/frets'
import type { FretRange } from '@/game/levels/levels'
import { activeMs, drawRange } from './modifiers'
import type { FretPosition, GameState } from './types'

/** Zone du manche : des cordes, sur une plage de cases. */
export interface NeckZone {
  /** Index des cordes (0 = Mi grave), du grave à l'aigu, sans doublon. */
  strings: readonly number[]
  frets: FretRange
}

type ZoneState = Pick<
  GameState,
  | 'level'
  | 'startedAt'
  | 'pausedMs'
  | 'pausedAt'
  | 'correctCount'
  | 'challengeShownAt'
  | 'challenge'
  | 'triad'
  | 'scaleRun'
  | 'queue'
>

/**
 * Zone du manche que vise la devinette : les cordes du niveau, sur ses cases
 * (celles de la section de la note en cours, pendant une révision ; la
 * première avant le départ). Elle s'élargit aux notes montrées qui en
 * sortiraient : l'octave du tuner (un niveau d'une seule corde n'en a pas à
 * portée), la voisine d'une note double, une triade ou un parcours de gamme
 * tirés sur tout le niveau pendant une révision. `null` quand elle couvre
 * tout le manche (`stringCount` cordes, des cordes à vide à la case 12) : il
 * n'y a rien à mettre en retrait.
 */
export function guessZone(state: ZoneState, stringCount: number): NeckZone | null {
  const { level, challengeShownAt } = state
  const base = drawRange(level, {
    elapsedMs: challengeShownAt === null ? 0 : activeMs(state, challengeShownAt),
    correctCount: state.correctCount,
  })
  const shown: FretPosition[] = []
  if (state.challenge) {
    shown.push(state.challenge)
    if (state.challenge.pair) shown.push(state.challenge.pair)
  }
  if (state.triad) shown.push(...state.triad.notes)
  if (state.scaleRun) shown.push(...state.scaleRun.notes)
  shown.push(...state.queue)

  const strings = new Set(level.strings)
  let { min, max } = base
  for (const { stringIndex, fret } of shown) {
    strings.add(stringIndex)
    min = Math.min(min, fret)
    max = Math.max(max, fret)
  }
  const whole = strings.size >= stringCount && min <= NECK_FRETS.min && max >= NECK_FRETS.max
  if (whole) return null
  return { strings: [...strings].sort((a, b) => a - b), frets: { min, max } }
}
