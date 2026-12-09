import { BOONS, type BoonDef } from '../data/boons';
import { CAPTAIN_ORIGINS, DREAM_TUNING, type DreamId } from '../data/captain';
import { CHARACTERS, RECRUITABLE_IDS } from '../data/characters';
import { ISLANDS, STARTER_RECRUITS } from '../data/islands';
import { TRAITS } from '../data/traits';
import { key } from '../engine/grid';
import type { CharacterDef, Pos } from '../engine/types';
import { buildCaptainDef, CAPTAIN_ID, type CaptainChoices } from './captain';
import { defaultPlayerCell } from './placement';
import { pickN, rngFor } from './seed';
import type { FightRecord } from './runStats';
import { RISK_TUNING, rollTreachery } from './treachery';

/** Places de réserve au départ (augmentées par le boon Cabine supplémentaire). */
export const RESERVE_BASE = 1;

/** Position d'un réserviste : hors plateau. */
export const BENCH_POS: Pos = { row: -1, col: -1 };

export const SCORE = {
  mobWin: 20,
  bossWin: 100,
  defeat: -25,
  moralPerDefeat: 5,
};

/**
 * Ordre d'une île : arrivée → mobs → boon → boss → jet (traîtrise) → vaincu → recrutement.
 * Mode Flotte : la phase « vaincu » devient l'invitation (un des persos nommés du boss rejoint l'équipage),
 * et à Shells Town un recrutement a lieu entre le boon et le boss (le starter arrive seul).
 */
export type Phase =
  | 'start-recruit'
  | 'arrival'
  | 'prefight'
  | 'combat'
  | 'boon'
  | 'jet'
  | 'vaincu'
  | 'recruit'
  /** Mode Flotte, Shells Town : recrutement avant le boss. */
  | 'boss-recruit'
  | 'won'
  /** Run abandonnée : bilan, puis nouvelle partie. */
  | 'abandoned';

export interface CrewMember {
  uid: string;
  defId: string;
  /** Îles terminées ensemble (bilan de run seulement, sans effet sur la traîtrise). */
  islands: number;
  pos: Pos;
  /** En réserve : ne combat pas, ne compte pas pour les synergies. */
  bench: boolean;
  /**
   * Intention de trahir (0–100), propre au perso et durable : part de sa traîtrise de base,
   * baisse quand il gagne sur le terrain, monte quand il regarde gagner depuis la réserve.
   * Les facteurs liés à l'équipage s'y ajoutent en modificateurs actifs (voir computeRisk).
   */
  intention: number;
}

export interface BoonPick {
  id: string;
  trait?: string;
}

export type RollOutcome = 'reste' | 'part' | 'trahit' | 'echec-sans-effet';

export interface RollLine {
  uid: string;
  name: string;
  risk: number;
  roll: number;
  outcome: RollOutcome;
}

export interface RollReport {
  protectedBySoudee: boolean;
  lines: RollLine[];
  departed: { defId: string; name: string; critical: boolean } | null;
}

export interface RunState {
  version: 1;
  seed: number;
  captain: CaptainChoices;
  crew: CrewMember[];
  islandIndex: number;
  /** 0..mobs.length-1 = mobs, mobs.length = boss. */
  fightIndex: number;
  phase: Phase;
  boons: BoonPick[];
  /** Persos partis : plus jamais proposés (sauf Vivre Card). */
  banned: string[];
  /** Traîtres qui rejoignent le boss de l'île en cours (désignés au jet de fin de l'île précédente). */
  traitors: string[];
  /** Malus de traîtrise temporaire, appliqué au prochain jet (après le boss). */
  moral: number;
  defeats: number;
  score: number;
  recruitOffers: string[];
  /** Ennemi vaincu qui propose de rejoindre l'équipage (phase 'vaincu'). */
  vanquishedOffer: string | null;
  boonOffers: BoonPick[];
  /** Dernier jet de traîtrise (après la victoire contre le boss). */
  rolls: RollReport | null;
  noDepartureNext: boolean;
  festin: boolean;
  extraRecruitChoices: number;
  nextUid: number;
  /** Tous les combats joués, défaites comprises (bilan de fin de run). */
  history: FightRecord[];
  /** Départs en route, dans l'ordre. */
  departures: Departure[];
  /**
   * Mode Flotte : mort définitive, invitation après le boss, et la réserve devient la flotte :
   * illimitée, sans jet de traîtrise ni effet sur le risque des autres (ses membres boudent quand même).
   */
  flotte: boolean;
  /** Morts au combat (mode Flotte), dans l'ordre. */
  deaths: Death[];
  /** Rancune (mode Flotte) : intention de trahir en plus, par defId, gardée pour la run. */
  grudges: Record<string, number>;
  /** Persos nommés du boss vaincu qu'on peut inviter (mode Flotte, phase 'vaincu'). */
  inviteOffers: string[];
}

export interface Death {
  defId: string;
  name: string;
  island: number;
}

export interface Departure {
  defId: string;
  name: string;
  island: number;
  critical: boolean;
}

// ---------------------------------------------------------------------------
// Lecture

export const currentIsland = (run: RunState) => ISLANDS[run.islandIndex];

/**
 * Mode Flotte : le capitaine reste en retrait. Il n'est pas sur le plateau, n'occupe aucune place,
 * ne meurt ni ne trahit : il agit par son origine et son rêve.
 */
export const captainRetired = (run: RunState) => run.flotte;

/** Rêve du capitaine (mode Flotte seulement). */
export const hasDream = (run: RunState, id: DreamId) => run.flotte && run.captain.dream === id;

export const originOf = (run: RunState) =>
  CAPTAIN_ORIGINS.find((o) => o.id === run.captain.origin) ?? CAPTAIN_ORIGINS[0];

export const isBossFight = (run: RunState) => run.fightIndex >= currentIsland(run).mobs.length;

export const captainDef = (run: RunState): CharacterDef =>
  buildCaptainDef(run.captain, run.boons.some((b) => b.id === 'haki') ? ['haki'] : []);

export const defOf = (run: RunState, defId: string): CharacterDef =>
  defId === CAPTAIN_ID ? captainDef(run) : CHARACTERS[defId];

export const allies = (run: RunState) => run.crew.filter((m) => m.defId !== CAPTAIN_ID);

export const boonCount = (run: RunState, id: string) => run.boons.filter((b) => b.id === id).length;

export const onField = (crew: CrewMember[]) => crew.filter((m) => !m.bench);
export const inReserve = (crew: CrewMember[]) => crew.filter((m) => m.bench);

/** Île pour laquelle on compose l'équipage : la suivante pendant le recrutement. */
function targetIsland(run: RunState) {
  if (run.phase === 'start-recruit') return ISLANDS[0];
  if (run.phase === 'vaincu' || run.phase === 'recruit') return ISLANDS[Math.min(run.islandIndex + 1, ISLANDS.length - 1)];
  return currentIsland(run);
}

/**
 * Places sur le terrain, capitaine compris. Mode Flotte : le capitaine en retrait n'en prend pas,
 * et l'île a une place de moins.
 */
export const fieldSlots = (run: RunState) => targetIsland(run).fieldSlots - (captainRetired(run) ? 1 : 0);
/** Mode Flotte : la réserve (la flotte) est illimitée. */
export const reserveSlots = (run: RunState) => (run.flotte ? Infinity : RESERVE_BASE + boonCount(run, 'cabine'));
/** Taille max de l'équipage, capitaine compris. */
export const maxCrew = (run: RunState) => fieldSlots(run) + reserveSlots(run);

const clampIntention = (x: number) => Math.max(0, Math.min(100, x));

/** Intention d'un nouveau venu : sa traîtrise de base, plus sa rancune éventuelle (mode Flotte). */
const freshIntention = (run: RunState, defId: string) =>
  clampIntention(CHARACTERS[defId].traitriseBase + (run.grudges[defId] ?? 0));

/** Persos qu'on ne peut plus proposer : à bord, partis ou morts. */
function unavailable(run: RunState): Set<string> {
  return new Set([
    ...run.crew.map((m) => m.defId),
    ...run.banned,
    ...run.deaths.map((d) => d.defId),
  ]);
}

/**
 * Équipage après l'arrivée de `defId`. Il prend la place du membre remplacé,
 * sinon une case libre sur le terrain, sinon la réserve.
 */
export function crewWith(run: RunState, defId: string, uid: string, replaceUid?: string): CrewMember[] {
  const replaced = replaceUid ? run.crew.find((m) => m.uid === replaceUid) : undefined;
  const crew = run.crew.filter((m) => m.uid !== replaceUid);
  const fresh = { uid, defId, islands: 0, intention: freshIntention(run, defId) };
  if (replaced) return [...crew, { ...fresh, pos: replaced.pos, bench: replaced.bench }];
  const field = onField(crew);
  if (field.length >= fieldSlots(run)) return [...crew, { ...fresh, pos: BENCH_POS, bench: true }];
  const pos = defaultPlayerCell(CHARACTERS[defId].stats.portee, field.map((m) => m.pos));
  return [...crew, { ...fresh, pos, bench: false }];
}

// ---------------------------------------------------------------------------
// Offres

function recruitOffers(run: RunState, pool: string[] | null): string[] {
  // Rêve Liberté : +1 choix.
  const n = 3 + run.extraRecruitChoices + (hasDream(run, 'liberte') ? 1 : 0);
  const taken = unavailable(run);
  const ok = (id: string) => !taken.has(id);
  const rng = rngFor(run.seed, 'recruit', run.phase, run.islandIndex);
  const weight = (id: string) => (CHARACTERS[id].rare ? 0.25 : 1);

  if (pool) return pickN(pool.filter(ok), n, rng, weight);

  const canon = currentIsland(run).recruits.filter(ok);
  const picked = pickN(canon, Math.min(canon.length, n - 1), rng, weight);
  const others = RECRUITABLE_IDS.filter((id) => ok(id) && !picked.includes(id));
  return [...picked, ...pickN(others, n - picked.length, rng, weight)];
}

function boonOffers(run: RunState): BoonPick[] {
  const rng = rngFor(run.seed, 'boons', run.islandIndex);
  const crewTraits = [...new Set(run.crew.flatMap((m) => defOf(run, m.defId).traits))].filter(
    (t) => TRAITS[t]?.tiers,
  );
  const available = BOONS.filter(
    (b: BoonDef) =>
      !(b.unique && run.boons.some((x) => x.id === b.id)) &&
      !(b.id === 'vivre-card' && run.banned.length === 0) &&
      !(b.id === 'cabine' && run.flotte) &&
      // Le Haki va au capitaine : rien à éveiller quand il reste en retrait.
      !(b.id === 'haki' && captainRetired(run)) &&
      !(b.needsTrait && crewTraits.length === 0),
  );
  return pickN(available, 3 + (hasDream(run, 'liberte') ? 1 : 0), rng).map((b) =>
    b.needsTrait ? { id: b.id, trait: pickN(crewTraits, 1, rng)[0] } : { id: b.id },
  );
}

// ---------------------------------------------------------------------------
// Transitions (fonctions pures)

export function newRun(captain: CaptainChoices, seed: number, flotte = false): RunState {
  const run: RunState = {
    version: 1,
    seed,
    captain,
    crew: [],
    islandIndex: 0,
    fightIndex: 0,
    phase: 'start-recruit',
    boons: [],
    banned: [],
    traitors: [],
    moral: 0,
    defeats: 0,
    score: 0,
    recruitOffers: [],
    vanquishedOffer: null,
    boonOffers: [],
    rolls: null,
    noDepartureNext: false,
    festin: false,
    extraRecruitChoices: 0,
    nextUid: 1,
    history: [],
    departures: [],
    flotte,
    deaths: [],
    grudges: {},
    inviteOffers: [],
  };
  if (captainRetired(run)) {
    // Mode Flotte : le capitaine reste en retrait, le starter arrive seul à Shells Town (recrutement avant le boss).
    const origin = originOf(run);
    const starter = captain.starter && origin.starters.includes(captain.starter) ? captain.starter : origin.starters[0];
    run.crew = crewWith(run, starter, `m${run.nextUid}`);
    run.nextUid++;
    return startIsland(run, 0);
  }
  const def = buildCaptainDef(captain);
  run.crew = [
    { uid: CAPTAIN_ID, defId: CAPTAIN_ID, islands: 0, pos: defaultPlayerCell(def.stats.portee, []), bench: false, intention: 0 },
  ];
  run.recruitOffers = recruitOffers(run, STARTER_RECRUITS);
  return run;
}

function startIsland(run: RunState, index: number): RunState {
  // Les traîtres éventuels ont été désignés au jet de fin de l'île précédente.
  const next: RunState = { ...run, islandIndex: index, fightIndex: 0, festin: false, phase: 'arrival' };
  return { ...next, crew: fitField(next) };
}

/** Jet de traîtrise après la victoire contre le boss : un traître rejoindra le boss de l'île suivante. */
function rollAfterBoss(run: RunState): RunState {
  const r = rollTreachery({ ...run, traitors: [] });
  return {
    ...run,
    phase: 'jet',
    crew: r.crew,
    banned: r.banned,
    traitors: r.traitors,
    rolls: r.report,
    moral: 0,
    noDepartureNext: false,
    departures: r.report.departed
      ? [...run.departures, { ...r.report.departed, island: run.islandIndex }]
      : run.departures,
  };
}

/** Après l'écran du jet : le vaincu (ou l'invitation, mode Flotte) s'il y en a un, sinon le recrutement. */
export function leaveRolls(run: RunState): RunState {
  if (run.flotte) {
    const offers = inviteOffers(run);
    return offers.length ? { ...run, phase: 'vaincu', inviteOffers: offers } : enterRecruit(run);
  }
  const offer = vanquishedOffer(run);
  if (offer) return { ...run, phase: 'vaincu', vanquishedOffer: offer };
  return enterRecruit(run);
}

/** Si l'île a moins de places que de persos sur le terrain, les derniers passent en réserve. */
function fitField(run: RunState): CrewMember[] {
  let extra = onField(run.crew).length - fieldSlots(run);
  if (extra <= 0) return run.crew;
  return [...run.crew].reverse().map((m) => {
    if (extra <= 0 || m.bench || m.defId === CAPTAIN_ID) return m;
    extra--;
    return { ...m, bench: true, pos: BENCH_POS };
  }).reverse();
}

function enterRecruit(run: RunState): RunState {
  const next: RunState = { ...run, phase: 'recruit', vanquishedOffer: null, inviteOffers: [] };
  return { ...next, recruitOffers: recruitOffers(next, null) };
}

export function recruit(run: RunState, defId: string, replaceUid?: string): RunState {
  if (run.flotte && run.phase === 'vaincu') return invite(run, defId);
  if (!replaceUid && run.crew.length >= maxCrew(run)) {
    throw new Error('Équipage plein : choisir qui remplacer');
  }
  const crew = crewWith(run, defId, `m${run.nextUid}`, replaceUid);
  const next = { ...run, crew, nextUid: run.nextUid + 1 };
  if (run.phase === 'vaincu') return enterRecruit(next);
  if (run.phase === 'boss-recruit') return { ...next, phase: 'prefight', extraRecruitChoices: 0 };
  return leaveRecruit({ ...next, extraRecruitChoices: 0 });
}

/**
 * Mode Flotte, après le boss : `defId` rejoint l'équipage, sur le terrain s'il reste une place, sinon dans la flotte.
 * Les autres persos nommés affrontés repartent avec de la rancune.
 */
function invite(run: RunState, defId: string): RunState {
  const grudges = { ...run.grudges };
  for (const id of run.inviteOffers) {
    if (id !== defId) grudges[id] = (grudges[id] ?? 0) + RISK_TUNING.grudge;
  }
  // L'invité garde sa rancune passée, mais n'en gagne pas.
  const crew = crewWith(run, defId, `m${run.nextUid}`);
  return enterRecruit({ ...run, grudges, crew, nextUid: run.nextUid + 1 });
}

const leaveRecruit = (run: RunState): RunState =>
  run.phase === 'start-recruit' ? startIsland(run, 0) : startIsland(run, run.islandIndex + 1);

export const leaveArrival = (run: RunState): RunState => ({ ...run, phase: 'prefight' });

/**
 * Pose un perso sur une case du terrain. Case occupée → échange.
 * Depuis la réserve : prend la place de l'occupant (qui passe en réserve),
 * ou une case libre s'il reste une place sur le terrain.
 */
export function moveMember(run: RunState, uid: string, pos: Pos): RunState {
  const mover = run.crew.find((m) => m.uid === uid);
  if (!mover) return run;
  const other = onField(run.crew).find((m) => m.uid !== uid && key(m.pos) === key(pos));
  if (!mover.bench) {
    return {
      ...run,
      crew: run.crew.map((m) =>
        m.uid === uid ? { ...m, pos } : m === other ? { ...m, pos: mover.pos } : m,
      ),
    };
  }
  if (!other && onField(run.crew).length >= fieldSlots(run)) return run;
  return {
    ...run,
    crew: run.crew.map((m) =>
      m.uid === uid ? { ...m, pos, bench: false } : m === other ? { ...m, pos: BENCH_POS, bench: true } : m,
    ),
  };
}

/**
 * Envoie un perso du terrain en réserve, en échange de `swapUid` si donné.
 * Le capitaine aussi (l'équipage le prend mal : voir computeRisk). Le terrain ne reste jamais vide.
 */
export function benchMember(run: RunState, uid: string, swapUid?: string): RunState {
  const m = run.crew.find((x) => x.uid === uid);
  if (!m || m.bench) return run;
  const swap = swapUid ? inReserve(run.crew).find((x) => x.uid === swapUid) : undefined;
  if (!swap && inReserve(run.crew).length >= reserveSlots(run)) return run;
  if (!swap && onField(run.crew).length <= 1) return run;
  return {
    ...run,
    crew: run.crew.map((x) =>
      x === m ? { ...x, pos: BENCH_POS, bench: true } : x === swap ? { ...x, pos: m.pos, bench: false } : x,
    ),
  };
}

/**
 * Mode Flotte : les alliés K.O. dans un combat gagné meurent (jamais le capitaine).
 * Deuil : l'intention des survivants baisse, celle des ennemis jurés du mort monte.
 */
function bury(run: RunState, fallen: string[]): RunState {
  const dead = run.crew.filter((m) => fallen.includes(m.uid) && m.defId !== CAPTAIN_ID);
  if (dead.length === 0) return run;
  const T = RISK_TUNING;
  const mourning = T.mourning * (hasDream(run, 'nakama') ? DREAM_TUNING.nakamaMourning : 1);
  const crew = run.crew
    .filter((m) => !dead.includes(m))
    .map((m) => {
      if (m.defId === CAPTAIN_ID) return m;
      const def = CHARACTERS[m.defId];
      let delta = 0;
      for (const d of dead) {
        const rival = def.rivals?.includes(d.defId) || CHARACTERS[d.defId].rivals?.includes(m.defId);
        delta += rival ? T.rivalDeath : -mourning;
      }
      return { ...m, intention: clampIntention(m.intention + delta) };
    });
  const deaths = dead.map((d) => ({ defId: d.defId, name: CHARACTERS[d.defId].name, island: run.islandIndex }));
  return { ...run, crew, deaths: [...run.deaths, ...deaths] };
}

/**
 * Après une victoire : les réservistes boudent (à chaque victoire, mobs compris),
 * les combattants se soudent (seulement contre le boss).
 * Rêve Nakama : la flotte ne boude plus.
 */
function afterWin(run: RunState, boss: boolean): CrewMember[] {
  const sulk = hasDream(run, 'nakama') ? 0 : RISK_TUNING.sulkPerWin;
  const bond = boss ? RISK_TUNING.bondPerWin : 0;
  return run.crew.map((m) => {
    if (m.defId === CAPTAIN_ID) return m;
    const delta = m.bench ? sulk : -bond;
    return { ...m, intention: clampIntention(m.intention + delta) };
  });
}

/** Un perso nommé de l'équipe du boss vaincu, s'il en reste un de recrutable. */
function vanquishedOffer(run: RunState): string | null {
  return pickN(inviteOffers(run), 1, rngFor(run.seed, 'vaincu', run.islandIndex))[0] ?? null;
}

/** Les persos nommés de l'équipe du boss vaincu qu'on peut encore recruter. */
function inviteOffers(run: RunState): string[] {
  const taken = unavailable(run);
  return [...new Set(currentIsland(run).boss.map((p) => p.defId))].filter(
    (id) => CHARACTERS[id]?.recruitable !== false && !taken.has(id),
  );
}

export const startCombat = (run: RunState): RunState => ({ ...run, phase: 'combat' });

/**
 * Mode Flotte, pouvoir du capitaine : rembobiner une victoire. Le combat n'a pas eu lieu
 * (ni mort, ni score, ni bilan) : retour au placement, sans coût.
 */
export const rewindVictory = (run: RunState): RunState =>
  run.flotte && run.phase === 'combat' ? { ...run, phase: 'prefight' } : run;

/** Abandon (aucune issue même en retentant) : la run s'arrête sur son bilan. */
export const abandonRun = (run: RunState): RunState => ({ ...run, phase: 'abandoned' });

/**
 * `fallen` : uids des alliés K.O. pendant le combat. Mode Flotte : ils meurent si le combat est gagné
 * (une défaite se retente : personne n'y meurt).
 */
export function resolveCombat(run: RunState, won: boolean, record?: FightRecord, fallen: string[] = []): RunState {
  if (record) run = { ...run, history: [...run.history, record] };
  if (!won) {
    return {
      ...run,
      phase: 'prefight',
      defeats: run.defeats + 1,
      moral: run.moral + SCORE.moralPerDefeat,
      score: run.score + SCORE.defeat,
    };
  }
  if (run.flotte) run = bury(run, fallen);
  const island = currentIsland(run);
  if (!isBossFight(run)) {
    const fightIndex = run.fightIndex + 1;
    const next = { ...run, fightIndex, crew: afterWin(run, false), score: run.score + SCORE.mobWin };
    if (fightIndex < island.mobs.length) return { ...next, phase: 'prefight' };
    return { ...next, phase: 'boon', boonOffers: boonOffers(next) };
  }
  const next: RunState = {
    ...run,
    score: run.score + SCORE.bossWin,
    festin: false,
    crew: afterWin(run, true).map((m) => ({ ...m, islands: m.islands + 1 })),
  };
  if (run.islandIndex === ISLANDS.length - 1) return { ...next, phase: 'won' };
  return rollAfterBoss(next);
}

/** Mode Flotte, Shells Town : le starter arrive seul, un recrutement a lieu avant le boss. */
const bossRecruitDue = (run: RunState) => run.flotte && run.islandIndex === 0;

export function chooseBoon(run: RunState, pick: BoonPick | null): RunState {
  const next: RunState = { ...run, phase: 'prefight' };
  if (pick) {
    next.boons = [...run.boons, pick];
    if (pick.id === 'equipe-soudee') next.noDepartureNext = true;
    if (pick.id === 'festin') next.festin = true;
    if (pick.id === 'log-pose') next.extraRecruitChoices = run.extraRecruitChoices + 2;
    if (pick.id === 'vivre-card') next.banned = [];
  }
  if (!bossRecruitDue(next)) return next;
  const recruitPhase: RunState = { ...next, phase: 'boss-recruit' };
  return { ...recruitPhase, recruitOffers: recruitOffers(recruitPhase, null) };
}
