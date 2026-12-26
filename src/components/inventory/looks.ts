import {
  AudioWaveform,
  Beer,
  FileMusic,
  Flame,
  Guitar,
  HeartPulse,
  type LucideIcon,
} from 'lucide-react'

import type { ConsumableId } from '@/game/items/catalog'

export interface ItemLook {
  icon: LucideIcon
  /** Vignette : fond et teinte de l'icône. */
  tone: string
}

/** Un consommable en butin sur le manche : pastille (SVG) et teinte de l'icône. */
export interface ConsumableLook extends ItemLook {
  orbit: { fill: string; icon: string }
}

const CONSUMABLE_LOOKS: Record<ConsumableId, ConsumableLook> = {
  lamps: {
    icon: Flame,
    tone: 'bg-combo-fire text-combo-fire-foreground',
    orbit: { fill: 'fill-combo-fire', icon: 'text-combo-fire-foreground' },
  },
  partition: {
    icon: FileMusic,
    tone: 'bg-assist text-assist-foreground',
    orbit: { fill: 'fill-assist', icon: 'text-assist-foreground' },
  },
  pick: {
    icon: HeartPulse,
    tone: 'bg-feedback-success text-feedback-success-foreground',
    orbit: { fill: 'fill-feedback-success', icon: 'text-feedback-success-foreground' },
  },
  strings: {
    icon: Guitar,
    tone: 'bg-secondary text-secondary-foreground',
    orbit: { fill: 'fill-secondary', icon: 'text-secondary-foreground' },
  },
  beer: {
    icon: Beer,
    tone: 'bg-triad text-triad-foreground',
    orbit: { fill: 'fill-triad', icon: 'text-triad-foreground' },
  },
  echo: {
    icon: AudioWaveform,
    tone: 'bg-combo text-combo-foreground',
    orbit: { fill: 'fill-combo', icon: 'text-combo-foreground' },
  },
}

/**
 * Icône et teintes d'un consommable tombé en butin : vignette de l'annonce,
 * pastille qui gravite sur le manche. L'inventaire, lui, montre son
 * illustration (`ITEM_ART`).
 */
export const consumableLook = (id: ConsumableId): ConsumableLook => CONSUMABLE_LOOKS[id]
