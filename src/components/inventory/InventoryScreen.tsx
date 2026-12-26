import { useState, type ReactNode } from 'react'
import { Tabs } from 'radix-ui'

import { CoinBalance } from '@/components/game/coins'
import { SubScreen } from '@/components/screen'
import { CONSUMABLES, UPGRADES, type ItemInfo } from '@/game/items'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { HeroPicker } from './HeroPicker'
import { ItemCard } from './ItemCard'

export interface InventoryScreenProps {
  /** Retour à l'accueil (bouton, ou touche Échap). */
  onBack: () => void
}

/** Les rayons de l'inventaire. */
const SHELVES = [
  {
    value: 'consumables',
    title: 'Consommables',
    note: 'À usage unique et activés dès l’achat : chaque partie ou combat contre le boss consomme à son départ un exemplaire de chacun ; le médiator, lui, attend la partie où il te sauve.',
  },
  {
    value: 'upgrades',
    title: 'Améliorations',
    note: 'Achetées une fois, elles agissent sur toutes tes parties classiques. Contre le boss, seuls servent le double humbucker et la DI Box.',
  },
  {
    value: 'heroes',
    title: 'Héros',
    note: 'Chaque boss vaincu rejoint ta cause avec son pouvoir. Ton héros joue toutes tes parties classiques ; le boss, lui, se combat seul. Chaque partie, chaque combat lui rapporte de l’XP selon ton score, et chaque niveau gagné, jusqu’au 20, renforce son bonus.',
  },
] as const

type ShelfId = (typeof SHELVES)[number]['value']

/** Assez de largeur pour la colonne du héros à côté des objets. */
const WIDE = '(min-width: 1024px)'

/** Titre d'un rayon, filet compris : un onglet, ou celui de la colonne du héros. */
const SHELF_TITLE =
  'h-[50px] border-b font-title text-[22px] leading-7 tracking-[-0.04em] uppercase max-sm:text-lg'

/**
 * Inventaire du joueur, qui fait aussi boutique, dans la nouvelle direction
 * artistique (maquettes Figma « Inventaire · Ordinateur » et « Inventaire ·
 * Téléphone paysage »), sur le décor de l'accueil voilé de noir. À gauche, le
 * héros et sa grande carte ; à droite, les objets, en deux onglets. Sur un
 * téléphone, trop étroit pour deux colonnes, le héros devient un troisième
 * onglet. Les consommables, à usage unique, et les améliorations permanentes se
 * paient avec les pièces gagnées en jouant ; le héros, lui, se rallie en
 * battant son boss. Les consommables agissent aussi contre le boss ; l'ampli,
 * en partie classique seulement.
 */
export function InventoryScreen({ onBack }: InventoryScreenProps): ReactNode {
  const wide = useMediaQuery(WIDE)
  const [chosen, setChosen] = useState<ShelfId>('consumables')
  // Le héros a sa colonne : son onglet, ouvert avant d'élargir la fenêtre, n'existe plus.
  const open = wide && chosen === 'heroes' ? 'consumables' : chosen
  const tabs = SHELVES.filter((shelf) => !wide || shelf.value !== 'heroes')
  const heroes = SHELVES.find((shelf) => shelf.value === 'heroes')

  const shelves = (
    <Tabs.Root
      value={open}
      onValueChange={(value) => setChosen(value as ShelfId)}
      className="flex min-w-0 flex-col gap-12 max-lg:gap-8"
    >
      <Tabs.List
        aria-label="Rayons de l’inventaire"
        className="flex flex-wrap justify-center gap-x-8 gap-y-2 max-sm:gap-x-5 lg:justify-start"
      >
        {tabs.map((shelf) => (
          <Tabs.Trigger
            key={shelf.value}
            value={shelf.value}
            className={cn(
              SHELF_TITLE,
              'border-transparent opacity-50 transition-opacity outline-none hover:opacity-75 focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:border-inventory-tab-rule data-[state=active]:opacity-100 motion-reduce:transition-none',
            )}
          >
            {shelf.title}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {tabs.map((shelf) => (
        <Tabs.Content
          key={shelf.value}
          value={shelf.value}
          className="mx-auto w-full max-w-[670px] outline-none"
        >
          {shelf.value === 'heroes' ? (
            <HeroPicker />
          ) : (
            <ItemShelf items={shelf.value === 'consumables' ? CONSUMABLES : UPGRADES} />
          )}
          <ShelfNote>{shelf.note}</ShelfNote>
        </Tabs.Content>
      ))}
    </Tabs.Root>
  )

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
        {/* Cotes de la maquette : 64 px sous l'en-tête, colonnes de 468 et
            670 px à 24 px l'une de l'autre, 48 px sous leurs titres ; 32 px
            partout sur un téléphone. */}
        {wide && heroes ? (
          <div className="mx-auto grid max-w-[1162px] grid-cols-[minmax(0,468fr)_minmax(0,670fr)] items-start gap-6">
            <section aria-labelledby="inventory-heroes" className="flex flex-col gap-12">
              <h2
                id="inventory-heroes"
                className={cn(
                  SHELF_TITLE,
                  'flex items-center self-start border-inventory-tab-rule',
                )}
              >
                {heroes.title}
              </h2>
              <div>
                <HeroPicker />
                <ShelfNote>{heroes.note}</ShelfNote>
              </div>
            </section>
            {shelves}
          </div>
        ) : (
          shelves
        )}
      </SubScreen>
    </div>
  )
}

/** Règle du rayon, sous ses cartes. */
function ShelfNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-8 text-center text-sm leading-5 text-balance text-muted-foreground">
      {children}
    </p>
  )
}

function ItemShelf({ items }: { items: readonly ItemInfo[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </ul>
  )
}
