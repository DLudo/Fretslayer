import { beforeEach, describe, expect, it, vi } from 'vitest'

import { creditWallet, readWallet, resetWallet } from '@/game/coins'
import { ITEM_RULES } from '@/game/config'
import { livesLeft } from '@/game/engine/modifiers'
import { gameReducer } from '@/game/engine/reducer'
import { deadlineAt } from '@/game/engine/selectors'
import { NO_LOOT, NO_PERKS, type Challenge, type GameState } from '@/game/engine/types'
import {
  buyItem,
  consumeArmed,
  endScore,
  finalScore,
  isArmed,
  ownedCount,
  revivedByBoughtPick,
  spendArmed,
} from '@/game/items'
import type { PitchClass } from '@/game/music/notes'

import { TEST_LEVEL, testState } from './fixtures'

const HALF = TEST_LEVEL.durationMs * ITEM_RULES.pick.timeShare
const DEADLINE = 1000 + TEST_LEVEL.durationMs
const challenge = (id: number, pc: PitchClass = 5): Challenge => ({
  id,
  stringIndex: 0,
  fret: 1,
  pc,
})

/** Partie lancée à 1 000 ms, médiator neuf activé ou non. */
const started = (revive: boolean, level = TEST_LEVEL): GameState =>
  gameReducer(
    { ...testState(), level },
    { type: 'start', now: 1000, challenge: challenge(1), perks: { ...NO_PERKS, revive } },
  )

/** Deux bonnes réponses, puis la note suivante. */
function twoRight(state: GameState): GameState {
  let s = state
  for (const [at, id] of [
    [2000, 2],
    [3000, 3],
  ]) {
    s = gameReducer(s, { type: 'guess', pc: s.challenge!.pc, now: at })
    s = gameReducer(s, { type: 'next', challenge: challenge(id), now: at })
  }
  return s
}

describe('médiator neuf : moteur', () => {
  it('sans lui, le temps écoulé perd la partie', () => {
    const s = gameReducer(started(false), { type: 'timeUp', now: DEADLINE })
    expect(s.phase).toBe('lost')
  })

  it('relève le joueur au temps écoulé : notes et score gardés, la moitié du temps initial rendue', () => {
    const before = twoRight(started(true))
    const s = gameReducer(before, { type: 'timeUp', now: DEADLINE })
    expect(s).toMatchObject({
      phase: 'playing',
      endedAt: null,
      locked: true,
      revived: true,
      correctCount: 2,
      score: before.score,
      combo: null,
      pausedAt: DEADLINE,
    })
    expect(s.revival).toMatchObject({ at: DEADLINE, bonusMs: HALF, lives: 0 })
    // La note en attente est révélée, comme à toute fin de temps.
    expect(s.lastResult).toMatchObject({ guess: null, correct: false })
    // Pendant l'annonce, le temps est figé.
    expect(deadlineAt(s)).toBeNull()

    // L'annonce passée, la partie reprend : il reste la moitié du temps initial.
    const resumedAt = DEADLINE + ITEM_RULES.pick.introMs
    const resumed = gameReducer(s, { type: 'next', challenge: challenge(9), now: resumedAt })
    expect(resumed).toMatchObject({ revival: null, pausedAt: null, locked: false })
    expect(deadlineAt(resumed)).toBe(resumedAt + HALF)
  })

  it('ne sert qu’une fois par partie', () => {
    const revived = gameReducer(started(true), { type: 'timeUp', now: DEADLINE })
    const resumed = gameReducer(revived, { type: 'next', challenge: challenge(9), now: DEADLINE })
    const lost = gameReducer(resumed, { type: 'timeUp', now: deadlineAt(resumed)! })
    expect(lost.phase).toBe('lost')
    expect(lost.revival).toBeNull()
  })

  it('laisse gagner la partie après la résurrection', () => {
    const level = { ...TEST_LEVEL, targetCount: 3 }
    let s = twoRight(started(true, level))
    s = gameReducer(s, { type: 'timeUp', now: DEADLINE })
    s = gameReducer(s, { type: 'next', challenge: challenge(9), now: DEADLINE + 2000 })
    s = gameReducer(s, { type: 'guess', pc: s.challenge!.pc, now: DEADLINE + 3000 })
    expect(s).toMatchObject({ phase: 'won', correctCount: 3 })
  })

  it('sur un niveau à vies, rend les vies et garde le temps s’il en reste plus de la moitié', () => {
    const level = { ...TEST_LEVEL, modifiers: { lives: 2 } }
    let s = started(true, level)
    const wrong = (state: GameState, at: number) =>
      gameReducer(state, {
        type: 'guess',
        pc: ((state.challenge!.pc + 1) % 12) as PitchClass,
        now: at,
      })
    s = wrong(s, 2000)
    s = gameReducer(s, { type: 'next', challenge: challenge(2), now: 2000 })
    s = wrong(s, 3000)
    expect(s).toMatchObject({ phase: 'playing', revived: true, mistakes: 2 })
    expect(livesLeft(s)).toBe(2)
    // Il restait 28 s, plus que la moitié des 30 s : rien n'est ajouté.
    expect(s.revival).toMatchObject({ bonusMs: 0, lives: 2 })
    s = gameReducer(s, { type: 'next', challenge: challenge(3), now: 5000 })
    expect(deadlineAt(s)).toBe(DEADLINE + 2000)
  })

  it('sur un niveau à vies, rend au moins la moitié du temps initial', () => {
    const level = { ...TEST_LEVEL, modifiers: { lives: 1 } }
    const at = DEADLINE - 5000
    const s = gameReducer(started(true, level), {
      type: 'guess',
      pc: 6,
      now: at,
    })
    expect(s.revival).toMatchObject({ bonusMs: HALF - 5000, lives: 1 })
    const resumed = gameReducer(s, { type: 'next', challenge: challenge(2), now: at + 1000 })
    expect(deadlineAt(resumed)).toBe(at + 1000 + HALF)
  })

  it('reprend son annonce là où elle en était après une suspension', () => {
    const revived = gameReducer(started(true), { type: 'timeUp', now: DEADLINE })
    const suspended = gameReducer(revived, { type: 'suspend', now: DEADLINE + 500 })
    const back = gameReducer(suspended, { type: 'resume', now: DEADLINE + 10_500 })
    expect(back.revival?.at).toBe(DEADLINE + 10_000)
  })
})

describe('médiator neuf : pénalité de l’achat', () => {
  it('acheté, il retire 30 % du score final, arrondi au point', () => {
    expect(ITEM_RULES.pick.boughtScorePenalty).toBe(0.3)
    expect(finalScore(12_000, true)).toEqual({
      base: 12_000,
      penaltyShare: 0.3,
      penalty: 3600,
      total: 8400,
    })
    expect(finalScore(1005, true)).toMatchObject({ penalty: 302, total: 703 })
    expect(finalScore(0, true)).toMatchObject({ penalty: 0, total: 0 })
    expect(finalScore(12_000, false)).toMatchObject({ penalty: 0, total: 12_000 })
  })

  it('activé depuis l’inventaire, il se paie s’il relève le joueur, lampes comprises', () => {
    const revived = gameReducer(twoRight(started(true)), { type: 'timeUp', now: DEADLINE })
    expect(revived.revived).toBe(true)
    expect(revivedByBoughtPick(revived.revived, revived.results)).toBe(true)
    const base = revived.score * 5
    expect(endScore(revived, revived.results, 5)).toMatchObject({
      base,
      penalty: Math.round(base * 0.3),
      total: base - Math.round(base * 0.3),
    })
  })

  it('resté sans servir, il ne coûte rien', () => {
    const s = twoRight(started(true))
    expect(endScore(s, s.results).penalty).toBe(0)
  })

  it('tombé en butin, il relève le joueur sans rien lui retirer', () => {
    const loot = { ...NO_LOOT, pool: ['pick' as const] }
    let s = gameReducer(
      { ...testState(), level: TEST_LEVEL },
      {
        type: 'start',
        now: 1000,
        challenge: { ...challenge(1), loot: 'pick' },
        perks: { ...NO_PERKS, loot },
      },
    )
    s = gameReducer(s, { type: 'guess', pc: s.challenge!.pc, now: 2000 })
    expect(s.perks.revive).toBe(true)
    s = gameReducer(s, { type: 'next', challenge: challenge(2), now: 2000 })
    s = gameReducer(s, { type: 'timeUp', now: DEADLINE })
    expect(s.revived).toBe(true)
    expect(revivedByBoughtPick(s.revived, s.results)).toBe(false)
    expect(endScore(s, s.results)).toMatchObject({ penalty: 0, total: s.score })
  })
})

describe('médiator neuf : inventaire', () => {
  const store = new Map<string, string>()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  })

  beforeEach(() => {
    store.clear()
    resetWallet()
  })

  it('coûte 30 000 pièces, et ne se consume qu’au moment où il sert', () => {
    expect(ITEM_RULES.pick.price).toBe(30_000)
    creditWallet('test:pick', {
      fromScore: 35_000,
      completion: 0,
      stars: 0,
      total: 35_000,
    })
    expect(buyItem('pick')).toBe('bought')
    expect(readWallet().balance).toBe(5_000)
    // Activé dès l'achat, le départ d'une partie ne le consomme pas : il veille.
    expect(isArmed(readWallet().inventory, 'pick')).toBe(true)
    consumeArmed(['lamps', 'partition'])
    expect(isArmed(readWallet().inventory, 'pick')).toBe(true)
    // Il sert : un exemplaire de moins, et la réserve vide ne veille plus.
    expect(spendArmed('pick')).toBe(true)
    const after = readWallet().inventory
    expect(ownedCount(after, 'pick')).toBe(0)
    expect(isArmed(after, 'pick')).toBe(false)
    expect(spendArmed('pick')).toBe(false)
  })
})
