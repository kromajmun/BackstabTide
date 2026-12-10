import { distance, key, nextStepToward, stepsToRange } from '../engine/grid';
import type { Side } from '../engine/types';
import { chooseAim } from './ai';
import { checkAim, resolveAim } from './aim';
import { advanceTimers, alive, byUid, enemiesOf, expose, hurt, living, moveTo } from './effects';
import { SPELLS } from './spells';
import {
  BOARD,
  TICK_MS,
  TIME_LIMIT_MS,
  type Aim,
  type Battle,
  type Command,
  type Fighter,
  type FighterDef,
  type FighterPlacement,
} from './types';

/** Part du cooldown déjà à attendre au début du combat pour un ennemi. */
const ENEMY_FIRST_CAST = 0.4;
/** Attaque de base, en part de l'ATK. Basse exprès : ce sont les sorts qui doivent décider. */
export const BASIC_ATTACK = 0.7;

export function createBattle(
  player: FighterPlacement[],
  enemy: FighterPlacement[],
  defs: Record<string, FighterDef>,
): Battle {
  const build = (side: Side) => (p: FighterPlacement, i: number): Fighter => {
    const def = defs[p.defId];
    if (!def) throw new Error(`Perso inconnu : ${p.defId}`);
    const cooldown = side === 'enemy' && def.spell ? SPELLS[def.spell].cooldown * ENEMY_FIRST_CAST : 0;
    return {
      uid: p.uid ?? `${side}-${i}-${p.defId}`,
      def,
      side,
      pos: p.pos,
      slide: null,
      pv: def.pv,
      actionIn: def.moveMs,
      cooldown,
      cast: null,
      auto: side === 'enemy' || (p.auto ?? false),
      wet: 0,
      exposed: 0,
      stun: 0,
      burn: null,
      shield: null,
      targetUid: null,
    };
  };
  return {
    time: 0,
    fighters: [...player.map(build('player')), ...enemy.map(build('enemy'))],
    winner: null,
    events: [],
  };
}

/** Avance le combat d'un pas. Aucun hasard : mêmes commandes aux mêmes pas, même combat. */
export function tick(b: Battle, commands: Command[] = []) {
  b.events = [];
  if (b.winner) return;
  b.time += TICK_MS;

  for (const f of living(b)) advanceTimers(b, f, TICK_MS);
  for (const c of commands) runCommand(b, c);
  for (const f of living(b)) if (f.auto && canCast(f)) autoCast(b, f);
  for (const f of living(b)) if (f.cast) advanceCast(b, f);
  for (const f of living(b)) if (alive(f)) act(b, f);

  const standing = (side: Side) => b.fighters.some((f) => f.side === side && alive(f));
  if (!standing('enemy')) b.winner = 'player';
  else if (!standing('player') || b.time >= TIME_LIMIT_MS) b.winner = 'enemy';
  if (b.winner) b.events.push({ type: 'end', winner: b.winner });
}

const canCast = (f: Fighter) => alive(f) && !!f.def.spell && f.cooldown === 0 && f.stun === 0 && !f.cast;

function runCommand(b: Battle, command: Command) {
  const f = byUid(b, command.uid);
  if (!f) return;
  if (command.type === 'auto') {
    f.auto = command.auto;
    return;
  }
  if (!f.def.spell) return;
  const refuse = (reason: string) => b.events.push({ type: 'refused', uid: f.uid, reason });
  if (f.stun > 0) return void refuse('Étourdi');
  if (f.cooldown > 0) return void refuse('Pas encore prêt');
  const result = resolveAim(b, f, SPELLS[f.def.spell], command.cursor);
  if (!result.ok) return void refuse(result.reason);
  launch(b, f, result.aim);
}

function autoCast(b: Battle, f: Fighter) {
  const aim = chooseAim(b, f);
  if (aim) launch(b, f, aim);
}

/** Le joueur lance tout de suite ; l'ennemi annonce d'abord. */
function launch(b: Battle, f: Fighter, aim: Aim) {
  const id = f.def.spell!;
  const spell = SPELLS[id];
  f.cooldown = spell.cooldown;
  const cells = spell.area(b, f, aim);
  if (f.side === 'player') {
    resolve(b, f, aim, cells);
    return;
  }
  // Un sort qui vise un perso le suit : pas de case fixe à esquiver.
  f.cast = { spell: id, aim, cells: aim.kind === 'unit' ? [] : cells, left: spell.windup, total: spell.windup };
  b.events.push({ type: 'windup', uid: f.uid, spell: id });
}

function advanceCast(b: Battle, f: Fighter) {
  const cast = f.cast!;
  cast.left -= TICK_MS;
  if (cast.left > 0) return;
  f.cast = null;
  const spell = SPELLS[cast.spell];
  // Cible tombée ou sortie de portée : le sort est perdu.
  if (cast.aim.kind === 'unit' && checkAim(b, f, spell, cast.aim)) return;
  resolve(b, f, cast.aim, cast.aim.kind === 'unit' ? spell.area(b, f, cast.aim) : cast.cells);
}

function resolve(b: Battle, f: Fighter, aim: Aim, cells: Fighter['pos'][]) {
  const id = f.def.spell!;
  b.events.push({ type: 'cast', uid: f.uid, spell: id, cells });
  SPELLS[id].resolve(b, f, aim, cells);
  expose(b, f);
}

/** Attaque de base ou pas vers l'ennemi le plus proche à pied. */
function act(b: Battle, f: Fighter) {
  if (f.stun > 0 || f.cast || f.actionIn > 0) return;
  const foes = enemiesOf(b, f);
  if (foes.length === 0) return;
  const inRange = (e: Fighter) => distance(f.pos, e.pos) <= f.def.portee;

  // Garde sa cible tant qu'elle est à portée ; sinon reprend la plus proche.
  let target = foes.find((e) => e.uid === f.targetUid && inRange(e)) ?? null;
  const occupied = new Set(living(b).filter((o) => o !== f).map((o) => key(o.pos)));
  if (!target) {
    const steps = new Map(foes.map((e) => [e.uid, stepsToRange(f.pos, e.pos, f.def.portee, occupied, BOARD)]));
    target = [...foes].sort((x, y) => {
      const sx = steps.get(x.uid)!;
      const sy = steps.get(y.uid)!;
      return (sx === sy ? 0 : sx - sy) || distance(f.pos, x.pos) - distance(f.pos, y.pos) || x.pv - y.pv;
    })[0];
  }
  f.targetUid = target.uid;

  if (inRange(target)) {
    f.actionIn = f.def.attackMs;
    b.events.push({ type: 'attack', uid: f.uid, targetUid: target.uid });
    hurt(b, target, f.def.atk * BASIC_ATTACK);
    return;
  }
  const step = nextStepToward(f.pos, target.pos, f.def.portee, occupied, BOARD);
  if (step) {
    moveTo(f, step);
    f.actionIn = f.def.moveMs;
  }
}
