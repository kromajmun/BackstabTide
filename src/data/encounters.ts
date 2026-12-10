import type { FighterPlacement } from '../battle/types';

export interface Encounter {
  id: string;
  name: string;
  hint: string;
  enemies: FighterPlacement[];
}

const at = (defId: string, row: number, col: number): FighterPlacement => ({ defId, pos: { row, col } });

/** Combats du prototype, du plus simple au plus dur. Rangées ennemies : 0 (fond) à 2 (devant). */
export const ENCOUNTERS: Encounter[] = [
  {
    id: 'prise-en-main',
    name: '1. Prise en main',
    hint: 'Des sbires et deux tireurs, aucun sort en face : essaie tes touches.',
    enemies: [at('sbire', 2, 2), at('sbire', 2, 4), at('sbire', 2, 3), at('sbire', 1, 3), at('tireur', 0, 2), at('tireur', 0, 4)],
  },
  {
    id: 'canonniers',
    name: '2. Canonniers',
    hint: 'Les cases rouges annoncent un boulet. Interromps-le, protège-toi ou sors de la zone.',
    enemies: [at('sbire', 2, 2), at('sbire', 2, 3), at('sbire', 2, 4), at('sbire', 1, 2), at('sbire', 1, 4), at('canonnier', 0, 1), at('canonnier', 0, 5)],
  },
  {
    id: 'brutes',
    name: '3. Brutes et Médecin',
    hint: 'Le Médecin soigne beaucoup, mais met 2 s à lancer : va le chercher au fond.',
    enemies: [at('brute', 2, 2), at('brute', 2, 4), at('sbire', 2, 3), at('sbire', 1, 3), at('tireur', 0, 1), at('tireur', 0, 5), at('medecin', 0, 3)],
  },
  {
    id: 'crocodile',
    name: '4. Crocodile',
    hint: 'Son corps de sable absorbe beaucoup. Mouille-le, interromps sa tempête ou profite des 4 s qui la suivent.',
    enemies: [at('crocodile', 1, 3), at('sbire', 2, 2), at('sbire', 2, 4), at('tireur', 0, 2), at('tireur', 0, 4)],
  },
  {
    id: 'rivaux',
    name: '5. Équipage rival',
    hint: 'Quatre persos comme les tiens, un tireur et un sbire. Ils annoncent leurs sorts avant de les lancer.',
    enemies: [at('zoro', 2, 3), at('bartolomeo', 2, 2), at('ace', 1, 4), at('ener', 0, 3), at('tireur', 0, 2), at('sbire', 2, 4)],
  },
];
