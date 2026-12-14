import { BOSS_RULES } from '@/game/config'
import { createStoredState, useStoredState } from '@/lib/stored-state'

/**
 * Vitesse de défilement des notes du boss, réglée par le joueur, en pour cent
 * de l'allure de référence (`BOSS_RULES.travelMs`), la même à tous les paliers :
 * 10, dix fois plus lent ; 250, deux fois et demie plus vite. Elle seule règle la
 * course des fantômes (trajet des notes ordinaires et des notes bonus) ; la
 * cadence (écart entre les notes) et la durée des tenues suivent le palier, et
 * les fenêtres de jugement ne bougent pas. Retenue dans le navigateur (`fretable.boss-speed.v1`).
 */
export const BOSS_SPEED = { min: 10, max: 250, default: 100, step: 5, fastStep: 10 } as const

/**
 * Position (0 à 1) d'une vitesse sur la course du curseur : 100 % au centre,
 * la moitié gauche de 10 à 100 %, la moitié droite de 100 à 250 %.
 */
export function bossSpeedToRatio(percent: number): number {
  const { min, max, default: mid } = BOSS_SPEED
  return percent <= mid
    ? ((percent - min) / (mid - min)) * 0.5
    : 0.5 + ((percent - mid) / (max - mid)) * 0.5
}

/** Vitesse (en pour cent, arrondie au pas) à la position `ratio` (0 à 1) du curseur. */
export function bossSpeedFromRatio(ratio: number): number {
  const { min, max, default: mid, step } = BOSS_SPEED
  const r = Math.min(1, Math.max(0, ratio))
  const raw = r <= 0.5 ? min + (r / 0.5) * (mid - min) : mid + ((r - 0.5) / 0.5) * (max - mid)
  return Math.min(max, Math.max(min, Math.round(raw / step) * step))
}

export interface BossSpeedSettings {
  /** Vitesse en pour cent, entière, de `BOSS_SPEED.min` à `BOSS_SPEED.max`. */
  percent: number
  /**
   * Allure de référence (`BOSS_RULES.travelMs`) à laquelle `percent` se rapporte,
   * retenue avec lui : si elle change, la vitesse se relit en conséquence (`parseBossSpeed`).
   */
  travelMs: number
}

export const DEFAULT_BOSS_SPEED: BossSpeedSettings = {
  percent: BOSS_SPEED.default,
  travelMs: BOSS_RULES.travelMs,
}

/** Trajet d'un fantôme (ms) à la vitesse `percent` : `travelMs` à 100 %. */
export const bossTravelAt = (travelMs: number, percent: number): number =>
  Math.round((travelMs * BOSS_SPEED.default) / percent)

/**
 * Vitesse voisine de `percent`, d'un cran dans le sens `direction` (flèches du
 * clavier) : 5 % sous l'allure de référence, 10 % au-dessus, où la course est
 * plus longue.
 */
export function nudgeBossSpeed(percent: number, direction: 1 | -1): number {
  const { default: mid, step, fastStep } = BOSS_SPEED
  const fast = direction > 0 ? percent >= mid : percent > mid
  const size = fast ? fastStep : step
  const next =
    direction > 0
      ? Math.floor(percent / size) * size + size
      : Math.ceil(percent / size) * size - size
  return clampBossSpeed(next) ?? percent
}

/** Ramène une saisie quelconque dans la plage permise (`null` si ce n'est pas un nombre). */
export function clampBossSpeed(value: number): number | null {
  if (!Number.isFinite(value)) return null
  return Math.min(BOSS_SPEED.max, Math.max(BOSS_SPEED.min, Math.round(value)))
}

/**
 * Allure de référence des vitesses retenues sans elle, avant qu'elle ne passe de
 * 6 s à l'allure qu'avait la vitesse 250 : ces vitesses s'y rapportent.
 */
const LEGACY_TRAVEL_MS = 6000

/**
 * Vitesse retenue `percent`, rapportée jadis à l'allure de référence
 * `fromTravelMs`, exprimée dans l'allure actuelle (`BOSS_RULES.travelMs`). 100,
 * la vitesse par défaut, suit la référence, quelle qu'elle soit ; toute autre
 * vitesse garde sa course réelle : 250 % d'un trajet de 6 s deviennent 100 %
 * d'un trajet de 2,4 s.
 */
export function rebaseBossSpeed(percent: number, fromTravelMs: number): number {
  if (percent === BOSS_SPEED.default) return BOSS_SPEED.default
  return (percent * BOSS_RULES.travelMs) / fromTravelMs
}

/**
 * Vitesse relue du stockage, ramenée à l'allure de référence actuelle. L'ancien
 * format (`{ percent }`, sans allure) se rapporte à `LEGACY_TRAVEL_MS`.
 */
export function parseBossSpeed(raw: string | null): BossSpeedSettings {
  if (!raw) return DEFAULT_BOSS_SPEED
  try {
    const data = JSON.parse(raw) as { percent?: unknown; travelMs?: unknown } | null
    const from = data?.travelMs ?? LEGACY_TRAVEL_MS
    if (typeof data?.percent !== 'number' || typeof from !== 'number' || !(from > 0))
      return DEFAULT_BOSS_SPEED
    const percent = clampBossSpeed(rebaseBossSpeed(data.percent, from))
    return percent === null ? DEFAULT_BOSS_SPEED : { percent, travelMs: BOSS_RULES.travelMs }
  } catch {
    return DEFAULT_BOSS_SPEED
  }
}

const store = createStoredState('fretable.boss-speed.v1', parseBossSpeed, DEFAULT_BOSS_SPEED)

export const readBossSpeed = (): BossSpeedSettings => store.read()
export const useBossSpeed = (): BossSpeedSettings => useStoredState(store)
export const setBossSpeed = (value: number) => {
  const percent = clampBossSpeed(value)
  if (percent === null) return
  store.update((current) =>
    current.percent === percent ? null : { percent, travelMs: BOSS_RULES.travelMs },
  )
}
