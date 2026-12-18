import { describe, expect, it } from 'vitest'

import { NO_BOSS_PERKS, type BossPerks } from '@/game/boss'
import { EMPTY_INVENTORY, type Inventory } from '@/game/coins'
import { ITEM_RULES } from '@/game/config'
import { NO_PERKS, type FretPosition, type Perks } from '@/game/engine/types'
import { CONSUMABLES, type ConsumableId } from '@/game/items'
import { BOSS_ITEMS, CLASSIC_ITEMS, scoreBoostOf } from '@/game/items/effects'

const ALL = CONSUMABLES.map((item) => item.id)
const CASES: readonly FretPosition[] = [
  { stringIndex: 0, fret: 3 },
  { stringIndex: 2, fret: 7 },
]
const stock = { partition: CASES, revealMs: ITEM_RULES.strings.revealMs }

/** Partie classique sans rien, mais où tout peut tomber en butin. */
const classic: Perks = { ...NO_PERKS, loot: { pool: ALL, ...stock } }
/** Combat sans rien, mais où tout peut tomber en butin. */
const boss: BossPerks = { ...NO_BOSS_PERKS, loot: stock }

const inventoryWith = (over: Partial<Inventory>): Inventory => ({ ...EMPTY_INVENTORY, ...over })

/** Ce que les consommables changent aux deux moteurs, la chance de la bière mise à part. */
const common = ({ scoreFactor, partition, revive, revealMs, echo }: Perks | BossPerks) => ({
  scoreFactor,
  partition,
  revive,
  revealMs,
  echo,
})

describe('kit des consommables : butin', () => {
  it('sans rien d’actif, tout consommable peut tomber, dans les deux moteurs', () => {
    expect(CLASSIC_ITEMS.candidates(classic, ALL)).toEqual(ALL)
    expect(BOSS_ITEMS.candidates(boss, ALL)).toEqual(ALL)
  })

  it('remporté, un consommable agit, puis ne retombe plus', () => {
    for (const id of ALL) {
      const won = CLASSIC_ITEMS.apply(classic, id)
      expect(won, id).not.toEqual(classic)
      expect(CLASSIC_ITEMS.candidates(won, ALL), id).toEqual(ALL.filter((other) => other !== id))
      const hit = BOSS_ITEMS.apply(boss, id)
      expect(hit, id).not.toEqual(boss)
      expect(BOSS_ITEMS.candidates(hit, ALL), id).toEqual(ALL.filter((other) => other !== id))
    }
  })

  it('chaque consommable fait la même chose dans les deux moteurs', () => {
    for (const id of ALL) {
      expect(common(CLASSIC_ITEMS.apply(classic, id)), id).toEqual(
        common(BOSS_ITEMS.apply(boss, id)),
      )
    }
  })

  it('la bière multiplie la chance d’une triade, ou celle d’une note bonus contre le boss', () => {
    const multiplier = ITEM_RULES.beer.triadChanceMultiplier
    expect(CLASSIC_ITEMS.apply(classic, 'beer').triadChance).toBe(multiplier)
    expect(BOSS_ITEMS.apply(boss, 'beer').bonusChance).toBe(multiplier)
    expect(BOSS_ITEMS.apply(boss, 'beer')).not.toHaveProperty('triadChance')
  })

  it('chaque effet remporté, à sa valeur', () => {
    const apply = (id: ConsumableId) => CLASSIC_ITEMS.apply(classic, id)
    expect(apply('lamps').scoreFactor).toBe(ITEM_RULES.lamps.scoreMultiplier)
    expect(apply('partition').partition).toEqual(CASES)
    expect(apply('pick').revive).toBe(true)
    expect(apply('strings').revealMs).toBe(ITEM_RULES.strings.revealMs)
    expect(apply('echo').echo).toBe(true)
  })

  it('partition et cordes sans réserve, ou médiator qui a déjà servi, ne tombent pas', () => {
    const bare: Perks = { ...NO_PERKS, loot: { pool: ALL, partition: [], revealMs: 0 } }
    expect(CLASSIC_ITEMS.candidates(bare, ALL)).toEqual(['lamps', 'pick', 'beer', 'echo'])
    expect(CLASSIC_ITEMS.candidates(classic, ALL, true)).not.toContain('pick')
  })

  it('seuls les consommables de la réserve du butin sont candidats', () => {
    expect(CLASSIC_ITEMS.candidates(classic, ['echo', 'lamps'])).toEqual(['echo', 'lamps'])
    expect(BOSS_ITEMS.candidates(boss, [])).toEqual([])
  })
})

describe('kit des consommables : départ', () => {
  it('rien de dépensé, rien d’armé', () => {
    expect(CLASSIC_ITEMS.armed(EMPTY_INVENTORY, [])).toEqual({
      revive: false,
      echo: false,
      revealMs: 0,
      triadChance: 1,
    })
    expect(BOSS_ITEMS.armed(EMPTY_INVENTORY, [])).toEqual({
      revive: false,
      echo: false,
      revealMs: 0,
      bonusChance: 1,
    })
    expect(scoreBoostOf([])).toBe(1)
  })

  it('médiator en réserve, cordes neuves prolongées par le humbucker, bière, écho et lampes', () => {
    const inventory = inventoryWith({
      consumables: { pick: 1 },
      upgrades: ['humbucker'],
    })
    const used: ConsumableId[] = ['lamps', 'strings', 'beer', 'echo']
    expect(CLASSIC_ITEMS.armed(inventory, used)).toEqual({
      revive: true,
      echo: true,
      revealMs: ITEM_RULES.strings.revealMs + ITEM_RULES.humbucker.revealBonusMs,
      triadChance: ITEM_RULES.beer.triadChanceMultiplier,
    })
    expect(BOSS_ITEMS.armed(inventory, used)).toMatchObject({
      revive: true,
      bonusChance: ITEM_RULES.beer.triadChanceMultiplier,
    })
    expect(scoreBoostOf(used)).toBe(ITEM_RULES.lamps.scoreMultiplier)
  })

  it('le médiator veille dès qu’il en reste en réserve, activé d’office', () => {
    const inventory = inventoryWith({ consumables: { pick: 2 } })
    expect(CLASSIC_ITEMS.armed(inventory, []).revive).toBe(true)
    expect(BOSS_ITEMS.armed(inventory, []).revive).toBe(true)
    expect(CLASSIC_ITEMS.armed(EMPTY_INVENTORY, []).revive).toBe(false)
  })

  it('le butin possible écarte les consommables dépensés et le médiator qui veille', () => {
    const watching = inventoryWith({ consumables: { pick: 1 } })
    expect(CLASSIC_ITEMS.loot(watching, ['lamps', 'echo'], CASES)).toEqual({
      pool: ['partition', 'strings', 'beer'],
      partition: CASES,
      revealMs: ITEM_RULES.strings.revealMs,
    })
    const humbucker = inventoryWith({ upgrades: ['humbucker'] })
    expect(BOSS_ITEMS.loot(humbucker, [], [])).toEqual({
      pool: ALL,
      partition: [],
      revealMs: ITEM_RULES.strings.revealMs + ITEM_RULES.humbucker.revealBonusMs,
    })
  })
})
