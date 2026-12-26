import { LOOT_RULES } from '@/game/config'
import type { ConsumableId } from '@/game/items/catalog'
import { CLASSIC_ITEMS } from '@/game/items/effects'
import type { LevelConfig } from '@/game/levels/levels'
import { pick, type Random } from './challenge'
import type { GuessResult, Perks } from './types'

const TWO_MINUTES_MS = 120_000

/** Consommables déjà apparus sur cette partie (trouvés ou manqués). */
export function lootSpawned(results: readonly Pick<GuessResult, 'challenge'>[]): number {
  return results.reduce((count, result) => count + (result.challenge.loot ? 1 : 0), 0)
}

/**
 * Consommables apparus au plus sur une même partie : `LOOT_RULES.maxPerGame`,
 * relevé de la part de butin en plus (`bonus`, la DI Box).
 */
export const lootCap = (bonus = 0): number => Math.ceil(LOOT_RULES.maxPerGame * (1 + bonus))

/**
 * Plan du butin d'une partie : pour chaque consommable à croiser, le nombre de
 * notes trouvées à partir duquel il peut paraître (croissant). Leur nombre se
 * tire entre les bornes de `LOOT_RULES.perTwoMinutes`, ramenées à la durée de
 * la partie (au moins un, jamais plus de `maxPerGame`) ; leurs places se
 * répartissent au hasard, une par tranche égale de la partie.
 *
 * `bonus` (la DI Box) grossit ce nombre d'autant : à 0,2, trois consommables en
 * font 3,6, soit trois, et un quatrième six fois sur dix. La moyenne gagne donc
 * exactement cette part, quelle que soit la durée de la partie (tant que ses
 * notes suffisent à tout loger).
 */
export function planLoot(
  level: Pick<LevelConfig, 'durationMs' | 'targetCount'>,
  random: Random,
  bonus = 0,
): number[] {
  const scale = level.durationMs / TWO_MINUTES_MS
  const { min, max } = LOOT_RULES.perTwoMinutes
  const low = Math.max(1, Math.round(min * scale))
  const high = Math.max(low, Math.round(max * scale))
  // Une partie trop courte n'a pas de quoi loger tout le butin (la dernière note n'en porte pas).
  const room = Math.max(0, level.targetCount - 1)
  const base = Math.min(LOOT_RULES.maxPerGame, low + Math.floor(random() * (high - low + 1)))
  const count = Math.min(room, bonus > 0 ? Math.floor(base * (1 + bonus) + random()) : base)
  const slice = room / Math.max(1, count)
  return Array.from({ length: count }, (_, i) => Math.floor((i + random()) * slice))
}

/**
 * Consommables qui changeraient encore quelque chose s'ils tombaient : ceux de
 * la réserve du butin dont l'effet n'agit pas déjà sur la partie (voir le kit
 * des consommables, `CLASSIC_ITEMS`).
 */
export function lootCandidates(perks: Perks, revived: boolean): ConsumableId[] {
  return CLASSIC_ITEMS.candidates(perks, perks.loot.pool, revived)
}

/**
 * Butin de la prochaine note ordinaire : le consommable suivant du plan, s'il
 * est dû (assez de notes trouvées), tiré parmi ceux qui agiraient encore.
 * `bonus` : la part de butin en plus qui a servi à dresser le plan.
 */
export function rollLoot(
  plan: readonly number[],
  spawned: number,
  correctCount: number,
  candidates: readonly ConsumableId[],
  random: Random,
  bonus = 0,
): ConsumableId | null {
  if (spawned >= lootCap(bonus) || candidates.length === 0) return null
  const due = plan[spawned]
  if (due === undefined || correctCount < due) return null
  return pick(candidates, random)
}

/**
 * Applique un consommable remporté, sur-le-champ et pour le reste de la
 * partie (voir `CLASSIC_ITEMS`). Les cordes neuves s'arment : elles se
 * déclencheront au premier danger, aussitôt si la partie y est déjà (voir
 * `revealStrings`).
 */
export function applyLoot(perks: Perks, id: ConsumableId): Perks {
  return CLASSIC_ITEMS.apply(perks, id)
}
