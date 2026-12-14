import { BOSS_SPEED, bossRulesFor, createBossChart, type BossNote } from '@/game/boss'
import { BOSS_RULES, CHALLENGE_RULES } from '@/game/config'
import { bossLevelIndex, getLevel, TIERS, WORLDS, type World } from '@/game/levels/levels'
import { isSharp } from '@/game/music/notes'
import { STANDARD_TUNING } from '@/game/music/tuning'
import { seededRandom } from '@/lib/random'
import { MAX_CHALLENGE_LEVEL, type Challenge } from './catalog'
import { challengeLevel, challengeRules } from './rules'

const RULES = CHALLENGE_RULES.difficulty

/** Vitesse (voir `BOSS_SPEED`) des partitions mesurées : celle qui donne aux notes le trajet `RULES.travelMs`. */
export const DIFFICULTY_SPEED = (BOSS_SPEED.default * BOSS_RULES.travelMs) / RULES.travelMs

/** Ce qu'un combat sans faute demande au joueur, mesuré sur sa partition. */
export interface ChartLoad {
  /** Notes du boss à jouer par seconde. */
  bossPerSecond: number
  /** Notes bonus par seconde. */
  bonusPerSecond: number
  /** Part des notes qui tombent pendant qu'une autre se tient. */
  heldShare: number
  /** Part des dièses. */
  sharpShare: number
  /** Écart moyen, en cases, d'une note du boss à la suivante. */
  meanJump: number
}

/** Charge des `durationMs` premières millisecondes d'une partition, depuis sa première note. */
export function chartLoad(notes: readonly BossNote[], durationMs: number): ChartLoad {
  const end = (notes[0]?.hitAt ?? 0) + durationMs
  const played = notes.filter((note) => note.hitAt < end)
  const boss = played.filter((note) => !note.bonus)
  const holds = boss.filter((note) => note.holdMs)
  const held = played.filter((note) =>
    holds.some((hold) => note.hitAt > hold.hitAt && note.hitAt < hold.hitAt + hold.holdMs!),
  )
  let jumps = 0
  for (let i = 1; i < boss.length; i++) jumps += Math.abs(boss[i].fret - boss[i - 1].fret)
  const seconds = durationMs / 1000
  const share = (count: number) => (played.length ? count / played.length : 0)
  return {
    bossPerSecond: boss.length / seconds,
    bonusPerSecond: (played.length - boss.length) / seconds,
    heldShare: share(held.length),
    sharpShare: share(played.filter((note) => isSharp(note.pc)).length),
    meanJump: boss.length > 1 ? jumps / (boss.length - 1) : 0,
  }
}

/** Charge d'un combat ramenée à un nombre : des notes par seconde, pondérées (voir `CHALLENGE_RULES.difficulty`). */
export function loadIndex(load: ChartLoad): number {
  const notes = load.bossPerSecond + RULES.bonusWeight * load.bonusPerSecond
  return (
    notes *
    (1 + RULES.heldWeight * load.heldShare) *
    (1 + RULES.sharpWeight * load.sharpShare) *
    (1 + RULES.jumpWeight * Math.max(0, load.meanJump - RULES.freeJump))
  )
}

/** Charge moyenne de `RULES.samples` partitions, tirées de graines fixes : la mesure ne varie pas. */
function averageLoad(chart: (random: () => number) => BossNote[]): ChartLoad {
  const total: ChartLoad = {
    bossPerSecond: 0,
    bonusPerSecond: 0,
    heldShare: 0,
    sharpShare: 0,
    meanJump: 0,
  }
  for (let seed = 1; seed <= RULES.samples; seed++) {
    const load = chartLoad(chart(seededRandom(seed)), RULES.sampleMs)
    for (const key of Object.keys(total) as (keyof ChartLoad)[]) {
      total[key] += load[key] / RULES.samples
    }
  }
  return total
}

/** Charge du boss d'un monde de la campagne. */
export function worldBossLoad(world: World): ChartLoad {
  const level = getLevel(bossLevelIndex(world))
  const rules = bossRulesFor(world, DIFFICULTY_SPEED)
  return averageLoad((random) => createBossChart(level, STANDARD_TUNING, random, 0, rules))
}

/** Charge du boss du dernier palier de la campagne : l'étalon des challenges. */
export const referenceLoad = (): ChartLoad =>
  worldBossLoad(WORLDS.find((world) => world.tier === TIERS)!)

/** Charge d'un challenge. */
export function challengeLoad(challenge: Challenge): ChartLoad {
  const level = challengeLevel(challenge)
  const rules = challengeRules(challenge, DIFFICULTY_SPEED)
  return averageLoad((random) => createBossChart(level, STANDARD_TUNING, random, 0, rules))
}

/** Niveau (1 à 10) d'une charge, au regard de celle de l'étalon, qui vaut `referenceLevel`. */
export function levelOfIndex(index: number, reference: number): number {
  const level = RULES.referenceLevel + Math.log(index / reference) / Math.log(RULES.levelStep)
  return Math.min(MAX_CHALLENGE_LEVEL, Math.max(1, Math.round(level)))
}

/**
 * Difficulté mesurée d'un challenge : sa charge, et le niveau qui en découle.
 * Le niveau affiché (`Challenge.level`) doit lui être égal (un test y veille).
 */
export function challengeDifficulty(
  challenge: Challenge,
  reference: number = loadIndex(referenceLoad()),
): { load: ChartLoad; index: number; level: number } {
  const load = challengeLoad(challenge)
  const index = loadIndex(load)
  return { load, index, level: levelOfIndex(index, reference) }
}
