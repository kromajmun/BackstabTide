import type { CombatResult } from '../engine/types';

/** Bilan d'un perso du joueur sur un combat (ou cumulé). */
export interface UnitTally {
  dealt: number;
  taken: number;
  healed: number;
  kos: number;
  /** Plus gros coup porté. */
  biggest: number;
}

export interface BiggestHit {
  defId: string;
  targetName: string;
  amount: number;
}

/** Trace d'un combat, gagné ou perdu, gardée dans la run. */
export interface FightRecord {
  island: number;
  kind: 'mob' | 'boss';
  won: boolean;
  turns: number;
  /** Par defId (persos du joueur uniquement). */
  units: Record<string, UnitTally>;
  biggest: BiggestHit | null;
}

export const emptyTally = (): UnitTally => ({ dealt: 0, taken: 0, healed: 0, kos: 0, biggest: 0 });

/** Résume un combat simulé, uniquement depuis son journal. */
export function summarizeCombat(result: CombatResult, kind: 'mob' | 'boss', island: number): FightRecord {
  const byUid = new Map(result.initial.map((u) => [u.uid, u]));
  const units: Record<string, UnitTally> = {};
  const mine = (uid: string) => byUid.get(uid)?.side === 'player';
  const tally = (uid: string) => (units[byUid.get(uid)!.defId] ??= emptyTally());
  const lastHitBy = new Map<string, string>();
  let biggest: BiggestHit | null = null;

  for (const { event: e } of result.steps) {
    switch (e.type) {
      case 'attack':
      case 'burn': {
        const from = e.type === 'attack' ? e.uid : e.sourceUid;
        const to = e.type === 'attack' ? e.targetUid : e.uid;
        const amount = e.type === 'attack' ? e.damage : e.amount;
        lastHitBy.set(to, from);
        if (mine(from)) {
          const t = tally(from);
          t.dealt += amount;
          t.biggest = Math.max(t.biggest, amount);
          if (!biggest || amount > biggest.amount) {
            biggest = { defId: byUid.get(from)!.defId, targetName: byUid.get(to)?.name ?? '?', amount };
          }
        }
        if (mine(to)) tally(to).taken += amount;
        break;
      }
      case 'heal':
        if (mine(e.uid)) tally(e.uid).healed += e.amount;
        break;
      case 'ko': {
        const killer = lastHitBy.get(e.uid);
        if (killer && mine(killer) && !mine(e.uid)) tally(killer).kos++;
        break;
      }
    }
  }
  return { island, kind, won: result.winner === 'player', turns: result.turns, units, biggest };
}

/** Cumul de toute la run, par defId. */
export function aggregate(history: FightRecord[]): Record<string, UnitTally> {
  const total: Record<string, UnitTally> = {};
  for (const f of history) {
    for (const [defId, t] of Object.entries(f.units)) {
      const acc = (total[defId] ??= emptyTally());
      acc.dealt += t.dealt;
      acc.taken += t.taken;
      acc.healed += t.healed;
      acc.kos += t.kos;
      acc.biggest = Math.max(acc.biggest, t.biggest);
    }
  }
  return total;
}

export function biggestOf(history: FightRecord[]): BiggestHit | null {
  let best: BiggestHit | null = null;
  for (const f of history) if (f.biggest && (!best || f.biggest.amount > best.amount)) best = f.biggest;
  return best;
}
