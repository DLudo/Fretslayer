import { TIERS } from '@/game/levels/levels'
import { heroRulesAt, type HeroRules } from './levels'

/**
 * Héros : les boss vaincus, un par palier, que le joueur choisit dans
 * l'inventaire (façon Mega Man : battre un boss donne son pouvoir). `none` :
 * aucun héros, le choix par défaut, le seul ouvert avant la première victoire
 * contre un boss.
 */
export type HeroId =
  | 'none'
  | 'nail-butcher'
  | 'aura-crusher'
  | 'flesh-sacrificer'
  | 'hope-smasher'
  | 'eater-of-sanity'
  | 'nightmares-bearer'
  | 'malignant-monstrosity'
  | 'mentor-of-satan'

export interface HeroInfo {
  id: HeroId
  name: string
  /** Palier dont il est le boss ; 0 pour `none`. */
  tier: number
  /** Pouvoir, en quelques mots. */
  power: string
  /** Effet au niveau 1, en une ou deux phrases (`heroEffectAt` pour les suivants). */
  effect: string
}

/** Ce qu'un héros gagne à chaque niveau : le nom de ce bonus, et sa valeur. */
export interface HeroBonus {
  label: string
  value: string
}

/** Un héros du catalogue : ses textes se calculent d'après ses règles à un niveau donné. */
interface HeroEntry extends Omit<HeroInfo, 'effect'> {
  effect: (rules: HeroRules) => string
  /** Bonus qui grandit de niveau en niveau (`perLevel` dans `HERO_RULES`). */
  bonus: { label: string; value: (rules: HeroRules) => string }
}

const share = (part: number) => `${Math.round(part * 100)} %`
const percent = (factor: number) => `+${share(factor - 1)}`
const times = (factor: number) => `×${factor.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}`
const seconds = (ms: number) => `${Math.round(ms / 100) / 10}`.replace('.', ',')

export const NO_HERO: HeroInfo = {
  id: 'none',
  name: 'Aucun héros',
  tier: 0,
  power: 'Les règles de base',
  effect: 'Tu joues seul, sans pouvoir. Bats un boss pour le rallier à ta cause.',
}

const ENTRIES: readonly HeroEntry[] = [
  {
    id: 'nail-butcher',
    name: 'Nail Butcher',
    tier: 1,
    power: 'Tous les modes',
    effect: ({ nailButcher }) =>
      `Une triade réussie peut ouvrir n’importe quel mode, et plus seulement la pentatonique : gamme majeure ou mineure, lydien, mixolydien, dorien, phrygien. Notes de triade et de parcours : ${percent(nailButcher.scoreFactor)} de points.`,
    bonus: {
      label: 'Notes de triade et de parcours',
      value: ({ nailButcher }) => percent(nailButcher.scoreFactor),
    },
  },
  {
    id: 'aura-crusher',
    name: 'Aura Crusher',
    tier: 2,
    power: 'Notes doubles',
    effect: ({ auraCrusher }) =>
      `Une note peut devenir double (${share(auraCrusher.chance)} des cas) : sa voisine, sur la corde d’à côté et à ${auraCrusher.maxFretStep} cases au plus, naturelle ou dièse comme elle, s’allume elle aussi en violet. Joue les deux ensemble, à ${seconds(auraCrusher.windowMs)} s d’écart au plus : réussie, la note double vaut ${auraCrusher.pairPoints.toLocaleString('fr-FR')} points.`,
    bonus: {
      label: 'Chance d’une note double',
      value: ({ auraCrusher }) => share(auraCrusher.chance),
    },
  },
  {
    id: 'flesh-sacrificer',
    name: 'Flesh Sacrificer',
    tier: 3,
    power: 'Notes groupées',
    effect: ({ fleshSacrificer }) =>
      `Les notes peuvent arriver en grappe (${share(fleshSacrificer.chance)} des cas) : ${fleshSacrificer.size} notes proches, chacune sur la même corde ou une voisine et à un ton au plus de la précédente, à jouer dans l’ordre, les suivantes visibles d’avance dans un halo violet.`,
    bonus: {
      label: 'Chance d’une grappe',
      value: ({ fleshSacrificer }) => share(fleshSacrificer.chance),
    },
  },
  {
    id: 'hope-smasher',
    name: 'Hope Smasher',
    tier: 4,
    power: 'Faiblesses révélées',
    effect: ({ hopeSmasher }) =>
      `Tes ${hopeSmasher.notes} notes les moins mémorisées ont ${share(hopeSmasher.chance)} de chances d’apparaître révélées, leur nom inscrit sur le manche ; ainsi révélées, elles ne rapportent que ${share(hopeSmasher.scoreFactor)} des points.`,
    bonus: {
      label: 'Points des notes révélées',
      value: ({ hopeSmasher }) => share(hopeSmasher.scoreFactor),
    },
  },
  {
    id: 'eater-of-sanity',
    name: 'Eater of Sanity',
    tier: 5,
    power: 'Tout ou rien',
    effect: ({ eaterOfSanity }) =>
      `${percent(eaterOfSanity.scoreFactor)} sur tout le score, mais une note trouvée en plus de ${seconds(eaterOfSanity.zeroAboveMs)} s ne vaut rien.`,
    bonus: {
      label: 'Tout le score',
      value: ({ eaterOfSanity }) => percent(eaterOfSanity.scoreFactor),
    },
  },
  {
    id: 'nightmares-bearer',
    name: 'Nightmares Bearer',
    tier: 6,
    power: 'Cauchemars récurrents',
    effect: ({ nightmaresBearer }) =>
      `Tes ${nightmaresBearer.notes} notes les moins mémorisées, nimbées de violet, sortent ${nightmaresBearer.weight === 2 ? 'deux' : nightmaresBearer.weight} fois plus souvent, et rapportent ${percent(nightmaresBearer.scoreFactor)}.`,
    bonus: {
      label: 'Notes les moins mémorisées',
      value: ({ nightmaresBearer }) => percent(nightmaresBearer.scoreFactor),
    },
  },
  {
    id: 'malignant-monstrosity',
    name: 'Malignant Monstrosity',
    tier: 7,
    power: 'Compte à rebours',
    effect: ({ malignantMonstrosity }) =>
      `Chaque note porte un anneau de ${seconds(malignantMonstrosity.ringMs)} s (vide, elle est manquée), mais rapporte ${percent(malignantMonstrosity.scoreFactor)}.`,
    bonus: {
      label: 'Points de chaque note',
      value: ({ malignantMonstrosity }) => percent(malignantMonstrosity.scoreFactor),
    },
  },
  {
    id: 'mentor-of-satan',
    name: 'Mentor of Satan',
    tier: 8,
    power: 'L’épreuve ultime',
    effect: ({ mentorOfSatan }) =>
      `Seules tes ${mentorOfSatan.notes} notes les moins mémorisées sortent, chacune sous un anneau un peu plus court que ton temps de réaction moyen. Elles rapportent ${times(mentorOfSatan.scoreFactor)}.`,
    bonus: {
      label: 'Points de chaque note',
      value: ({ mentorOfSatan }) => times(mentorOfSatan.scoreFactor),
    },
  },
]

/**
 * Héros, du palier 1 au palier 8, précédés de `NO_HERO`. Ceux des paliers 1
 * à 6 se gagnent dans la campagne ; ceux des anciens paliers 7 et 8, en
 * challenge (voir `@/game/challenges`), où leurs boss se retrouvent.
 */
export const HEROES: readonly HeroInfo[] = [
  NO_HERO,
  ...ENTRIES.map(({ id, name, tier, power, effect }) => ({
    id,
    name,
    tier,
    power,
    effect: effect(heroRulesAt(1)),
  })),
]

const entryOf = (id: HeroId) => ENTRIES.find((entry) => entry.id === id)

/** Effet d'un héros à un niveau donné, ses chiffres compris. */
export const heroEffectAt = (id: HeroId, level: number): string =>
  entryOf(id)?.effect(heroRulesAt(level)) ?? NO_HERO.effect

/** Bonus qu'un héros tire de son niveau ; `null` sans héros. */
export function heroBonusAt(id: HeroId, level: number): HeroBonus | null {
  const bonus = entryOf(id)?.bonus
  return bonus ? { label: bonus.label, value: bonus.value(heroRulesAt(level)) } : null
}

const BY_ID = new Map(HEROES.map((hero) => [hero.id, hero]))

export function heroInfo(id: HeroId): HeroInfo {
  return BY_ID.get(id) ?? NO_HERO
}

export const isHeroId = (value: unknown): value is HeroId => BY_ID.has(value as HeroId)

/** D'où vient un héros : la campagne (« Palier 3 »), ou les challenges. */
export const heroOrigin = (hero: Pick<HeroInfo, 'tier'>): string =>
  hero.tier > TIERS ? 'Challenge' : `Palier ${hero.tier}`

/** Ce qu'il faut faire pour rallier un héros encore verrouillé. */
export const heroUnlockHint = (hero: Pick<HeroInfo, 'tier' | 'name'>): string =>
  hero.tier > TIERS ? `Bats ${hero.name} en challenge` : `Bats le boss du palier ${hero.tier}`
