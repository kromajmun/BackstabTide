import {
  CAPTAIN_FRUITS,
  CAPTAIN_ORIGINS,
  CAPTAIN_STYLES,
} from '../data/captain';
import type { CharacterDef } from '../engine/types';

export const CAPTAIN_ID = 'captain';

export interface CaptainChoices {
  name: string;
  /** Mode normal seulement (le capitaine combat). */
  style: string;
  origin: string;
  /** Mode normal seulement. */
  fruit: string;
  /** Mode Flotte seulement : le capitaine reste en retrait et agit par son rêve. */
  dream?: string;
  /** Mode Flotte seulement : le premier membre, parmi les 3 starters de l'origine. */
  starter?: string;
}

export const DEFAULT_CHOICES: CaptainChoices = {
  name: 'Capitaine',
  style: CAPTAIN_STYLES[0].id,
  origin: CAPTAIN_ORIGINS[0].id,
  fruit: CAPTAIN_FRUITS[0].id,
};

const find = <T extends { id: string }>(list: T[], id: string): T =>
  list.find((x) => x.id === id) ?? list[0];

/** Construit la fiche du capitaine. `extraTraits` : traits gagnés en cours de run (Haki). */
export function buildCaptainDef(c: CaptainChoices, extraTraits: string[] = []): CharacterDef {
  const style = find(CAPTAIN_STYLES, c.style);
  const origin = find(CAPTAIN_ORIGINS, c.origin);
  const fruit = find(CAPTAIN_FRUITS, c.fruit);
  const stats = { ...style.stats };
  if (fruit.id === 'aucun') {
    stats.pv = Math.round(stats.pv * 1.15);
    stats.atk = Math.round(stats.atk * 1.1);
  }
  if (fruit.id === 'paramecia') stats.atk = Math.round(stats.atk * 1.1);

  const traits = [style.trait, origin.trait];
  if (fruit.trait) traits.push(fruit.trait);
  for (const t of extraTraits) if (!traits.includes(t)) traits.push(t);

  return {
    id: CAPTAIN_ID,
    name: c.name.trim() || 'Capitaine',
    emoji: '👒',
    traits,
    stats,
    traitriseBase: 0,
    recruitable: false,
    signature: style.signature,
  };
}
