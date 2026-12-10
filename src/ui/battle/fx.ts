import { byUid, shownPos } from '../../battle/effects';
import type { Battle, BattleEvent } from '../../battle/types';
import { SPELL_INFO } from '../../data/fighters';
import type { Pos } from '../../engine/types';
import * as sfx from '../sfx';

/** Effet bref affiché sur le plateau. */
export type Fx = { key: number; until: number } & (
  | { kind: 'text'; tone: 'dmg' | 'big' | 'heal' | 'info'; text: string; pos: Pos }
  | { kind: 'line'; side: 'player' | 'enemy'; from: Pos; to: Pos }
  | { kind: 'flash'; side: 'player' | 'enemy'; cells: Pos[] }
);
type NewFx = Fx extends infer F ? (F extends Fx ? Omit<F, 'key' | 'until'> : never) : never;

const STATUS_TEXT = { mouille: '💧', brulure: '🔥', etourdi: '💫', bouclier: '🛡️', vulnerable: '🎯 Vulnérable !' };
let nextKey = 0;

/** Ajoute les effets d'un pas et retire ceux qui ont fini. */
export function collectFx(current: Fx[], b: Battle): Fx[] {
  const fx = current.filter((f) => f.until > b.time);
  const add = (ms: number, f: NewFx) => fx.push({ ...f, key: nextKey++, until: b.time + ms } as Fx);
  const spot = (uid: string) => {
    const f = b.fighters.find((x) => x.uid === uid)!;
    return { f, pos: shownPos(f) };
  };
  for (const e of b.events) {
    switch (e.type) {
      case 'damage': {
        const text = e.amount > 0 ? String(e.amount) : '🛡️';
        add(700, { kind: 'text', tone: e.big ? 'big' : 'dmg', text, pos: spot(e.uid).pos });
        break;
      }
      case 'heal':
        add(700, { kind: 'text', tone: 'heal', text: `+${e.amount}`, pos: spot(e.uid).pos });
        break;
      case 'status':
        add(700, { kind: 'text', tone: 'info', text: STATUS_TEXT[e.status], pos: spot(e.uid).pos });
        break;
      case 'interrupt':
        add(900, { kind: 'text', tone: 'info', text: 'Interrompu !', pos: spot(e.uid).pos });
        break;
      case 'refused':
        add(900, { kind: 'text', tone: 'info', text: e.reason, pos: spot(e.uid).pos });
        break;
      case 'attack': {
        const { f, pos } = spot(e.uid);
        if (f.def.portee > 1) add(160, { kind: 'line', side: f.side, from: pos, to: spot(e.targetUid).pos });
        break;
      }
      case 'cast': {
        const { f, pos } = spot(e.uid);
        add(350, { kind: 'flash', side: f.side, cells: e.cells });
        add(900, { kind: 'text', tone: 'info', text: SPELL_INFO[e.spell].name, pos });
        break;
      }
    }
  }
  return fx;
}

/** Un son par type d'événement et par pas, pour ne pas saturer. */
export function playSounds(events: BattleEvent[]) {
  const has = (type: BattleEvent['type']) => events.some((e) => e.type === type);
  const end = events.find((e) => e.type === 'end');
  if (end?.type === 'end') return end.winner === 'player' ? sfx.victory() : sfx.defeat();
  if (has('ko')) sfx.ko();
  const spellHit = has('cast') && has('damage');
  const big = events.some((e) => e.type === 'damage' && e.big);
  if (spellHit) sfx.hit(big ? 4 : 3);
  else if (big) sfx.hit(2);
  else if (has('damage')) sfx.hit(1);
  if (has('heal') || events.some((e) => e.type === 'status' && e.status === 'bouclier')) sfx.heal();
  if (has('interrupt')) sfx.buff();
  if (has('windup')) sfx.status();
  if (has('refused')) sfx.miss();
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** Secousse des persos touchés et, sur un gros coup, du plateau. */
export function shake(board: HTMLElement | null, b: Battle) {
  if (!board || reducedMotion()) return;
  const move = (el: Element | null, px: number, ms: number) =>
    el?.animate([{ translate: '0 0' }, { translate: `${-px}px 0` }, { translate: `${px}px 0` }, { translate: '0 0' }], ms);
  let big = false;
  for (const e of b.events) {
    if (e.type !== 'damage' || !byUid(b, e.uid)) continue;
    big ||= e.big;
    move(board.querySelector(`[data-uid="${e.uid}"] .a-unit-inner`), e.big ? 7 : 2, e.big ? 240 : 120);
  }
  if (big) move(board, 3, 220);
}
