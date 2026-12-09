import { CHARACTERS } from '../data/characters';
import { CAPTAIN_ID } from './captain';
import { emblemCounts } from './fight';
import { crewWith, defOf, onField, type CrewMember, type RunState } from './run';
import { countTraits, evaluateSynergies } from './synergies';
import { computeRisk } from './treachery';

export interface SynergyDelta {
  traitId: string;
  label: string;
  before: number;
  after: number;
  thresholds: number[];
  tierBefore: number;
  tierAfter: number;
  /** Effet du palier atteint après le recrutement (null si aucun). */
  desc: string | null;
}

export interface RiskDelta {
  uid: string;
  name: string;
  before: number;
  after: number;
}

export interface RecruitPreview {
  synergies: SynergyDelta[];
  /** Membres dont le risque de départ change. */
  risks: RiskDelta[];
}

export const CANDIDATE_UID = '__candidat';

/** Ce que change le recrutement de `defId` (en remplaçant éventuellement `replaceUid`). */
export function previewRecruit(run: RunState, defId: string, replaceUid?: string): RecruitPreview {
  const crewAfter = crewWith(run, defId, CANDIDATE_UID, replaceUid);
  const emblems = emblemCounts(run);
  // Synergies : terrain seulement (une recrue qui arrive en réserve n'en change aucune).
  const evalCrew = (crew: CrewMember[]) =>
    evaluateSynergies(countTraits(onField(crew).map((m) => defOf(run, m.defId)), emblems), 'player').statuses;
  const before = new Map(evalCrew(run.crew).map((st) => [st.traitId, st]));
  const after = new Map(evalCrew(crewAfter).map((st) => [st.traitId, st]));

  const touched = new Set([
    ...CHARACTERS[defId].traits,
    ...(replaceUid ? defOf(run, run.crew.find((m) => m.uid === replaceUid)!.defId).traits : []),
  ]);
  const synergies: SynergyDelta[] = [];
  for (const traitId of touched) {
    const b = before.get(traitId);
    const a = after.get(traitId);
    const ref = a ?? b;
    if (!ref) continue; // trait sans paliers
    const countB = b?.count ?? 0;
    const countA = a?.count ?? 0;
    if (countA === countB) continue;
    synergies.push({
      traitId,
      label: ref.label,
      before: countB,
      after: countA,
      thresholds: ref.thresholds,
      tierBefore: b?.activeTier ?? -1,
      tierAfter: a?.activeTier ?? -1,
      desc: a?.activeDesc ?? null,
    });
  }
  synergies.sort((x, y) => y.tierAfter - y.tierBefore - (x.tierAfter - x.tierBefore) || x.label.localeCompare(y.label));

  const risks: RiskDelta[] = [];
  for (const m of crewAfter) {
    if (m.uid === CANDIDATE_UID || m.defId === CAPTAIN_ID) continue;
    const b = computeRisk(run, m).total;
    const a = computeRisk(run, m, crewAfter).total;
    if (a !== b) risks.push({ uid: m.uid, name: defOf(run, m.defId).name, before: b, after: a });
  }
  return { synergies, risks };
}
