import { rateBossFight, type BossState } from '@/game/boss'
import type { CoinGains } from '@/game/coins/reward'
import { GUARDIAN_RULES } from '@/game/config'
import { rateGame } from '@/game/engine/rating'
import type { GameState } from '@/game/engine/types'
import type { HeroId, XpGains } from '@/game/heroes'
import { endScore } from '@/game/items'
import { coinShareOf, WORLD, worldOfLevel, type World } from '@/game/levels/levels'
import { bossBeaten, rememberBossWin, type Progress } from '@/game/progress'
import {
  challengeBeaten,
  rememberChallengeWin,
  type Challenge,
  type ChallengeId,
  type ChallengeRecords,
} from '@/game/challenges'
import type { GuardianLoot } from './loadout'

/** Réglages de notation d'un combat (ceux du boss du monde, ou du challenge). */
type BossRatingRules = Parameters<typeof rateBossFight>[1]

/** Ce que le solde d'une partie classique doit savoir de son départ. */
export interface ClassicTerms {
  /** Facteur des lampes, fixé au départ (voir `ClassicLoadout`). */
  scoreBoost: number
  /** Butin du gardien, fixé au départ (voir `ClassicLoadout`). */
  guardianLoot: GuardianLoot
  /** Partie hors du monde (arcade, Custom practice) : ni progression, ni part réduite. */
  offWorld: boolean
}

/**
 * Gains d'une partie classique, avant leur conversion en pièces (`coinReward`) :
 * son score de fin (lampes comprises, pénalité du médiator neuf acheté déduite),
 * les étoiles d'une victoire, la prime d'un gardien vaincu pour la première
 * fois ou son butin déjà remporté, le multiplicateur du répit, et la part du
 * monde (l'initiation n'en verse que la moitié ; hors du monde, tout).
 */
export function classicCoinGains(
  state: GameState,
  { scoreBoost, guardianLoot, offWorld }: ClassicTerms,
): CoinGains {
  const won = state.phase === 'won'
  return {
    score: endScore(state, state.results, scoreBoost).total,
    stars: won ? rateGame(state).stars : 0,
    guardian: won && guardianLoot === 'first' ? GUARDIAN_RULES.bonusCoins : 0,
    claimed: won && guardianLoot === 'claimed',
    multiplier: state.level.modifiers?.coinMultiplier ?? 1,
    share: offWorld ? 1 : coinShareOf(worldOfLevel(state.levelIndex)),
  }
}

/**
 * Score dont se tire l'XP du héros : celui de fin, pénalité du médiator neuf
 * acheté déduite, mais sans les lampes, qu'elles viennent de la réserve
 * (`scoreBoost`) ou du butin (`lampPoints`). Elles ne paient que des pièces.
 */
function xpScore(
  state: Pick<GameState, 'score' | 'lampPoints' | 'revived'>,
  outcomes: Parameters<typeof endScore>[1],
  scoreBoost: number,
): Pick<XpGains, 'score' | 'withoutLamps'> {
  const { score, lampPoints, revived } = state
  const { total } = endScore({ score: score - lampPoints, revived }, outcomes)
  const lit = total !== endScore(state, outcomes, scoreBoost).total
  return { score: total, ...(lit ? { withoutLamps: true as const } : {}) }
}

/**
 * XP d'une partie classique, victoire ou non : son score de fin, sans les
 * lampes (voir `xpScore`), au héros qui l'a jouée.
 */
export function classicXpGains(
  state: GameState,
  { scoreBoost }: Pick<ClassicTerms, 'scoreBoost'>,
): XpGains {
  return { hero: state.perks.hero, ...xpScore(state, state.results, scoreBoost) }
}

/**
 * Étoiles qu'une partie gagnée inscrit dans la progression du monde ; `null`
 * pour une défaite ou une partie hors du monde, qui n'en retient aucune.
 */
export function classicWinStars(state: GameState, offWorld: boolean): number | null {
  return state.phase === 'won' && !offWorld ? rateGame(state).stars : null
}

/** Ce que le solde d'un combat doit savoir de son départ. */
export interface BossTerms {
  /** Facteur des lampes, fixé au départ (voir `BossFightLoadout`). */
  scoreBoost: number
  /** Réglages de notation du combat. */
  rules: BossRatingRules
  /** Combat d'un challenge, hors campagne : il verse toutes ses pièces. */
  challenge: boolean
  /** Monde du boss de campagne (palier 4 par défaut). */
  world?: World
  /** Le boss était-il encore invaincu au départ du combat ? */
  firstWin: boolean
}

/**
 * Gains d'un combat, avant leur conversion en pièces : son score de fin, ses
 * étoiles, la part du monde (un challenge verse tout) et, sur la victoire
 * contre un boss déjà vaincu, son butin déjà remporté.
 */
export function bossCoinGains(
  state: BossState,
  { scoreBoost, rules, challenge, world, firstWin }: BossTerms,
): CoinGains {
  return {
    score: endScore(state, state.hits, scoreBoost).total,
    stars: rateBossFight(state, rules).stars,
    share: challenge ? 1 : coinShareOf(world ?? WORLD),
    claimed: state.phase === 'won' && !firstWin,
  }
}

/** XP d'un combat, gagné ou perdu : son score de fin, sans les lampes, au héros choisi à son départ. */
export function bossXpGains(
  state: BossState,
  { scoreBoost, hero }: Pick<BossTerms, 'scoreBoost'> & { hero: HeroId },
): XpGains {
  return { hero, ...xpScore(state, state.hits, scoreBoost) }
}

/** Étoiles d'un combat gagné ; `null` sans victoire. */
export function bossWinStars(state: BossState, rules: BossRatingRules): number | null {
  return state.phase === 'won' ? rateBossFight(state, rules).stars : null
}

/**
 * Score qu'un challenge retient comme record : celui du combat, sans les
 * lampes, mais amputé de la pénalité d'un médiator neuf acheté qui a relevé
 * le joueur.
 */
export function bossRecordScore(state: BossState): number {
  return endScore(state, state.hits).total
}

/**
 * Palier du héros que rallie la victoire : celui du monde, ou celui que porte
 * le challenge ; `null` pour un challenge sans héros.
 */
export function heroTierOf(
  challenge: Challenge | undefined,
  world: World | undefined,
): number | null {
  return challenge ? (challenge.heroTier ?? null) : (world ?? WORLD).tier
}

/**
 * Butin du combat déjà remporté : le challenge, ou le boss de ce palier, a
 * déjà été vaincu.
 */
export function bossLooted(
  target: { challenge: ChallengeId | null; tier: number },
  progress: Progress,
  records: ChallengeRecords,
): boolean {
  return target.challenge !== null
    ? challengeBeaten(records, target.challenge)
    : bossBeaten(progress, target.tier)
}

/**
 * Inscrit une victoire sur le boss : le record d'un challenge (étoiles, score,
 * meilleure série) et, s'il porte un héros, le palier qui le rallie, comme
 * après le boss de campagne (la meilleure note reste). Sans étoile, rien.
 */
export function recordBossVictory({
  challenge,
  heroTier,
  stars,
  score,
  combo,
}: {
  challenge: ChallengeId | null
  heroTier: number | null
  stars: number
  score: number
  combo: number
}): void {
  if (stars <= 0) return
  if (challenge !== null) rememberChallengeWin(challenge, { stars, score, combo })
  if (heroTier !== null) rememberBossWin(heroTier, stars)
}
