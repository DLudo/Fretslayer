import { useEffect, useRef } from 'react'

import type { Inventory } from '@/game/coins'
import { selectedHero } from '@/game/heroes'
import { consumeArmed, spendArmed } from '@/game/items'
import type { LevelConfig } from '@/game/levels/levels'
import { readProgress } from '@/game/progress'
import { readStats } from '@/game/stats'
import {
  bossLoadout,
  classicLoadout,
  START_CONSUMABLES,
  type BossFightLoadout,
  type ClassicLoadout,
} from './loadout'

/**
 * Départ d'une partie classique : les consommables activés quittent la
 * réserve (sauf le médiator neuf), puis la partie se prépare d'après
 * l'inventaire, les statistiques et la progression du moment.
 */
export function startClassicGame(
  { inventory, level, gameIndex }: { inventory: Inventory; level: LevelConfig; gameIndex: number },
  random: () => number = Math.random,
): ClassicLoadout {
  const used = consumeArmed(START_CONSUMABLES)
  const progress = readProgress()
  return classicLoadout({
    inventory,
    used,
    stats: readStats(),
    level,
    gameIndex,
    progress,
    // Héros choisi dans l'inventaire (s'il est toujours débloqué).
    hero: selectedHero(progress),
    random,
  })
}

/**
 * Départ d'un combat contre le boss : les consommables activés quittent la
 * réserve (sauf le médiator neuf), puis le combat se prépare sur le terrain
 * du boss.
 */
export function startBossFight(
  { inventory, level }: { inventory: Inventory; level: LevelConfig },
  random: () => number = Math.random,
): BossFightLoadout {
  const used = consumeArmed(START_CONSUMABLES)
  return bossLoadout({ inventory, used, stats: readStats(), level, random })
}

/**
 * Médiator neuf : quand il relève le joueur, un exemplaire quitte la réserve,
 * une seule fois par partie ou par combat (`gameKey`, `null` avant le départ),
 * même si l'effet est rejoué.
 */
export function useSpendPickOnRevive(revived: boolean, gameKey: string | number | null): void {
  const spentFor = useRef<string | number | null>(null)
  useEffect(() => {
    if (!revived || gameKey === null || spentFor.current === gameKey) return
    spentFor.current = gameKey
    spendArmed('pick')
  }, [revived, gameKey])
}
