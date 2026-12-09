import type { Placement } from '../engine/types';

/** Combats de test pour la page de visualisation (placement fixe pour l'instant). */
export interface Scenario {
  id: string;
  name: string;
  player: Placement[];
  enemy: Placement[];
}

const mugiwaras: Placement[] = [
  { defId: 'zoro', pos: { row: 3, col: 1 } },
  { defId: 'sanji', pos: { row: 3, col: 3 } },
  { defId: 'nami', pos: { row: 4, col: 2 } },
  { defId: 'usopp', pos: { row: 5, col: 2 } },
];

export const SCENARIOS: Scenario[] = [
  {
    id: 'arlong-park',
    name: 'Arlong Park',
    player: mugiwaras,
    enemy: [
      { defId: 'hatchan', pos: { row: 2, col: 1 } },
      { defId: 'arlong', pos: { row: 2, col: 2 } },
      { defId: 'kuroobi', pos: { row: 2, col: 3 } },
      { defId: 'chew', pos: { row: 0, col: 2 } },
    ],
  },
  {
    id: 'loguetown',
    name: 'Loguetown (Smoker, Logia)',
    player: mugiwaras,
    enemy: [
      { defId: 'smoker', pos: { row: 2, col: 2 } },
      { defId: 'tashigi', pos: { row: 2, col: 1 } },
      { defId: 'soldat-marine', pos: { row: 1, col: 0 } },
      { defId: 'soldat-marine', pos: { row: 1, col: 4 } },
    ],
  },
  {
    id: 'loguetown-coby',
    name: 'Loguetown avec Coby (granite marin)',
    player: [...mugiwaras, { defId: 'coby', pos: { row: 3, col: 2 } }],
    enemy: [
      { defId: 'smoker', pos: { row: 2, col: 2 } },
      { defId: 'tashigi', pos: { row: 2, col: 1 } },
      { defId: 'soldat-marine', pos: { row: 1, col: 0 } },
      { defId: 'soldat-marine', pos: { row: 1, col: 4 } },
    ],
  },
];
