import type { AbilityKind } from '../engine/abilities';
import type { Stats } from '../engine/types';

export interface CaptainOption {
  id: string;
  label: string;
  desc: string;
}

export interface StyleOption extends CaptainOption {
  trait: string;
  stats: Stats;
  /** Capacité signature du capitaine, donnée par son style. */
  signature: AbilityKind;
}

export const CAPTAIN_STYLES: StyleOption[] = [
  { id: 'epeiste', label: 'Épéiste', trait: 'epeiste', signature: 'tranchant', desc: 'Ignore une partie de la DEF.',
    stats: { pv: 620, atk: 62, def: 25, vit: 6, portee: 1 } },
  { id: 'bagarreur', label: 'Bagarreur', trait: 'bagarreur', signature: 'riposte', desc: 'Solide, encaisse en première ligne.',
    stats: { pv: 720, atk: 55, def: 35, vit: 5, portee: 1 } },
  { id: 'tireur', label: 'Tireur', trait: 'tireur', signature: 'aveuglement', desc: 'Fragile, frappe de loin.',
    stats: { pv: 460, atk: 52, def: 15, vit: 8, portee: 4 } },
  { id: 'support', label: 'Support', trait: 'support', signature: 'galvanise', desc: 'Soigne, réduit la traîtrise de l’équipage.',
    stats: { pv: 520, atk: 42, def: 20, vit: 7, portee: 2 } },
];

export interface OriginOption extends CaptainOption {
  trait: string;
  /** Mode Flotte : les 3 starters proposés à la création (budget d'East Blue). */
  starters: string[];
}

export const CAPTAIN_ORIGINS: OriginOption[] = [
  { id: 'pirate', label: 'Pirate', trait: 'pirate', starters: ['nami', 'usopp', 'buchi'],
    desc: 'Pirates : −5 traîtrise. Marines : +5 traîtrise.' },
  { id: 'marine', label: 'Marine déserteur', trait: 'marine', starters: ['coby', 'helmeppo', 'tashigi'],
    desc: 'Marines : −5 traîtrise. Pirates : +5 traîtrise.' },
  { id: 'revolutionnaire', label: 'Révolutionnaire', trait: 'revolutionnaire', starters: ['hack', 'belo-betty', 'lindbergh'],
    desc: '−2 traîtrise pour tout l’équipage.' },
  { id: 'chasseur', label: 'Chasseur de primes', trait: 'chasseur-de-primes', starters: ['zoro', 'johnny', 'yosaku'],
    desc: 'Tout l’équipage : +10 % ATK contre les boss.' },
];

/** Mode Flotte : le rêve du capitaine améliore un seul système, sans contrepartie. */
export type DreamId = 'nakama' | 'plus-fort' | 'liberte' | 'justice';

export interface DreamOption extends CaptainOption {
  id: DreamId;
  emoji: string;
  /** Effet sur l'équipage. */
  effect: string;
}

/** Valeurs des rêves, à équilibrer. */
export const DREAM_TUNING = {
  /** Nakama : deuil multiplié. */
  nakamaMourning: 2,
  /** Devenir le plus fort : ATK de tout l'équipage. */
  /** Devenir le plus fort : ATK de tout l'équipage, par boss vaincu dans la run. */
  plusFortAtkPerBoss: 0.05,
};

export const CAPTAIN_DREAMS: DreamOption[] = [
  { id: 'nakama', emoji: '🤝', label: 'Nakama', desc: '« Personne n’est laissé en arrière. »',
    effect: 'La flotte ne boude plus. Deuil doublé.' },
  { id: 'plus-fort', emoji: '💪', label: 'Devenir le plus fort', desc: '« Je serai le meilleur. »',
    effect: `+${DREAM_TUNING.plusFortAtkPerBoss * 100} % ATK pour tout l’équipage par boss vaincu (cumulable).` },
  { id: 'liberte', emoji: '🧭', label: 'Liberté', desc: '« La mer n’a pas de maître. »',
    effect: '+1 choix de recrue et +1 choix de boon.' },
  { id: 'justice', emoji: '⚖️', label: 'Justice', desc: '« Chacun paiera pour ses crimes. »',
    effect: 'Aucune trahison : un échec critique devient un simple départ.' },
];

export interface FruitOption extends CaptainOption {
  trait: string | null;
}

export const CAPTAIN_FRUITS: FruitOption[] = [
  { id: 'aucun', label: 'Aucun fruit', trait: null, desc: '+15 % PV, +10 % ATK. Aucune faiblesse.' },
  { id: 'logia', label: 'Logia', trait: 'logia', desc: 'Intangible face aux attaquants sans Haki. Faible au granite marin.' },
  { id: 'paramecia', label: 'Paramecia', trait: 'paramecia', desc: '+10 % ATK. Faible au granite marin.' },
  { id: 'zoan', label: 'Zoan', trait: 'zoan', desc: 'Se transforme sous 50 % PV. Faible au granite marin.' },
];
