import { NO_BOSS_PERKS, type BossLoadout } from '@/game/boss'
import type { Inventory } from '@/game/coins'
import { ITEM_RULES } from '@/game/config'
import type { Perks } from '@/game/engine/types'
import { heroPerksFor, type HeroId } from '@/game/heroes'
import { CONSUMABLES, isArmed, perksFor, revealMsFor, type ConsumableId } from '@/game/items'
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

/**
 * Butin possible : tout consommable qui n'agit pas déjà sur la partie, ni le
 * médiator s'il en veille déjà un.
 */
function lootPool(inventory: Inventory, used: readonly ConsumableId[]): ConsumableId[] {
  return CONSUMABLES.map((item) => item.id).filter(
    (id) => !used.includes(id) && !(id === 'pick' && isArmed(inventory, 'pick')),
  )
}

/** Lampes en surchauffe : elles multiplient le score affiché et ses pièces, pas les étoiles. */
const scoreBoostOf = (used: readonly ConsumableId[]) =>
  used.includes('lamps') ? ITEM_RULES.lamps.scoreMultiplier : 1

/** Bière : chance d'une triade (partie classique) ou d'une note bonus (boss) multipliée. */
const chanceOf = (used: readonly ConsumableId[]) =>
  used.includes('beer') ? ITEM_RULES.beer.triadChanceMultiplier : 1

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
 */
export function classicLoadout({
  inventory,
  used,
  stats,
  level,
  gameIndex,
  progress,
  hero,
  random = Math.random,
}: LoadoutInput & {
  level: LevelConfig
  /** Rang de la partie dans son niveau. */
  gameIndex: number
  progress: Progress
  /** Héros choisi dans l'inventaire (`selectedHero`). */
  hero: HeroId
}): ClassicLoadout {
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
      ...heroPerksFor(hero, level, stats, random),
      // Médiator neuf : il veille sur la partie, et ne se consume que s'il sert.
      revive: isArmed(inventory, 'pick'),
      revealMs: revealMsFor(inventory, used.includes('strings')),
      triadChance: chanceOf(used),
      echo: used.includes('echo'),
      // Répit : le combo dure plus longtemps, en plus des amplis.
      comboBonusMs: upgrades.comboBonusMs + (level.modifiers?.comboBonusMs ?? 0),
      partition,
      focus,
      // Butin : tout consommable qui n'agit pas déjà sur la partie peut tomber,
      // et s'applique aussitôt remporté (sans passer par l'inventaire).
      loot: {
        pool: lootPool(inventory, used),
        partition: partitionPositions(stats, board, ITEM_RULES.partition.notes, random),
        revealMs: revealMsFor(inventory, true),
      },
    },
  }
}

/** Préparation d'un combat contre le boss (campagne ou challenge). */
export interface BossFightLoadout {
  /** Ce que reçoit le moteur du boss au départ du combat. */
  loadout: BossLoadout
  /** Facteur des lampes sur le score affiché et ses pièces (1 sans elles). */
  scoreBoost: number
}

/** Prépare un combat contre le boss : consommables dépensés et butin possible. */
export function bossLoadout({
  inventory,
  used,
  stats,
  level,
  random = Math.random,
}: LoadoutInput & {
  /** Terrain du boss : ses cordes et ses cases. */
  level: LevelConfig
}): BossFightLoadout {
  // Partoche : les cases les plus fragiles du joueur, sur tout le manche du boss.
  const board = boardPositions([level])
  const positions = used.includes('partition')
    ? partitionPositions(stats, board, ITEM_RULES.partition.notes, random)
    : undefined
  return {
    scoreBoost: scoreBoostOf(used),
    loadout: {
      perks: {
        ...NO_BOSS_PERKS,
        // Le médiator veille sans se consumer : il ne part que s'il sert.
        revive: isArmed(inventory, 'pick'),
        echo: used.includes('echo'),
        revealMs: revealMsFor(inventory, used.includes('strings')),
      },
      positions,
      bonusChance: chanceOf(used),
      // Butin : comme en partie classique, tout consommable qui n'agit pas déjà
      // sur le combat peut tomber, et s'applique aussitôt remporté.
      loot: {
        pool: lootPool(inventory, used),
        partition: partitionPositions(stats, board, ITEM_RULES.partition.notes, random),
        revealMs: revealMsFor(inventory, true),
      },
    },
  }
}
