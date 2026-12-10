import { distance, inBounds } from '../engine/grid';
import type { Pos } from '../engine/types';
import { enemiesOf, freeAround, living, shownPos } from './effects';
import type { Spell } from './spells';
import { BOARD, type Aim, type Battle, type Cursor, type Fighter } from './types';

export type AimResult = { ok: true; aim: Aim } | { ok: false; reason: string };

const OUT_OF_RANGE = 'Hors de portée';

export const cellUnder = (cursor: Cursor): Pos => ({ row: Math.floor(cursor.y), col: Math.floor(cursor.x) });

/** Écart entre le curseur et un perso tel qu'il est affiché, en cases (0,5 = le curseur est sur lui). */
const gap = (f: Fighter, cursor: Cursor) => {
  const p = shownPos(f);
  return Math.max(Math.abs(p.col + 0.5 - cursor.x), Math.abs(p.row + 0.5 - cursor.y));
};
const closest = (fighters: Fighter[], cursor: Cursor, max: number): Fighter | null =>
  fighters
    .map((f) => ({ f, d: gap(f, cursor) }))
    .filter((x) => x.d <= max)
    .sort((a, b) => a.d - b.d || a.f.uid.localeCompare(b.f.uid))[0]?.f ?? null;

/** Refus commun à tous les sorts : portée, puis règle propre au sort. */
export function checkAim(b: Battle, c: Fighter, spell: Spell, aim: Aim): string | null {
  const pos = aim.kind === 'cell' ? aim.pos : aim.kind === 'unit' ? living(b).find((f) => f.uid === aim.uid)?.pos : null;
  if (aim.kind === 'unit' && !pos) return 'Cible tombée';
  if (pos && distance(c.pos, pos) > spell.range) return OUT_OF_RANGE;
  return spell.check?.(b, c, aim) ?? null;
}

/** De la souris à une cible, avec l'aide propre au type de sort. */
export function resolveAim(b: Battle, c: Fighter, spell: Spell, cursor: Cursor): AimResult {
  const found = findAim(b, c, spell, cursor);
  if (!found.ok) return found;
  const reason = checkAim(b, c, spell, found.aim);
  return reason ? { ok: false, reason } : found;
}

/** Parmi des cases d'arrivée, celle à portée qui touche le plus de monde ; à égalité, la plus proche. */
function bestSpot(b: Battle, c: Fighter, spell: Spell, spots: Pos[]): Pos | null {
  const hits = (pos: Pos) => {
    const aim: Aim = { kind: 'cell', pos };
    return spell.affected(b, c, aim, spell.area(b, c, aim)).length;
  };
  const steps = (p: Pos) => Math.hypot(p.row - c.pos.row, p.col - c.pos.col);
  return (
    spots
      .filter((p) => distance(c.pos, p) <= spell.range)
      .sort((p, q) => hits(q) - hits(p) || steps(p) - steps(q))[0] ?? null
  );
}

function findAim(b: Battle, c: Fighter, spell: Spell, cursor: Cursor): AimResult {
  switch (spell.aim) {
    case 'soi':
      return { ok: true, aim: { kind: 'self' } };

    case 'ennemi':
    case 'allie': {
      const wanted = living(b).filter((f) => (f.side === c.side) === (spell.aim === 'allie'));
      // D'abord celui sous le curseur ; sinon le plus proche à portée, à une case au plus.
      const t =
        closest(wanted, cursor, 0.5) ??
        closest(wanted.filter((f) => distance(c.pos, f.pos) <= spell.range), cursor, 1.5) ??
        closest(wanted, cursor, 1.5);
      if (t) return { ok: true, aim: { kind: 'unit', uid: t.uid } };
      return { ok: false, reason: spell.aim === 'allie' ? 'Vise un allié' : 'Vise un ennemi' };
    }

    case 'perso': {
      // Aucune aide : une correction pourrait choisir le mauvais camp.
      const t = closest(living(b).filter((f) => f !== c), cursor, 0.5);
      return t ? { ok: true, aim: { kind: 'unit', uid: t.uid } } : { ok: false, reason: 'Vise un perso' };
    }

    case 'zone': {
      const cell = cellUnder(cursor);
      if (!inBounds(cell, BOARD)) return { ok: false, reason: 'Vise le plateau' };
      const clamp = (v: number, around: number) => Math.max(around - spell.range, Math.min(around + spell.range, v));
      return {
        ok: true,
        aim: { kind: 'cell', pos: { row: clamp(cell.row, c.pos.row), col: clamp(cell.col, c.pos.col) } },
      };
    }

    case 'ruee': {
      // Un ennemi sous le curseur : il fonce à côté de lui. Sinon, la case exacte.
      const foe = closest(enemiesOf(b, c), cursor, 0.5);
      if (foe) {
        const spots = [c.pos, ...freeAround(b, foe.pos)].filter((p) => distance(p, foe.pos) <= 1);
        const landing = bestSpot(b, c, spell, spots);
        if (landing) return { ok: true, aim: { kind: 'cell', pos: landing } };
        return { ok: false, reason: spots.length === 0 ? 'Aucune place à côté de la cible' : OUT_OF_RANGE };
      }
      const pos = cellUnder(cursor);
      if (!inBounds(pos, BOARD)) return { ok: false, reason: 'Vise le plateau' };
      return { ok: true, aim: { kind: 'cell', pos } };
    }

    case 'direction': {
      const p = shownPos(c);
      const dx = cursor.x - (p.col + 0.5);
      const dy = cursor.y - (p.row + 0.5);
      if (Math.hypot(dx, dy) < 0.3) return { ok: false, reason: 'Vise une direction' };
      return { ok: true, aim: { kind: 'dir', dx, dy } };
    }
  }
}
