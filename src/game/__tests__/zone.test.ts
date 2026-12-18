import { describe, expect, it } from 'vitest'

import { createInitialState, gameReducer } from '@/game/engine/reducer'
import type { Challenge, GameState } from '@/game/engine/types'
import { guessZone } from '@/game/engine/zone'
import { levelIndexOf } from '@/game/levels/levels'
import { pitchClassAt, STANDARD_TUNING } from '@/game/music/tuning'

const STRINGS = STANDARD_TUNING.strings.length

const note = (id: number, stringIndex: number, fret: number): Challenge => ({
  id,
  stringIndex,
  fret,
  pc: pitchClassAt(STANDARD_TUNING, stringIndex, fret),
})

/** Avant le départ, sur un niveau du monde (Hope Smasher). */
const ready = (id: string): GameState => createInitialState(levelIndexOf(id))

/** Partie lancée à 1 000 ms, sa première note posée. */
const started = (id: string, challenge: Challenge): GameState =>
  gameReducer(ready(id), { type: 'start', now: 1000, challenge })

describe('zone de la devinette', () => {
  it('corde par corde : la seule corde du niveau, de la corde à vide à la case 12', () => {
    expect(guessZone(ready('string-0'), STRINGS)).toEqual({
      strings: [0],
      frets: { min: 0, max: 12 },
    })
    expect(guessZone(started('string-4', note(1, 4, 7)), STRINGS)).toEqual({
      strings: [4],
      frets: { min: 0, max: 12 },
    })
  })

  it('par positions : toutes les cordes, sur les cases de la position', () => {
    expect(guessZone(ready('position-1'), STRINGS)).toEqual({
      strings: [0, 1, 2, 3, 4, 5],
      frets: { min: 0, max: 5 },
    })
    expect(guessZone(started('position-2', note(1, 2, 6)), STRINGS)).toEqual({
      strings: [0, 1, 2, 3, 4, 5],
      frets: { min: 5, max: 8 },
    })
  })

  it('tout le manche : rien à mettre en retrait', () => {
    expect(guessZone(ready('neck-1'), STRINGS)).toBeNull()
    expect(guessZone(started('neck-1', note(1, 3, 9)), STRINGS)).toBeNull()
  })

  it('révision : la position de la note en cours, pauses déduites', () => {
    const s = started('neck-8', note(1, 1, 3))
    expect(guessZone(s, STRINGS)?.frets).toEqual({ min: 0, max: 5 })
    // Avant le départ, la première position.
    expect(guessZone(ready('neck-8'), STRINGS)?.frets).toEqual({ min: 0, max: 5 })
    // Deuxième tiers de la partie (2 minutes) : la deuxième position.
    const second = { ...s, challenge: note(2, 1, 5), challengeShownAt: 1000 + 41_000 }
    expect(guessZone(second, STRINGS)?.frets).toEqual({ min: 5, max: 8 })
    // Une pause de 5 s retarde d'autant le passage à la suivante.
    expect(guessZone({ ...second, pausedMs: 5000 }, STRINGS)?.frets).toEqual({ min: 0, max: 5 })
    const third = { ...s, challenge: note(3, 1, 10), challengeShownAt: 1000 + 90_000 }
    expect(guessZone(third, STRINGS)?.frets).toEqual({ min: 8, max: 12 })
  })

  it('s’élargit à l’octave du tuner, hors de la corde du niveau', () => {
    const s = started('string-0', note(1, 0, 3))
    const octave = { ...note(2, 2, 5), octave: 'up' as const }
    expect(guessZone({ ...s, challenge: octave }, STRINGS)).toEqual({
      strings: [0, 2],
      frets: { min: 0, max: 12 },
    })
  })

  it('s’élargit aux notes montrées d’avance : triade, parcours de gamme, grappe, note double', () => {
    const s = started('position-2', note(1, 0, 5))
    // Triade tirée sur tout le niveau d'une révision, ou voisine d'une note double.
    const pair = { ...note(1, 0, 5), pair: { ...note(1, 1, 9) } }
    expect(guessZone({ ...s, challenge: pair }, STRINGS)?.frets).toEqual({ min: 5, max: 9 })
    const triad = {
      root: 0,
      quality: 'major',
      notes: [note(0, 3, 10), note(0, 4, 9), note(0, 5, 8)],
      scale: null,
    } as unknown as GameState['triad']
    expect(guessZone({ ...s, triad }, STRINGS)?.frets).toEqual({ min: 5, max: 10 })
    const scaleRun = { notes: [note(0, 0, 3), note(0, 5, 8)] } as unknown as GameState['scaleRun']
    expect(guessZone({ ...s, scaleRun }, STRINGS)?.frets).toEqual({ min: 3, max: 8 })
    expect(guessZone({ ...s, queue: [{ stringIndex: 2, fret: 4 }] }, STRINGS)?.frets).toEqual({
      min: 4,
      max: 8,
    })
  })

  it('cordes éparses (Custom practice) : rangées du grave à l’aigu', () => {
    const s = ready('neck-1')
    const custom = { ...s, level: { ...s.level, strings: [4, 0, 2], frets: { min: 3, max: 9 } } }
    expect(guessZone(custom, STRINGS)).toEqual({ strings: [0, 2, 4], frets: { min: 3, max: 9 } })
  })
})
