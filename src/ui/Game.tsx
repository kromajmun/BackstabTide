import { useEffect, useState } from 'react';
import { BOON_BY_ID } from '../data/boons';
import { CHARACTERS } from '../data/characters';
import {
  benchMember,
  chooseBoon,
  leaveArrival,
  leaveRolls,
  moveMember,
  newRun,
  recruit,
  resolveCombat,
  skipRecruit,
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
      crew: run.crew.map((m) => ({
        ...m,
        bench: m.bench ?? false,
        intention: m.intention ?? CHARACTERS[m.defId]?.traitriseBase ?? 0,
      })),
      vanquishedOffer: run.vanquishedOffer ?? null,
      rolls: run.rolls ?? null,
      departures: run.departures ?? [],
    };
  } catch {
    return null;
  }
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
  const [run, setRun] = useState<RunState | null>(loadRun);

  useEffect(() => saveRun(run), [run]);

  if (!run) {
    return <CaptainCreation onStart={(c) => setRun(newRun(c, Math.floor(Math.random() * 2 ** 31)))} />;
  }

  const update = (f: (r: RunState) => RunState) => setRun((r) => (r ? f(r) : r));
  const actions: GameActions = {
    recruit: (id, replaceUid) => update((r) => recruit(r, id, replaceUid)),
    skipRecruit: () => update(skipRecruit),
    leaveArrival: () => update(leaveArrival),
    leaveRolls: () => update(leaveRolls),
    move: (uid, pos) => update((r) => moveMember(r, uid, pos)),
    bench: (uid, swapUid) => update((r) => benchMember(r, uid, swapUid)),
    fight: () => update(startCombat),
    resolve: (won, record) => update((r) => resolveCombat(r, won, record)),
    chooseBoon: (b) => update((r) => chooseBoon(r, b)),
    quit: () => setRun(null),
  };

  return <GameScreen run={run} actions={actions} />;
}
