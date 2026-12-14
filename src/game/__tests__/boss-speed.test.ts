import { describe, expect, it } from 'vitest'

import {
  BOSS_SPEED,
  bossRulesFor,
  bossSpeedFromRatio,
  bossSpeedToRatio,
  clampBossSpeed,
  nudgeBossSpeed,
  parseBossSpeed,
  rebaseBossSpeed,
} from '@/game/boss'
import { BOSS_RULES } from '@/game/config'
import { WORLD, WORLDS } from '@/game/levels/levels'

describe('vitesse des notes du boss', () => {
  it("laisse l'allure du monde intacte à 100 %", () => {
    expect(bossRulesFor(WORLD, BOSS_SPEED.default)).toBe(BOSS_RULES)
  })

  it('ne règle que la course des notes : cadence, tenues et fenêtres restent', () => {
    const slow = bossRulesFor(WORLD, 25)
    expect(slow.travelMs).toBe(BOSS_RULES.travelMs * 4)
    expect(slow.bonus.travelMs).toBe(BOSS_RULES.bonus.travelMs * 4)
    expect(slow.intervalMs).toBe(BOSS_RULES.intervalMs)
    expect(slow.hold.durationMs).toBe(BOSS_RULES.hold.durationMs)
    expect(slow.windows).toEqual(BOSS_RULES.windows)
    const fast = bossRulesFor(WORLD, 200)
    expect(fast.travelMs).toBe(BOSS_RULES.travelMs / 2)
    expect(fast.intervalMs).toBe(BOSS_RULES.intervalMs)
    expect(bossRulesFor(WORLD, BOSS_SPEED.min).travelMs).toBe(BOSS_RULES.travelMs * 10)
  })

  it('donne la même course à tous les paliers, pour une même vitesse', () => {
    for (const world of WORLDS) {
      expect(bossRulesFor(world, 50).travelMs).toBe(BOSS_RULES.travelMs * 2)
      expect(bossRulesFor(world, 200).bonus.travelMs).toBe(BOSS_RULES.bonus.travelMs / 2)
    }
  })

  it("garde l'allure d'origine au centre du curseur", () => {
    expect(bossSpeedToRatio(BOSS_SPEED.min)).toBe(0)
    expect(bossSpeedToRatio(BOSS_SPEED.default)).toBe(0.5)
    expect(bossSpeedToRatio(BOSS_SPEED.max)).toBe(1)
    expect(bossSpeedFromRatio(0.5)).toBe(BOSS_SPEED.default)
    expect(bossSpeedFromRatio(0)).toBe(BOSS_SPEED.min)
    expect(bossSpeedFromRatio(1)).toBe(BOSS_SPEED.max)
    expect(bossSpeedFromRatio(0.25)).toBe(55)
    expect(bossSpeedFromRatio(0.75)).toBe(175)
    expect(nudgeBossSpeed(100, 1)).toBe(110)
    expect(nudgeBossSpeed(110, -1)).toBe(100)
    expect(nudgeBossSpeed(100, -1)).toBe(95)
    expect(nudgeBossSpeed(95, 1)).toBe(100)
    expect(nudgeBossSpeed(112, 1)).toBe(120)
    expect(nudgeBossSpeed(250, 1)).toBe(250)
    expect(nudgeBossSpeed(10, -1)).toBe(10)
    for (let p = BOSS_SPEED.min; p <= BOSS_SPEED.max; p += BOSS_SPEED.step)
      expect(bossSpeedFromRatio(bossSpeedToRatio(p))).toBe(p)
  })

  it('défile par défaut à l’allure de jadis 250 % : 2,4 s de trajet', () => {
    // Jadis, 100 % donnait 6 s de trajet aux notes et 2,5 s aux notes bonus.
    expect(bossRulesFor(WORLD).travelMs).toBe((6000 * 100) / 250)
    expect(bossRulesFor(WORLD).bonus.travelMs).toBe((2500 * 100) / 250)
  })

  it('borne et relit la valeur retenue', () => {
    expect(clampBossSpeed(5)).toBe(BOSS_SPEED.min)
    expect(clampBossSpeed(30)).toBe(30)
    expect(clampBossSpeed(999)).toBe(BOSS_SPEED.max)
    expect(clampBossSpeed(87.4)).toBe(87)
    expect(clampBossSpeed(Number.NaN)).toBeNull()
    expect(parseBossSpeed(null)).toEqual({ percent: 100, travelMs: BOSS_RULES.travelMs })
    expect(parseBossSpeed('{"percent":80,"travelMs":2400}').percent).toBe(80)
    expect(parseBossSpeed('{"percent":900,"travelMs":2400}').percent).toBe(BOSS_SPEED.max)
    expect(parseBossSpeed('{"percent":80,"travelMs":"vite"}').percent).toBe(BOSS_SPEED.default)
    expect(parseBossSpeed('{"percent":80,"travelMs":0}').percent).toBe(BOSS_SPEED.default)
    expect(parseBossSpeed('null').percent).toBe(BOSS_SPEED.default)
    expect(parseBossSpeed('oups').percent).toBe(BOSS_SPEED.default)
  })

  it('relit les vitesses de l’ancienne échelle (100 % pour 6 s) à leur course réelle', () => {
    const legacy = (percent: number) => parseBossSpeed(JSON.stringify({ percent })).percent
    expect(legacy(250)).toBe(100)
    expect(legacy(300)).toBe(120)
    expect(legacy(50)).toBe(20)
    expect(legacy(87)).toBe(35)
    expect(legacy(25)).toBe(BOSS_SPEED.min)
    expect(legacy(600)).toBe(240)
    // L'ancienne allure par défaut suit la nouvelle : elle défile désormais plus vite.
    expect(legacy(100)).toBe(BOSS_SPEED.default)
    expect(parseBossSpeed('{"percent":250}').travelMs).toBe(BOSS_RULES.travelMs)
    expect(rebaseBossSpeed(250, 6000)).toBe(100)
    expect(rebaseBossSpeed(60, BOSS_RULES.travelMs)).toBe(60)
  })
})
