import { updateWallet, type Inventory, type Wallet } from '@/game/coins/wallet'
import { itemInfo, type ConsumableId, type ItemId, type UpgradeId } from './catalog'

/** Issue d'un achat. */
export type PurchaseOutcome = 'bought' | 'insufficient' | 'owned' | 'locked'

/** Consommables de cet objet en réserve. */
export function ownedCount(inventory: Inventory, id: ConsumableId): number {
  return inventory.consumables[id] ?? 0
}

export function hasUpgrade(inventory: Inventory, id: UpgradeId): boolean {
  return inventory.upgrades.includes(id)
}

/**
 * Un consommable est activé dès l'achat, sans interrupteur : tant qu'il en
 * reste en réserve, la prochaine partie en profite.
 */
export function isArmed(inventory: Inventory, id: ConsumableId): boolean {
  return ownedCount(inventory, id) > 0
}

function withInventory(state: Wallet, inventory: Partial<Inventory>): Wallet {
  return { ...state, inventory: { ...state.inventory, ...inventory } }
}

/**
 * Achète un objet : son prix est débité et l'objet rangé d'un même geste. Un
 * consommable s'ajoute à la réserve, activé d'office ; une amélioration ne
 * s'achète qu'une fois.
 */
export function buyItem(id: ItemId): PurchaseOutcome {
  const item = itemInfo(id)
  let outcome: PurchaseOutcome = 'bought'
  updateWallet((state) => {
    const { inventory } = state
    if (item.kind === 'upgrade' && hasUpgrade(inventory, id as UpgradeId)) {
      outcome = 'owned'
      return null
    }
    // Une amélioration qui en prolonge une autre attend celle-ci.
    if (item.requires && !hasUpgrade(inventory, item.requires)) {
      outcome = 'locked'
      return null
    }
    if (state.balance < item.price) {
      outcome = 'insufficient'
      return null
    }
    const paid = { ...state, balance: state.balance - item.price }
    if (item.kind === 'upgrade') {
      return withInventory(paid, { upgrades: [...inventory.upgrades, id as UpgradeId] })
    }
    const consumable = id as ConsumableId
    return withInventory(paid, {
      consumables: {
        ...inventory.consumables,
        [consumable]: ownedCount(inventory, consumable) + 1,
      },
    })
  })
  return outcome
}

/**
 * Au départ d'une partie : consomme un exemplaire de chaque consommable de
 * `usable` encore en réserve (tous sont activés). Rend ceux qui ont servi.
 */
export function consumeArmed(usable: readonly ConsumableId[]): ConsumableId[] {
  const used: ConsumableId[] = []
  updateWallet((state) => {
    const { inventory } = state
    const spent = usable.filter((id) => isArmed(inventory, id))
    if (spent.length === 0) return null
    used.push(...spent)
    const consumables = { ...inventory.consumables }
    for (const id of spent) consumables[id] = ownedCount(inventory, id) - 1
    return withInventory(state, { consumables })
  })
  return used
}

/**
 * Consomme un exemplaire de ce consommable au moment où il sert (le médiator
 * neuf, quand il relève le joueur). Rend `false` si la réserve s'est vidée
 * entre-temps : rien n'est alors débité.
 */
export function spendArmed(id: ConsumableId): boolean {
  let spent = false
  updateWallet((state) => {
    const { inventory } = state
    if (!isArmed(inventory, id)) return null
    spent = true
    return withInventory(state, {
      consumables: { ...inventory.consumables, [id]: ownedCount(inventory, id) - 1 },
    })
  })
  return spent
}
