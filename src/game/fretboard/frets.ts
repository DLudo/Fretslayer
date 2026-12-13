/**
 * Cases du manche que le jeu demande. La case 0 est la corde à vide : elle se
 * joue sans doigt, et son repère se pose à gauche du sillet (voir
 * `NeckLayoutOptions.openStrings`). Tous les modes la demandent, comme
 * n'importe quelle autre case du manche.
 */

/** Case d'une corde à vide. */
export const OPEN_FRET = 0

/** Tout le manche joué : des cordes à vide à la case 12. */
export const NECK_FRETS = { min: OPEN_FRET, max: 12 } as const

/** La case est-elle celle d'une corde à vide ? */
export const isOpenFret = (fret: number): boolean => fret === OPEN_FRET

/** Case d'une note, en toutes lettres : « case 5 », ou « à vide » pour une corde à vide. */
export const fretName = (fret: number): string => (isOpenFret(fret) ? 'à vide' : `case ${fret}`)
