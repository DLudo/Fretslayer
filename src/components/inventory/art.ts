import amp100 from '@/assets/inventory/objets/amp100.webp'
import amp50 from '@/assets/inventory/objets/amp50.webp'
import beer from '@/assets/inventory/objets/beer.webp'
import dibox from '@/assets/inventory/objets/dibox.webp'
import echo from '@/assets/inventory/objets/echo.webp'
import humbucker from '@/assets/inventory/objets/humbucker.webp'
import lamps from '@/assets/inventory/objets/lamps.webp'
import partition from '@/assets/inventory/objets/partition.webp'
import passion from '@/assets/inventory/objets/passion.webp'
import pick from '@/assets/inventory/objets/pick.webp'
import strings from '@/assets/inventory/objets/strings.webp'
import tuner from '@/assets/inventory/objets/tuner.webp'
import type { ItemId } from '@/game/items/catalog'

/**
 * Illustration de chaque objet, tirée du cadre « Consommables & Ameliorations »
 * de la maquette Figma (220 px de côté, pour un écran Retina) : braises pour
 * les consommables, éclairs violets pour les améliorations.
 */
export const ITEM_ART: Record<ItemId, string> = {
  lamps,
  partition,
  pick,
  strings,
  beer,
  echo,
  amp50,
  amp100,
  humbucker,
  tuner,
  passion,
  dibox,
}
