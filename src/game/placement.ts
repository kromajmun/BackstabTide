import { COLS, key, PLAYER_ROWS } from '../engine/grid';
import type { Pos } from '../engine/types';

/** Colonnes du centre vers les bords. */
const COL_ORDER = [2, 1, 3, 0, 4].filter((c) => c < COLS);

/**
 * Case libre par défaut pour un nouveau membre du joueur :
 * corps à corps devant, allonge au milieu, distance derrière.
 */
export function defaultPlayerCell(portee: number, taken: Pos[]): Pos {
  const used = new Set(taken.map(key));
  const preferred = portee <= 1 ? 0 : portee === 2 ? 1 : 2;
  const rowsByPref = [preferred, ...[0, 1, 2].filter((r) => r !== preferred)].map(
    (i) => PLAYER_ROWS[i],
  );
  for (const row of rowsByPref) {
    for (const col of COL_ORDER) {
      const pos = { row, col };
      if (!used.has(key(pos))) return pos;
    }
  }
  throw new Error('Plateau plein');
}

/** Case libre côté ennemi pour un traître : devant d'abord. */
export function defaultEnemyCell(taken: Pos[]): Pos {
  const used = new Set(taken.map(key));
  for (const row of [2, 1, 0]) {
    for (const col of COL_ORDER) {
      const pos = { row, col };
      if (!used.has(key(pos))) return pos;
    }
  }
  throw new Error('Plateau plein');
}
