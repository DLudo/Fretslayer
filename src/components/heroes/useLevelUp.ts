import { useState } from 'react'

import { levelReached, type HeroId, type XpReceipt } from '@/game/heroes'

/** Niveau que le héros vient d'atteindre, à saluer d'une carte. */
export interface LevelUp {
  hero: HeroId
  from: number
  to: number
}

/**
 * Carte de félicitations d'un nouveau niveau, une seule fois par partie. Elle
 * paraît quand la jauge d'XP a fini de se remplir (`reveal`) ; un joueur pressé
 * qui choisit déjà sa suite (`guard`) la voit d'abord, puis repart où il
 * voulait en la refermant.
 */
export function useLevelUp(receipt: XpReceipt | null): {
  /** Niveau à montrer ; `null` : la carte est fermée. */
  shown: LevelUp | null
  reveal: () => void
  close: () => void
  guard: (action: () => void) => () => void
} {
  const [opened, setOpened] = useState<{ key: string; then: (() => void) | null } | null>(null)
  const [seen, setSeen] = useState<string | null>(null)
  const reached = receipt && levelReached(receipt)
  // Partie dont le nouveau niveau n'a pas encore été salué.
  const pending = receipt && reached && seen !== receipt.key ? receipt.key : null
  const open = pending !== null && opened?.key === pending

  return {
    shown: open && receipt && reached ? { hero: receipt.hero, ...reached } : null,
    reveal: () => {
      if (pending !== null && !open) setOpened({ key: pending, then: null })
    },
    close: () => {
      if (!open) return
      setSeen(pending)
      opened.then?.()
    },
    guard: (action) => () => {
      if (pending === null) action()
      else setOpened({ key: pending, then: action })
    },
  }
}
