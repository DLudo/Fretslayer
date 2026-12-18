import {
  AudioWaveform,
  Beer,
  FileMusic,
  Flame,
  Gauge,
  Guitar,
  Heart,
  HeartPulse,
  Magnet,
  Speaker,
  type LucideIcon,
} from 'lucide-react'

import type { ConsumableId, ItemId } from '@/game/items/catalog'

export interface ItemLook {
  icon: LucideIcon
  /** Vignette : fond et teinte de l'icône. */
  tone: string
  /** Consommable activé (en réserve) : bordure de la carte. */
  armed?: string
}

/** Un consommable en butin sur le manche : pastille (SVG) et teinte de l'icône. */
export interface ConsumableLook extends ItemLook {
  orbit: { fill: string; icon: string }
}

const CONSUMABLE_LOOKS: Record<ConsumableId, ConsumableLook> = {
  lamps: {
    icon: Flame,
    tone: 'bg-combo-fire text-combo-fire-foreground',
    armed: 'border-combo-fire',
    orbit: { fill: 'fill-combo-fire', icon: 'text-combo-fire-foreground' },
  },
  partition: {
    icon: FileMusic,
    tone: 'bg-assist text-assist-foreground',
    armed: 'border-assist',
    orbit: { fill: 'fill-assist', icon: 'text-assist-foreground' },
  },
  pick: {
    icon: HeartPulse,
    tone: 'bg-feedback-success text-feedback-success-foreground',
    armed: 'border-feedback-success',
    orbit: { fill: 'fill-feedback-success', icon: 'text-feedback-success-foreground' },
  },
  strings: {
    icon: Guitar,
    tone: 'bg-secondary text-secondary-foreground',
    armed: 'border-foreground',
    orbit: { fill: 'fill-secondary', icon: 'text-secondary-foreground' },
  },
  beer: {
    icon: Beer,
    tone: 'bg-triad text-triad-foreground',
    armed: 'border-triad',
    orbit: { fill: 'fill-triad', icon: 'text-triad-foreground' },
  },
  echo: {
    icon: AudioWaveform,
    tone: 'bg-combo text-combo-foreground',
    armed: 'border-combo',
    orbit: { fill: 'fill-combo', icon: 'text-combo-foreground' },
  },
}

/**
 * Icône et teintes de chaque objet : vignette, et pour un consommable, bordure
 * de la carte tant qu'il est en réserve, pastille quand il tombe en butin.
 */
export const ITEM_LOOKS: Record<ItemId, ItemLook> = {
  ...CONSUMABLE_LOOKS,
  amp50: { icon: Speaker, tone: 'bg-combo text-combo-foreground' },
  amp100: { icon: Speaker, tone: 'bg-combo-fire text-combo-fire-foreground' },
  humbucker: { icon: Magnet, tone: 'bg-secondary text-secondary-foreground' },
  tuner: { icon: Gauge, tone: 'bg-feedback-success text-feedback-success-foreground' },
  passion: { icon: Heart, tone: 'bg-feedback-error text-feedback-error-foreground' },
}

export const consumableLook = (id: ConsumableId): ConsumableLook => CONSUMABLE_LOOKS[id]
