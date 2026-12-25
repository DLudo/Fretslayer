import { beforeEach, describe, expect, it } from 'vitest'

import { readWallet, resetWallet } from '@/game/coins'
import { ITEM_RULES, LOOT_RULES } from '@/game/config'
import { lootCandidates, lootSpawned, planLoot, rollLoot } from '@/game/engine/loot'
import { gameReducer } from '@/game/engine/reducer'
import { NO_PERKS, type Challenge, type GameState, type Perks } from '@/game/engine/types'
import { CONSUMABLES, type ConsumableId } from '@/game/items'
import type { PitchClass } from '@/game/music/notes'
import { PLAYER_PROFILES, simulateClassicGame } from '@/game/sim/simulate'

import { testState } from './fixtures'

const challenge = (id: number, extra: Partial<Challenge> = {}): Challenge => ({
  id,
  stringIndex: 0,
  fret: 1,
  pc: 5,
  ...extra,
})

const started = (): GameState =>
  gameReducer(testState(), { type: 'start', now: 1000, challenge: challenge(1, { loot: 'beer' }) })

describe('butin', () => {
  beforeEach(() => resetWallet())

  const TWO_MINUTES = { durationMs: 120_000, targetCount: 16 }

  it('prévoit de 2 à 4 consommables sur une partie de deux minutes', () => {
    expect(planLoot(TWO_MINUTES, () => 0)).toHaveLength(LOOT_RULES.perTwoMinutes.min)
    expect(planLoot(TWO_MINUTES, () => 0.999)).toHaveLength(LOOT_RULES.perTwoMinutes.max)
    for (let i = 0; i < 200; i++) {
      const plan = planLoot(TWO_MINUTES, Math.random)
      expect(plan.length).toBeGreaterThanOrEqual(2)
      expect(plan.length).toBeLessThanOrEqual(4)
      // Places croissantes, avant la dernière note.
      expect([...plan].sort((a, b) => a - b)).toEqual(plan)
      expect(Math.max(...plan)).toBeLessThan(TWO_MINUTES.targetCount - 1)
    }
  })

  it('suit la durée de la partie, sans dépasser le plafond', () => {
    expect(planLoot({ durationMs: 45_000, targetCount: 8 }, () => 0)).toHaveLength(1)
    expect(planLoot({ durationMs: 600_000, targetCount: 80 }, () => 0.999)).toHaveLength(
      LOOT_RULES.maxPerGame,
    )
  })

  it('livre le consommable suivant du plan quand il est dû, parmi les candidats', () => {
    const plan = [3, 9]
    const all = CONSUMABLES.map((item) => item.id)
    expect(rollLoot(plan, 0, 2, all, () => 0)).toBeNull()
    expect(rollLoot(plan, 0, 3, all, () => 0)).toBe(all[0])
    expect(rollLoot(plan, 1, 9, all, () => 0.999)).toBe(all.at(-1))
    expect(rollLoot(plan, 0, 3, [], () => 0)).toBeNull()
    expect(rollLoot(plan, 2, 15, all, () => 0)).toBeNull()
    expect(rollLoot([0, 0, 0, 0, 0], LOOT_RULES.maxPerGame, 15, all, () => 0)).toBeNull()
  })

  it('compte les butins apparus, trouvés ou manqués', () => {
    let s = started()
    s = gameReducer(s, { type: 'guess', pc: 6 as PitchClass, now: 2000 })
    expect(s.lastResult?.loot).toBeUndefined()
    s = gameReducer(s, { type: 'next', challenge: challenge(2, { loot: 'lamps' }), now: 2500 })
    s = gameReducer(s, { type: 'guess', pc: 5, now: 3000 })
    expect(s.lastResult?.loot).toBe('lamps')
    s = gameReducer(s, { type: 'next', challenge: challenge(3), now: 3500 })
    s = gameReducer(s, { type: 'guess', pc: 5, now: 4000 })
    expect(lootSpawned(s.results)).toBe(2)
  })

  it('ne propose que les consommables qui agiraient encore', () => {
    const perks: Perks = {
      ...NO_PERKS,
      loot: { pool: CONSUMABLES.map((item) => item.id), partition: [], revealMs: 5000 },
    }
    // Sans case fragile connue, pas de partoche.
    expect(lootCandidates(perks, false)).toEqual(['lamps', 'pick', 'strings', 'beer', 'echo'])
    const active = { ...perks, scoreFactor: 3, echo: true, triadChance: 2, revive: true }
    expect(lootCandidates(active, false)).toEqual(['strings'])
    // Cordes neuves déjà armées : elles ne servent qu'une fois par partie.
    expect(lootCandidates({ ...active, revealMs: 5000 }, false)).toEqual([])
    expect(lootCandidates(NO_PERKS, false)).toEqual([])
  })

  it('lampes : leur part du score est tenue à part, triades et parcours de gamme compris', () => {
    const play = (seed: number, scoreFactor: number) =>
      // Un niveau du palier 3, où les triades s'ouvrent souvent.
      simulateClassicGame(PLAYER_PROFILES.good, seed, 60, undefined, {
        ...NO_PERKS,
        hero: 'nail-butcher',
        triadChance: 4,
        scoreFactor,
      })
    const games = Array.from({ length: 12 }, (_, i) => i + 1)
    expect(games.some((seed) => play(seed, 1).lastScaleRun?.perfect)).toBe(true)
    for (const seed of games) {
      const plain = play(seed, 1)
      const lit = play(seed, ITEM_RULES.lamps.scoreMultiplier)
      expect(plain.lampPoints).toBe(0)
      expect(lit.score).toBeGreaterThan(plain.score * 4)
      expect(lit.score - lit.lampPoints).toBe(plain.score)
    }
  })

  it('s’applique dès la note trouvée, sans passer par l’inventaire', () => {
    const partition = [{ stringIndex: 0, fret: 3 }]
    const loot = { pool: CONSUMABLES.map((item) => item.id), partition, revealMs: 5000 }
    const start = (id: ConsumableId) =>
      gameReducer(testState(), {
        type: 'start',
        now: 1000,
        challenge: challenge(1, { loot: id }),
        perks: { ...NO_PERKS, loot },
      })
    const hit = (id: ConsumableId) => gameReducer(start(id), { type: 'guess', pc: 5, now: 3000 })

    const lamps = hit('lamps')
    expect(lamps.lastResult?.loot).toBe('lamps')
    expect(lamps.perks.scoreFactor).toBe(ITEM_RULES.lamps.scoreMultiplier)
    expect(lamps.lampPoints).toBe(0)
    expect(hit('partition').perks.partition).toEqual(partition)
    expect(hit('pick').perks.revive).toBe(true)
    expect(hit('beer').perks.triadChance).toBe(ITEM_RULES.beer.triadChanceMultiplier)
    expect(hit('echo').perks.echo).toBe(true)
    // Cordes neuves : armées, elles attendent le premier danger.
    const strings = hit('strings')
    expect(strings.perks.revealMs).toBe(5000)
    expect(strings.revealFromMs).toBeNull()
    // Note manquée : le consommable est perdu.
    const missed = gameReducer(start('echo'), { type: 'guess', pc: 6 as PitchClass, now: 3000 })
    expect(missed.perks.echo).toBe(false)
    expect(readWallet().inventory.consumables).toEqual({})
  })

  it('lampes : les points suivants sont multipliés, les étoiles n’en tiennent pas compte', () => {
    let s = gameReducer(testState(), {
      type: 'start',
      now: 1000,
      challenge: challenge(1),
      perks: { ...NO_PERKS, scoreFactor: 3 },
    })
    s = gameReducer(s, { type: 'guess', pc: 5, now: 1500 })
    expect(s.lastResult?.points).toBe(s.lastResult!.basePoints * 3)
    expect(s.lastResult?.heroFactor).toBe(3)
  })
})
