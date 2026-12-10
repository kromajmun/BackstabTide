import type { Pos } from './types';

export const ROWS = 6;
export const COLS = 5;

/** Taille d'un plateau. */
export interface BoardSize {
  rows: number;
  cols: number;
}
const DEFAULT_SIZE: BoardSize = { rows: ROWS, cols: COLS };
/** Rangées de placement de chaque camp (0 = haut du plateau). */
export const ENEMY_ROWS = [0, 1, 2];
export const PLAYER_ROWS = [3, 4, 5];

/** Ordre fixe des voisins : droits d'abord, puis diagonales. */
const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

export const key = (p: Pos): string => `${p.row},${p.col}`;

export const inBounds = (p: Pos, size = DEFAULT_SIZE): boolean =>
  p.row >= 0 && p.row < size.rows && p.col >= 0 && p.col < size.cols;

/** Distance en cases, diagonales comprises (les 8 cases autour sont à 1). */
export const distance = (a: Pos, b: Pos): number =>
  Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));

export const neighbors = (p: Pos, size = DEFAULT_SIZE): Pos[] =>
  DIRS.map(([dr, dc]) => ({ row: p.row + dr, col: p.col + dc })).filter((n) => inBounds(n, size));

/**
 * Prochaine case vers une position d'où `target` est à portée, par le plus court
 * chemin qui évite les cases occupées. null si aucun chemin.
 * À longueur égale, on préfère la case la plus proche de la cible, puis l'ordre de DIRS.
 */
/**
 * Nombre de pas vers chaque case libre pour avoir `target` à portée
 * (BFS inverse depuis les cases d'où la cible est à portée).
 */
function stepsMap(from: Pos, target: Pos, range: number, occupied: Set<string>, size: BoardSize): Map<string, number> {
  const isFree = (p: Pos) => !occupied.has(key(p)) || key(p) === key(from);
  const dist = new Map<string, number>();
  const queue: Pos[] = [];
  for (let row = 0; row < size.rows; row++) {
    for (let col = 0; col < size.cols; col++) {
      const p = { row, col };
      if (isFree(p) && distance(p, target) <= range) {
        dist.set(key(p), 0);
        queue.push(p);
      }
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    const d = dist.get(key(cur))!;
    for (const n of neighbors(cur, size)) {
      if (!isFree(n) || dist.has(key(n))) continue;
      dist.set(key(n), d + 1);
      queue.push(n);
    }
  }
  return dist;
}

/** Pas à faire (à pied, en contournant les cases occupées) pour avoir `target` à portée. Infinity si impossible. */
export function stepsToRange(
  from: Pos,
  target: Pos,
  range: number,
  occupied: Set<string>,
  size = DEFAULT_SIZE,
): number {
  if (distance(from, target) <= range) return 0;
  return stepsMap(from, target, range, occupied, size).get(key(from)) ?? Infinity;
}

export function nextStepToward(
  from: Pos,
  target: Pos,
  range: number,
  occupied: Set<string>,
  size = DEFAULT_SIZE,
): Pos | null {
  const isFree = (p: Pos) => !occupied.has(key(p)) || key(p) === key(from);
  const dist = stepsMap(from, target, range, occupied, size);

  let best: Pos | null = null;
  let bestScore: [number, number] = [Infinity, Infinity];
  for (const n of neighbors(from, size)) {
    if (!isFree(n)) continue;
    const d = dist.get(key(n));
    if (d === undefined) continue;
    const score: [number, number] = [d, distance(n, target)];
    if (score[0] < bestScore[0] || (score[0] === bestScore[0] && score[1] < bestScore[1])) {
      best = n;
      bestScore = score;
    }
  }
  return best;
}
