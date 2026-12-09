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
}

export const CAPTAIN_ORIGINS: OriginOption[] = [
  { id: 'pirate', label: 'Pirate', trait: 'pirate',
    desc: 'Pirates : −5 traîtrise. Marines : +5 traîtrise.' },
  { id: 'marine', label: 'Marine déserteur', trait: 'marine',
    desc: 'Marines : −5 traîtrise. Pirates : +5 traîtrise.' },
  { id: 'revolutionnaire', label: 'Révolutionnaire', trait: 'revolutionnaire',
    desc: '−2 traîtrise pour tout l’équipage.' },
  { id: 'chasseur', label: 'Chasseur de primes', trait: 'chasseur-de-primes',
    desc: 'Tout l’équipage : +10 % ATK contre les boss.' },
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
