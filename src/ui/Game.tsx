import { useEffect, useState } from 'react';
import { BOON_BY_ID } from '../data/boons';
import { CHARACTERS } from '../data/characters';
import { CAPTAIN_ID } from '../game/captain';
import {
  abandonRun,
  rewindVictory,
  benchMember,
  chooseBoon,
  leaveArrival,
  leaveRolls,
  moveMember,
  newRun,
  recruit,
  resolveCombat,
  startCombat,
  type RunState,
} from '../game/run';
import { CaptainCreation } from './CaptainCreation';
import { GameScreen, type GameActions } from './GameScreen';

const SAVE_KEY = 'idlepiece-run-v1';

function loadRun(): RunState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw) as RunState;
    if (run?.version !== 1) return null;
    // Sauvegardes anciennes : on retire les boons qui n'existent plus.
    const known = (b: { id: string }) => !!BOON_BY_ID[b.id];
    return {
      ...run,
      boons: run.boons.filter(known),
      boonOffers: run.boonOffers.filter(known),
      history: run.history ?? [],
      // Sauvegardes d'avant la réserve.
      crew: [
        ...run.crew.map((m) => ({
          ...m,
          bench: m.bench ?? false,
          intention: m.intention ?? CHARACTERS[m.defId]?.traitriseBase ?? 0,
        })),
        // Premier prototype du mode Flotte : la flotte était à part, elle rejoint la réserve.
        ...((run as { fleet?: RunState['crew'] }).fleet ?? []).map((m) => ({ ...m, bench: true })),
      ],
      vanquishedOffer: run.vanquishedOffer ?? null,
      rolls: run.rolls ?? null,
      departures: run.departures ?? [],
      // Sauvegardes d'avant le mode Flotte.
      flotte: run.flotte ?? false,
      deaths: run.deaths ?? [],
      grudges: run.grudges ?? {},
      inviteOffers: run.inviteOffers ?? [],
    };
  } catch {
    return null;
  }
}

/** Mode Flotte d'avant le capitaine en retrait : le capitaine quitte le plateau. */
function retireCaptain(run: RunState | null): RunState | null {
  if (!run?.flotte || !run.crew.some((m) => m.defId === CAPTAIN_ID)) return run;
  return { ...run, crew: run.crew.filter((m) => m.defId !== CAPTAIN_ID) };
}

function saveRun(run: RunState | null) {
  try {
    if (run) localStorage.setItem(SAVE_KEY, JSON.stringify(run));
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    // Sauvegarde indisponible : la partie continue sans.
  }
}

export function Game() {
  const [run, setRun] = useState<RunState | null>(() => retireCaptain(loadRun()));

  useEffect(() => saveRun(run), [run]);

  if (!run) {
    return <CaptainCreation onStart={(c, flotte) => setRun(newRun(c, Math.floor(Math.random() * 2 ** 31), flotte))} />;
  }

  const update = (f: (r: RunState) => RunState) => setRun((r) => (r ? f(r) : r));
  const actions: GameActions = {
    recruit: (id, replaceUid) => update((r) => recruit(r, id, replaceUid)),
    leaveArrival: () => update(leaveArrival),
    leaveRolls: () => update(leaveRolls),
    move: (uid, pos) => update((r) => moveMember(r, uid, pos)),
    bench: (uid, swapUid) => update((r) => benchMember(r, uid, swapUid)),
    fight: () => update(startCombat),
    resolve: (won, record, fallen) => update((r) => resolveCombat(r, won, record, fallen)),
    abandon: () => update(abandonRun),
    rewind: () => update(rewindVictory),
    chooseBoon: (b) => update((r) => chooseBoon(r, b)),
    quit: () => setRun(null),
  };

  return <GameScreen run={run} actions={actions} />;
}
