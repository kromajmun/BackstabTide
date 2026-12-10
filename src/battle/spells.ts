import { distance, inBounds, key } from '../engine/grid';
import type { Pos } from '../engine/types';
import {
  alliesOf,
  at,
  burn,
  byUid,
  enemiesOf,
  heal,
  hurt,
  interrupt,
  isFree,
  landingNear,
  mitigated,
  moveTo,
  shield,
  stun,
  wet,
} from './effects';
import { BOARD, type Aim, type AimKind, type Battle, type Fighter, type SpellId } from './types';

/** Réglages des sorts, à équilibrer. `dmg` et `heal` : multiples de l'ATK. Durées en ms. */
export const SPELL_TUNING = {
  rocket: { range: 4, cooldown: 5000, dmg: 1.5, stun: 1200 },
  averse: { range: 5, cooldown: 4500, dmg: 0.8, radius: 1, wet: 5000 },
  eclair: { range: 9, cooldown: 5000, dmg: 1.8, soakedMult: 1.7, stun: 1800 },
  hiken: { range: 6, cooldown: 5000, dmg: 1.6, burn: 5000, burnDps: 0.3 },
  'diable-jambe': { range: 1, cooldown: 4500, dmg: 1.4, push: 2, shock: 1.2, stun: 1500, blast: 2.8 },
  shambles: { range: 4, cooldown: 4000 },
  tatsumaki: { range: 3, cooldown: 5000, dmg: 1.7, stunnedMult: 2 },
  barriere: { range: 1, cooldown: 7000, shield: 7, duration: 3000 },
  boulet: { range: 9, cooldown: 6000, dmg: 4.5, radius: 1 },
  charge: { range: 5, cooldown: 6500, dmg: 3.5, stun: 1200 },
  soin: { range: 5, cooldown: 6000, heal: 6 },
  tempete: { range: 9, cooldown: 7500, dmg: 4.5, radius: 2 },
} as const;
const T = SPELL_TUNING;

/** Annonce par défaut d'un sort ennemi : le temps de réagir. Les sorts du joueur partent tout de suite. */
export const ENEMY_WINDUP = 800;

export interface Spell {
  aim: AimKind;
  range: number;
  cooldown: number;
  /** Durée d'annonce chez l'ennemi. */
  windup: number;
  /** Cases touchées ou visées (aperçu, annonce et IA). */
  area: (b: Battle, c: Fighter, aim: Aim) => Pos[];
  /** Raison de refus, au-delà de la visée elle-même. */
  check?: (b: Battle, c: Fighter, aim: Aim) => string | null;
  /** Persos qui subissent ou reçoivent l'effet, selon les cases. */
  affected: (b: Battle, c: Fighter, aim: Aim, cells: Pos[]) => Fighter[];
  /** Dégâts bruts du sort, pour que l'IA estime un coup. */
  power: (c: Fighter) => number;
  resolve: (b: Battle, c: Fighter, aim: Aim, cells: Pos[]) => void;
}

const square = (center: Pos, radius: number): Pos[] => {
  const cells: Pos[] = [];
  for (let row = center.row - radius; row <= center.row + radius; row++)
    for (let col = center.col - radius; col <= center.col + radius; col++)
      if (inBounds({ row, col }, BOARD)) cells.push({ row, col });
  return cells;
};

/** Ligne d'une case de large depuis `from`, sans la case de départ. */
export function line(from: Pos, dx: number, dy: number, length: number): Pos[] {
  const max = Math.max(Math.abs(dx), Math.abs(dy));
  if (max === 0) return [];
  const cells: Pos[] = [];
  for (let i = 1; i <= length; i++) {
    const p = { row: Math.round(from.row + (dy / max) * i), col: Math.round(from.col + (dx / max) * i) };
    if (!inBounds(p, BOARD)) break;
    cells.push(p);
  }
  return cells;
}

const inCells = (cells: Pos[]) => {
  const set = new Set(cells.map(key));
  return (f: Fighter) => set.has(key(f.pos));
};
const target = (b: Battle, aim: Aim) => (aim.kind === 'unit' ? byUid(b, aim.uid) : null);
const targetCell = (b: Battle, _c: Fighter, aim: Aim) => {
  const t = target(b, aim);
  return t ? [t.pos] : [];
};
const targetOnly = (b: Battle, _c: Fighter, aim: Aim) => {
  const t = target(b, aim);
  return t ? [t] : [];
};
const enemiesIn = (b: Battle, c: Fighter, _aim: Aim, cells: Pos[]) => enemiesOf(b, c).filter(inCells(cells));
const around = (_b: Battle, c: Fighter) => square(c.pos, 1);
const zone = (radius: number) => (_b: Battle, _c: Fighter, aim: Aim) =>
  aim.kind === 'cell' ? square(aim.pos, radius) : [];
const ray = (length: number) => (_b: Battle, c: Fighter, aim: Aim) =>
  aim.kind === 'dir' ? line(c.pos, aim.dx, aim.dy, length) : [];

export const SPELLS: Record<SpellId, Spell> = {
  rocket: {
    aim: 'ennemi',
    ...T.rocket,
    windup: ENEMY_WINDUP,
    area: targetCell,
    check: (b, c, aim) => {
      const t = target(b, aim);
      if (!t || distance(c.pos, t.pos) <= 1) return null;
      return landingNear(b, t.pos, c.pos) ? null : 'Aucune place à côté de la cible';
    },
    affected: targetOnly,
    power: (c) => c.def.atk * T.rocket.dmg,
    resolve: (b, c, aim) => {
      const t = target(b, aim);
      if (!t) return;
      if (distance(c.pos, t.pos) > 1) {
        const landing = landingNear(b, t.pos, c.pos);
        if (!landing) return;
        moveTo(c, landing);
      }
      hurt(b, t, c.def.atk * T.rocket.dmg);
      stun(b, t, T.rocket.stun);
      c.targetUid = t.uid;
    },
  },

  averse: {
    aim: 'zone',
    ...T.averse,
    windup: ENEMY_WINDUP,
    area: zone(T.averse.radius),
    affected: enemiesIn,
    power: (c) => c.def.atk * T.averse.dmg,
    resolve: (b, c, aim, cells) => {
      for (const t of enemiesIn(b, c, aim, cells)) {
        wet(b, t, T.averse.wet);
        hurt(b, t, c.def.atk * T.averse.dmg);
      }
    },
  },

  eclair: {
    aim: 'ennemi',
    ...T.eclair,
    windup: ENEMY_WINDUP,
    area: targetCell,
    affected: targetOnly,
    power: (c) => c.def.atk * T.eclair.dmg,
    resolve: (b, c, aim) => {
      const t = target(b, aim);
      if (!t) return;
      const soaked = t.wet > 0;
      for (const e of soaked ? enemiesOf(b, c).filter((x) => x.wet > 0) : [t]) {
        hurt(b, e, c.def.atk * T.eclair.dmg * (soaked ? T.eclair.soakedMult : 1));
        if (!soaked) continue;
        e.wet = 0;
        stun(b, e, T.eclair.stun);
      }
    },
  },

  hiken: {
    aim: 'direction',
    ...T.hiken,
    windup: ENEMY_WINDUP,
    area: ray(T.hiken.range),
    affected: enemiesIn,
    power: (c) => c.def.atk * T.hiken.dmg,
    resolve: (b, c, aim, cells) => {
      for (const t of enemiesIn(b, c, aim, cells)) {
        hurt(b, t, c.def.atk * T.hiken.dmg);
        burn(b, t, T.hiken.burn, c.def.atk * T.hiken.burnDps);
      }
    },
  },

  'diable-jambe': {
    aim: 'ennemi',
    ...T['diable-jambe'],
    windup: ENEMY_WINDUP,
    area: targetCell,
    affected: targetOnly,
    power: (c) => c.def.atk * T['diable-jambe'].dmg,
    resolve: (b, c, aim) => {
      const S = T['diable-jambe'];
      const t = target(b, aim);
      if (!t) return;
      const dr = Math.sign(t.pos.row - c.pos.row);
      const dc = Math.sign(t.pos.col - c.pos.col);
      let end = t.pos;
      let shock = false;
      let blocker: Fighter | null = null;
      for (let i = 0; i < S.push; i++) {
        const next = { row: end.row + dr, col: end.col + dc };
        if (!isFree(b, next)) {
          shock = true;
          blocker = at(b, next);
          break;
        }
        end = next;
      }
      interrupt(b, t);
      moveTo(t, end);
      const burning = t.burn !== null;
      hurt(b, t, c.def.atk * (S.dmg + (shock ? S.shock : 0)));
      if (shock) stun(b, t, S.stun);
      if (blocker && blocker.side !== c.side) {
        hurt(b, blocker, c.def.atk * S.shock);
        stun(b, blocker, S.stun);
      }
      if (burning) {
        t.burn = null;
        for (const e of enemiesOf(b, c).filter(inCells(square(end, 1)))) hurt(b, e, c.def.atk * S.blast);
      }
    },
  },

  shambles: {
    aim: 'perso',
    ...T.shambles,
    windup: ENEMY_WINDUP,
    area: targetCell,
    affected: targetOnly,
    power: () => 0,
    resolve: (b, c, aim) => {
      const t = target(b, aim);
      if (!t) return;
      const mine = c.pos;
      if (t.side !== c.side) interrupt(b, t);
      moveTo(c, t.pos);
      moveTo(t, mine);
    },
  },

  tatsumaki: {
    aim: 'ruee',
    ...T.tatsumaki,
    windup: ENEMY_WINDUP,
    area: zone(1),
    check: (b, c, aim) => {
      if (aim.kind !== 'cell') return null;
      if (key(aim.pos) !== key(c.pos) && !isFree(b, aim.pos)) return 'Case occupée';
      return enemiesOf(b, c).some(inCells(square(aim.pos, 1))) ? null : 'Personne à frapper autour de cette case';
    },
    affected: enemiesIn,
    power: (c) => c.def.atk * T.tatsumaki.dmg,
    resolve: (b, c, aim, cells) => {
      if (aim.kind === 'cell' && key(aim.pos) !== key(c.pos)) {
        // Case prise pendant l'annonce : il atterrit juste à côté.
        const landing = isFree(b, aim.pos) ? aim.pos : landingNear(b, aim.pos, c.pos);
        if (landing) moveTo(c, landing);
      }
      for (const t of enemiesIn(b, c, aim, cells))
        hurt(b, t, c.def.atk * T.tatsumaki.dmg * (t.stun > 0 ? T.tatsumaki.stunnedMult : 1));
    },
  },

  barriere: {
    aim: 'soi',
    ...T.barriere,
    windup: ENEMY_WINDUP,
    area: around,
    affected: (b, c, _aim, cells) => alliesOf(b, c).filter(inCells(cells)),
    power: () => 0,
    resolve: (b, c, _aim, cells) => {
      for (const a of alliesOf(b, c).filter(inCells(cells)))
        shield(b, a, T.barriere.duration, c.def.atk * T.barriere.shield);
    },
  },

  boulet: {
    aim: 'zone',
    ...T.boulet,
    windup: 1500,
    area: zone(T.boulet.radius),
    affected: enemiesIn,
    power: (c) => c.def.atk * T.boulet.dmg,
    resolve: (b, c, aim, cells) => {
      for (const t of enemiesIn(b, c, aim, cells)) hurt(b, t, c.def.atk * T.boulet.dmg);
    },
  },

  charge: {
    aim: 'direction',
    ...T.charge,
    windup: 1300,
    area: ray(T.charge.range),
    affected: enemiesIn,
    power: (c) => c.def.atk * T.charge.dmg,
    resolve: (b, c, aim, cells) => {
      for (const t of enemiesIn(b, c, aim, cells)) {
        hurt(b, t, c.def.atk * T.charge.dmg);
        stun(b, t, T.charge.stun);
      }
      const landing = cells.filter((p) => isFree(b, p)).pop();
      if (landing) moveTo(c, landing);
    },
  },

  soin: {
    aim: 'allie',
    ...T.soin,
    windup: 2000,
    area: targetCell,
    affected: targetOnly,
    power: () => 0,
    resolve: (b, c, aim) => {
      const t = target(b, aim);
      if (t) heal(b, t, c.def.atk * T.soin.heal);
    },
  },

  tempete: {
    aim: 'zone',
    ...T.tempete,
    windup: 2000,
    area: zone(T.tempete.radius),
    affected: enemiesIn,
    power: (c) => c.def.atk * T.tempete.dmg,
    resolve: (b, c, aim, cells) => {
      for (const t of enemiesIn(b, c, aim, cells)) hurt(b, t, c.def.atk * T.tempete.dmg);
    },
  },
};

/** Dégâts que le sort ferait à `t`, sans tenir compte des combos. */
export const expectedDamage = (spell: Spell, c: Fighter, t: Fighter) => {
  const raw = spell.power(c);
  return raw > 0 ? mitigated(t, raw) : 0;
};
