import { CHARACTERS } from '../data/characters';
import { bonusCounts } from './fight';
import { benchMember, crewWith, defOf, onField, type CrewMember, type RunState } from './run';
import { countTraits, evaluateSynergies } from './synergies';
import { computeRisk, rollsTreachery } from './treachery';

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
  /**
   * La recrue arrive en réserve (ou dans la flotte) : `synergies` montre alors ce qu'elle apporterait
   * en entrant sur le terrain, en plus de ceux qui y sont déjà.
   */
  benched: boolean;
  synergies: SynergyDelta[];
  /** Membres dont le risque de départ change. */
  risks: RiskDelta[];
}

export const CANDIDATE_UID = '__candidat';

/** Ce que change le recrutement de `defId` (en remplaçant éventuellement `replaceUid`). */
export function previewRecruit(run: RunState, defId: string, replaceUid?: string): RecruitPreview {
  const crewAfter = crewWith(run, defId, CANDIDATE_UID, replaceUid);
  const benched = crewAfter.find((m) => m.uid === CANDIDATE_UID)!.bench;
  // Synergies : terrain seulement. Une recrue qui arrive en réserve n'en change aucune tout de suite :
  // on montre ce qu'elle apporterait sur le terrain.
  const fieldedAfter = benched
    ? crewAfter.map((m) => (m.uid === CANDIDATE_UID ? { ...m, bench: false } : m))
    : crewAfter;
  const touched = [
    ...CHARACTERS[defId].traits,
    ...(replaceUid ? defOf(run, run.crew.find((m) => m.uid === replaceUid)!.defId).traits : []),
  ];
  const synergies = synergyDeltas(run, run.crew, fieldedAfter, touched);

  const risks: RiskDelta[] = [];
  for (const m of crewAfter) {
    if (m.uid === CANDIDATE_UID || !rollsTreachery(run, m)) continue;
    const b = computeRisk(run, m).total;
    const a = computeRisk(run, m, crewAfter).total;
    if (a !== b) risks.push({ uid: m.uid, name: defOf(run, m.defId).name, before: b, after: a });
  }
  return { benched, synergies, risks };
}

/** Échange terrain ↔ réserve (ou flotte) : ce qu'il change aux synergies. */
export function previewSwap(run: RunState, fieldUid: string, benchUid: string): SynergyDelta[] {
  const after = benchMember(run, fieldUid, benchUid).crew;
  const traitsOf = (uid: string) => defOf(run, run.crew.find((m) => m.uid === uid)!.defId).traits;
  return synergyDeltas(run, run.crew, after, [...traitsOf(fieldUid), ...traitsOf(benchUid)]);
}

/** Paliers de synergie (terrain seulement) qui changent entre deux équipages, pour les traits `touched`. */
function synergyDeltas(run: RunState, crewBefore: CrewMember[], crewAfter: CrewMember[], touched: string[]): SynergyDelta[] {
  const emblems = bonusCounts(run);
  const evalCrew = (crew: CrewMember[]) =>
    evaluateSynergies(countTraits(onField(crew).map((m) => defOf(run, m.defId)), emblems), 'player').statuses;
  const before = new Map(evalCrew(crewBefore).map((st) => [st.traitId, st]));
  const after = new Map(evalCrew(crewAfter).map((st) => [st.traitId, st]));
  const synergies: SynergyDelta[] = [];
  for (const traitId of new Set(touched)) {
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
  return synergies;
}
