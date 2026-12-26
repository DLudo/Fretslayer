import { useEffect, useId, useState, type ReactNode } from 'react'
import { Check, Lock, ShoppingCart } from 'lucide-react'

import { Coin } from '@/components/game/coins'
import { formatScore } from '@/components/game/hud'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useWallet } from '@/game/coins'
import {
  buyItem,
  hasUpgrade,
  isArmed,
  isConsumableId,
  itemInfo,
  isUpgradeId,
  ownedCount,
  type ItemInfo,
} from '@/game/items'
import { ITEM_ART } from './art'
import { MetalFrame } from './MetalFrame'

/** Le second appui confirme l'achat ; passé ce délai, il faut recommencer (ms). */
const CONFIRM_MS = 3000

/**
 * Carte d'un objet de l'inventaire : son illustration dans le cadre
 * métallique, son effet, son prix, ce que le joueur en possède. Un achat se
 * confirme d'un second appui, pour qu'un toucher malencontreux ne dépense
 * rien. Un consommable acheté est activé d'office : la prochaine partie en
 * consommera un, tant qu'il en reste en réserve ; une amélioration acquise est
 * simplement installée.
 */
export function ItemCard({ item }: { item: ItemInfo }): ReactNode {
  const id = useId()
  const { balance, inventory } = useWallet()
  const [confirming, setConfirming] = useState(false)
  // Numéro de l'achat qui joue son éclat doré (0 : aucun) ; il en relance un
  // neuf à chaque achat, même pendant le précédent.
  const [burst, setBurst] = useState(0)

  useEffect(() => {
    if (!confirming) return
    const timer = window.setTimeout(() => setConfirming(false), CONFIRM_MS)
    return () => window.clearTimeout(timer)
  }, [confirming])

  const consumableId = isConsumableId(item.id) ? item.id : null
  const consumable = consumableId !== null
  const stock = consumableId ? ownedCount(inventory, consumableId) : 0
  const installed = isUpgradeId(item.id) && hasUpgrade(inventory, item.id)
  const armed = consumableId !== null && isArmed(inventory, consumableId)
  const missing = Math.max(0, item.price - balance)
  // Amélioration qui en prolonge une autre, pas encore installée : elle attend.
  const prerequisite = item.requires && !hasUpgrade(inventory, item.requires) ? item.requires : null

  const buy = () => {
    if (!confirming) return setConfirming(true)
    setConfirming(false)
    if (buyItem(item.id) === 'bought') setBurst((count) => count + 1)
  }

  return (
    <li
      data-slot="item-card"
      data-item={item.id}
      data-armed={armed || undefined}
      className="inventory-card relative flex items-center gap-4 p-4 sm:gap-[22px] sm:px-[22px] sm:py-[19px]"
    >
      <span aria-hidden className="inventory-card-sheen pointer-events-none absolute inset-0" />
      <MetalFrame className="relative">
        <img src={ITEM_ART[item.id]} alt="" draggable={false} className="size-full object-cover" />
      </MetalFrame>

      <div className="relative flex min-w-0 flex-1 flex-col gap-[11px]">
        <div className="flex flex-col gap-1">
          <h3 id={`${id}-name`} className="text-base leading-5">
            {item.name}
          </h3>
          <p className="text-sm leading-5 text-muted-foreground">{item.effect}</p>
        </div>
        <span aria-hidden className="h-px bg-muted" />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-[31px] gap-y-1 text-sm leading-5">
            <span className="inline-flex items-center gap-1.5 font-strong font-bold tabular-nums">
              <Coin className="size-4" />
              {formatScore(item.price)}
              <span className="sr-only">pièces</span>
            </span>
            {consumable && (
              <span className="text-muted-foreground">
                En réserve :{' '}
                <strong className="font-strong font-bold text-foreground tabular-nums">
                  {stock}
                </strong>
              </span>
            )}
          </div>
          {installed ? (
            <Badge
              variant="outline"
              className="h-8 gap-1.5 rounded-none px-2.5 text-sm font-normal"
            >
              <Check aria-hidden />
              Installée
            </Badge>
          ) : prerequisite ? (
            <Badge
              variant="outline"
              className="h-8 gap-1.5 rounded-none px-2.5 text-sm font-normal text-muted-foreground"
            >
              <Lock aria-hidden />
              Verrouillée
            </Badge>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              data-confirming={confirming || undefined}
              disabled={missing > 0}
              aria-describedby={`${id}-name`}
              onClick={buy}
              className="inventory-button rounded-none px-2.5 font-normal hover:bg-transparent dark:hover:bg-transparent"
            >
              <ShoppingCart aria-hidden />
              {confirming ? 'Confirmer l’achat' : 'Acheter'}
            </Button>
          )}
        </div>

        <p role="status" className="text-xs text-muted-foreground empty:hidden">
          {!installed && prerequisite
            ? `Nécessite d’abord : ${itemInfo(prerequisite).name}.`
            : !installed && missing > 0
              ? `Il te manque ${formatScore(missing)} pièces.`
              : ''}
        </p>
      </div>

      {/* L'achat se salue d'un éclat doré, posé par-dessus la carte : rien ne
          bouge dans la mise en page. Les lecteurs d'écran l'entendent dire. */}
      {burst > 0 && (
        <span
          key={burst}
          aria-hidden
          data-slot="purchase-burst"
          className="inventory-burst [--burst-x:52px] sm:[--burst-x:68.5px]"
          onAnimationEnd={(event) => {
            if (!event.pseudoElement) setBurst(0)
          }}
        />
      )}
      <span role="status" className="sr-only">
        {burst > 0 ? 'Achat effectué.' : ''}
      </span>
    </li>
  )
}
