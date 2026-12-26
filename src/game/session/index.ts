/**
 * Séance de jeu : ce qui se passe autour d'une partie ou d'un combat, sans
 * en être une règle. Au départ, les consommables activés quittent la réserve
 * et la partie se prépare (améliorations, héros, ressort du niveau, butin) ;
 * à la fin, ses comptes se soldent (pièces, XP du héros, étoiles, records,
 * héros ralliés).
 * Les écrans de jeu n'en font que l'appel.
 */
export {
  bossLoadout,
  classicLoadout,
  START_CONSUMABLES,
  type BossFightLoadout,
  type ClassicLoadout,
  type GuardianLoot,
} from './loadout'
export {
  bossCoinGains,
  bossLooted,
  bossRecordScore,
  bossWinStars,
  bossXpGains,
  classicCoinGains,
  classicWinStars,
  classicXpGains,
  heroTierOf,
  recordBossVictory,
  type BossTerms,
  type ClassicTerms,
} from './settlement'
export { startBossFight, startClassicGame, useSpendPickOnRevive } from './start'
