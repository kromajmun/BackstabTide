/**
 * Capacités signature : un vocabulaire court, partagé par tous les persos.
 * Un perso en porte une (sa signature) ; les hauts paliers de certains traits
 * en accordent d'autres à leurs porteurs (capacités collectives).
 */
export type AbilityKind =
  | 'brulure'
  | 'aveuglement'
  | 'etourdissement'
  | 'riposte'
  | 'increvable'
  | 'tranchant'
  | 'rafale'
  | 'opportuniste'
  | 'vorace'
  | 'galvanise'
  | 'rempart'
  | 'rage'
  | 'foudre'
  | 'bara-bara';

/** Réglages des capacités, à équilibrer. Une seule valeur par capacité autant que possible. */
export const SIGNATURE_TUNING = {
  /** Dégâts par action de la cible = ATK du lanceur × pct, pendant `actions` actions. */
  brulure: { pct: 0.2, actions: 2 },
  /** Une attaque sur `every` : la prochaine attaque de la cible rate. */
  aveuglement: { every: 3 },
  /** Une attaque sur `every` : la cible perd sa prochaine action. */
  etourdissement: { every: 3 },
  /** Frappé au corps à corps : renvoie ATK × pct. */
  riposte: { pct: 0.35 },
  /** Ennemis adjacents à la cible : ATK × pct. */
  tranchant: { pct: 0.5 },
  /** `hits` coups à `pct` de l'ATK. */
  rafale: { hits: 2, pct: 0.6 },
  /** Récupère pct des dégâts infligés. */
  vorace: { pct: 0.3 },
  /** Début du combat : alliés adjacents +atkPct ATK. */
  galvanise: { atkPct: 0.15 },
  /** Début du combat : alliés adjacents +defFlat DEF. */
  rempart: { defFlat: 15 },
  /** +perHit ATK après chaque attaque, `max` fois. */
  rage: { perHit: 0.05, max: 4 },
  /** Une action sur `every` : éclair sur l'ennemi à la plus forte ATK, n'importe où, ATK × pct. */
  foudre: { every: 3, pct: 0.9 },
  /** Dégâts reçus des Épéistes × mult. */
  'bara-bara': { mult: 0.5 },
} as const;
