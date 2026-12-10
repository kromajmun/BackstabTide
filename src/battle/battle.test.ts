import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../data/encounters';
import { FIGHTERS, HERO_IDS } from '../data/fighters';
import type { Pos } from '../engine/types';
import { chooseAim } from './ai';
import { resolveAim } from './aim';
import { createBattle, tick } from './battle';
import { burn, EXPOSED_MS, hurt, stun } from './effects';
import { SPELL_TUNING, SPELLS } from './spells';
import { assignSlot, clearSlot, emptySlots, swapSlots, toggleSlot } from './slots';
import { TICK_MS, type Battle, type Command, type Cursor, type Fighter } from './types';

type Spot = [defId: string, row: number, col: number];
const on = (row: number, col: number): Cursor => ({ x: col + 0.5, y: row + 0.5 });

/** Combat figé : personne n'attaque ni ne lance de lui-même, seuls les sorts commandés comptent. */
function setup(player: Spot[], enemy: Spot[]): Battle {
  const place = (list: Spot[], side: string) =>
    list.map(([defId, row, col], i) => ({ defId, pos: { row, col }, uid: `${side}${i}` }));
  const b = createBattle(place(player, 'p'), place(enemy, 'e'), FIGHTERS);
  for (const f of b.fighters) {
    f.actionIn = 1e9;
    if (f.side === 'enemy') f.cooldown = 1e9;
  }
  return b;
}
const get = (b: Battle, uid: string): Fighter => b.fighters.find((f) => f.uid === uid)!;
const cast = (b: Battle, uid: string, cursor: Cursor) => tick(b, [{ type: 'cast', uid, cursor }]);
const refusal = (b: Battle) => b.events.find((e) => e.type === 'refused');
const run = (b: Battle, ms: number) => {
  for (let t = 0; t < ms; t += TICK_MS) tick(b);
};
const lost = (f: Fighter) => f.def.pv - f.pv;
const pos = (row: number, col: number): Pos => ({ row, col });

describe('moteur', () => {
  it('donne le même combat pour les mêmes commandes aux mêmes instants', () => {
    const play = (castAt: number) => {
      const b = createBattle(
        [{ defId: 'nami', pos: pos(5, 3), uid: 'n' }, { defId: 'zoro', pos: pos(3, 3), uid: 'z', auto: true }],
        ENCOUNTERS[0].enemies,
        FIGHTERS,
      );
      const log: unknown[] = [];
      for (let i = 0; i < 400 && !b.winner; i++) {
        const commands: Command[] = i === castAt ? [{ type: 'cast', uid: 'n', cursor: on(2, 3) }] : [];
        tick(b, commands);
        log.push(...b.events);
      }
      return JSON.stringify(log);
    };
    expect(play(10)).toBe(play(10));
    expect(play(10)).not.toBe(play(60));
  });

  it('respecte le cooldown et ne le déclenche pas sur une visée refusée', () => {
    const b = setup([['luffy', 5, 3]], [['brute', 0, 3]]);
    cast(b, 'p0', on(0, 3));
    expect(refusal(b)).toMatchObject({ reason: 'Hors de portée' });
    expect(get(b, 'p0').cooldown).toBe(0);
    get(b, 'e0').pos = pos(2, 3);
    cast(b, 'p0', on(2, 3));
    expect(get(b, 'p0').cooldown).toBe(SPELL_TUNING.rocket.cooldown);
    cast(b, 'p0', on(2, 3));
    expect(refusal(b)).toMatchObject({ reason: 'Pas encore prêt' });
  });

  it('un perso étourdi ne lance pas', () => {
    const b = setup([['zoro', 3, 3]], [['brute', 2, 3]]);
    stun(b, get(b, 'p0'), 1000);
    cast(b, 'p0', on(2, 3));
    expect(refusal(b)).toMatchObject({ reason: 'Étourdi' });
  });

  it('se termine toujours, même en tout auto', () => {
    for (const e of ENCOUNTERS) {
      const b = createBattle([{ defId: 'bartolomeo', pos: pos(3, 3), auto: true }], e.enemies, FIGHTERS);
      for (let i = 0; i < 3000 && !b.winner; i++) tick(b);
      expect(b.winner).not.toBeNull();
    }
  });
});

describe('visée', () => {
  const b = setup([['luffy', 4, 3], ['nami', 4, 4]], [['brute', 2, 3]]);
  const aim = (spell: keyof typeof SPELLS, cursor: Cursor, uid = 'p0') =>
    resolveAim(b, get(b, uid), SPELLS[spell], cursor);

  it('« ennemi » corrige vers l’ennemi voisin, jamais plus loin', () => {
    expect(aim('rocket', on(2, 4))).toEqual({ ok: true, aim: { kind: 'unit', uid: 'e0' } });
    expect(aim('rocket', on(2, 6)).ok).toBe(false);
  });

  it('« perso » ne corrige jamais', () => {
    expect(aim('shambles', on(2, 4)).ok).toBe(false);
    expect(aim('shambles', on(2, 3))).toEqual({ ok: true, aim: { kind: 'unit', uid: 'e0' } });
    expect(aim('shambles', on(4, 4))).toEqual({ ok: true, aim: { kind: 'unit', uid: 'p1' } });
    expect(aim('shambles', on(4, 3)).ok).toBe(false);
  });

  it('« allié » ignore les ennemis', () => {
    expect(aim('soin', on(2, 3)).ok).toBe(false);
    expect(aim('soin', on(4, 4))).toEqual({ ok: true, aim: { kind: 'unit', uid: 'p1' } });
  });

  it('« zone » est ramenée à la portée max', () => {
    const far = setup([['nami', 5, 0]], [['brute', 0, 6]]);
    expect(resolveAim(far, get(far, 'p0'), SPELLS.averse, on(0, 6))).toEqual({
      ok: true,
      aim: { kind: 'cell', pos: pos(0, 5) },
    });
  });

  it('« direction » ignore la distance', () => {
    const near = aim('hiken', { x: 3.5, y: 3.5 });
    const far = aim('hiken', { x: 3.5, y: 0.5 });
    const cells = (r: typeof near) => (r.ok ? SPELLS.hiken.area(b, get(b, 'p0'), r.aim) : null);
    expect(cells(near)).toEqual(cells(far));
    expect(cells(near)).toEqual([pos(3, 3), pos(2, 3), pos(1, 3), pos(0, 3)]);
  });
});

describe('sorts', () => {
  it('Rocket amène Luffy contre la cible et l’étourdit', () => {
    const b = setup([['luffy', 4, 3]], [['brute', 1, 3]]);
    cast(b, 'p0', on(1, 3));
    expect(get(b, 'p0').pos).toEqual(pos(2, 3));
    expect(get(b, 'e0').pos).toEqual(pos(1, 3));
    expect(get(b, 'e0').stun).toBeGreaterThan(0);
  });

  it('Rocket est refusé si aucune case n’est libre autour de la cible', () => {
    const b = setup([['luffy', 3, 2]], [['brute', 0, 0], ['sbire', 0, 1], ['sbire', 1, 0], ['sbire', 1, 1]]);
    cast(b, 'p0', on(0, 0));
    expect(refusal(b)).toMatchObject({ reason: 'Aucune place à côté de la cible' });
    expect(get(b, 'p0').cooldown).toBe(0);
  });

  it('Averse puis Éclair : touche tous les mouillés, les étourdit et les sèche', () => {
    const b = setup([['nami', 5, 2], ['ener', 5, 4]], [['brute', 2, 2], ['brute', 2, 3], ['brute', 2, 6]]);
    cast(b, 'p1', on(2, 2));
    expect(lost(get(b, 'e1'))).toBe(0);
    get(b, 'p1').cooldown = 0;
    cast(b, 'p0', on(2, 2));
    const before = lost(get(b, 'e1'));
    cast(b, 'p1', on(2, 2));
    expect(lost(get(b, 'e1'))).toBeGreaterThan(before);
    expect(get(b, 'e1').stun).toBeGreaterThan(0);
    expect(get(b, 'e1').wet).toBe(0);
    expect(lost(get(b, 'e2'))).toBe(0);
  });

  it('Hiken brûle toute la ligne, et la pluie éteint la brûlure', () => {
    const b = setup([['ace', 5, 3], ['nami', 5, 2]], [['brute', 3, 3], ['brute', 1, 3], ['brute', 1, 5]]);
    cast(b, 'p0', on(0, 3));
    expect(get(b, 'e0').burn).not.toBeNull();
    expect(get(b, 'e1').burn).not.toBeNull();
    expect(get(b, 'e2').burn).toBeNull();
    const before = lost(get(b, 'e0'));
    run(b, 1000);
    expect(lost(get(b, 'e0'))).toBeGreaterThan(before);
    cast(b, 'p1', on(3, 3));
    expect(get(b, 'e0').burn).toBeNull();
  });

  it('Diable Jambe repousse de 2 cases dans le vide, sans étourdir', () => {
    const b = setup([['sanji', 4, 3]], [['brute', 3, 3]]);
    cast(b, 'p0', on(3, 3));
    expect(get(b, 'e0').pos).toEqual(pos(1, 3));
    expect(get(b, 'e0').stun).toBe(0);
  });

  it('Diable Jambe étourdit contre un bord ou un autre ennemi', () => {
    const wall = setup([['sanji', 1, 3]], [['brute', 0, 3]]);
    cast(wall, 'p0', on(0, 3));
    expect(get(wall, 'e0').pos).toEqual(pos(0, 3));
    expect(get(wall, 'e0').stun).toBeGreaterThan(0);

    const crash = setup([['sanji', 4, 3]], [['brute', 3, 3], ['brute', 2, 3]]);
    cast(crash, 'p0', on(3, 3));
    expect(get(crash, 'e0').pos).toEqual(pos(3, 3));
    expect(get(crash, 'e1').stun).toBeGreaterThan(0);
    expect(lost(get(crash, 'e1'))).toBeGreaterThan(0);
  });

  it('Diable Jambe fait exploser une cible qui brûle', () => {
    const b = setup([['sanji', 4, 3]], [['brute', 3, 3], ['brute', 1, 4]]);
    burn(b, get(b, 'e0'), 5000, 1);
    cast(b, 'p0', on(3, 3));
    expect(lost(get(b, 'e1'))).toBeGreaterThan(0);
    expect(get(b, 'e0').burn).toBeNull();
  });

  it('Shambles échange les places, avec un allié comme avec un ennemi', () => {
    const b = setup([['law', 4, 3], ['nami', 5, 5]], [['brute', 1, 3]]);
    cast(b, 'p0', on(1, 3));
    expect(get(b, 'p0').pos).toEqual(pos(1, 3));
    expect(get(b, 'e0').pos).toEqual(pos(4, 3));
    get(b, 'p0').cooldown = 0;
    run(b, 300);
    cast(b, 'p0', on(5, 5));
    expect(get(b, 'p0').pos).toEqual(pos(5, 5));
    expect(get(b, 'p1').pos).toEqual(pos(1, 3));
  });

  it('Tatsumaki bondit au milieu des ennemis et frappe plus fort les étourdis', () => {
    const b = setup([['zoro', 4, 3]], [['brute', 1, 2], ['brute', 1, 4], ['brute', 3, 3]]);
    stun(b, get(b, 'e0'), 2000);
    cast(b, 'p0', on(2, 3));
    expect(get(b, 'p0').pos).toEqual(pos(2, 3));
    for (const uid of ['e0', 'e1', 'e2']) expect(lost(get(b, uid))).toBeGreaterThan(0);
    expect(lost(get(b, 'e0'))).toBeGreaterThan(lost(get(b, 'e1')));
  });

  it('Tatsumaki fonce à côté de l’ennemi visé, là où il touche le plus de monde', () => {
    const b = setup([['zoro', 5, 3]], [['brute', 2, 3], ['brute', 2, 5]]);
    cast(b, 'p0', on(2, 3));
    expect(get(b, 'p0').pos).toEqual(pos(3, 4));
    expect(lost(get(b, 'e0'))).toBeGreaterThan(0);
    expect(lost(get(b, 'e1'))).toBeGreaterThan(0);
  });

  it('Tatsumaki vise un ennemi trop loin ou encerclé : refusé sans cooldown', () => {
    const far = setup([['zoro', 5, 0]], [['brute', 0, 6]]);
    cast(far, 'p0', on(0, 6));
    expect(refusal(far)).toMatchObject({ reason: 'Hors de portée' });
    const stuck = setup([['zoro', 3, 2]], [['brute', 0, 0], ['sbire', 0, 1], ['sbire', 1, 0], ['sbire', 1, 1]]);
    cast(stuck, 'p0', on(0, 0));
    expect(refusal(stuck)).toMatchObject({ reason: 'Aucune place à côté de la cible' });
    expect(get(stuck, 'p0').cooldown).toBe(0);
  });

  it('Tatsumaki refuse une case alliée, vide d’ennemis ou trop loin, mais accepte la sienne', () => {
    const b = setup([['zoro', 4, 3], ['nami', 4, 4]], [['brute', 3, 3], ['sbire', 0, 0]]);
    cast(b, 'p0', on(4, 4));
    expect(refusal(b)).toMatchObject({ reason: 'Case occupée' });
    cast(b, 'p0', on(5, 6));
    expect(refusal(b)).toMatchObject({ reason: 'Personne à frapper autour de cette case' });
    cast(b, 'p0', on(0, 1));
    expect(refusal(b)).toMatchObject({ reason: 'Hors de portée' });
    cast(b, 'p0', on(4, 3));
    expect(get(b, 'p0').pos).toEqual(pos(4, 3));
    expect(lost(get(b, 'e0'))).toBeGreaterThan(0);
  });

  it('Barrière protège lui et ses voisins, puis disparaît', () => {
    const b = setup([['bartolomeo', 4, 3], ['nami', 5, 3], ['ace', 5, 6]], [['brute', 0, 0]]);
    cast(b, 'p0', on(0, 0));
    hurt(b, get(b, 'p1'), 50, true);
    expect(lost(get(b, 'p1'))).toBe(0);
    expect(get(b, 'p2').shield).toBeNull();
    run(b, SPELL_TUNING.barriere.duration + TICK_MS);
    expect(get(b, 'p0').shield).toBeNull();
  });
});

describe('attaques annoncées', () => {
  /** Le Canonnier annonce un boulet sur Zoro au premier pas. */
  const announced = (extra: Spot[]) => {
    const b = setup([['zoro', 4, 3], ...extra], [['canonnier', 1, 3]]);
    get(b, 'e0').cooldown = 0;
    tick(b);
    expect(get(b, 'e0').cast).not.toBeNull();
    return b;
  };

  it('touche à la fin de l’annonce, pas avant', () => {
    const b = announced([]);
    run(b, 1000);
    expect(lost(get(b, 'p0'))).toBe(0);
    run(b, 600);
    expect(lost(get(b, 'p0'))).toBeGreaterThan(0);
  });

  it('épargne celui qui est sorti de la zone', () => {
    const b = announced([]);
    get(b, 'p0').pos = pos(5, 6);
    run(b, 1600);
    expect(lost(get(b, 'p0'))).toBe(0);
  });

  it('est interrompue par un étourdissement ou un déplacement', () => {
    const byStun = announced([['luffy', 5, 5]]);
    cast(byStun, 'p1', on(1, 3));
    const bySwap = announced([['law', 5, 5]]);
    cast(bySwap, 'p1', on(1, 3));
    for (const b of [byStun, bySwap]) {
      expect(get(b, 'e0').cast).toBeNull();
      expect(get(b, 'e0').cooldown).toBeGreaterThan(0);
      run(b, 1600);
      expect(lost(get(b, 'p0'))).toBe(0);
    }
  });
});

describe('Crocodile', () => {
  it('n’encaisse pleinement que mouillé', () => {
    const b = setup([['nami', 4, 3]], [['crocodile', 1, 3]]);
    const croc = get(b, 'e0');
    hurt(b, croc, 200);
    const dry = lost(croc);
    croc.pv = croc.def.pv;
    croc.wet = 1000;
    hurt(b, croc, 200);
    expect(lost(croc)).toBeGreaterThan(dry * 2);
  });
});

describe('vulnérabilité de Crocodile', () => {
  const announced = () => {
    const b = setup([['luffy', 4, 3]], [['crocodile', 1, 3]]);
    get(b, 'e0').cooldown = 0;
    tick(b);
    expect(get(b, 'e0').cast).not.toBeNull();
    return b;
  };

  it('s’ouvre quand sa tempête est interrompue, puis se referme', () => {
    const b = announced();
    expect(get(b, 'e0').exposed).toBe(0);
    cast(b, 'p0', on(1, 3));
    expect(get(b, 'e0').exposed).toBe(EXPOSED_MS);
    run(b, EXPOSED_MS);
    expect(get(b, 'e0').exposed).toBe(0);
  });

  it('s’ouvre aussi quand la tempête part', () => {
    const b = announced();
    run(b, SPELLS.tempete.windup);
    expect(get(b, 'e0').exposed).toBeGreaterThan(0);
  });

  it('ne concerne que les corps de sable', () => {
    const b = setup([['luffy', 4, 3]], [['canonnier', 1, 3]]);
    get(b, 'e0').cooldown = 0;
    tick(b);
    cast(b, 'p0', on(1, 3));
    expect(get(b, 'e0').exposed).toBe(0);
  });
});

describe('IA normale', () => {
  it('fait le même choix pour un ennemi et pour un allié en auto', () => {
    // Même situation vue en miroir.
    const mine = setup([['ener', 5, 3]], [['brute', 2, 3], ['tireur', 0, 2]]);
    const theirs = setup([['brute', 3, 3], ['tireur', 5, 2]], [['ener', 0, 3]]);
    const picked = (b: Battle, uid: string) => {
      const aim = chooseAim(b, get(b, uid));
      return aim?.kind === 'unit' ? get(b, aim.uid).def.id : null;
    };
    expect(picked(mine, 'p0')).toBe('tireur');
    expect(picked(theirs, 'e0')).toBe('tireur');
  });

  it('l’assassin vise l’arrière-ligne plutôt que le plus proche', () => {
    const b = setup([['luffy', 4, 3]], [['brute', 3, 3], ['tireur', 0, 3]]);
    expect(chooseAim(b, get(b, 'p0'))).toEqual({ kind: 'unit', uid: 'e1' });
  });

  it('Zoro en auto bondit là où il touche le plus d’ennemis', () => {
    const b = setup([['zoro', 4, 3]], [['brute', 3, 3], ['brute', 1, 2], ['brute', 1, 4]]);
    expect(chooseAim(b, get(b, 'p0'))).toEqual({ kind: 'cell', pos: pos(2, 3) });
  });

  it('le Médecin ne soigne pas un allié indemne', () => {
    const b = setup([['zoro', 3, 3]], [['brute', 2, 3], ['medecin', 0, 3]]);
    expect(chooseAim(b, get(b, 'e1'))).toBeNull();
    get(b, 'e0').pv = 300;
    expect(chooseAim(b, get(b, 'e1'))).toEqual({ kind: 'unit', uid: 'e0' });
  });

  it('chaque perso du roster finit par lancer son sort en auto', () => {
    for (const id of HERO_IDS) {
      const b = createBattle([{ defId: id, pos: pos(3, 3), uid: 'h', auto: true }], ENCOUNTERS[0].enemies, FIGHTERS);
      let used = false;
      for (let i = 0; i < 400 && !b.winner; i++) {
        tick(b);
        used ||= b.events.some((e) => e.type === 'cast' && e.uid === 'h');
      }
      expect(used, id).toBe(true);
    }
  });
});

describe('slots', () => {
  it('prend le premier slot libre', () => {
    let s = assignSlot(assignSlot(emptySlots(), 'a'), 'b');
    s = assignSlot(clearSlot(s, 'a'), 'c');
    expect(s.map((x) => x.uid)).toEqual(['c', 'b', null, null]);
  });

  it('garde le mode auto sur le slot quand on échange les persos', () => {
    const s = swapSlots(toggleSlot(assignSlot(assignSlot(emptySlots(), 'a'), 'b'), 0), 0, 1);
    expect(s.slice(0, 2)).toEqual([
      { uid: 'b', auto: true },
      { uid: 'a', auto: false },
    ]);
  });
});
