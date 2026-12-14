import { describe, expect, it } from 'vitest'

import { bossRulesFor, type BossNote } from '@/game/boss'
import {
  challengeById,
  challengeDifficulty,
  challengeRules,
  CHALLENGES,
  chartLoad,
  DIFFICULTY_SPEED,
  gradeOfLevel,
  levelOfIndex,
  loadIndex,
  referenceLoad,
  worldBossLoad,
} from '@/game/challenges'
import { CHALLENGE_RULES } from '@/game/config'
import { TIERS, WORLDS } from '@/game/levels/levels'

const note = (hitAt: number, fret: number, extra: Partial<BossNote> = {}): BossNote => ({
  id: hitAt,
  stringIndex: 0,
  fret,
  pc: ((4 + fret) % 12) as BossNote['pc'],
  launchAt: hitAt - 6000,
  hitAt,
  ...extra,
})

describe('difficulté des challenges : mesure', () => {
  it('compte les notes à jouer, celles qui tombent pendant une tenue, les dièses et les sauts', () => {
    // Mi grave : case 3 (Sol), tenue 2,5 s ; case 5 (La), case 6 (La#), bonus case 1 (Fa), case 8 (Do).
    const notes = [
      note(0, 3, { holdMs: 2500 }),
      note(1000, 5),
      note(1500, 1, { bonus: true }),
      note(2000, 6),
      note(3000, 8),
    ]
    const load = chartLoad(notes, 4000)
    expect(load.bossPerSecond).toBe(1)
    expect(load.bonusPerSecond).toBe(0.25)
    // Trois notes sur cinq tombent pendant la tenue.
    expect(load.heldShare).toBeCloseTo(3 / 5)
    expect(load.sharpShare).toBeCloseTo(1 / 5)
    expect(load.meanJump).toBeCloseTo((2 + 1 + 2) / 3)
  })

  it('alourdit la charge des notes tenues, des dièses et des grands sauts, et allège celle des notes bonus', () => {
    const plain = { bossPerSecond: 1, bonusPerSecond: 0, heldShare: 0, sharpShare: 0, meanJump: 2 }
    expect(loadIndex(plain)).toBe(1)
    expect(loadIndex({ ...plain, bonusPerSecond: 1 })).toBe(
      1 + CHALLENGE_RULES.difficulty.bonusWeight,
    )
    expect(loadIndex({ ...plain, heldShare: 0.5 })).toBeGreaterThan(2)
    expect(loadIndex({ ...plain, sharpShare: 1 })).toBeGreaterThan(1.3)
    expect(loadIndex({ ...plain, meanJump: 4 })).toBeGreaterThan(1.25)
    expect(loadIndex({ ...plain, meanJump: 1 })).toBe(1)
  })

  it('mesure les partitions à trajet fixe, sans suivre l’allure par défaut du boss', () => {
    const { travelMs } = CHALLENGE_RULES.difficulty
    // L'allure qui a étalonné le catalogue : 6 s de trajet, 2,5 s pour une note bonus.
    expect(travelMs).toBe(6000)
    for (const world of WORLDS) {
      expect(bossRulesFor(world, DIFFICULTY_SPEED).travelMs).toBe(travelMs)
      expect(bossRulesFor(world, DIFFICULTY_SPEED).bonus.travelMs).toBe(2500)
    }
    for (const challenge of CHALLENGES)
      expect(challengeRules(challenge, DIFFICULTY_SPEED).travelMs).toBe(travelMs)
  })

  it('suit la campagne : chaque boss pèse plus que celui du palier d’avant', () => {
    const loads = WORLDS.map((world) => loadIndex(worldBossLoad(world)))
    for (let i = 1; i < loads.length; i++) expect(loads[i]).toBeGreaterThan(loads[i - 1])
  })

  it('situe les niveaux sur le boss du dernier palier, et un rang sur chaque niveau', () => {
    const reference = loadIndex(referenceLoad())
    expect(WORLDS.find((world) => world.tier === TIERS)!.boss.name).toBe('Nightmares Bearer')
    expect(levelOfIndex(reference, reference)).toBe(CHALLENGE_RULES.difficulty.referenceLevel)
    expect(levelOfIndex(reference * CHALLENGE_RULES.difficulty.levelStep, reference)).toBe(3)
    expect(levelOfIndex(reference / 100, reference)).toBe(1)
    expect(levelOfIndex(reference * 100, reference)).toBe(10)
    expect([1, 3, 4, 6, 7, 8, 9, 10].map(gradeOfLevel)).toEqual([
      'normal',
      'normal',
      'hard',
      'hard',
      'expert',
      'expert',
      'expert-plus',
      'expert-plus',
    ])
  })
})

describe('difficulté des challenges : catalogue', () => {
  const reference = loadIndex(referenceLoad())
  const measured = CHALLENGES.map((challenge) => ({
    challenge,
    ...challengeDifficulty(challenge, reference),
  }))

  it('affiche pour chaque boss le niveau mesuré sur ses partitions, et le rang qui en découle', () => {
    expect(measured.map(({ challenge, level }) => [challenge.id, level])).toEqual(
      CHALLENGES.map((challenge) => [challenge.id, challenge.level]),
    )
    for (const { challenge } of measured)
      expect(challenge.grade).toBe(gradeOfLevel(challenge.level))
  })

  it('range les boss du plus léger au plus lourd', () => {
    for (let i = 1; i < measured.length; i++) {
      expect(measured[i].index).toBeGreaterThan(measured[i - 1].index)
    }
  })

  it('compte Sludge Leviathan, ses longues notes tenues sur une cadence serrée, parmi les plus durs', () => {
    // Retour de test : « vraiment difficile, du 6/10 au moins ».
    expect(challengeById('sludge-leviathan').level).toBeGreaterThanOrEqual(6)
    const sludge = measured.find(({ challenge }) => challenge.id === 'sludge-leviathan')!
    const others = measured.filter(({ challenge }) => challenge.id !== 'sludge-leviathan')
    expect(sludge.load.heldShare).toBeGreaterThan(Math.max(...others.map((m) => m.load.heldShare)))
  })

  it('offre une montée progressive : deux boss au moins sous le niveau 4, et un seul au sommet', () => {
    expect(CHALLENGES.filter((c) => c.level <= 3).length).toBeGreaterThanOrEqual(2)
    expect(CHALLENGES.filter((c) => c.level === 10).map((c) => c.id)).toEqual(['abyss-sovereign'])
  })
})
