import { distance, key } from '../engine/grid';
import { checkAim } from './aim';
import { alliesOf, enemiesOf } from './effects';
import { expectedDamage, SPELLS, type Spell } from './spells';
import { BOARD, type Aim, type Battle, type Fighter } from './types';

/** Toutes les cibles possibles d'un sort, avant vérification. */
function candidates(b: Battle, c: Fighter, spell: Spell): Aim[] {
  switch (spell.aim) {
    case 'soi':
      return [{ kind: 'self' }];
    case 'ennemi':
      return enemiesOf(b, c).map((f) => ({ kind: 'unit', uid: f.uid }));
    case 'allie':
      return alliesOf(b, c).map((f) => ({ kind: 'unit', uid: f.uid }));
    case 'perso':
      // L'IA normale ne sauve personne avec un échange : elle ne vise que des ennemis, pas déjà au contact.
      return enemiesOf(b, c)
        .filter((f) => distance(f.pos, c.pos) > 1)
        .map((f) => ({ kind: 'unit', uid: f.uid }));
    case 'zone':
    case 'ruee': {
      const aims: Aim[] = [];
      for (let row = 0; row < BOARD.rows; row++)
        for (let col = 0; col < BOARD.cols; col++) aims.push({ kind: 'cell', pos: { row, col } });
      return aims;
    }
    case 'direction':
      return enemiesOf(b, c).map((f) => ({
        kind: 'dir',
        dx: f.pos.col - c.pos.col,
        dy: f.pos.row - c.pos.row,
      }));
  }
}

/** Profondeur d'un perso dans son camp, de 0 (première ligne) à 1 (fond). */
const depth = (f: Fighter) => {
  const d = f.side === 'player' ? f.pos.row : BOARD.rows - 1 - f.pos.row;
  return d / (BOARD.rows - 1);
};

const missing = (f: Fighter) => 1 - f.pv / f.def.pv;

/** Un allié a-t-il besoin d'aide ? Blessé, au contact d'un ennemi ou dans une zone annoncée. */
function threat(b: Battle, f: Fighter): number {
  const foes = enemiesOf(b, f);
  const inDanger = foes.some((e) => e.cast?.cells.some((p) => key(p) === key(f.pos)));
  const inMelee = foes.some((e) => distance(e.pos, f.pos) <= 1);
  return (inDanger ? 1.5 : 0) + (inMelee ? 0.5 : 0) + missing(f);
}

/** Intérêt de toucher `t`, selon l'archétype. Les statuts posés par les autres ne comptent pas. */
function interest(b: Battle, c: Fighter, spell: Spell, t: Fighter): number {
  if (t.side === c.side) return c.def.spell === 'soin' ? missing(t) : threat(b, t);
  const part = Math.min(1, expectedDamage(spell, c, t) / t.pv);
  switch (c.def.archetype) {
    case 'assassin':
      return 1 + depth(t) + 2 * (1 / (1 + t.pv / 400));
    case 'cogneur':
      return 1 + 2 / distance(c.pos, t.pos) + part;
    case 'artilleur':
    case 'protecteur':
      return 1 + 2 * part;
  }
}

/**
 * IA normale : le meilleur coup pour ce perso, maintenant, sans chercher de combo.
 * Sert aux ennemis et aux slots en auto. null si aucun coup n'a d'intérêt.
 */
export function chooseAim(b: Battle, c: Fighter): Aim | null {
  if (!c.def.spell) return null;
  const spell = SPELLS[c.def.spell];
  let best: Aim | null = null;
  let bestScore = 0;
  for (const aim of candidates(b, c, spell)) {
    if (checkAim(b, c, spell, aim)) continue;
    const score = spell
      .affected(b, c, aim, spell.area(b, c, aim))
      .reduce((sum, t) => sum + interest(b, c, spell, t), 0);
    // Seuil : ne soigne ni ne protège pour presque rien.
    if (score > bestScore && score >= 0.2) {
      best = aim;
      bestScore = score;
    }
  }
  return best;
}
