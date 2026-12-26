import type { Inventory } from '@/game/coins/wallet'
import { ITEM_RULES } from '@/game/config'
import type { FretPosition, LootStock } from '@/game/engine/types'
import { CONSUMABLES, type ConsumableId } from './catalog'
import { isArmed } from './inventory'
import { revealMsFor } from './perks'

/**
 * Kit des consommables : ce que chacun change aux pouvoirs d'une partie, dit
 * une seule fois pour les deux moteurs (partie classique, combat contre le
 * boss). Ce qui se dépense au départ, ce qui peut tomber en butin, et ce que
 * le butin remporté applique se lisent ici ; chaque moteur ne garde que sa
 * mécanique propre (le moment où les cordes neuves se déclenchent, la façon
 * dont le médiator relève le joueur, ce que pardonne la pédale d'écho).
 */

/** Pouvoirs que les consommables changent, communs aux deux moteurs. */
export interface ItemPerks {
  /** Lampes tombées en butin : les réussites suivantes rapportent d'autant plus (1 sans elles). */
  scoreFactor: number
  /** Partition : cases d'où tirer les notes (vide sans elle). */
  partition: readonly FretPosition[]
  /** Médiator neuf : le joueur se relève une fois. */
  revive: boolean
  /** Cordes neuves armées : durée (ms) des noms de notes ; 0 sans elles. */
  revealMs: number
  /** Pédale d'écho : un échec isolé ne rompt pas le combo. */
  echo: boolean
  /** Butin : ce qu'apporteraient partition et cordes neuves, si elles tombent. */
  loot: { readonly partition: readonly FretPosition[]; readonly revealMs: number }
}

/**
 * Chance que multiplie la bière : celle d'une triade en partie classique,
 * celle d'une note bonus contre le boss. C'est la seule différence de nom
 * entre les pouvoirs des deux moteurs.
 */
export type ChanceKey = 'triadChance' | 'bonusChance'

/** Pouvoirs d'un moteur, vus du kit : ceux des consommables, plus sa chance. */
export type KitPerks<K extends ChanceKey> = ItemPerks & Record<K, number>

/** Effet d'un consommable remporté en butin. */
interface LootEffect<K extends ChanceKey> {
  /** Remporté, changerait-il encore quelque chose ? (`revived` : le médiator a déjà servi.) */
  useful: (perks: KitPerks<K>, revived: boolean) => boolean
  /** Ce qu'il change, sur-le-champ et pour le reste de la partie. */
  applied: (perks: KitPerks<K>) => Partial<ItemPerks> | Partial<Record<K, number>>
}

/** Ce que les consommables dépensés au départ apportent aux pouvoirs du moteur. */
export type ArmedPerks<K extends ChanceKey> = Pick<ItemPerks, 'revive' | 'echo' | 'revealMs'> &
  Record<K, number>

/** Le kit d'un moteur : départ, butin possible et butin remporté. */
export interface ItemKit<K extends ChanceKey> {
  /**
   * Pouvoirs que donnent, au départ, le médiator neuf activé (il veille sans se
   * consumer), les cordes neuves (prolongées par le double humbucker), la bière
   * et la pédale d'écho dépensées.
   */
  armed: (inventory: Inventory, used: readonly ConsumableId[]) => ArmedPerks<K>
  /**
   * Butin possible, fixé au départ : sa réserve (tout consommable qui n'agit
   * pas déjà sur la partie, ni le médiator s'il en veille déjà un), les cases
   * de la partition s'il en tombe une (`partition`) et la durée des noms de
   * notes des cordes neuves (prolongée par le double humbucker).
   */
  loot: (
    inventory: Inventory,
    used: readonly ConsumableId[],
    partition: readonly FretPosition[],
  ) => LootStock
  /**
   * Consommables de `pool` qui changeraient encore quelque chose s'ils
   * tombaient : ceux dont l'effet n'agit pas déjà.
   */
  candidates: (
    perks: KitPerks<K>,
    pool: readonly ConsumableId[],
    revived?: boolean,
  ) => ConsumableId[]
  /** Applique un consommable remporté, sur-le-champ et pour le reste de la partie. */
  apply: <P extends KitPerks<K>>(perks: P, id: ConsumableId) => P
}

/** Lampes en surchauffe dépensées : elles multiplient le score affiché et ses pièces, pas les étoiles. */
export const scoreBoostOf = (used: readonly ConsumableId[]): number =>
  used.includes('lamps') ? ITEM_RULES.lamps.scoreMultiplier : 1

/**
 * Part de `points` due aux lampes tombées en butin (`scoreFactor`), 0 sans
 * elles : les moteurs la tiennent à part (`lampPoints`), car l'XP du héros se
 * compte sans les lampes.
 */
export const lampPointsOf = (points: number, scoreFactor: number): number =>
  points - Math.round(points / scoreFactor)

/** Bière dépensée : chance d'une triade (partie classique) ou d'une note bonus (boss) multipliée. */
const chanceOf = (used: readonly ConsumableId[]): number =>
  used.includes('beer') ? ITEM_RULES.beer.triadChanceMultiplier : 1

/**
 * Kit des consommables pour un moteur, d'après le nom qu'il donne à la chance
 * que multiplie la bière. Chaque consommable y a sa ligne : en ajouter un sans
 * dire ce qu'il fait en butin ne compile pas.
 */
export function itemKit<K extends ChanceKey>(chance: K): ItemKit<K> {
  const effects: Record<ConsumableId, LootEffect<K>> = {
    lamps: {
      useful: (perks) => perks.scoreFactor === 1,
      applied: () => ({ scoreFactor: ITEM_RULES.lamps.scoreMultiplier }),
    },
    partition: {
      useful: (perks) => perks.partition.length === 0 && perks.loot.partition.length > 0,
      applied: (perks) => ({ partition: perks.loot.partition }),
    },
    pick: {
      useful: (perks, revived) => !perks.revive && !revived,
      applied: () => ({ revive: true }),
    },
    strings: {
      // Une fois armées, elles ne retombent plus : elles n'agissent qu'une fois par partie.
      useful: (perks) => perks.loot.revealMs > 0 && perks.revealMs === 0,
      applied: (perks) => ({ revealMs: perks.loot.revealMs }),
    },
    beer: {
      useful: (perks) => perks[chance] === 1,
      applied: () =>
        ({ [chance]: ITEM_RULES.beer.triadChanceMultiplier }) as Partial<Record<K, number>>,
    },
    echo: {
      useful: (perks) => !perks.echo,
      applied: () => ({ echo: true }),
    },
  }
  return {
    armed: (inventory, used) =>
      ({
        revive: isArmed(inventory, 'pick'),
        echo: used.includes('echo'),
        revealMs: revealMsFor(inventory, used.includes('strings')),
        [chance]: chanceOf(used),
      }) as ArmedPerks<K>,
    loot: (inventory, used, partition) => ({
      pool: CONSUMABLES.map((item) => item.id).filter(
        (id) => !used.includes(id) && !(id === 'pick' && isArmed(inventory, 'pick')),
      ),
      partition,
      revealMs: revealMsFor(inventory, true),
    }),
    candidates: (perks, pool, revived = false) =>
      pool.filter((id) => effects[id].useful(perks, revived)),
    apply: (perks, id) => ({ ...perks, ...effects[id].applied(perks) }),
  }
}

/** Kit de la partie classique : la bière y multiplie la chance d'une triade. */
export const CLASSIC_ITEMS = itemKit('triadChance')

/** Kit du combat contre le boss : la bière y multiplie la chance d'une note bonus. */
export const BOSS_ITEMS = itemKit('bonusChance')
