import { describe, expect, it } from 'vitest';
import type { CombatStep } from '../engine/types';
import { logLines, strikeOf } from './replay';

const step = (event: CombatStep['event']): CombatStep => ({ event, units: [] });

describe('journal', () => {
  it('regroupe les déplacements consécutifs sur une ligne', () => {
    const steps = [
      step({ type: 'turn', turn: 1 }),
      step({ type: 'move', uid: 'a', from: { row: 4, col: 0 }, to: { row: 3, col: 0 } }),
      step({ type: 'move', uid: 'b', from: { row: 4, col: 1 }, to: { row: 3, col: 1 } }),
      step({ type: 'attack', uid: 'a', targetUid: 'c', damage: 10, notes: [] }),
    ];
    const lines = logLines(steps, 3, { a: 'Zoro', b: 'Nami', c: 'Morgan' });
    expect(lines).toHaveLength(3);
    expect(lines[1]).toMatchObject({ type: 'move', uids: ['a', 'b'], text: '🚶 Zoro, Nami se déplacent' });
    expect(lines[2].uids).toEqual(['a', 'c']);
  });
});

describe('trait d’attaque', () => {
  it('relie l’attaquant à sa cible, pas un soin sur soi', () => {
    const units = [
      { uid: 'a', pos: { row: 4, col: 2 } },
      { uid: 'c', pos: { row: 1, col: 2 } },
    ] as never;
    expect(strikeOf({ type: 'attack', uid: 'a', targetUid: 'c', damage: 5, notes: [] }, units, 1)).toMatchObject({
      from: { row: 4, col: 2 },
      to: { row: 1, col: 2 },
      kind: 'attack',
    });
    expect(strikeOf({ type: 'heal', uid: 'a', targetUid: 'a', amount: 5 }, units, 2)).toBeNull();
  });
});
