import { ITEM_RULES } from '@/game/config'
import type { ConsumableId } from './catalog'

/** Score de fin d'une partie ou d'un combat, pénalité du médiator neuf acheté déduite. */
export interface FinalScore {
  /** Score marqué, lampes comprises. */
  base: number
  /** Part retirée (0,3 : 30 %) ; 0 sans pénalité. */
  penaltyShare: number
  /** Points retirés ; 0 sans pénalité. */
  penalty: number
  /** Score retenu : affiché à l'écran de fin et converti en pièces. */
  total: number
}

/**
 * Le joueur a-t-il été relevé par un médiator neuf acheté ? Un médiator ne
 * peut relever le joueur qu'une fois par partie ou par combat, et n'en a que
 * deux origines : la réserve de l'inventaire, où seuls les achats le rangent,
 * ou le butin, qui ne fait tomber de médiator que si aucun ne veille déjà. Si
 * aucune réponse (`results` d'une partie, `hits` d'un combat) n'a remporté de
 * médiator en butin, celui qui a servi venait donc de la boutique.
 */
export function revivedByBoughtPick(
  revived: boolean,
  outcomes: readonly ({ loot?: ConsumableId } | null)[],
): boolean {
  return revived && !outcomes.some((outcome) => outcome?.loot === 'pick')
}

/**
 * Score de fin : c'est là que se paie le médiator neuf acheté. S'il a relevé
 * le joueur (voir `revivedByBoughtPick`), le score perd
 * `ITEM_RULES.pick.boughtScorePenalty`, arrondi au point. Tombé en butin, ou
 * resté sans servir, il ne coûte rien.
 */
export function finalScore(base: number, boughtPickUsed: boolean): FinalScore {
  const penaltyShare = boughtPickUsed ? ITEM_RULES.pick.boughtScorePenalty : 0
  const penalty = Math.round(Math.max(0, base) * penaltyShare)
  return { base, penaltyShare, penalty, total: base - penalty }
}

/**
 * Score de fin d'une partie (ses `results`) ou d'un combat (ses `hits`) :
 * lampes comprises (`scoreBoost`), pénalité déduite si un médiator neuf acheté
 * a relevé le joueur. C'est ce score que montre l'écran de fin et que
 * convertissent les pièces.
 */
export function endScore(
  state: { score: number; revived: boolean },
  outcomes: readonly ({ loot?: ConsumableId } | null)[],
  scoreBoost = 1,
): FinalScore {
  return finalScore(state.score * scoreBoost, revivedByBoughtPick(state.revived, outcomes))
}
