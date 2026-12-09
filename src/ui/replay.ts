import { useEffect, useMemo, useState } from 'react';
import { ABILITIES } from '../data/abilities';
import type { AbilityKind } from '../engine/abilities';
import type { CombatEvent, CombatResult, Pos, Unit } from '../engine/types';

export const SPEEDS = [
  { label: 'Lent', ms: 650 },
  { label: 'Normal', ms: 280 },
  { label: 'Rapide', ms: 90 },
];

/** Dernière vitesse choisie : reprise par les combats suivants et sauvegardée dans le navigateur. */
const SPEED_KEY = 'backstab-tide.speed';

function loadSpeed(): number {
  try {
    const ms = Number(localStorage.getItem(SPEED_KEY));
    if (SPEEDS.some((s) => s.ms === ms)) return ms;
  } catch {
    // Stockage indisponible (navigation privée…) : vitesse par défaut.
  }
  return SPEEDS[1].ms;
}

let lastSpeed = loadSpeed();

/** Délai entre deux étapes quand on maintient l'appui. */
const BOOST_MS = 30;

/** Lecture pas à pas d'un combat déjà simulé. */
export function useReplay(result: CombatResult, autoPlay: boolean) {
  const [stepIndex, setStepIndex] = useState(-1);
  const [playing, setPlaying] = useState(autoPlay);
  const [speed, setSpeedState] = useState(lastSpeed);
  const setSpeed = (ms: number) => {
    lastSpeed = ms;
    try {
      localStorage.setItem(SPEED_KEY, String(ms));
    } catch {
      // Pas de sauvegarde possible : la vitesse reste valable pour la session.
    }
    setSpeedState(ms);
  };
  /** Accélération tant qu'on maintient l'appui. */
  const [boost, setBoost] = useState(false);
  const lastIndex = result.steps.length - 1;

  useEffect(() => {
    setStepIndex(-1);
    setPlaying(autoPlay);
  }, [result, autoPlay]);

  useEffect(() => {
    if (!playing) return;
    if (stepIndex >= lastIndex) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setStepIndex((i) => Math.min(i + 1, lastIndex)), boost ? BOOST_MS : speed);
    return () => clearTimeout(id);
  }, [playing, stepIndex, lastIndex, speed, boost]);

  const step = stepIndex < 0 ? null : result.steps[stepIndex];
  const units = step ? step.units : result.initial;
  const event = step?.event ?? null;
  const finished = stepIndex === lastIndex;
  const names = useMemo(
    () => Object.fromEntries(result.initial.map((u) => [u.uid, u.name])),
    [result],
  );

  const goto = (f: (i: number) => number) => {
    setPlaying(false);
    setStepIndex((i) => Math.max(-1, Math.min(lastIndex, f(i))));
  };

  return {
    stepIndex,
    units,
    event,
    finished,
    playing,
    speed: boost ? BOOST_MS : speed,
    baseSpeed: speed,
    boost,
    setBoost,
    names,
    setSpeed,
    restart: () => goto(() => -1),
    prev: () => goto((i) => i - 1),
    next: () => goto((i) => i + 1),
    end: () => goto(() => lastIndex),
    toggle: () => {
      if (finished) setStepIndex(-1);
      setPlaying((p) => !p);
    },
  };
}

export type Replay = ReturnType<typeof useReplay>;

export const actorOf = (e: CombatEvent | null): string | null => {
  if (!e) return null;
  switch (e.type) {
    case 'turn':
    case 'end':
    case 'ko':
    case 'burn':
    case 'survive':
      return null;
    default:
      return e.uid;
  }
};

export const targetOf = (e: CombatEvent | null): string | null => {
  if (!e) return null;
  switch (e.type) {
    case 'attack':
    case 'heal':
    case 'miss':
    case 'status':
      return e.targetUid;
    case 'burn':
    case 'survive':
      return e.uid;
    default:
      return null;
  }
};

/** Intensité d'un temps fort, de 1 (petit coup) à 4 (gros coup ou K.O.). */
export type Tier = 1 | 2 | 3 | 4;

/** Palier selon la part des PV max retirés. Valeurs de ressenti, à ajuster ici. */
export function damageTier(damage: number, maxPv: number): Tier {
  const r = maxPv > 0 ? damage / maxPv : 0;
  if (r >= 0.35) return 4;
  if (r >= 0.2) return 3;
  if (r >= 0.1) return 2;
  return 1;
}

/** Temps fort d'une étape : qui le subit et à quel point. Sert aux secousses et aux sons. */
export interface Impact {
  key: string;
  uid: string;
  tier: Tier;
  kind: 'hit' | 'ko' | 'miss' | 'heal' | 'buff' | 'status';
}

export function impactOf(e: CombatEvent | null, units: Unit[], key: string | number): Impact | null {
  if (!e) return null;
  const k = String(key);
  const maxPv = (uid: string) => units.find((u) => u.uid === uid)?.maxPv ?? 1;
  switch (e.type) {
    case 'attack':
      return { key: k, uid: e.targetUid, tier: damageTier(e.damage, maxPv(e.targetUid)), kind: 'hit' };
    case 'burn':
      return { key: k, uid: e.uid, tier: damageTier(e.amount, maxPv(e.uid)), kind: 'hit' };
    case 'ko':
      return { key: k, uid: e.uid, tier: 4, kind: 'ko' };
    case 'miss':
      return { key: k, uid: e.uid, tier: 1, kind: 'miss' };
    case 'heal':
      return { key: k, uid: e.targetUid, tier: 1, kind: 'heal' };
    case 'aura':
    case 'transform':
    case 'survive':
      return { key: k, uid: e.uid, tier: 2, kind: 'buff' };
    case 'status':
    case 'stunned':
      return { key: k, uid: e.type === 'status' ? e.targetUid : e.uid, tier: 1, kind: 'status' };
    default:
      return null;
  }
}

/** Trait de l'acteur vers sa cible, le temps d'une étape. */
export interface Strike {
  key: string;
  from: Pos;
  to: Pos;
  kind: 'attack' | 'ability' | 'heal';
}

export function strikeOf(e: CombatEvent | null, units: Unit[], key: string | number): Strike | null {
  if (!e || (e.type !== 'attack' && e.type !== 'heal' && e.type !== 'miss')) return null;
  if (e.uid === e.targetUid) return null;
  const from = units.find((u) => u.uid === e.uid)?.pos;
  const to = units.find((u) => u.uid === e.targetUid)?.pos;
  if (!from || !to) return null;
  const kind = e.type === 'heal' ? 'heal' : e.type === 'attack' && e.ability ? 'ability' : 'attack';
  return { key: String(key), from, to, kind };
}

/** Effet visuel ponctuel (chiffre de dégâts, soin, nom de capacité…) sur une case. */
export interface Fx {
  key: string;
  pos: Pos;
  text: string;
  kind: 'dmg' | 'heal' | 'ko' | 'info' | 'callout';
  tier: Tier;
}

const STATUS_FX = { aveugle: '🌫️ Aveuglé', etourdi: '💫 Étourdi', brule: '🔥 En feu' } as const;
const STATUS_ABILITY = { aveugle: 'aveuglement', etourdi: 'etourdissement', brule: 'brulure' } as const;
const STATUS_LOG = { aveugle: 'aveugle', etourdi: 'étourdit', brule: 'enflamme' } as const;

export function fxOf(e: CombatEvent | null, units: Unit[], key: string | number): Fx[] {
  if (!e) return [];
  const unit = (uid: string) => units.find((u) => u.uid === uid);
  const make = (uid: string, text: string, kind: Fx['kind'], tier: Tier = 1): Fx[] => {
    const pos = unit(uid)?.pos;
    return pos ? [{ key: `${key}-${uid}`, pos, text, kind, tier }] : [];
  };
  /** Bandeau « 🌀 Zoro — Tranchant » au-dessus de celui qui déclenche sa capacité. */
  const callout = (uid: string, ability: AbilityKind): Fx[] => {
    const u = unit(uid);
    if (!u) return [];
    const a = ABILITIES[ability];
    return [{ key: `${key}-callout-${uid}`, pos: u.pos, text: `${a.emoji} ${u.name} — ${a.label}`, kind: 'callout', tier: 2 }];
  };
  switch (e.type) {
    case 'attack': {
      const prefix = e.ability ? `${ABILITIES[e.ability].emoji} ` : '';
      return [
        ...make(e.targetUid, `${prefix}−${e.damage}`, 'dmg', damageTier(e.damage, unit(e.targetUid)?.maxPv ?? 1)),
        ...(e.ability ? callout(e.uid, e.ability) : []),
      ];
    }
    case 'burn':
      return make(e.uid, `🔥 −${e.amount}`, 'dmg');
    case 'heal':
      return make(e.targetUid, `+${e.amount}`, 'heal');
    case 'ko':
      return make(e.uid, '💀', 'ko', 4);
    case 'transform':
      return make(e.uid, '🐾 Transformation', 'info', 2);
    case 'miss':
      return make(e.uid, 'Raté !', 'info');
    case 'stunned':
      return make(e.uid, '💫 Étourdi', 'info');
    case 'status':
      return [...make(e.targetUid, STATUS_FX[e.status], 'info'), ...callout(e.uid, STATUS_ABILITY[e.status])];
    case 'survive':
      return [...make(e.uid, '💪 Increvable !', 'info', 3), ...callout(e.uid, 'increvable')];
    case 'aura':
      return [
        ...e.targets.flatMap((t) => make(t, e.ability === 'galvanise' ? '📣 +ATK' : '🧱 +DEF', 'info', 2)),
        ...callout(e.uid, e.ability),
      ];
    default:
      return [];
  }
}

export function formatEvent(e: CombatEvent, names: Record<string, string>): string {
  switch (e.type) {
    case 'turn':
      return `— Tour ${e.turn} —`;
    case 'move':
      return `${names[e.uid]} se déplace`;
    case 'attack': {
      const verb =
        e.ability === 'riposte' ? 'riposte sur'
        : e.ability === 'foudre' ? 'foudroie'
        : e.ability === 'tranchant' ? 'tranche aussi'
        : e.ability === 'rafale' ? 'enchaîne sur'
        : 'frappe';
      const emoji = e.ability ? `${ABILITIES[e.ability].emoji} ` : '';
      return `${emoji}${names[e.uid]} ${verb} ${names[e.targetUid]} : −${e.damage} PV${
        e.notes.length ? ` (${e.notes.join(', ')})` : ''
      }`;
    }
    case 'heal':
      return e.uid === e.targetUid
        ? `🩸 ${names[e.uid]} récupère ${e.amount} PV`
        : `💚 ${names[e.uid]} soigne ${names[e.targetUid]} : +${e.amount} PV`;
    case 'transform':
      return `🐾 ${names[e.uid]} se transforme !`;
    case 'ko':
      return `💀 ${names[e.uid]} est hors combat`;
    case 'wait':
      return `${names[e.uid]} attend (bloqué)`;
    case 'miss':
      return `🌫️ ${names[e.uid]}, aveuglé, rate ${names[e.targetUid]}`;
    case 'burn':
      return `🔥 ${names[e.uid]} brûle : −${e.amount} PV`;
    case 'stunned':
      return `💫 ${names[e.uid]} est étourdi et perd son action`;
    case 'survive':
      return `💪 ${names[e.uid]} tient debout à 1 PV !`;
    case 'status':
      return `${STATUS_FX[e.status].split(' ')[0]} ${names[e.uid]} ${STATUS_LOG[e.status]} ${names[e.targetUid]}`;
    case 'aura':
      return `${ABILITIES[e.ability].emoji} ${names[e.uid]} : ${e.ability === 'galvanise' ? '+ATK' : '+DEF'} pour ${e.targets
        .map((t) => names[t])
        .join(', ')}`;
    case 'end':
      return `${e.winner === 'player' ? '🏴‍☠️ Victoire' : '💀 Défaite'}${
        e.reason === 'timeout' ? ' (temps écoulé)' : ''
      }`;
  }
}

/** Persos concernés par un événement (pour les mettre en valeur depuis le journal). */
export function uidsOf(e: CombatEvent): string[] {
  switch (e.type) {
    case 'turn':
    case 'end':
      return [];
    case 'attack':
    case 'heal':
    case 'miss':
    case 'status':
      return [e.uid, e.targetUid];
    case 'burn':
      return [e.uid, e.sourceUid];
    case 'aura':
      return [e.uid, ...e.targets];
    default:
      return [e.uid];
  }
}

export interface LogLine {
  key: number;
  type: CombatEvent['type'];
  text: string;
  uids: string[];
}

/** Journal lisible : les déplacements consécutifs tiennent sur une seule ligne. */
export function logLines(steps: CombatResult['steps'], upTo: number, names: Record<string, string>): LogLine[] {
  const lines: LogLine[] = [];
  for (let i = 0; i <= upTo && i < steps.length; i++) {
    const e = steps[i].event;
    const prev = lines[lines.length - 1];
    if (e.type === 'move' && prev?.type === 'move') {
      if (!prev.uids.includes(e.uid)) prev.uids.push(e.uid);
      prev.text = `🚶 ${prev.uids.map((u) => names[u]).join(', ')} ${prev.uids.length > 1 ? 'se déplacent' : 'se déplace'}`;
      continue;
    }
    lines.push({
      key: i,
      type: e.type,
      text: e.type === 'move' ? `🚶 ${names[e.uid]} se déplace` : formatEvent(e, names),
      uids: uidsOf(e),
    });
  }
  return lines;
}
