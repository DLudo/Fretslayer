import { HERO_LEVEL_RULES, HERO_RULES } from '@/game/config'

/*
 * Niveaux des héros : du score à l'XP, de l'XP au niveau, du niveau au pouvoir.
 * Rien que des calculs ; la réserve de chaque héros est tenue dans `./xp`.
 */

type RuleSet = typeof HERO_RULES

/** Règles d'un héros à un niveau donné : celles de `HERO_RULES`, `perLevel` appliqué. */
export type HeroRules = {
  readonly [Hero in keyof RuleSet]: {
    readonly [Rule in Exclude<keyof RuleSet[Hero], 'perLevel'>]: number
  }
}

/** Niveau ramené dans les bornes : un entier de 1 à `maxLevel`. */
export function clampHeroLevel(level: number): number {
  if (!Number.isFinite(level)) return 1
  return Math.min(HERO_LEVEL_RULES.maxLevel, Math.max(1, Math.floor(level)))
}

function rulesAt(level: number): HeroRules {
  const steps = level - 1
  return Object.fromEntries(
    Object.entries(HERO_RULES).map(([hero, { perLevel, ...rules }]) => [
      hero,
      Object.fromEntries(
        Object.entries(rules).map(([rule, value]) => {
          const step = (perLevel as Partial<Record<string, number>>)[rule] ?? 0
          // Arrondi : 1,3 + 3 × 0,05 vaut 1,45, sans poussière de virgule flottante.
          return [rule, step === 0 ? value : Number((value + steps * step).toFixed(4))]
        }),
      ),
    ]),
  ) as unknown as HeroRules
}

/** Calculées une fois pour toutes : le moteur les lit à chaque note. */
const RULES_BY_LEVEL: readonly HeroRules[] = Array.from(
  { length: HERO_LEVEL_RULES.maxLevel },
  (_, i) => rulesAt(i + 1),
)

/** Pouvoirs des héros au niveau `level` (borné de 1 à `maxLevel`). */
export const heroRulesAt = (level: number): HeroRules => RULES_BY_LEVEL[clampHeroLevel(level) - 1]

/** XP que rapporte un score de fin de partie, arrondie au point inférieur. */
export function xpForScore(score: number): number {
  if (!Number.isFinite(score)) return 0
  return Math.floor(Math.max(0, score) / HERO_LEVEL_RULES.pointsPerXp)
}

/** XP cumulée qu'il faut pour atteindre un niveau (0 pour le premier). */
export function xpToReach(level: number): number {
  const target = clampHeroLevel(level)
  return (HERO_LEVEL_RULES.xpPerLevel * target * (target - 1)) / 2
}

/** Réserve pleine : le dernier niveau est atteint, l'XP s'arrête là. */
export const MAX_HERO_XP = xpToReach(HERO_LEVEL_RULES.maxLevel)

/** Où en est un héros, d'après son XP cumulée. */
export interface HeroProgress {
  level: number
  /** XP gagnée depuis le début du niveau, et XP que ce niveau demande (0 au dernier). */
  gained: number
  needed: number
  /** XP qui manque pour le niveau suivant (0 au dernier). */
  left: number
  /** Part du niveau accomplie, de 0 à 1 (1 au dernier). */
  share: number
  /** Dernier niveau atteint. */
  max: boolean
}

export function heroProgress(xp: number): HeroProgress {
  const total = Math.min(MAX_HERO_XP, Math.max(0, xp))
  let level = 1
  while (level < HERO_LEVEL_RULES.maxLevel && total >= xpToReach(level + 1)) level++
  if (level === HERO_LEVEL_RULES.maxLevel) {
    return { level, gained: 0, needed: 0, left: 0, share: 1, max: true }
  }
  const gained = total - xpToReach(level)
  const needed = xpToReach(level + 1) - xpToReach(level)
  return { level, gained, needed, left: needed - gained, share: gained / needed, max: false }
}
