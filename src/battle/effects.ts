import { distance, inBounds, key, neighbors } from '../engine/grid';
import type { Pos } from '../engine/types';
import { BOARD, type Battle, type Fighter } from './types';

/** Durée d'un glissement à l'écran. */
export const SLIDE_MS = 200;
/** Part des dégâts qui traverse un corps de sable sec. */
export const SAND_DAMAGE = 0.4;
/** Temps pendant lequel un corps de sable reste solide après son sort, lancé ou interrompu. */
export const EXPOSED_MS = 4000;
const BURN_EVERY = 500;

export const alive = (f: Fighter) => f.pv > 0;
export const living = (b: Battle) => b.fighters.filter(alive);
export const byUid = (b: Battle, uid: string | null) => b.fighters.find((f) => f.uid === uid && alive(f)) ?? null;
export const enemiesOf = (b: Battle, f: Fighter) => living(b).filter((e) => e.side !== f.side);
export const alliesOf = (b: Battle, f: Fighter) => living(b).filter((a) => a.side === f.side);
export const at = (b: Battle, pos: Pos) => living(b).find((f) => key(f.pos) === key(pos)) ?? null;
export const isFree = (b: Battle, pos: Pos) => inBounds(pos, BOARD) && !at(b, pos);
export const freeAround = (b: Battle, pos: Pos) => neighbors(pos, BOARD).filter((p) => isFree(b, p));

/** Position affichée : entre deux cases pendant un glissement. */
export function shownPos(f: Fighter): Pos {
  if (!f.slide) return f.pos;
  const t = f.slide.left / f.slide.total;
  return {
    row: f.pos.row + (f.slide.from.row - f.pos.row) * t,
    col: f.pos.col + (f.slide.from.col - f.pos.col) * t,
  };
}

export function moveTo(f: Fighter, pos: Pos) {
  if (key(f.pos) === key(pos)) return;
  f.slide = { from: shownPos(f), left: SLIDE_MS, total: SLIDE_MS };
  f.pos = pos;
}

/** Corps de sable : solide un moment, il encaisse tous les dégâts. Sans effet sur les autres. */
export function expose(b: Battle, f: Fighter) {
  if (!f.def.sand) return;
  f.exposed = EXPOSED_MS;
  b.events.push({ type: 'status', uid: f.uid, status: 'vulnerable' });
}

/** Annule un sort annoncé : il repart en cooldown. */
export function interrupt(b: Battle, f: Fighter) {
  if (!f.cast) return;
  f.cast = null;
  b.events.push({ type: 'interrupt', uid: f.uid });
  expose(b, f);
}

/** Corps de sable intact : ni mouillé, ni solide. */
export const isDrySand = (f: Fighter) => !!f.def.sand && f.wet <= 0 && f.exposed <= 0;

/** Dégâts réellement subis, avant bouclier. Sert aussi à l'IA. */
export const mitigated = (f: Fighter, raw: number, ignoreDef = false) =>
  Math.max(1, Math.round((ignoreDef ? raw : (raw * 100) / (100 + f.def.def)) * (isDrySand(f) ? SAND_DAMAGE : 1)));

export function hurt(b: Battle, f: Fighter, raw: number, ignoreDef = false) {
  if (!alive(f)) return;
  const total = mitigated(f, raw, ignoreDef);
  const absorbed = Math.min(f.shield?.amount ?? 0, total);
  if (f.shield) {
    f.shield.amount -= absorbed;
    if (f.shield.amount <= 0) f.shield = null;
  }
  const amount = Math.min(f.pv, total - absorbed);
  f.pv -= amount;
  b.events.push({ type: 'damage', uid: f.uid, amount, absorbed, big: amount >= f.def.pv * 0.15 });
  if (f.pv === 0) {
    f.cast = null;
    b.events.push({ type: 'ko', uid: f.uid });
  }
}

export function heal(b: Battle, f: Fighter, raw: number) {
  if (!alive(f)) return;
  const amount = Math.min(f.def.pv - f.pv, Math.round(raw));
  f.pv += amount;
  b.events.push({ type: 'heal', uid: f.uid, amount });
}

export function stun(b: Battle, f: Fighter, ms: number) {
  if (!alive(f)) return;
  interrupt(b, f);
  f.stun = Math.max(f.stun, ms);
  b.events.push({ type: 'status', uid: f.uid, status: 'etourdi' });
}

export function wet(b: Battle, f: Fighter, ms: number) {
  if (!alive(f)) return;
  f.wet = ms;
  f.burn = null;
  b.events.push({ type: 'status', uid: f.uid, status: 'mouille' });
}

export function burn(b: Battle, f: Fighter, ms: number, perSecond: number) {
  if (!alive(f)) return;
  f.burn = { left: ms, nextIn: BURN_EVERY, amount: (perSecond * BURN_EVERY) / 1000 };
  b.events.push({ type: 'status', uid: f.uid, status: 'brulure' });
}

export function shield(b: Battle, f: Fighter, ms: number, amount: number) {
  if (!alive(f)) return;
  f.shield = { left: ms, amount: Math.round(amount) };
  b.events.push({ type: 'status', uid: f.uid, status: 'bouclier' });
}

/** Fait avancer les statuts et les minuteries d'un perso. */
export function advanceTimers(b: Battle, f: Fighter, ms: number) {
  const down = (n: number) => Math.max(0, n - ms);
  f.cooldown = down(f.cooldown);
  f.actionIn = down(f.actionIn);
  f.wet = down(f.wet);
  f.exposed = down(f.exposed);
  f.stun = down(f.stun);
  if (f.slide && (f.slide.left -= ms) <= 0) f.slide = null;
  if (f.shield && (f.shield.left -= ms) <= 0) f.shield = null;
  if (f.burn) {
    f.burn.left -= ms;
    f.burn.nextIn -= ms;
    if (f.burn.nextIn <= 0) {
      f.burn.nextIn += BURN_EVERY;
      hurt(b, f, f.burn.amount, true);
    }
    if (f.burn.left <= 0) f.burn = null;
  }
}

/** Case libre collée à `pos`, la plus proche de `from`. */
export const landingNear = (b: Battle, pos: Pos, from: Pos): Pos | null =>
  freeAround(b, pos).sort(
    (p, q) =>
      distance(p, from) - distance(q, from) ||
      Math.hypot(p.row - from.row, p.col - from.col) - Math.hypot(q.row - from.row, q.col - from.col),
  )[0] ?? null;
