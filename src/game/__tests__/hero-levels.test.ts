import { afterEach, describe, expect, it } from 'vitest'

import { HERO_LEVEL_RULES, HERO_RULES } from '@/game/config'
import { heroFactor } from '@/game/engine/hero'
import { NO_PERKS, type Challenge, type Perks } from '@/game/engine/types'
import {
  creditHeroXp,
  heroBonusAt,
  heroEffectAt,
  HEROES,
  heroProgress,
  heroPerksFor,
  heroRulesAt,
  heroXpOf,
  levelReached,
  MAX_HERO_XP,
  readHeroLevel,
  resetHeroXp,
  xpForScore,
  xpToReach,
  type HeroId,
  type HeroXp,
} from '@/game/heroes'
import { recordHeroXp } from '@/game/heroes/xp'
import { LEVELS } from '@/game/levels/levels'
import { PLAYER_PROFILES, simulateClassicGame } from '@/game/sim/simulate'
import { EMPTY_STATS } from '@/game/stats'

import { TEST_LEVEL } from './fixtures'

const { maxLevel, pointsPerXp, xpPerLevel } = HERO_LEVEL_RULES
const LEVELS_UP = Array.from({ length: maxLevel - 1 }, (_, i) => i + 2)
const REAL_HEROES = HEROES.filter((hero) => hero.id !== 'none')
const EMPTY: HeroXp = { xp: {}, receipts: [] }

describe('XP des héros : du score au niveau', () => {
  it('un point d’XP tous les dix points du score, arrondi au point inférieur', () => {
    expect(xpForScore(18_240)).toBe(18_240 / pointsPerXp)
    expect(xpForScore(18_249)).toBe(1824)
    expect(xpForScore(pointsPerXp - 1)).toBe(0)
    expect(xpForScore(0)).toBe(0)
    expect(xpForScore(-500)).toBe(0)
    expect(xpForScore(Number.NaN)).toBe(0)
  })

  it('la progression est linéaire : chaque niveau coûte le même prix, du premier au vingtième', () => {
    expect(maxLevel).toBe(20)
    expect(xpToReach(1)).toBe(0)
    expect(xpToReach(2)).toBe(xpPerLevel)
    expect(xpToReach(3)).toBe(2 * xpPerLevel)
    for (const level of LEVELS_UP) {
      expect(xpToReach(level) - xpToReach(level - 1)).toBe(xpPerLevel)
    }
    expect(MAX_HERO_XP).toBe((maxLevel - 1) * xpPerLevel)
  })

  it('un niveau se passe pile à son seuil', () => {
    expect(heroProgress(0)).toEqual({
      level: 1,
      gained: 0,
      needed: xpPerLevel,
      left: xpPerLevel,
      share: 0,
      max: false,
    })
    for (const level of LEVELS_UP) {
      expect(heroProgress(xpToReach(level) - 1)).toMatchObject({ level: level - 1, left: 1 })
      expect(heroProgress(xpToReach(level)).level).toBe(level)
    }
    expect(heroProgress(xpToReach(2) + xpPerLevel / 2)).toMatchObject({ level: 2, share: 0.5 })
  })

  it('le vingtième niveau est le dernier, sa jauge reste pleine', () => {
    const last = { level: maxLevel, left: 0, share: 1, max: true }
    expect(heroProgress(MAX_HERO_XP)).toMatchObject(last)
    expect(heroProgress(MAX_HERO_XP * 5)).toMatchObject(last)
  })

  it('dit les niveaux qu’une partie a fait passer', () => {
    expect(levelReached({ before: 0, after: xpPerLevel - 1 })).toBeNull()
    expect(levelReached({ before: xpPerLevel - 100, after: xpPerLevel })).toEqual({
      from: 1,
      to: 2,
    })
    expect(levelReached({ before: 0, after: xpToReach(4) })).toEqual({ from: 1, to: 4 })
    expect(levelReached({ before: MAX_HERO_XP, after: MAX_HERO_XP })).toBeNull()
  })

  it('sur la campagne, un bon joueur met plusieurs parties à passer un niveau', () => {
    // Une partie sur deux de la campagne, chacune à son palier.
    const earned = LEVELS.flatMap((_, i) =>
      i % 2 === 0 ? [xpForScore(simulateClassicGame(PLAYER_PROFILES.good, i + 1, i).score)] : [],
    )
    const perGame = earned.reduce((sum, xp) => sum + xp, 0) / earned.length
    expect(xpPerLevel / perGame).toBeGreaterThan(5)
    expect(xpPerLevel / perGame).toBeLessThan(8)
  })
})

describe('XP des héros : une réserve chacun', () => {
  afterEach(resetHeroXp)

  it('l’XP d’une partie ne va qu’au héros qui l’a jouée', () => {
    let state = recordHeroXp(EMPTY, 'a', { hero: 'nail-butcher', score: 12_000 })
    state = recordHeroXp(state, 'b', { hero: 'aura-crusher', score: 5_000 })
    state = recordHeroXp(state, 'c', { hero: 'nail-butcher', score: 3_000 })
    expect(heroXpOf(state, 'nail-butcher')).toBe(1500)
    expect(heroXpOf(state, 'aura-crusher')).toBe(500)
    expect(heroXpOf(state, 'hope-smasher')).toBe(0)
    expect(state.receipts.at(-1)).toEqual({
      key: 'c',
      hero: 'nail-butcher',
      score: 3_000,
      earned: 300,
      before: 1200,
      after: 1500,
    })
  })

  it('une partie ne se compte qu’une fois', () => {
    const once = recordHeroXp(EMPTY, 'a', { hero: 'nail-butcher', score: 12_000 })
    expect(recordHeroXp(once, 'a', { hero: 'nail-butcher', score: 12_000 })).toBe(once)
    expect(recordHeroXp(once, 'a', { hero: 'aura-crusher', score: 12_000 })).toBe(once)
  })

  it('le reçu retient que les lampes sont écartées du calcul, et se relit', () => {
    creditHeroXp('a', { hero: 'nail-butcher', score: 12_000, withoutLamps: true })
    const lit = creditHeroXp('b', { hero: 'nail-butcher', score: 5_000 })
    expect(lit.receipts.map((receipt) => receipt.withoutLamps)).toEqual([true, undefined])
    expect(heroXpOf(lit, 'nail-butcher')).toBe(1700)
  })

  it('sans héros, personne ne gagne d’XP', () => {
    expect(recordHeroXp(EMPTY, 'a', { hero: 'none', score: 12_000 })).toBe(EMPTY)
  })

  it('la réserve s’arrête au dernier niveau', () => {
    const full = recordHeroXp({ xp: { 'nail-butcher': MAX_HERO_XP - 10 }, receipts: [] }, 'a', {
      hero: 'nail-butcher',
      score: 12_000,
    })
    expect(heroXpOf(full, 'nail-butcher')).toBe(MAX_HERO_XP)
    expect(full.receipts[0].earned).toBe(1200)
  })

  it('garde les seuls derniers reçus', () => {
    let state = EMPTY
    for (let i = 0; i < 50; i++) {
      state = recordHeroXp(state, `partie ${i}`, { hero: 'nail-butcher', score: 100 })
    }
    expect(state.receipts).toHaveLength(20)
    expect(state.receipts.at(-1)?.key).toBe('partie 49')
    expect(heroXpOf(state, 'nail-butcher')).toBe(500)
  })

  it('conserve les réserves, et le niveau se relit au départ d’une partie', () => {
    expect(readHeroLevel('nail-butcher')).toBe(1)
    creditHeroXp('a', { hero: 'nail-butcher', score: xpToReach(3) * pointsPerXp })
    expect(readHeroLevel('nail-butcher')).toBe(3)
    expect(readHeroLevel('aura-crusher')).toBe(1)
    expect(readHeroLevel('none')).toBe(1)
  })
})

describe('niveaux des héros : un bonus qui grandit', () => {
  const note = (extra: Partial<Challenge> = {}): Challenge => ({
    id: 1,
    stringIndex: 0,
    fret: 3,
    pc: 7,
    ...extra,
  })
  const factorAt = (hero: HeroId, heroLevel: number, challenge = note(), focus = [note()]) => {
    const perks: Perks = { ...NO_PERKS, hero, heroLevel, heroFocus: focus }
    return heroFactor(perks, challenge, 800, { assisted: false })
  }

  it('au niveau 1, les pouvoirs sont ceux du réglage', () => {
    const rules = heroRulesAt(1)
    for (const hero of Object.keys(HERO_RULES) as (keyof typeof HERO_RULES)[]) {
      const { perLevel: _, ...base } = HERO_RULES[hero]
      expect(rules[hero]).toEqual(base)
    }
    expect(heroRulesAt(0)).toBe(rules)
    expect(heroRulesAt(Number.NaN)).toBe(rules)
    expect(heroRulesAt(maxLevel + 5)).toBe(heroRulesAt(maxLevel))
  })

  it('les chances restent des chances, et une note révélée vaut moins qu’une note cherchée', () => {
    const top = heroRulesAt(maxLevel)
    expect(top.auraCrusher.chance).toBeLessThan(0.5)
    expect(top.fleshSacrificer.chance).toBeLessThan(0.5)
    expect(top.hopeSmasher.scoreFactor).toBeLessThan(1)
  })

  it('chaque niveau de chaque héros augmente son bonus, et son texte le dit', () => {
    for (const { id } of REAL_HEROES) {
      const values = [1, ...LEVELS_UP].map((level) => heroBonusAt(id, level)?.value)
      expect(new Set(values).size, id).toBe(maxLevel)
      for (const level of [1, 10, maxLevel]) {
        expect(heroEffectAt(id, level), id).toContain(heroBonusAt(id, level)?.value)
      }
    }
    expect(heroBonusAt('none', 5)).toBeNull()
  })

  it('le gain de points monte de niveau en niveau', () => {
    const cases: [HeroId, Challenge][] = [
      ['nail-butcher', note({ triad: true })],
      ['nail-butcher', note({ scale: true })],
      ['hope-smasher', note({ hint: true })],
      ['eater-of-sanity', note()],
      ['nightmares-bearer', note()],
      ['malignant-monstrosity', note()],
      ['mentor-of-satan', note()],
    ]
    for (const [hero, challenge] of cases) {
      for (const level of LEVELS_UP) {
        expect(factorAt(hero, level, challenge), `${hero} ${level}`).toBeGreaterThan(
          factorAt(hero, level - 1, challenge),
        )
      }
    }
    // Hors de son terrain, le niveau n'apporte rien.
    expect(factorAt('nail-butcher', maxLevel, note())).toBe(1)
    expect(factorAt('none', maxLevel, note({ triad: true }))).toBe(1)
  })

  it('le prix d’une note double ne bouge pas : c’est sa fréquence qui monte', () => {
    const pair = note({ pair: { stringIndex: 1, fret: 3, pc: 0 } })
    expect(factorAt('aura-crusher', maxLevel, pair)).toBe(factorAt('aura-crusher', 1, pair))
    expect(heroRulesAt(2).auraCrusher.chance).toBeCloseTo(
      HERO_RULES.auraCrusher.chance + HERO_RULES.auraCrusher.perLevel.chance,
    )
  })

  it('la partie emporte le niveau du héros', () => {
    const perks = heroPerksFor('nail-butcher', TEST_LEVEL, EMPTY_STATS, () => 0.5, 7)
    expect(perks).toMatchObject({ hero: 'nail-butcher', heroLevel: 7 })
  })
})
