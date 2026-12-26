import { NO_BOSS_PERKS, type BossLoadout } from '@/game/boss'
import type { Inventory } from '@/game/coins'
import { ITEM_RULES } from '@/game/config'
import { NO_LOOT, type Perks } from '@/game/engine/types'
import { heroPerksFor, type HeroId } from '@/game/heroes'
import { CONSUMABLES, lootBonusFor, perksFor, type ConsumableId } from '@/game/items'
import { BOSS_ITEMS, CLASSIC_ITEMS, scoreBoostOf } from '@/game/items/effects'
import type { LevelConfig } from '@/game/levels/levels'
import { guardianBeaten, type Progress } from '@/game/progress'
import { boardPositions, partitionPositions, type FretboardStats } from '@/game/stats'

/**
 * Consommables dépensés au départ d'une partie ou d'un combat, s'ils sont
 * activés : tous, sauf le médiator neuf, qui veille sans se consumer et ne
 * part que s'il relève le joueur (voir `useSpendPickOnRevive`).
 */
export const START_CONSUMABLES: readonly ConsumableId[] = CONSUMABLES.map((item) => item.id).filter(
  (id) => id !== 'pick',
)

/** Ce que toute préparation demande : l'inventaire, les consommables dépensés, les statistiques. */
interface LoadoutInput {
  inventory: Inventory
  /** Consommables dépensés au départ (parmi `START_CONSUMABLES`). */
  used: readonly ConsumableId[]
  /** Statistiques du joueur : elles désignent ses cases les plus fragiles. */
  stats: FretboardStats
  /** Hasard injectable (tests) ; `Math.random` par défaut. */
  random?: () => number
}

/**
 * Gardien joué : sa première victoire paie une prime (`first`) ; déjà vaincu,
 * son butin est remporté (`claimed`). `null` hors des gardiens.
 */
export type GuardianLoot = 'first' | 'claimed' | null

/** Préparation d'une partie classique (niveau du monde, arcade, Custom practice). */
export interface ClassicLoadout {
  /** Pouvoirs passés au moteur au départ de la partie. */
  perks: Perks
  /** Facteur des lampes sur le score affiché et ses pièces (1 sans elles). */
  scoreBoost: number
  /** Butin du gardien, fixé au départ : la victoire qui le fait tomber garde sa prime. */
  guardianLoot: GuardianLoot
}

/**
 * Prépare une partie classique : améliorations, héros, consommables dépensés,
 * ressort du niveau (points faibles, angles morts, répit) et butin possible.
 * Sans consommables (Custom practice), ni la réserve (médiator compris) ni le
 * butin n'agissent.
 */
export function classicLoadout({
  inventory: owned,
  consumables = true,
  used: spent,
  stats,
  level,
  gameIndex,
  progress,
  hero,
  heroLevel = 1,
  random = Math.random,
}: LoadoutInput & {
  level: LevelConfig
  /** Rang de la partie dans son niveau. */
  gameIndex: number
  progress: Progress
  /** Héros choisi dans l'inventaire (`selectedHero`). */
  hero: HeroId
  /** Niveau de ce héros, figé au départ (`readHeroLevel`). */
  heroLevel?: number
  /** `false` : aucun consommable, ni de la réserve ni en butin (Custom practice). */
  consumables?: boolean
}): ClassicLoadout {
  const inventory = consumables ? owned : { ...owned, consumables: {} }
  const used = consumables ? spent : []
  // Partition : les cases les plus fragiles du joueur, dans le périmètre du niveau.
  const board = boardPositions([level])
  const partition = used.includes('partition')
    ? partitionPositions(stats, board, ITEM_RULES.partition.notes, random)
    : []
  // Points faibles, angles morts : les notes tombent dans les cases les plus
  // fragiles du joueur (jamais jouées comprises), sans rien doubler.
  const focusRule = level.modifiers?.focus
  const focus = focusRule
    ? partitionPositions(
        stats,
        board,
        'share' in focusRule ? Math.round(board.length * focusRule.share) : focusRule.count,
        random,
      )
    : []
  const guardianLoot: GuardianLoot = level.guardian
    ? guardianBeaten(progress, level, gameIndex)
      ? 'claimed'
      : 'first'
    : null
  const upgrades = perksFor(inventory)
  return {
    scoreBoost: scoreBoostOf(used),
    guardianLoot,
    perks: {
      ...upgrades,
      ...heroPerksFor(hero, level, stats, random, heroLevel),
      // Médiator neuf (il veille sans se consumer), cordes neuves, bière, écho.
      ...CLASSIC_ITEMS.armed(inventory, used),
      // Répit : le combo dure plus longtemps, en plus des amplis.
      comboBonusMs: upgrades.comboBonusMs + (level.modifiers?.comboBonusMs ?? 0),
      partition,
      focus,
      // Butin : tout consommable qui n'agit pas déjà sur la partie peut tomber,
      // et s'applique aussitôt remporté (sans passer par l'inventaire).
      loot: consumables
        ? CLASSIC_ITEMS.loot(
            inventory,
            used,
            partitionPositions(stats, board, ITEM_RULES.partition.notes, random),
          )
        : NO_LOOT,
    },
  }
}

/** Préparation d'un combat contre le boss (campagne ou challenge). */
export interface BossFightLoadout {
  /** Ce que reçoit le moteur du boss au départ du combat. */
  loadout: BossLoadout
  /** Facteur des lampes sur le score affiché et ses pièces (1 sans elles). */
  scoreBoost: number
  /**
   * Héros choisi au départ du combat : il n'y joue pas de son pouvoir, mais il
   * en gagne l'XP (voir `bossXpGains`).
   */
  hero: HeroId
}

/** Prépare un combat contre le boss : consommables dépensés, butin possible et sa part en plus (DI Box). */
export function bossLoadout({
  inventory,
  used,
  stats,
  level,
  hero = 'none',
  random = Math.random,
}: LoadoutInput & {
  /** Terrain du boss : ses cordes et ses cases. */
  level: LevelConfig
  /** Héros choisi dans l'inventaire (`selectedHero`). */
  hero?: HeroId
}): BossFightLoadout {
  // Partoche : les cases les plus fragiles du joueur, sur tout le manche du boss.
  const board = boardPositions([level])
  const positions = used.includes('partition')
    ? partitionPositions(stats, board, ITEM_RULES.partition.notes, random)
    : undefined
  // Médiator neuf (il veille sans se consumer), cordes neuves, écho ; la
  // bière, elle, agit sur la partition, à sa création.
  const { bonusChance, ...armed } = BOSS_ITEMS.armed(inventory, used)
  return {
    scoreBoost: scoreBoostOf(used),
    hero,
    loadout: {
      perks: { ...NO_BOSS_PERKS, ...armed },
      positions,
      bonusChance,
      // Butin : comme en partie classique, tout consommable qui n'agit pas déjà
      // sur le combat peut tomber, et s'applique aussitôt remporté.
      loot: BOSS_ITEMS.loot(
        inventory,
        used,
        partitionPositions(stats, board, ITEM_RULES.partition.notes, random),
      ),
      // DI Box : ce butin tombe plus souvent.
      lootBonus: lootBonusFor(inventory),
    },
  }
}
