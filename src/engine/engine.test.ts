import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { SCENARIOS } from '../data/scenarios';
import { createUnits, simulateCombat } from './combat';
import { computeDamage } from './damage';
import { distance, key, nextStepToward } from './grid';
import { mulberry32 } from './rng';
import { pickTarget } from './targeting';
import type { Pos, Unit } from './types';

const unit = (over: Partial<Unit> & { uid: string; pos: Pos }): Unit => ({
  defId: over.uid,
  name: over.uid,
  emoji: '?',
  side: 'player',
  traits: [],
  pv: 100,
  maxPv: 100,
  atk: 50,
  def: 0,
  vit: 5,
  portee: 1,
  armorPen: 0,
  healMult: 1,
  healReady: true,
  transformed: false,
  targetUid: null,
  abilities: [],
  burn: null,
  blinded: false,
  stunned: false,
  survived: false,
  attacks: 0,
  actions: 0,
  rage: 0,
  ...over,
});

describe('grille', () => {
  it('compte les diagonales comme 1 case', () => {
    expect(distance({ row: 3, col: 2 }, { row: 2, col: 3 })).toBe(1);
    expect(distance({ row: 5, col: 0 }, { row: 2, col: 4 })).toBe(4);
  });

  it('contourne une case occupée', () => {
    const from = { row: 4, col: 2 };
    const target = { row: 1, col: 2 };
    const occupied = new Set([key({ row: 3, col: 2 }), key(target)]);
    const step = nextStepToward(from, target, 1, occupied);
    expect(step).not.toBeNull();
    expect(key(step!)).not.toBe(key({ row: 3, col: 2 }));
    expect(distance(step!, target)).toBe(2);
  });

  it('renvoie null quand tout est bloqué', () => {
    const from = { row: 5, col: 0 };
    const occupied = new Set([
      key({ row: 4, col: 0 }), key({ row: 4, col: 1 }), key({ row: 5, col: 1 }), key({ row: 0, col: 0 }),
    ]);
    expect(nextStepToward(from, { row: 0, col: 0 }, 1, occupied)).toBeNull();
  });
});

describe('ciblage', () => {
  const attacker = unit({ uid: 'a', pos: { row: 3, col: 2 } });

  it('prend le plus proche', () => {
    const near = unit({ uid: 'near', side: 'enemy', pos: { row: 2, col: 2 }, pv: 100 });
    const far = unit({ uid: 'far', side: 'enemy', pos: { row: 0, col: 2 }, pv: 1 });
    expect(pickTarget(attacker, [far, near])?.uid).toBe('near');
  });

  it("à distance égale, prend le moins de PV, puis le plus à gauche", () => {
    const left = unit({ uid: 'left', side: 'enemy', pos: { row: 0, col: 0 }, pv: 50 });
    const right = unit({ uid: 'right', side: 'enemy', pos: { row: 0, col: 4 }, pv: 50 });
    const weak = unit({ uid: 'weak', side: 'enemy', pos: { row: 0, col: 4 }, pv: 10 });
    expect(pickTarget(attacker, [right, left])?.uid).toBe('left');
    expect(pickTarget(attacker, [left, weak])?.uid).toBe('weak');
  });
});

describe('ciblage selon les forces et faiblesses', () => {
  it('un porteur de Haki préfère un Logia, même une case plus loin', () => {
    const haki = unit({ uid: 'h', pos: { row: 3, col: 2 }, traits: ['haki'] });
    const soldier = unit({ uid: 's', side: 'enemy', pos: { row: 2, col: 2 }, pv: 10 });
    const logia = unit({ uid: 'l', side: 'enemy', pos: { row: 1, col: 2 }, traits: ['logia'] });
    expect(pickTarget(haki, [soldier, logia])?.uid).toBe('l');
  });

  it('sans Haki, il évite un Logia à distance égale', () => {
    const att = unit({ uid: 'a', pos: { row: 3, col: 2 } });
    const logia = unit({ uid: 'l', side: 'enemy', pos: { row: 2, col: 2 }, traits: ['logia'], pv: 10 });
    const other = unit({ uid: 'o', side: 'enemy', pos: { row: 2, col: 3 }, pv: 100 });
    expect(pickTarget(att, [logia, other])?.uid).toBe('o');
  });

  it('un Épéiste évite Baggy', () => {
    const sword = unit({ uid: 's', pos: { row: 3, col: 2 }, traits: ['epeiste'] });
    const baggy = unit({ uid: 'b', side: 'enemy', pos: { row: 2, col: 2 }, abilities: ['bara-bara'], pv: 10 });
    const other = unit({ uid: 'o', side: 'enemy', pos: { row: 2, col: 1 }, pv: 100 });
    expect(pickTarget(sword, [baggy, other])?.uid).toBe('o');
  });
});

describe('ciblage à pied', () => {
  it('ne vise pas une cible proche à vol d’oiseau mais bloquée par ses alliés', () => {
    // Capitaine en (4,1), alliés en mur devant lui ; deux cibles à 2 cases à vol d'oiseau.
    const cap = unit({ uid: 'c', pos: { row: 4, col: 1 } });
    const blocked = unit({ uid: 'b', side: 'enemy', pos: { row: 2, col: 3 }, pv: 10 });
    const open = unit({ uid: 'o', side: 'enemy', pos: { row: 2, col: 1 }, pv: 500 });
    const walls = ['3,1', '3,2', '3,3', '4,2', '4,3', '2,1', '2,3', '2,2'];
    expect(pickTarget(cap, [blocked, open])?.uid).toBe('b'); // à vol d'oiseau : le moins de PV
    expect(pickTarget(cap, [blocked, open], new Set(walls))?.uid).toBe('o'); // à pied : (3,0) suffit
  });
});

describe('dégâts', () => {
  const rng = () => 0.5; // variance neutre

  it('Logia divise les dégâts par 2 sans Haki', () => {
    const att = unit({ uid: 'a', pos: { row: 3, col: 2 } });
    const logia = unit({ uid: 'l', side: 'enemy', pos: { row: 2, col: 2 }, traits: ['logia'] });
    const normal = unit({ uid: 'n', side: 'enemy', pos: { row: 2, col: 2 } });
    expect(computeDamage(att, logia, rng).damage).toBe(25);
    expect(computeDamage(att, normal, rng).damage).toBe(50);
  });

  it('le Haki ignore l’intangibilité', () => {
    const att = unit({ uid: 'a', pos: { row: 3, col: 2 }, traits: ['haki'] });
    const logia = unit({ uid: 'l', side: 'enemy', pos: { row: 2, col: 2 }, traits: ['logia'] });
    expect(computeDamage(att, logia, rng).damage).toBe(55);
  });

  it('le granite marin renforce les Marines contre les fruits', () => {
    const att = unit({ uid: 'a', pos: { row: 3, col: 2 }, traits: ['marine'] });
    const fruit = unit({ uid: 'f', side: 'enemy', pos: { row: 2, col: 2 }, traits: ['paramecia'] });
    expect(computeDamage(att, fruit, rng).damage).toBe(63);
  });
});

describe('capacités', () => {
  it('un Support soigne un allié blessé proche', () => {
    const support = unit({ uid: 'sup', pos: { row: 4, col: 2 }, traits: ['support'], atk: 50 });
    const hurt = unit({ uid: 'hurt', pos: { row: 3, col: 2 }, pv: 20, maxPv: 100 });
    const enemy = unit({ uid: 'e', side: 'enemy', pos: { row: 0, col: 0 }, pv: 1000, maxPv: 1000, atk: 1 });
    const r = simulateCombat([support, hurt, enemy], 1, 1);
    const heal = r.steps.find((s) => s.event.type === 'heal');
    expect(heal?.event).toMatchObject({ uid: 'sup', targetUid: 'hurt', amount: 60 });
  });

  it('un Zoan se transforme sous 50 % PV', () => {
    const zoan = unit({ uid: 'z', side: 'enemy', pos: { row: 2, col: 2 }, traits: ['zoan'], pv: 120, maxPv: 200 });
    const att = unit({ uid: 'a', pos: { row: 3, col: 2 }, atk: 40 });
    const r = simulateCombat([att, zoan], 1, 1);
    expect(r.steps.some((s) => s.event.type === 'transform' && s.event.uid === 'z')).toBe(true);
  });

  it('Bara Bara divise les dégâts des Épéistes', () => {
    const rng = () => 0.5;
    const sword = unit({ uid: 's', pos: { row: 3, col: 2 }, traits: ['epeiste'] });
    const baggy = unit({ uid: 'b', side: 'enemy', pos: { row: 2, col: 2 }, abilities: ['bara-bara'] });
    expect(computeDamage(sword, baggy, rng).damage).toBe(25);
  });
});

describe('capacités signature', () => {
  const ev = (r: ReturnType<typeof simulateCombat>) => r.steps.map((s) => s.event);

  it('Riposte : frappé au corps à corps, il rend un coup', () => {
    const att = unit({ uid: 'a', pos: { row: 3, col: 2 }, vit: 9 });
    const zeff = unit({ uid: 'z', side: 'enemy', pos: { row: 2, col: 2 }, pv: 1000, maxPv: 1000, abilities: ['riposte'] });
    const r = simulateCombat([att, zeff], 1, 1);
    expect(ev(r).some((e) => e.type === 'attack' && e.uid === 'z' && e.ability === 'riposte')).toBe(true);
  });

  it('Increvable : un coup fatal laisse à 1 PV, une seule fois', () => {
    const att = unit({ uid: 'a', pos: { row: 3, col: 2 }, atk: 500, vit: 9 });
    const coby = unit({ uid: 'c', side: 'enemy', pos: { row: 2, col: 2 }, pv: 50, maxPv: 50, atk: 1, abilities: ['increvable'] });
    const r = simulateCombat([att, coby], 1, 2);
    const events = ev(r);
    expect(events.filter((e) => e.type === 'survive')).toHaveLength(1);
    expect(events.some((e) => e.type === 'ko' && e.uid === 'c')).toBe(true);
  });

  it('Aveuglement : la 3e attaque aveugle, la cible rate ensuite', () => {
    const usopp = unit({ uid: 'u', pos: { row: 3, col: 2 }, atk: 1, vit: 9, abilities: ['aveuglement'] });
    const foe = unit({ uid: 'f', side: 'enemy', pos: { row: 2, col: 2 }, pv: 1000, maxPv: 1000, atk: 1 });
    const r = simulateCombat([usopp, foe], 1, 4);
    expect(ev(r).some((e) => e.type === 'miss' && e.uid === 'f')).toBe(true);
  });

  it('Rafale : deux coups par attaque', () => {
    const sanji = unit({ uid: 's', pos: { row: 3, col: 2 }, vit: 9, abilities: ['rafale'] });
    const foe = unit({ uid: 'f', side: 'enemy', pos: { row: 2, col: 2 }, pv: 1000, maxPv: 1000, atk: 1 });
    const r = simulateCombat([sanji, foe], 1, 1);
    expect(ev(r).filter((e) => e.type === 'attack' && e.uid === 's')).toHaveLength(2);
  });

  it('Tranchant : touche aussi les ennemis collés à la cible', () => {
    const zoro = unit({ uid: 'z', pos: { row: 3, col: 2 }, vit: 9, abilities: ['tranchant'] });
    const a = unit({ uid: 'e1', side: 'enemy', pos: { row: 2, col: 2 }, pv: 1000, maxPv: 1000, atk: 1 });
    const b = unit({ uid: 'e2', side: 'enemy', pos: { row: 2, col: 3 }, pv: 1000, maxPv: 1000, atk: 1 });
    const r = simulateCombat([zoro, a, b], 1, 1);
    expect(ev(r).some((e) => e.type === 'attack' && e.targetUid === 'e2' && e.ability === 'tranchant')).toBe(true);
  });

  it('Brûlure : la cible perd des PV à ses actions suivantes', () => {
    const ace = unit({ uid: 'a', pos: { row: 3, col: 2 }, vit: 9, abilities: ['brulure'] });
    const foe = unit({ uid: 'f', side: 'enemy', pos: { row: 2, col: 2 }, pv: 1000, maxPv: 1000, atk: 1 });
    const r = simulateCombat([ace, foe], 1, 1);
    expect(ev(r).some((e) => e.type === 'burn' && e.uid === 'f' && e.amount === 10)).toBe(true);
  });

  it('Galvanise : les alliés collés gagnent de l’ATK au début du combat', () => {
    const morgan = unit({ uid: 'm', pos: { row: 4, col: 2 }, abilities: ['galvanise'] });
    const near = unit({ uid: 'n', pos: { row: 3, col: 2 }, atk: 100 });
    const far = unit({ uid: 'x', pos: { row: 5, col: 4 }, atk: 100 });
    const foe = unit({ uid: 'f', side: 'enemy', pos: { row: 0, col: 0 } });
    const r = simulateCombat([morgan, near, far, foe], 1, 0);
    const aura = r.steps[0];
    expect(aura.event).toMatchObject({ type: 'aura', uid: 'm', targets: ['n'] });
    expect(aura.units.find((u) => u.uid === 'n')!.atk).toBe(115);
    expect(aura.units.find((u) => u.uid === 'x')!.atk).toBe(100);
  });
});

describe('combat', () => {
  const build = (scenarioId: string) => {
    const s = SCENARIOS.find((x) => x.id === scenarioId)!;
    return [
      ...createUnits(s.player, 'player', CHARACTERS),
      ...createUnits(s.enemy, 'enemy', CHARACTERS),
    ];
  };

  it('est déterministe pour une même seed', () => {
    const a = simulateCombat(build('arlong-park'), 42);
    const b = simulateCombat(build('arlong-park'), 42);
    expect(a.winner).toBe(b.winner);
    expect(a.steps.map((s) => s.event)).toEqual(b.steps.map((s) => s.event));
  });

  it('se termine toujours, avec un vainqueur', () => {
    for (const s of SCENARIOS) {
      for (let seed = 0; seed < 20; seed++) {
        const r = simulateCombat(build(s.id), seed);
        expect(r.steps.at(-1)!.event.type).toBe('end');
        expect(['player', 'enemy']).toContain(r.winner);
      }
    }
  });

  it('ne met jamais deux persos vivants sur la même case', () => {
    const r = simulateCombat(build('arlong-park'), 7);
    for (const step of r.steps) {
      const cells = step.units.filter((u) => u.pv > 0).map((u) => key(u.pos));
      expect(new Set(cells).size).toBe(cells.length);
    }
  });

  it('les persos ne se déplacent que d’une case à la fois', () => {
    const r = simulateCombat(build('loguetown'), 3);
    for (const { event } of r.steps) {
      if (event.type === 'move') expect(distance(event.from, event.to)).toBe(1);
    }
  });

  it('la variance dépend de la seed', () => {
    const rng = mulberry32(1);
    const values = new Set(Array.from({ length: 10 }, () => rng()));
    expect(values.size).toBe(10);
  });
});
