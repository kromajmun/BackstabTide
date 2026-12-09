import { TRAITS } from '../data/traits';
import { CAPTAIN_ID } from './captain';
import {
  boonCount,
  defOf,
  hasDream,
  type RollReport,
  type CrewMember,
  type RollLine,
  type RunState,
} from './run';
import { rngFor } from './seed';

/** Valeurs à équilibrer. */
export const RISK_TUNING = {
  rival: 20,
  factionTension: 5,
  originBonus: 5,
  sharedAffiliation: 3,
  sharedAffiliationMax: 9,
  support: 3,
  revolutionnaire: 2,
  sake: 5,
  /** Échec critique si jet ≤ risque / 10. */
  criticalDivisor: 10,
  /** Capitaine en réserve : + pour chaque membre, tant qu'il y reste. */
  captainBenched: 3,
  /** Intention : −1 par combattant à chaque victoire contre un boss, +1 par réserviste à chaque victoire. */
  bondPerWin: 1,
  sulkPerWin: 1,
  /** Mode Flotte, deuil : −3 d'intention par mort pour chaque survivant, +10 pour ses ennemis jurés. */
  mourning: 3,
  rivalDeath: 10,
  /** Mode Flotte : rancune d'un perso nommé du boss qu'on n'a pas invité (+10 d'intention, pour la run). */
  grudge: 10,
};

/** Chance (en %) que le départ soit une trahison : le perso rejoint le boss. */
export function betrayChance(risk: number): number {
  if (risk <= 0) return 0;
  return Math.min(risk, Math.max(1, Math.ceil(risk / RISK_TUNING.criticalDivisor)));
}

/** Rêve Justice : aucune trahison, un échec critique devient un simple départ. */
export const canBetray = (run: RunState) => !hasDream(run, 'justice');

/** Fait le jet après le boss : ni le capitaine, ni (mode Flotte) les membres de la flotte. */
export const rollsTreachery = (run: RunState, m: CrewMember) => m.defId !== CAPTAIN_ID && !(run.flotte && m.bench);

export interface RiskLine {
  label: string;
  value: number;
}

export interface Risk {
  total: number;
  lines: RiskLine[];
  /** Risque de trahison (%), inclus dans le total. */
  betray: number;
}

/**
 * Risque de départ d'un membre à la prochaine arrivée, avec le détail :
 * son intention de trahir + les modificateurs actifs (ce qui est à bord en ce moment).
 */
export function computeRisk(run: RunState, member: CrewMember, crew: CrewMember[] = run.crew): Risk {
  const T = RISK_TUNING;
  const def = defOf(run, member.defId);
  // Mode Flotte : la flotte n'a aucun effet sur le risque des autres.
  const others = crew
    .filter((m) => m.uid !== member.uid && !(run.flotte && m.bench))
    .map((m) => defOf(run, m.defId));
  const has = (t: string) => def.traits.includes(t);
  const lines: RiskLine[] = [{ label: 'Intention de trahir', value: member.intention }];
  const add = (label: string, value: number) => {
    if (value !== 0) lines.push({ label, value });
  };

  for (const o of others) {
    if (def.rivals?.includes(o.id) || o.rivals?.includes(def.id)) {
      add(`Ennemi juré : ${o.name}`, T.rival);
    }
  }

  const tension =
    (has('marine') && others.some((o) => o.traits.includes('pirate'))) ||
    (has('pirate') && others.some((o) => o.traits.includes('marine')));
  if (tension) add('Tensions Marine / Pirates', T.factionTension);

  const origin = run.captain.origin;
  if (origin === 'pirate' || origin === 'marine') {
    const same = has(origin);
    const opposite = has(origin === 'pirate' ? 'marine' : 'pirate');
    const label = origin === 'pirate' ? 'Capitaine pirate' : 'Capitaine ex-Marine';
    if (same) add(label, -T.originBonus);
    else if (opposite) add(label, T.originBonus);
  }

  const shared = others.filter(
    (o) =>
      o.id !== CAPTAIN_ID &&
      o.traits.some((t) => TRAITS[t]?.family === 'affiliation' && def.traits.includes(t)),
  ).length;
  add("Liens d'équipage", -Math.min(T.sharedAffiliationMax, shared * T.sharedAffiliation));

  const supports = others.filter((o) => o.traits.includes('support')).length;
  add('Supports (glue guys)', -supports * T.support);

  if (origin === 'revolutionnaire') add('Capitaine révolutionnaire', -T.revolutionnaire);
  add('Sake de fraternité', -boonCount(run, 'sake') * T.sake);
  add('Moral en berne', run.moral);
  if (crew.some((m) => m.defId === CAPTAIN_ID && m.bench)) add('Capitaine en réserve', T.captainBenched);

  const total = Math.max(0, Math.min(100, lines.reduce((s, l) => s + l.value, 0)));
  return { total, lines, betray: canBetray(run) ? betrayChance(total) : 0 };
}

/**
 * Jets de traîtrise, après la victoire contre le boss d'une île.
 * Au plus un départ : si plusieurs jets échouent, seul le plus bas compte.
 * Échec critique → le perso rejoindra le boss de l'île suivante.
 */
export function rollTreachery(run: RunState): {
  report: RollReport;
  crew: CrewMember[];
  banned: string[];
  traitors: string[];
} {
  const unchanged = { crew: run.crew, banned: run.banned, traitors: [] as string[] };
  if (run.noDepartureNext) {
    return { ...unchanged, report: { protectedBySoudee: true, lines: [], departed: null } };
  }
  const rng = rngFor(run.seed, 'arrival', run.islandIndex);
  const lines: RollLine[] = run.crew
    .filter((m) => rollsTreachery(run, m))
    .map((m) => {
      const risk = computeRisk(run, m).total;
      const roll = 1 + Math.floor(rng() * 100);
      return { uid: m.uid, name: defOf(run, m.defId).name, risk, roll, outcome: 'reste' };
    });

  const fails = lines.filter((l) => l.roll <= l.risk);
  if (fails.length === 0) {
    return { ...unchanged, report: { protectedBySoudee: false, lines, departed: null } };
  }
  const worst = fails.reduce((a, b) => (b.roll < a.roll ? b : a));
  const critical = canBetray(run) && worst.roll <= betrayChance(worst.risk);
  for (const l of fails) l.outcome = 'echec-sans-effet';
  worst.outcome = critical ? 'trahit' : 'part';

  const member = run.crew.find((m) => m.uid === worst.uid)!;
  return {
    crew: run.crew.filter((m) => m.uid !== worst.uid),
    banned: [...run.banned, member.defId],
    traitors: critical ? [member.defId] : [],
    report: {
      protectedBySoudee: false,
      lines,
      departed: { defId: member.defId, name: worst.name, critical },
    },
  };
}
