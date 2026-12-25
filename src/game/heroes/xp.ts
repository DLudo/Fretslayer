import { useEffect } from 'react'

import { createStoredState, useStoredState } from '@/lib/stored-state'
import { isHeroId, type HeroId } from './catalog'
import { heroProgress, MAX_HERO_XP, xpForScore } from './levels'

/** Ce que rapporte une partie : son score de fin, sans les lampes, au héros qui la joue. */
export interface XpGains {
  /** `none` : sans héros, personne ne gagne d'XP. */
  hero: HeroId
  score: number
  /** Les lampes gonflaient le score affiché : `score` est celui d'avant elles, et le calcul le dit. */
  withoutLamps?: true
}

/** XP versée pour une partie : de quoi en montrer le calcul sans la reverser. */
export interface XpReceipt {
  /** Identifiant de la partie (voir `gameCoinKey`). */
  key: string
  hero: HeroId
  /** Score de fin sans les lampes, et l'XP qu'il vaut (voir `xpForScore`). */
  score: number
  withoutLamps?: true
  earned: number
  /** XP cumulée du héros avant et après, plafonnée au dernier niveau. */
  before: number
  after: number
}

export interface HeroXp {
  /** XP cumulée de chaque héros : chacun la sienne ; absent, il n'en a pas encore. */
  xp: Readonly<Partial<Record<HeroId, number>>>
  /** Derniers versements, du plus ancien au plus récent (`RECEIPTS_KEPT` au plus). */
  receipts: readonly XpReceipt[]
}

const STORAGE_KEY = 'fretslayer.hero-xp.v1'
/** Versements retenus : une partie déjà comptée ne l'est jamais deux fois. */
const RECEIPTS_KEPT = 20
const EMPTY: HeroXp = { xp: {}, receipts: [] }

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

function isReceipt(value: unknown): value is XpReceipt {
  if (typeof value !== 'object' || value === null) return false
  const { key, hero, score, earned, before, after } = value as Partial<Record<string, unknown>>
  return typeof key === 'string' && isHeroId(hero) && [score, earned, before, after].every(isAmount)
}

/** Réserves relues du stockage : héros inconnus et quantités invalides écartés. */
function parse(raw: string | null): HeroXp {
  if (!raw) return EMPTY
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof HeroXp, unknown>> | null
    const xp: Partial<Record<HeroId, number>> = {}
    if (typeof data?.xp === 'object' && data.xp !== null) {
      for (const [id, amount] of Object.entries(data.xp)) {
        if (isHeroId(id) && id !== 'none' && isAmount(amount)) {
          xp[id] = Math.min(MAX_HERO_XP, Math.floor(amount))
        }
      }
    }
    return { xp, receipts: Array.isArray(data?.receipts) ? data.receipts.filter(isReceipt) : [] }
  } catch {
    return EMPTY
  }
}

const store = createStoredState(STORAGE_KEY, parse, EMPTY)

/** XP cumulée d'un héros (0 s'il n'a encore rien joué). */
export const heroXpOf = (state: HeroXp, hero: HeroId): number => state.xp[hero] ?? 0

/** Niveau actuel d'un héros, relu au départ d'une partie. */
export const readHeroLevel = (hero: HeroId): number =>
  heroProgress(heroXpOf(store.read(), hero)).level

/** Verse au héros l'XP d'une partie, dans sa seule réserve. */
export function recordHeroXp(
  state: HeroXp,
  key: string,
  { hero, score, withoutLamps }: XpGains,
): HeroXp {
  if (hero === 'none' || state.receipts.some((receipt) => receipt.key === key)) return state
  const earned = xpForScore(score)
  const before = heroXpOf(state, hero)
  const after = Math.min(MAX_HERO_XP, before + earned)
  const receipt: XpReceipt = {
    key,
    hero,
    score,
    ...(withoutLamps ? { withoutLamps } : {}),
    earned,
    before,
    after,
  }
  return {
    xp: { ...state.xp, [hero]: after },
    receipts: [...state.receipts, receipt].slice(-RECEIPTS_KEPT),
  }
}

/**
 * Verse l'XP d'une partie et la conserve, une seule fois par partie : un second
 * appel avec la même `key` (double rendu, écran de fin rouvert) ne change rien.
 */
export function creditHeroXp(key: string, gains: XpGains): HeroXp {
  return store.update((state) => {
    const next = recordHeroXp(state, key, gains)
    return next === state ? null : next
  })
}

/** Remet toutes les réserves à zéro (tests, réglages). */
export function resetHeroXp() {
  store.reset()
}

/** Réserves d'XP, mises à jour à chaque versement (y compris depuis un autre onglet). */
export function useHeroXp(): HeroXp {
  return useStoredState(store)
}

/**
 * Verse au héros l'XP de la partie finie et rend le reçu de ce versement.
 * `key` identifie la partie : `null` tant qu'elle n'est pas finie, ou si elle
 * ne rapporte rien (Custom practice). `null` aussi sans héros.
 */
export function useHeroXpReward(
  key: string | null,
  { hero, score, withoutLamps }: XpGains,
): XpReceipt | null {
  const { receipts } = useHeroXp()
  useEffect(() => {
    if (key !== null) creditHeroXp(key, { hero, score, withoutLamps })
  }, [key, hero, score, withoutLamps])
  return key === null ? null : (receipts.find((receipt) => receipt.key === key) ?? null)
}

/** Niveau atteint grâce à cette partie ; `null` si le héros n'en a passé aucun. */
export function levelReached({ before, after }: Pick<XpReceipt, 'before' | 'after'>): {
  from: number
  to: number
} | null {
  const from = heroProgress(before).level
  const to = heroProgress(after).level
  return to > from ? { from, to } : null
}
