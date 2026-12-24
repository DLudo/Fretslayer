import { HERO_RULES } from '@/game/config'
import type { Perks } from '@/game/engine/types'
import { maxAverageReactionMs, type LevelConfig } from '@/game/levels/levels'
import { boardPositions, partitionPositions, summarize, type FretboardStats } from '@/game/stats'
import type { HeroId } from './catalog'

/**
 * Ce que le héros apporte à une partie classique, figé à son départ : son
 * identité et son niveau (le moteur en tire ses règles, voir `heroRulesAt`),
 * ses cases fragiles (dans le périmètre de la partie, cases jamais jouées
 * comprises) et son anneau.
 */
export function heroPerksFor(
  hero: HeroId,
  level: LevelConfig,
  stats: FretboardStats,
  random: () => number = Math.random,
  heroLevel = 1,
): Pick<Perks, 'hero' | 'heroLevel' | 'heroFocus' | 'ringMs'> {
  const board = boardPositions([level])
  switch (hero) {
    case 'hope-smasher':
      return {
        hero,
        heroLevel,
        heroFocus: partitionPositions(stats, board, HERO_RULES.hopeSmasher.notes, random),
        ringMs: null,
      }
    case 'nightmares-bearer':
      return {
        hero,
        heroLevel,
        heroFocus: partitionPositions(stats, board, HERO_RULES.nightmaresBearer.notes, random),
        ringMs: null,
      }
    case 'malignant-monstrosity':
      return { hero, heroLevel, heroFocus: [], ringMs: HERO_RULES.malignantMonstrosity.ringMs }
    case 'mentor-of-satan': {
      const rules = HERO_RULES.mentorOfSatan
      // Temps moyen du joueur sur les dernières parties ; à défaut, l'allure visée du niveau.
      const average = summarize(stats, board).averageMs ?? maxAverageReactionMs(level)
      return {
        hero,
        heroLevel,
        heroFocus: partitionPositions(stats, board, rules.notes, random),
        ringMs: Math.max(rules.minRingMs, Math.round(average * rules.ringShare)),
      }
    }
    default:
      return { hero, heroLevel, heroFocus: [], ringMs: null }
  }
}
