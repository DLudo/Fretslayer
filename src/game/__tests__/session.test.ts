import { beforeEach, describe, expect, it } from 'vitest'

import { BOSS_RULES, GUARDIAN_RULES, HERO_LEVEL_RULES, HERO_RULES, ITEM_RULES } from '@/game/config'
import {
  createBossState,
  NO_BOSS_PERKS,
  rateBossFight,
  type BossHit,
  type BossState,
} from '@/game/boss'
import {
  CHALLENGES,
  challengeOfHero,
  readChallengeRecords,
  rememberChallengeWin,
  resetChallengeRecords,
} from '@/game/challenges'
import {
  coinReward,
  EMPTY_INVENTORY,
  readWallet,
  resetWallet,
  updateWallet,
  type Inventory,
} from '@/game/coins'
import { rateGame } from '@/game/engine/rating'
import { gameReducer } from '@/game/engine/reducer'
import { NO_LOOT, NO_PERKS, type Challenge, type GameState, type Perks } from '@/game/engine/types'
import {
  chooseHero,
  creditHeroXp,
  heroInfo,
  resetHero,
  resetHeroXp,
  xpToReach,
} from '@/game/heroes'
import { CONSUMABLES, isArmed, ownedCount, type ConsumableId } from '@/game/items'
import {
  coinShareOf,
  LEVELS,
  WORLD,
  WORLDS,
  worldOfLevel,
  type LevelConfig,
} from '@/game/levels/levels'
import type { PitchClass } from '@/game/music/notes'
import {
  bossBeaten,
  EMPTY_PROGRESS,
  readProgress,
  recordWin,
  rememberBossWin,
  rememberWin,
  resetProgress,
} from '@/game/progress'
import {
  bossCoinGains,
  bossLoadout,
  bossLooted,
  bossRecordScore,
  bossWinStars,
  bossXpGains,
  classicCoinGains,
  classicLoadout,
  classicWinStars,
  classicXpGains,
  heroTierOf,
  recordBossVictory,
  START_CONSUMABLES,
  startBossFight,
  startClassicGame,
} from '@/game/session'
import { boardPositions, EMPTY_STATS, partitionPositions, resetStats } from '@/game/stats'

import { TEST_LEVEL, testState } from './fixtures'

/** Hasard rejouable (générateur de Park et Miller). */
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

const ALL_CONSUMABLES = CONSUMABLES.map((item) => item.id)
const inventoryWith = (over: Partial<Inventory>): Inventory => ({ ...EMPTY_INVENTORY, ...over })

/** Niveau du monde qui répond à `test` ; le test échoue s'il n'y en a plus. */
function levelWhere(test: (level: LevelConfig) => boolean): { level: LevelConfig; index: number } {
  const index = LEVELS.findIndex(test)
  expect(index).toBeGreaterThanOrEqual(0)
  return { level: LEVELS[index], index }
}

const guardian = levelWhere((level) => level.guardian === true)
const sharedFocus = levelWhere((level) => {
  const focus = level.modifiers?.focus
  return focus !== undefined && 'share' in focus
})
const countedFocus = levelWhere((level) => {
  const focus = level.modifiers?.focus
  return focus !== undefined && 'count' in focus
})
const longCombo = levelWhere((level) => (level.modifiers?.comboBonusMs ?? 0) > 0)
const richer = levelWhere((level) => (level.modifiers?.coinMultiplier ?? 1) > 1)

/** Partie classique préparée sans rien : ni objet, ni héros, ni statistiques. */
const classic = (over: Partial<Parameters<typeof classicLoadout>[0]> = {}) =>
  classicLoadout({
    inventory: EMPTY_INVENTORY,
    used: [],
    stats: EMPTY_STATS,
    level: TEST_LEVEL,
    gameIndex: 0,
    progress: EMPTY_PROGRESS,
    hero: 'none',
    random: seeded(1),
    ...over,
  })

/** Combat préparé sans rien, sur le terrain du boss du monde de référence. */
const boss = (over: Partial<Parameters<typeof bossLoadout>[0]> = {}) =>
  bossLoadout({
    inventory: EMPTY_INVENTORY,
    used: [],
    stats: EMPTY_STATS,
    level: TEST_LEVEL,
    random: seeded(1),
    ...over,
  })

const note = (id: number): Challenge => ({ id, stringIndex: 0, fret: 1, pc: 5 })

/** Partie du niveau d'essai jouée sans faute, une réponse rapide par note. */
function wonGame(perks: Partial<Perks> = {}): GameState {
  let t = 1000
  let s = gameReducer(testState(), {
    type: 'start',
    now: t,
    challenge: note(1),
    perks: { ...NO_PERKS, ...perks },
  })
  for (let i = 0; s.phase === 'playing'; i++) {
    t += 800
    s = gameReducer(s, { type: 'guess', pc: s.challenge!.pc as PitchClass, now: t })
    if (s.phase !== 'playing') break
    t += 400
    s = gameReducer(s, { type: 'next', challenge: note(i + 2), now: t })
  }
  return s
}

const WON = wonGame()
const LOST: GameState = { ...WON, phase: 'lost' }
const noBoost = { scoreBoost: 1, guardianLoot: null, offWorld: false } as const

/** Combat gagné sans une égratignure (vie pleine), ou perdu. */
const fight = (over: Partial<BossState> = {}): BossState => ({
  ...createBossState(),
  phase: 'won',
  life: BOSS_RULES.life.max,
  score: 10_000,
  ...over,
})
const hitWith = (loot?: ConsumableId): BossHit => ({
  judgement: 'perfect',
  at: 5000,
  deltaMs: 0,
  guess: 0,
  multiplier: 1,
  points: 1000,
  ...(loot ? { loot } : {}),
})
const bossTerms = { scoreBoost: 1, rules: BOSS_RULES, challenge: false, firstWin: true } as const

describe('séance de jeu : consommables du départ', () => {
  it('tous les consommables partent au départ, sauf le médiator neuf', () => {
    expect(START_CONSUMABLES).toEqual(['lamps', 'partition', 'strings', 'beer', 'echo'])
  })
})

describe('séance de jeu : préparation d’une partie classique', () => {
  it('sans objet ni héros, la partie part nue, mais tout peut tomber en butin', () => {
    const run = classic()
    expect(run.scoreBoost).toBe(1)
    expect(run.guardianLoot).toBeNull()
    expect(run.perks).toEqual({
      ...NO_PERKS,
      loot: {
        pool: ALL_CONSUMABLES,
        partition: run.perks.loot.partition,
        revealMs: ITEM_RULES.strings.revealMs,
      },
    })
    expect(run.perks.loot.partition).toHaveLength(ITEM_RULES.partition.notes)
  })

  it('les lampes multiplient le score affiché et ne tombent plus en butin', () => {
    const run = classic({ used: ['lamps'] })
    expect(run.scoreBoost).toBe(ITEM_RULES.lamps.scoreMultiplier)
    expect(run.perks.loot.pool).not.toContain('lamps')
  })

  it('la partition vise les cases fragiles du niveau, tirées par le hasard injecté', () => {
    const run = classic({ used: ['partition'], random: seeded(3) })
    const board = boardPositions([TEST_LEVEL])
    expect(run.perks.partition).toEqual(
      partitionPositions(EMPTY_STATS, board, ITEM_RULES.partition.notes, seeded(3)),
    )
    expect(run.perks.partition).toHaveLength(ITEM_RULES.partition.notes)
    expect(run.perks.loot.pool).not.toContain('partition')
  })

  it('les cordes neuves nomment les notes, plus longtemps avec le double humbucker', () => {
    const humbucker = inventoryWith({ upgrades: ['humbucker'] })
    expect(classic({ used: ['strings'] }).perks.revealMs).toBe(ITEM_RULES.strings.revealMs)
    expect(classic({ used: ['strings'], inventory: humbucker }).perks.revealMs).toBe(
      ITEM_RULES.strings.revealMs + ITEM_RULES.humbucker.revealBonusMs,
    )
    // Sans cordes, le humbucker ne nomme rien ; il prolonge celles du butin.
    const bare = classic({ inventory: humbucker })
    expect(bare.perks.revealMs).toBe(0)
    expect(bare.perks.loot.revealMs).toBe(
      ITEM_RULES.strings.revealMs + ITEM_RULES.humbucker.revealBonusMs,
    )
  })

  it('la bière multiplie la chance d’une triade, la pédale d’écho pardonne une erreur', () => {
    const run = classic({ used: ['beer', 'echo'] })
    expect(run.perks.triadChance).toBe(ITEM_RULES.beer.triadChanceMultiplier)
    expect(run.perks.echo).toBe(true)
    expect(run.perks.loot.pool).toEqual(['lamps', 'partition', 'pick', 'strings'])
  })

  it('le médiator neuf veille s’il en reste en réserve, et ne tombe alors pas en butin', () => {
    const armed = classic({ inventory: inventoryWith({ consumables: { pick: 1 } }) })
    expect(armed.perks.revive).toBe(true)
    expect(armed.perks.loot.pool).not.toContain('pick')
    const none = classic({ inventory: EMPTY_INVENTORY })
    expect(none.perks.revive).toBe(false)
    expect(none.perks.loot.pool).toContain('pick')
  })

  it('sans consommables (Custom practice), ni réserve, ni médiator, ni butin ; les améliorations restent', () => {
    const inventory = inventoryWith({ consumables: { pick: 1 }, upgrades: ['amp50'] })
    const run = classic({ inventory, used: [...START_CONSUMABLES], consumables: false })
    expect(run.scoreBoost).toBe(1)
    expect(run.perks.revive).toBe(false)
    expect(run.perks.echo).toBe(false)
    expect(run.perks.revealMs).toBe(0)
    expect(run.perks.triadChance).toBe(1)
    expect(run.perks.partition).toEqual([])
    expect(run.perks.loot).toEqual(NO_LOOT)
    expect(run.perks.comboBonusMs).toBe(ITEM_RULES.amp50.comboBonusMs)
  })

  it('les améliorations agissent sur chaque partie, le répit s’ajoute aux amplis', () => {
    const inventory = inventoryWith({ upgrades: ['amp50', 'amp100', 'tuner', 'passion'] })
    const run = classic({ inventory })
    expect(run.perks.comboBonusMs).toBe(ITEM_RULES.amp100.comboBonusMs)
    expect(run.perks.tuner).toBe(true)
    expect(run.perks.extraLives).toBe(ITEM_RULES.passion.lives)
    const respite = classic({ inventory, level: longCombo.level })
    expect(respite.perks.comboBonusMs).toBe(
      ITEM_RULES.amp100.comboBonusMs + (longCombo.level.modifiers?.comboBonusMs ?? 0),
    )
  })

  it('la DI Box suit la partie classique comme le combat ; sans consommables, rien ne tombe', () => {
    const inventory = inventoryWith({ upgrades: ['dibox'] })
    const bonus = ITEM_RULES.dibox.lootBonus
    expect(classic().perks.lootBonus).toBe(0)
    expect(classic({ inventory }).perks.lootBonus).toBe(bonus)
    expect(boss().loadout.lootBonus).toBe(0)
    expect(boss({ inventory }).loadout.lootBonus).toBe(bonus)
    expect(classic({ inventory, consumables: false }).perks.loot).toEqual(NO_LOOT)
  })

  it('points faibles et angles morts visent les cases fragiles, en part ou en nombre', () => {
    expect(classic().perks.focus).toEqual([])
    const shared = classic({ level: sharedFocus.level })
    const { share } = sharedFocus.level.modifiers!.focus as { share: number }
    expect(shared.perks.focus).toHaveLength(
      Math.round(boardPositions([sharedFocus.level]).length * share),
    )
    const counted = classic({ level: countedFocus.level })
    const { count } = countedFocus.level.modifiers!.focus as { count: number }
    expect(counted.perks.focus).toHaveLength(count)
  })

  it('un gardien paie sa prime la première fois, puis son butin est remporté', () => {
    const { level } = guardian
    expect(classic({ level }).guardianLoot).toBe('first')
    const beaten = recordWin(EMPTY_PROGRESS, level.id, 0, 1)
    expect(classic({ level, progress: beaten }).guardianLoot).toBe('claimed')
    // Hors des gardiens, rien, même un niveau déjà gagné.
    expect(classic({ progress: recordWin(EMPTY_PROGRESS, TEST_LEVEL.id, 0, 3) }).guardianLoot).toBe(
      null,
    )
  })

  it('le héros choisi apporte ses pouvoirs', () => {
    const run = classic({ hero: 'malignant-monstrosity' })
    expect(run.perks.hero).toBe('malignant-monstrosity')
    expect(run.perks.ringMs).toBe(HERO_RULES.malignantMonstrosity.ringMs)
    const smasher = classic({ hero: 'hope-smasher' })
    expect(smasher.perks.heroFocus).toHaveLength(HERO_RULES.hopeSmasher.notes)
  })

  it('le même hasard prépare la même partie', () => {
    const run = (seed: number) =>
      classic({
        used: ['partition'],
        level: countedFocus.level,
        hero: 'hope-smasher',
        random: seeded(seed),
      })
    expect(run(7)).toEqual(run(7))
    expect(run(7)).not.toEqual(run(8))
  })
})

describe('séance de jeu : préparation d’un combat', () => {
  it('sans objet, le combat part nu, mais tout peut tomber en butin', () => {
    const { loadout, scoreBoost } = boss()
    expect(scoreBoost).toBe(1)
    expect(loadout.perks).toEqual(NO_BOSS_PERKS)
    expect(loadout.positions).toBeUndefined()
    expect(loadout.bonusChance).toBe(1)
    expect(loadout.loot?.pool).toEqual(ALL_CONSUMABLES)
    expect(loadout.loot?.partition).toHaveLength(ITEM_RULES.partition.notes)
    expect(loadout.loot?.revealMs).toBe(ITEM_RULES.strings.revealMs)
  })

  it('chaque consommable dépensé agit sur le combat et sort du butin', () => {
    const inventory = inventoryWith({
      consumables: { pick: 1 },
      upgrades: ['humbucker'],
    })
    const { loadout, scoreBoost } = boss({ inventory, used: [...START_CONSUMABLES] })
    expect(scoreBoost).toBe(ITEM_RULES.lamps.scoreMultiplier)
    expect(loadout.perks).toEqual({
      ...NO_BOSS_PERKS,
      revive: true,
      echo: true,
      revealMs: ITEM_RULES.strings.revealMs + ITEM_RULES.humbucker.revealBonusMs,
    })
    expect(loadout.positions).toHaveLength(ITEM_RULES.partition.notes)
    expect(loadout.bonusChance).toBe(ITEM_RULES.beer.triadChanceMultiplier)
    expect(loadout.loot?.pool).toEqual([])
  })

  it('la partoche vise les cases fragiles du terrain du boss', () => {
    const { loadout } = boss({ used: ['partition'], random: seeded(5) })
    expect(loadout.positions).toEqual(
      partitionPositions(
        EMPTY_STATS,
        boardPositions([TEST_LEVEL]),
        ITEM_RULES.partition.notes,
        seeded(5),
      ),
    )
  })
})

describe('séance de jeu : départ', () => {
  beforeEach(() => {
    resetWallet()
    resetProgress()
    resetStats()
    resetHero()
    resetHeroXp()
    resetChallengeRecords()
  })

  /** Réserve d'un exemplaire de chaque consommable, tous activés d'office. */
  const stockAll = () =>
    updateWallet((state) => ({
      ...state,
      inventory: {
        ...state.inventory,
        consumables: Object.fromEntries(ALL_CONSUMABLES.map((id) => [id, 1])),
      },
    })).inventory

  it('une partie dépense les consommables activés, le médiator neuf reste à veiller', () => {
    const inventory = stockAll()
    const run = startClassicGame({ inventory, level: TEST_LEVEL, gameIndex: 0 }, seeded(1))
    expect(run.scoreBoost).toBe(ITEM_RULES.lamps.scoreMultiplier)
    expect(run.perks.revive).toBe(true)
    expect(run.perks.partition).toHaveLength(ITEM_RULES.partition.notes)
    expect(run.perks.loot.pool).toEqual([])
    const after = readWallet().inventory
    expect(isArmed(after, 'pick')).toBe(true)
    expect(ownedCount(after, 'pick')).toBe(1)
    for (const id of START_CONSUMABLES) expect(ownedCount(after, id)).toBe(0)
  })

  it('un consommable en réserve part d’office, un exemplaire par partie', () => {
    updateWallet((state) => ({
      ...state,
      inventory: { ...state.inventory, consumables: { lamps: 2 } },
    }))
    const start = () =>
      startClassicGame({ inventory: readWallet().inventory, level: TEST_LEVEL, gameIndex: 0 })
    expect(start().scoreBoost).toBe(ITEM_RULES.lamps.scoreMultiplier)
    expect(ownedCount(readWallet().inventory, 'lamps')).toBe(1)
    expect(start().scoreBoost).toBe(ITEM_RULES.lamps.scoreMultiplier)
    // Réserve vide : la partie suivante joue sans.
    expect(start().scoreBoost).toBe(1)
    expect(ownedCount(readWallet().inventory, 'lamps')).toBe(0)
  })

  it('une partie lit le héros choisi et la progression du moment', () => {
    const tier = heroInfo('malignant-monstrosity').tier
    rememberBossWin(tier, 1)
    expect(chooseHero(readProgress(), 'malignant-monstrosity')).toBe(true)
    rememberWin(guardian.level.id, 0, 2)
    const run = startClassicGame({
      inventory: EMPTY_INVENTORY,
      level: guardian.level,
      gameIndex: 0,
    })
    expect(run.perks.hero).toBe('malignant-monstrosity')
    expect(run.guardianLoot).toBe('claimed')
  })

  it('une partie emporte le niveau de son héros ; un combat retient qui l’a choisi', () => {
    rememberBossWin(heroInfo('nail-butcher').tier, 1)
    const start = () =>
      startClassicGame({ inventory: EMPTY_INVENTORY, level: TEST_LEVEL, gameIndex: 0 })
    const startFight = () => startBossFight({ inventory: EMPTY_INVENTORY, level: TEST_LEVEL })
    expect(startFight().hero).toBe('none')
    expect(chooseHero(readProgress(), 'nail-butcher')).toBe(true)
    expect(start().perks.heroLevel).toBe(1)
    creditHeroXp('partie', {
      hero: 'nail-butcher',
      score: xpToReach(4) * HERO_LEVEL_RULES.pointsPerXp,
    })
    expect(start().perks).toMatchObject({ hero: 'nail-butcher', heroLevel: 4 })
    expect(startFight().hero).toBe('nail-butcher')
  })

  it('un combat dépense les mêmes consommables, le médiator neuf reste à veiller', () => {
    const inventory = stockAll()
    const prepared = startBossFight({ inventory, level: TEST_LEVEL }, seeded(1))
    expect(prepared.scoreBoost).toBe(ITEM_RULES.lamps.scoreMultiplier)
    expect(prepared.loadout.perks?.revive).toBe(true)
    const after = readWallet().inventory
    expect(isArmed(after, 'pick')).toBe(true)
    for (const id of START_CONSUMABLES) expect(ownedCount(after, id)).toBe(0)
  })

  it('Custom practice laisse la réserve intacte : aucun consommable n’y agit ni ne s’y consume', () => {
    const inventory = stockAll()
    const run = startClassicGame(
      { inventory, level: TEST_LEVEL, gameIndex: 0, consumables: false },
      seeded(1),
    )
    expect(run.scoreBoost).toBe(1)
    expect(run.perks.revive).toBe(false)
    expect(run.perks.loot.pool).toEqual([])
    const after = readWallet().inventory
    for (const id of ALL_CONSUMABLES) expect(ownedCount(after, id)).toBe(1)
  })
})

describe('séance de jeu : solde d’une partie classique', () => {
  it('une victoire convertit son score et ses étoiles', () => {
    const gains = classicCoinGains(WON, noBoost)
    expect(WON.phase).toBe('won')
    expect(gains.score).toBe(WON.score)
    expect(gains.stars).toBe(rateGame(WON).stars)
    expect(gains.stars).toBeGreaterThan(0)
    expect(gains.guardian).toBe(0)
    expect(gains.claimed).toBe(false)
  })

  it('une défaite ne convertit que son score', () => {
    expect(classicCoinGains(LOST, noBoost)).toMatchObject({
      score: LOST.score,
      stars: 0,
      guardian: 0,
      claimed: false,
    })
  })

  it('les lampes multiplient le score converti', () => {
    const boost = ITEM_RULES.lamps.scoreMultiplier
    expect(classicCoinGains(WON, { ...noBoost, scoreBoost: boost }).score).toBe(WON.score * boost)
  })

  it('un médiator neuf acheté qui a relevé le joueur coûte une part du score', () => {
    const revived = { ...WON, revived: true }
    expect(classicCoinGains(revived, noBoost).score).toBe(
      WON.score - Math.round(WON.score * ITEM_RULES.pick.boughtScorePenalty),
    )
    // Tombé en butin, il ne coûte rien.
    const looted = { ...revived, results: [{ ...WON.results[0], loot: 'pick' as const }] }
    expect(classicCoinGains(looted, noBoost).score).toBe(WON.score)
  })

  it('l’XP du héros se compte sur le score de fin, victoire ou non', () => {
    const played = wonGame({ hero: 'nail-butcher' })
    for (const state of [played, { ...played, phase: 'lost' as const, revived: true }]) {
      expect(classicXpGains(state, noBoost)).toEqual({
        hero: 'nail-butcher',
        score: classicCoinGains(state, noBoost).score,
      })
    }
    expect(classicXpGains(WON, noBoost).hero).toBe('none')
  })

  it('les lampes ne changent rien à l’XP, achetées ou tombées en butin', () => {
    const boost = ITEM_RULES.lamps.scoreMultiplier
    const plain = wonGame({ hero: 'nail-butcher' })
    // Butin : les lampes agissent dans le moteur (`scoreFactor`), le score les compte.
    const looted = wonGame({ hero: 'nail-butcher', scoreFactor: boost })
    expect(looted.score).toBe(plain.score * boost)
    for (const revived of [false, true]) {
      const { score } = classicXpGains({ ...plain, revived }, noBoost)
      const expected = { hero: 'nail-butcher', score, withoutLamps: true }
      expect(classicXpGains({ ...plain, revived }, { scoreBoost: boost })).toEqual(expected)
      expect(classicXpGains({ ...looted, revived }, noBoost)).toEqual(expected)
    }
  })

  it('un gardien paie sa prime à sa première victoire, plus rien ensuite', () => {
    const first = classicCoinGains(WON, { ...noBoost, guardianLoot: 'first' })
    expect(first.guardian).toBe(GUARDIAN_RULES.bonusCoins)
    expect(coinReward(first).guardian).toBe(GUARDIAN_RULES.bonusCoins)
    const claimed = classicCoinGains(WON, { ...noBoost, guardianLoot: 'claimed' })
    expect(claimed).toMatchObject({ guardian: 0, claimed: true })
    expect(coinReward(claimed).total).toBe(coinReward(claimed).fromScore)
    // Perdu, ni prime ni butin remporté.
    expect(classicCoinGains(LOST, { ...noBoost, guardianLoot: 'first' }).guardian).toBe(0)
    expect(classicCoinGains(LOST, { ...noBoost, guardianLoot: 'claimed' }).claimed).toBe(false)
  })

  it('le répit multiplie les pièces du score', () => {
    const state = { ...WON, level: richer.level, levelIndex: richer.index }
    expect(classicCoinGains(state, noBoost).multiplier).toBe(richer.level.modifiers?.coinMultiplier)
    expect(classicCoinGains(WON, noBoost).multiplier).toBe(1)
  })

  it('la part du monde s’applique dans la campagne, jamais hors du monde', () => {
    for (const index of [0, guardian.index, LEVELS.length - 1]) {
      const state = { ...WON, levelIndex: index }
      expect(classicCoinGains(state, noBoost).share).toBe(coinShareOf(worldOfLevel(index)))
      expect(classicCoinGains(state, { ...noBoost, offWorld: true }).share).toBe(1)
    }
  })

  it('seule une victoire dans le monde inscrit ses étoiles', () => {
    expect(classicWinStars(WON, false)).toBe(rateGame(WON).stars)
    expect(classicWinStars(WON, true)).toBeNull()
    expect(classicWinStars(LOST, false)).toBeNull()
  })
})

describe('séance de jeu : solde d’un combat', () => {
  beforeEach(() => {
    resetProgress()
    resetHero()
    resetChallengeRecords()
  })

  it('une victoire convertit son score et ses étoiles ; un boss déjà vaincu ne paie plus de prime', () => {
    const won = fight()
    expect(bossCoinGains(won, bossTerms)).toEqual({
      score: 10_000,
      stars: 3,
      share: coinShareOf(WORLD),
      claimed: false,
    })
    expect(bossCoinGains(won, { ...bossTerms, firstWin: false }).claimed).toBe(true)
    const lost = fight({ phase: 'lost', life: 0 })
    expect(bossCoinGains(lost, { ...bossTerms, firstWin: false })).toMatchObject({
      stars: 0,
      claimed: false,
    })
  })

  it('les lampes et le médiator neuf acheté pèsent sur le score converti, pas sur le record', () => {
    const boost = ITEM_RULES.lamps.scoreMultiplier
    const revived = fight({ revived: true, hits: [hitWith()] })
    const penalty = (score: number) =>
      score - Math.round(score * ITEM_RULES.pick.boughtScorePenalty)
    expect(bossCoinGains(revived, { ...bossTerms, scoreBoost: boost }).score).toBe(
      penalty(10_000 * boost),
    )
    expect(bossRecordScore(revived)).toBe(penalty(10_000))
    // Tombé en butin, le médiator ne coûte rien.
    const looted = fight({ revived: true, hits: [hitWith('pick')] })
    expect(bossRecordScore(looted)).toBe(10_000)
  })

  it('le héros choisi gagne l’XP du combat, perdu compris, sans les lampes', () => {
    const boost = ITEM_RULES.lamps.scoreMultiplier
    const hero = 'aura-crusher'
    const lost = fight({ phase: 'lost', life: 0, revived: true, hits: [hitWith()] })
    for (const state of [fight(), lost]) {
      const { score } = bossCoinGains(state, bossTerms)
      expect(bossXpGains(state, { scoreBoost: 1, hero })).toEqual({ hero, score })
      const lit = { hero, score, withoutLamps: true }
      expect(bossXpGains(state, { scoreBoost: boost, hero })).toEqual(lit)
      // Tombées en butin, elles sont déjà dans le score du combat.
      const looted = {
        ...state,
        score: state.score * boost,
        lampPoints: state.score * (boost - 1),
      }
      expect(bossXpGains(looted, { scoreBoost: 1, hero })).toEqual(lit)
    }
  })

  it('un challenge verse toutes ses pièces, le boss d’un monde sa part', () => {
    const world = WORLDS[0]
    expect(bossCoinGains(fight(), { ...bossTerms, world }).share).toBe(coinShareOf(world))
    expect(bossCoinGains(fight(), { ...bossTerms, world, challenge: true }).share).toBe(1)
  })

  it('seule une victoire compte ses étoiles', () => {
    expect(bossWinStars(fight(), BOSS_RULES)).toBe(rateBossFight(fight(), BOSS_RULES).stars)
    expect(bossWinStars(fight({ phase: 'lost', life: 0 }), BOSS_RULES)).toBeNull()
  })

  it('le héros rallié est celui du monde, ou celui que porte le challenge', () => {
    expect(heroTierOf(undefined, undefined)).toBe(WORLD.tier)
    expect(heroTierOf(undefined, WORLDS[0])).toBe(WORLDS[0].tier)
    const carrier = CHALLENGES.find((challenge) => challenge.heroTier !== undefined)!
    expect(challengeOfHero(carrier.heroTier!)).toBe(carrier)
    expect(heroTierOf(carrier, WORLDS[0])).toBe(carrier.heroTier)
    const plain = CHALLENGES.find((challenge) => challenge.heroTier === undefined)
    expect(heroTierOf(plain, WORLDS[0])).toBeNull()
  })

  it('le butin est remporté une fois le boss du palier, ou le challenge, vaincu', () => {
    const challenge = CHALLENGES[0].id
    const target = { challenge: null, tier: WORLD.tier }
    expect(bossLooted(target, EMPTY_PROGRESS, {})).toBe(false)
    expect(bossLooted(target, rememberBossWin(WORLD.tier, 1), {})).toBe(true)
    expect(bossLooted({ challenge, tier: WORLD.tier }, readProgress(), {})).toBe(false)
    expect(
      bossLooted({ challenge, tier: WORLD.tier }, EMPTY_PROGRESS, {
        [challenge]: { stars: 1, score: 0, combo: 0 },
      }),
    ).toBe(true)
  })

  it('une victoire inscrit le record du challenge et rallie son héros', () => {
    const carrier = CHALLENGES.find((challenge) => challenge.heroTier !== undefined)!
    recordBossVictory({
      challenge: carrier.id,
      heroTier: carrier.heroTier ?? null,
      stars: 2,
      score: 12_345,
      combo: 17,
    })
    expect(readChallengeRecords()[carrier.id]).toEqual({ stars: 2, score: 12_345, combo: 17 })
    expect(bossBeaten(readProgress(), carrier.heroTier!)).toBe(true)
  })

  it('le boss d’un monde vaincu rallie son héros ; sans étoile, rien ne s’inscrit', () => {
    recordBossVictory({ challenge: null, heroTier: WORLD.tier, stars: 0, score: 0, combo: 0 })
    expect(bossBeaten(readProgress(), WORLD.tier)).toBe(false)
    recordBossVictory({ challenge: null, heroTier: WORLD.tier, stars: 3, score: 0, combo: 0 })
    expect(bossBeaten(readProgress(), WORLD.tier)).toBe(true)
    expect(readChallengeRecords()).toEqual({})
    // Un challenge vaincu sans héros garde son record seul.
    rememberChallengeWin(CHALLENGES[0].id, { stars: 1, score: 1, combo: 1 })
    expect(readChallengeRecords()[CHALLENGES[0].id]?.stars).toBe(1)
  })
})
