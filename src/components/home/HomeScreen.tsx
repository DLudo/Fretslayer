import { useId, type ReactNode } from 'react'
import { Lock } from 'lucide-react'

import embers from '@/assets/home/braises.webp'
import forest from '@/assets/home/foret-accueil.webp'
import halo from '@/assets/home/halo.webp'
import neckslayerLogo from '@/assets/home/logo.webp'
import { updateWallet } from '@/game/coins'
import { useChallengesUnlocked } from '@/game/challenges'
import { tierLabel, type World } from '@/game/levels/levels'
import { useTapBurst } from '@/hooks/useTapBurst'

export interface HomeScreenProps {
  /** Palier en cours de la campagne : son boss donne son nom au bouton qui l'ouvre. */
  campaign: World
  /** Ouvre la campagne sur le palier en cours (`campaign`). */
  onPlay: () => void
  /** Arcade : une partie rapide d'une minute, calée sur le temps de réaction moyen du joueur. */
  onArcade: () => void
  /**
   * Challenges : des boss sur leur musique, une fois la campagne finie. Avant,
   * l'onglet porte un cadenas, mais ouvre l'écran, qui montre ce qui attend.
   */
  onChallenges: () => void
  /** Training camp : le Learning basics (parcours explicatif) ou Custom practice (séance sur mesure). */
  onTraining: () => void
  onInventory: () => void
  onStats: () => void
  onSettings: () => void
}

/** Pièces offertes par le raccourci de test caché du titre. */
const TEST_COINS = 1_000_000

/** Raccourci de test caché : crédite `TEST_COINS` pièces au portefeuille. */
const grantTestCoins = () =>
  updateWallet((state) => ({ ...state, balance: state.balance + TEST_COINS }))

/**
 * Onglet de la barre du bas : estompé, il s'éclaire et prend son reflet au
 * survol ou au focus (`.home-tab`). Côte à côte sur ordinateur (160 px), ils
 * se partagent la largeur sur téléphone, où la barre, ses marges et ses
 * libellés suivent la largeur de l'écran (ceux de la maquette à 844 px, des
 * libellés de 12 px au moins sur les plus petits).
 */
const TAB =
  'home-tab flex w-40 items-center justify-center gap-1.5 px-2 text-[15px] leading-tight text-home-ink-muted outline-none transition-colors hover:text-home-ink focus-visible:text-home-ink compact:w-auto compact:min-w-0 compact:flex-1 compact:px-1 compact:text-[clamp(12px,1.78vw,15px)]'

/**
 * Écran d'accueil, d'après la maquette « Accueil » de la nouvelle direction
 * artistique : le Slayer dans sa forêt, le logo et le bouton de la campagne,
 * qui porte le nom du boss du palier en cours et y mène, puis, dans une barre
 * en bas, les autres modes (arcade, challenges, Training camp), l'inventaire,
 * les statistiques et les réglages. Sur ordinateur, les cotes sont celles du
 * cadre de 1280 × 800 ; sur écran bas (`compact`, téléphone à l'horizontale),
 * celles du cadre de 844 × 390.
 */
export function HomeScreen({
  campaign,
  onPlay,
  onArcade,
  onChallenges,
  onTraining,
  onInventory,
  onStats,
  onSettings,
}: HomeScreenProps): ReactNode {
  // Cinq clics rapprochés sur le logo : un million de pièces, pour tester la boutique.
  const onTitleTap = useTapBurst(5, grantTestCoins)
  // Campagne finie : les challenges s'ouvrent ; avant, leur onglet porte un cadenas.
  const challengesOpen = useChallengesUnlocked()
  const tierId = useId()
  return (
    <div
      data-slot="home-screen"
      className="relative isolate flex h-dvh flex-col overflow-hidden bg-background font-display text-home-ink"
    >
      {/* Décor : la forêt en `cover`, dans une boîte qui déborde un peu de
          l'écran comme dans la maquette (remontée sur téléphone), le voile
          noir à gauche, et les braises au coin, en éclaircissement. */}
      <img
        src={forest}
        alt=""
        aria-hidden
        draggable={false}
        fetchPriority="high"
        className="pointer-events-none absolute top-[-3.56%] left-[-0.94%] -z-10 h-[105.25%] w-[101.48%] max-w-none object-cover select-none compact:top-[-37.44%] compact:left-[-1.47%] compact:h-[145.13%] compact:w-[103.32%]"
      />
      <div aria-hidden className="home-veil pointer-events-none absolute inset-0 -z-10" />
      <img
        src={embers}
        alt=""
        aria-hidden
        draggable={false}
        className="home-scale pointer-events-none absolute right-0 bottom-0 -z-10 h-[601px] w-[602px] max-w-none mix-blend-lighten select-none compact:-right-[11px] compact:-bottom-5 compact:size-[404px]"
      />
      {/* Bloc titre : une colonne centrée vers 30 % de la largeur. */}
      <div className="flex min-h-0 flex-1 items-center pt-5 compact:pt-12">
        <div className="home-scale flex w-[59.5%] flex-col items-center compact:w-[57.4%]">
          <h1
            onClick={onTitleTap}
            className="relative h-[179px] w-[338px] select-none compact:h-[120.5px] compact:w-[228px]"
          >
            {/* Halo magenta derrière les lettres, en éclaircissement. */}
            <img
              src={halo}
              alt=""
              aria-hidden
              draggable={false}
              className="absolute top-[-43.5%] left-[-13.37%] h-[134.64%] w-[124.56%] max-w-none mix-blend-lighten"
            />
            <img
              src={neckslayerLogo}
              alt="Neckslayer"
              width={720}
              height={381}
              draggable={false}
              className="relative size-full drop-shadow-[0_15px_63.7px_var(--home-logo-shadow)] compact:drop-shadow-[0_10px_43px_var(--home-logo-shadow)]"
            />
          </h1>
          {/* Sous 360 px de haut, le palier s'efface : le bouton remonte et ne
              chevauche plus la barre du bas. */}
          <p
            id={tierId}
            className="mt-2.5 text-sm leading-7 compact:mt-[9px] [@media(height<360px)]:hidden"
          >
            {tierLabel(campaign)}
          </p>
          <button
            type="button"
            data-slot="home-campaign"
            aria-describedby={tierId}
            autoFocus
            onClick={onPlay}
            className="home-campaign mt-[13px] flex h-[60px] min-w-[304px] items-center justify-center rounded-full px-[35px] text-xl leading-7 whitespace-nowrap outline-none compact:mt-[9px] compact:h-[42px] compact:min-w-[211px] compact:px-6 compact:text-[13.9px] compact:leading-[19.5px]"
          >
            {campaign.name}
          </button>
        </div>
      </div>
      <nav
        aria-label="Menu principal"
        className="home-scale mb-[46px] flex h-[104px] shrink-0 items-stretch justify-center gap-[22px] border-y border-home-rule compact:mb-7 compact:h-[62px] compact:gap-[2.6vw] compact:px-[7.6vw]"
      >
        <button type="button" className={TAB} onClick={onArcade}>
          Arcade
        </button>
        <button
          type="button"
          className={TAB}
          data-slot="home-challenges"
          data-locked={!challengesOpen || undefined}
          onClick={onChallenges}
        >
          {!challengesOpen && <Lock aria-hidden className="size-3 shrink-0" />}
          Challenges
          {!challengesOpen && <span className="sr-only"> (verrouillés)</span>}
        </button>
        <button type="button" className={TAB} onClick={onInventory}>
          Inventaire
        </button>
        <button type="button" className={TAB} data-slot="home-training" onClick={onTraining}>
          Training
        </button>
        <button type="button" className={TAB} onClick={onStats}>
          Statistiques
        </button>
        <button type="button" className={TAB} onClick={onSettings}>
          Réglages
        </button>
      </nav>
    </div>
  )
}
