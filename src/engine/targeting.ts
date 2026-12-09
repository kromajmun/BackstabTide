import { matchup } from './damage';
import { distance, stepsToRange } from './grid';
import type { Unit } from './types';

/**
 * Choisit une cible parmi `candidates` (ennemis vivants) :
 * 1. la plus proche À PIED : pas réels pour l'avoir à portée, en contournant les
 *    cases occupées (`occupied`), corrigés par les forces et faiblesses : une cible
 *    qu'il contre (×2) compte un pas de moins, une cible qui le contre (×0,5) un pas
 *    de plus ; 2. celle qu'il contre le mieux ; 3. la plus proche à vol d'oiseau ;
 * 4. le moins de PV ; 5. la plus à gauche ; puis règle fixe.
 * Sans `occupied`, la distance à vol d'oiseau tient lieu de pas.
 */
export function pickTarget(unit: Unit, candidates: Unit[], occupied?: Set<string>): Unit | null {
  const steps = (e: Unit) => {
    if (!occupied) return Math.max(0, distance(unit.pos, e.pos) - unit.portee);
    const s = stepsToRange(unit.pos, e.pos, unit.portee, occupied);
    // Inatteignable pour l'instant : en dernier, les plus proches d'abord.
    return Number.isFinite(s) ? s : 100 + distance(unit.pos, e.pos);
  };
  const reach = new Map(candidates.map((e) => [e.uid, steps(e) - Math.log2(matchup(unit, e))]));
  const sorted = [...candidates].sort(
    (a, b) =>
      reach.get(a.uid)! - reach.get(b.uid)! ||
      matchup(unit, b) - matchup(unit, a) ||
      distance(unit.pos, a.pos) - distance(unit.pos, b.pos) ||
      a.pv - b.pv ||
      a.pos.col - b.pos.col ||
      a.pos.row - b.pos.row ||
      a.uid.localeCompare(b.uid),
  );
  return sorted[0] ?? null;
}

export const livingEnemies = (unit: Unit, units: Unit[]): Unit[] =>
  units.filter((u) => u.side !== unit.side && u.pv > 0);

/** Opportuniste : l'ennemi le plus faible (PV), puis le plus proche. */
export function pickWeakest(unit: Unit, candidates: Unit[]): Unit | null {
  const sorted = [...candidates].sort(
    (a, b) =>
      a.pv - b.pv ||
      distance(unit.pos, a.pos) - distance(unit.pos, b.pos) ||
      a.pos.col - b.pos.col ||
      a.uid.localeCompare(b.uid),
  );
  return sorted[0] ?? null;
}
