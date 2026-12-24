import type { ReactNode } from 'react'
import { Tabs } from 'radix-ui'

import { CoinBalance } from '@/components/game/coins'
import { SubScreen } from '@/components/screen'
import { CONSUMABLES, UPGRADES, type ItemInfo } from '@/game/items'
import { HeroPicker } from './HeroPicker'
import { ItemCard } from './ItemCard'

export interface InventoryScreenProps {
  /** Retour à l'accueil (bouton, ou touche Échap). */
  onBack: () => void
}

/** Les rayons de l'inventaire, un par onglet. */
const SHELVES = [
  {
    value: 'consumables',
    title: 'Consommables',
    note: 'À usage unique et activés dès l’achat : chaque partie ou combat contre le boss consomme à son départ un exemplaire de chacun ; le médiator, lui, attend la partie où il te sauve.',
  },
  {
    value: 'upgrades',
    title: 'Améliorations',
    note: 'Achetées une fois, elles agissent sur toutes tes parties classiques (le boss n’a pas de jauge de combo).',
  },
  {
    value: 'heroes',
    title: 'Héros',
    note: 'Chaque boss vaincu rejoint ta cause avec son pouvoir. Ton héros joue toutes tes parties classiques ; le boss, lui, se combat seul. Chaque partie, chaque combat lui rapporte de l’XP selon ton score, et chaque niveau gagné, jusqu’au 20, renforce son bonus.',
  },
] as const

/**
 * Inventaire du joueur, qui fait aussi boutique, dans la nouvelle direction
 * artistique (maquettes Figma « Inventaire · Ordinateur » et « Inventaire ·
 * Téléphone paysage ») : trois onglets sur le décor de l'accueil voilé de
 * noir. Les consommables, à usage unique, et les améliorations permanentes se
 * paient avec les pièces gagnées en jouant ; le héros, lui, se rallie en
 * battant son boss. Les consommables agissent aussi contre le boss ; l'ampli,
 * en partie classique seulement.
 */
export function InventoryScreen({ onBack }: InventoryScreenProps): ReactNode {
  return (
    <div className="inventory-backdrop font-display">
      <SubScreen
        slot="inventory-screen"
        title="Inventaire"
        variant="display"
        onBack={onBack}
        trailing={
          <CoinBalance className="ml-auto pr-2 sm:pr-0 [&_strong]:font-strong [&_strong]:font-bold" />
        }
        className="pt-16 pb-12 max-sm:pt-8 short:pt-8"
      >
        {/* Cotes de la maquette : 64 px entre l'en-tête, les onglets et les
            cartes sur ordinateur, 32 px sur un écran bas ou étroit. */}
        <Tabs.Root
          defaultValue="consumables"
          className="flex flex-col gap-16 max-sm:gap-8 short:gap-8"
        >
          <Tabs.List
            aria-label="Rayons de l’inventaire"
            className="flex flex-wrap justify-center gap-x-8 gap-y-2 max-sm:gap-x-5"
          >
            {SHELVES.map((shelf) => (
              <Tabs.Trigger
                key={shelf.value}
                value={shelf.value}
                className="h-[50px] border-b border-transparent font-title text-[22px] leading-7 tracking-[-0.04em] uppercase opacity-50 transition-opacity outline-none hover:opacity-75 focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:border-inventory-tab-rule data-[state=active]:opacity-100 max-sm:text-lg motion-reduce:transition-none"
              >
                {shelf.title}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {SHELVES.map((shelf) => (
            <Tabs.Content key={shelf.value} value={shelf.value} className="outline-none">
              {shelf.value === 'heroes' ? (
                <HeroPicker />
              ) : (
                <ItemShelf items={shelf.value === 'consumables' ? CONSUMABLES : UPGRADES} />
              )}
              <p className="mx-auto mt-8 max-w-[670px] text-center text-sm leading-5 text-muted-foreground">
                {shelf.note}
              </p>
            </Tabs.Content>
          ))}
        </Tabs.Root>
      </SubScreen>
    </div>
  )
}

function ItemShelf({ items }: { items: readonly ItemInfo[] }) {
  return (
    <ul className="mx-auto flex w-full max-w-[670px] flex-col gap-4">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </ul>
  )
}
