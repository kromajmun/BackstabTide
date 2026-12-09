import type { Modifier } from '../engine/modifiers';
import type { CharacterDef, Placement } from '../engine/types';

/** Couleurs de l'arène (décor en CSS, pas d'images). */
export interface IslandTheme {
  sky: string;
  ground: string;
}

export interface IslandDef {
  id: string;
  theme: IslandTheme;
  name: string;
  emoji: string;
  /** Règle spéciale de l'île, connue à l'avance. */
  rule?: string;
  /** Combats de mobs, dans l'ordre. */
  mobs: Placement[][];
  bossName: string;
  boss: Placement[];
  /** Places sur le terrain, capitaine compris (la réserve est en plus). */
  fieldSlots: number;
  /** Recrues canon proposées après le boss. */
  recruits: string[];
  /** Modificateurs de l'île, selon la composition du joueur. */
  modifiers?: (playerDefs: CharacterDef[]) => Modifier[];
}

const p = (defId: string, row: number, col: number): Placement => ({ defId, pos: { row, col } });

const FRUITS = ['logia', 'paramecia', 'zoan'];

/** Route MVP : East Blue, linéaire. Compositions à équilibrer. */
export const ISLANDS: IslandDef[] = [
  {
    id: 'shells-town',
    theme: { sky: '#9cc3e6', ground: '#c9b07c' },
    name: 'Shells Town',
    emoji: '🏰',
    mobs: [[p('soldat-marine', 1, 2)]],
    bossName: 'Capitaine Morgan',
    fieldSlots: 3,
    boss: [p('morgan', 2, 2), p('helmeppo', 2, 1), p('soldat-marine', 0, 3)],
    recruits: ['zoro', 'coby', 'helmeppo', 'morgan'],
  },
  {
    id: 'orange-town',
    theme: { sky: '#f3c58f', ground: '#c9803f' },
    name: 'Orange Town',
    emoji: '🎪',
    mobs: [[p('sbire-baggy', 2, 1), p('sbire-baggy', 2, 3)]],
    bossName: 'Baggy le Clown',
    fieldSlots: 4,
    boss: [p('baggy', 1, 2), p('cabaji', 2, 1), p('mohji', 2, 3), p('sbire-baggy', 2, 2)],
    recruits: ['nami', 'cabaji', 'mohji', 'baggy', 'alvida'],
  },
  {
    id: 'sirop',
    theme: { sky: '#a9d6a0', ground: '#5f9150' },
    name: 'Village de Sirop',
    emoji: '🌳',
    mobs: [[p('buchi', 2, 2)]],
    bossName: 'Capitaine Kuro',
    fieldSlots: 4,
    boss: [p('kuro', 2, 2), p('buchi', 2, 1), p('jango', 0, 2)],
    recruits: ['usopp', 'jango', 'kuro', 'buchi'],
  },
  {
    id: 'baratie',
    theme: { sky: '#8cc2ea', ground: '#2f6690' },
    name: 'Baratie',
    emoji: '🍽️',
    mobs: [
      [p('fullbody', 2, 2), p('soldat-marine', 1, 1)],
      [p('sbire-krieg', 2, 1), p('sbire-krieg', 2, 3), p('sbire-krieg', 1, 2)],
    ],
    bossName: 'Don Krieg',
    fieldSlots: 5,
    boss: [p('don-krieg', 1, 2), p('gin', 2, 2), p('pearl', 2, 1), p('sbire-krieg', 1, 3), p('sbire-krieg', 2, 3)],
    recruits: ['sanji', 'gin', 'zeff', 'pearl', 'fullbody', 'mihawk'],
  },
  {
    id: 'arlong-park',
    theme: { sky: '#6fc0bb', ground: '#245f63' },
    name: 'Arlong Park',
    emoji: '🦈',
    rule: 'Combat au bord de l’eau : hommes-poissons +20 % ATK, utilisateurs de fruit −20 % ATK (les deux camps).',
    mobs: [[p('sbire-arlong', 2, 1), p('sbire-arlong', 2, 3), p('sbire-arlong', 1, 2)]],
    bossName: 'Arlong',
    fieldSlots: 5,
    boss: [p('arlong', 1, 2), p('hatchan', 2, 1), p('kuroobi', 2, 3), p('chew', 0, 2)],
    recruits: ['hatchan', 'nojiko', 'kuroobi', 'chew', 'arlong'],
    modifiers: () => [
      { source: 'Eau : hommes-poissons +20 % ATK', side: 'both', traits: ['homme-poisson'], atkPct: 0.2 },
      { source: 'Eau : fruits du démon −20 % ATK', side: 'both', traits: FRUITS, atkPct: -0.2 },
    ],
  },
  {
    id: 'loguetown',
    theme: { sky: '#bfc3cc', ground: '#5f6470' },
    name: 'Loguetown',
    emoji: '⚓',
    rule: 'Ville de la Marine : sans aucun Marine sur le terrain, tout l’équipage −15 % ATK.',
    mobs: [[p('soldat-marine', 1, 1), p('soldat-marine', 1, 3), p('soldat-marine', 2, 2)]],
    bossName: 'Smoker',
    fieldSlots: 6,
    boss: [p('smoker', 2, 2), p('tashigi', 2, 1), p('soldat-marine', 1, 0), p('soldat-marine', 1, 4), p('soldat-marine', 2, 3), p('soldat-marine', 1, 2)],
    recruits: [],
    modifiers: (playerDefs) =>
      playerDefs.some((d) => d.traits.includes('marine'))
        ? []
        : [{ source: 'Aucun Marine : −15 % ATK', side: 'player', atkPct: -0.15 }],
  },
];

/** Compagnons proposés avant la première île. */
export const STARTER_RECRUITS = ['coby', 'zoro', 'nami', 'usopp', 'helmeppo'];
