import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { ISLANDS } from '../data/islands';
import { buildUnit } from '../engine/modifiers';
import { CAPTAIN_ID, DEFAULT_CHOICES, type CaptainChoices } from './captain';
import { buildFight } from './fight';
import {
  allies,
  benchMember,
  chooseBoon,
  fieldSlots,
  inReserve,
  leaveArrival,
  leaveRolls,
  maxCrew,
  moveMember,
  newRun,
  onField,
  recruit,
  reserveSlots,
  resolveCombat,
  rewindVictory,
  SCORE,
  type RunState,
} from './run';
import { previewRecruit, previewSwap } from './preview';
import { summarizeCombat } from './runStats';
import { countTraits, evaluateSynergies } from './synergies';
import { simulateCombat } from '../engine/combat';
import { betrayChance, computeRisk, rollTreachery } from './treachery';

const C = CHARACTERS;

describe('synergies', () => {
  it('compte les persos différents, pas les doublons', () => {
    const counts = countTraits([C['soldat-marine'], C['soldat-marine'], C.coby]);
    expect(counts.marine).toBe(2);
  });

  it('applique le plus haut palier atteint', () => {
    const counts = countTraits([C.zoro, C.nami, C.usopp]);
    const { statuses, mods } = evaluateSynergies(counts, 'player');
    const mugi = statuses.find((s) => s.traitId === 'mugiwara')!;
    expect(mugi.activeTier).toBe(1);
    const zoro = buildUnit(C.zoro, 'player', { row: 3, col: 2 }, 'z', mods);
    expect(zoro.atk).toBe(Math.round(68 * 1.2));
  });

  it('les emblèmes ajoutent au compteur', () => {
    const counts = countTraits([C.zoro], { mugiwara: 1 });
    expect(evaluateSynergies(counts, 'player').statuses[0].activeTier).toBe(0);
  });
});

/** Run avec un équipage donné, en phase de recrutement (mode Flotte : sans le capitaine, en retrait). */
function runWith(defIds: string[], patch: Partial<RunState> = {}): RunState {
  let run = newRun(DEFAULT_CHOICES, 123);
  run = { ...run, phase: 'recruit', islandIndex: 0 };
  const crew = patch.flotte ? [] : [...run.crew];
  defIds.forEach((id, i) =>
    crew.push({
      uid: `m${i}`,
      defId: id,
      islands: 0,
      pos: { row: 4, col: i },
      bench: false,
      intention: C[id].traitriseBase,
    }),
  );
  return { ...run, crew, ...patch };
}

describe('traîtrise', () => {
  it('un ennemi juré dans l’équipage augmente fortement le risque', () => {
    const run = runWith(['nami', 'arlong']);
    const risk = computeRisk(run, run.crew.find((m) => m.defId === 'arlong')!);
    expect(risk.lines.some((l) => l.label.includes('Ennemi juré') && l.value === 20)).toBe(true);
  });

  it('le risque reste entre 0 et 100', () => {
    const run = runWith(['zoro'], { boons: Array(10).fill({ id: 'sake' }) });
    expect(computeRisk(run, run.crew[1]).total).toBe(0);
  });

  it('au plus un départ par arrivée, et les échecs critiques rejoignent le boss', () => {
    for (let seed = 0; seed < 50; seed++) {
      const run = runWith(['arlong', 'kuro', 'don-krieg', 'morgan', 'baggy'], { seed, moral: 40, islandIndex: 2 });
      const r = rollTreachery(run);
      expect(run.crew.length - r.crew.length).toBeLessThanOrEqual(1);
      if (r.report.departed?.critical) expect(r.traitors).toEqual([r.report.departed.defId]);
      if (r.report.departed) expect(r.banned).toContain(r.report.departed.defId);
    }
  });

  it('Équipe soudée empêche tout départ', () => {
    const run = runWith(['arlong', 'kuro'], { moral: 100, noDepartureNext: true });
    expect(rollTreachery(run).crew.length).toBe(run.crew.length);
  });
});

describe('déroulé d’une run', () => {
  it('enchaîne recrutement de départ → arrivée → mobs → boon → boss → recrutement', () => {
    let run = newRun(DEFAULT_CHOICES, 7);
    expect(run.phase).toBe('start-recruit');
    expect(run.recruitOffers.length).toBe(3);
    run = recruit(run, run.recruitOffers[0]);
    expect(run.phase).toBe('arrival');
    expect(run.rolls).toBeNull(); // le jet a lieu après le boss
    run = leaveArrival(run);
    expect(run.phase).toBe('prefight');
    expect(buildFight(run).kind).toBe('mob');

    run = resolveCombat(run, false);
    expect(run.phase).toBe('prefight');
    expect(run.moral).toBe(SCORE.moralPerDefeat);
    expect(run.score).toBe(SCORE.defeat);

    for (let i = 0; i < ISLANDS[0].mobs.length; i++) run = resolveCombat(run, true);
    expect(run.phase).toBe('boon');
    run = chooseBoon(run, run.boonOffers[0]);
    expect(buildFight(run).kind).toBe('boss');
    run = resolveCombat(run, true);
    expect(run.phase).toBe('jet');
    expect(run.rolls).not.toBeNull();
    run = leaveRolls(run);
    expect(run.phase).toBe('vaincu');
    expect(['morgan', 'helmeppo']).toContain(run.vanquishedOffer);
    expect(run.crew.every((m) => m.islands === 1)).toBe(true);
    run = recruit(run, run.vanquishedOffer!);
    expect(run.phase).toBe('recruit');
    expect(run.recruitOffers.length).toBe(3);
  });

  it('remplace un membre quand l’équipage est plein', () => {
    const run = runWith(['zoro', 'nami', 'usopp', 'sanji', 'coby']);
    expect(run.crew.length).toBeGreaterThanOrEqual(maxCrew(run));
    expect(() => recruit(run, 'gin')).toThrow();
    const next = recruit(run, 'gin', 'm0');
    expect(allies(next).map((m) => m.defId)).toContain('gin');
    expect(allies(next).map((m) => m.defId)).not.toContain('zoro');
    expect(next.banned).not.toContain('zoro');
  });

  it('déplacer sur une case occupée échange les deux persos', () => {
    const run = runWith(['zoro', 'nami']);
    const a = run.crew[1];
    const b = run.crew[2];
    const next = moveMember(run, a.uid, b.pos);
    expect(next.crew[1].pos).toEqual(b.pos);
    expect(next.crew[2].pos).toEqual(a.pos);
  });

  it('un traître rejoint l’équipage du boss', () => {
    const run = runWith(['zoro'], { islandIndex: 2, fightIndex: ISLANDS[2].mobs.length, traitors: ['zoro'], phase: 'prefight' });
    const fight = buildFight(run);
    expect(fight.units.some((u) => u.side === 'enemy' && u.defId === 'zoro')).toBe(true);
  });

  it('Loguetown pénalise un équipage sans Marine', () => {
    const base = { islandIndex: 5, fightIndex: 0, phase: 'prefight' as const };
    const sans = buildFight(runWith(['zoro'], base));
    const avec = buildFight(runWith(['coby'], base));
    expect(sans.rules.some((r) => r.includes('Aucun Marine'))).toBe(true);
    expect(avec.rules.some((r) => r.includes('Aucun Marine'))).toBe(false);
  });
});

describe('aperçu de recrue', () => {
  it('annonce le palier de synergie atteint et la hausse de traîtrise des ennemis jurés', () => {
    let run = newRun(DEFAULT_CHOICES, 1);
    run = recruit(run, 'nami');
    run = { ...run, phase: 'recruit' };
    const p = previewRecruit(run, 'arlong');
    const nami = p.risks.find((r) => r.name === 'Nami')!;
    expect(nami.after - nami.before).toBeGreaterThanOrEqual(20);
    const mugi = previewRecruit(run, 'zoro').synergies.find((s) => s.traitId === 'mugiwara')!;
    expect(mugi).toMatchObject({ before: 1, after: 2, tierBefore: -1, tierAfter: 0 });
  });

  it('terrain plein : montre les synergies que la recrue apporterait en entrant', () => {
    const run = runWith(['nami', 'usopp', 'coby'], { flotte: true });
    const p = previewRecruit(run, 'zoro');
    expect(p.benched).toBe(true);
    expect(p.synergies.find((s) => s.traitId === 'mugiwara')).toMatchObject({ before: 2, after: 3 });
  });
});

describe('bilan de run', () => {
  it('compte dégâts et K.O. du joueur depuis le journal', () => {
    let run = newRun(DEFAULT_CHOICES, 3);
    run = leaveArrival(recruit(run, 'zoro'));
    const setup = buildFight(run);
    const result = simulateCombat(setup.units, setup.seed);
    const rec = summarizeCombat(result, setup.kind, 0);
    const total = Object.values(rec.units).reduce((s, t) => s + t.dealt, 0);
    expect(total).toBeGreaterThan(0);
    const next = resolveCombat(run, rec.won, rec);
    expect(next.history).toHaveLength(1);
  });
});

describe('roster', () => {
  it('chaque recrue a une signature et une illustration', () => {
    for (const c of Object.values(C)) {
      if (c.recruitable === false) continue;
      expect(c.signature, c.id).toBeDefined();
      expect(c.art, c.id).toBeDefined();
    }
  });
});

/** Équipage : capitaine + `field` sur le terrain + `bench` en réserve. */
function runWithBench(field: string[], bench: string[], patch: Partial<RunState> = {}): RunState {
  const run = runWith([...field, ...bench], patch);
  return {
    ...run,
    crew: run.crew.map((m, i) => (i > field.length ? { ...m, bench: true, pos: { row: -1, col: -1 } } : m)),
  };
}

describe('réserve', () => {
  it('une recrue arrive en réserve quand le terrain est plein', () => {
    // Après Shells Town : 4 places sur le terrain à Orange Town (capitaine compris) + 1 en réserve.
    const run = runWith(['zoro', 'nami', 'usopp'], { phase: 'recruit' });
    const next = recruit(run, 'sanji');
    expect(next.crew.find((m) => m.defId === 'sanji')!.bench).toBe(true);
  });

  it('les réservistes ne combattent pas et ne comptent pas pour les synergies', () => {
    const run = runWithBench(['zoro'], ['nami'], { phase: 'prefight', fightIndex: 0 });
    const fight = buildFight(run);
    expect(fight.units.some((u) => u.defId === 'nami')).toBe(false);
    const mugi = fight.playerSynergies.find((s) => s.traitId === 'mugiwara');
    expect(mugi?.count ?? 0).toBe(1);
  });

  it('les réservistes comptent pour la traîtrise des autres et font leur jet', () => {
    const run = runWithBench(['nami'], ['arlong'], { islandIndex: 1 });
    const nami = run.crew.find((m) => m.defId === 'nami')!;
    expect(computeRisk(run, nami).lines.some((l) => l.label.includes('Ennemi juré'))).toBe(true);
    expect(rollTreachery(run).report.lines.some((l) => l.name === 'Arlong')).toBe(true);
  });

  it('glisser un réserviste sur un combattant les échange', () => {
    const run = runWithBench(['zoro'], ['nami'], { phase: 'prefight' });
    const zoro = run.crew.find((m) => m.defId === 'zoro')!;
    const nami = run.crew.find((m) => m.defId === 'nami')!;
    const next = moveMember(run, nami.uid, zoro.pos);
    expect(onField(next.crew).map((m) => m.defId)).toContain('nami');
    expect(inReserve(next.crew).map((m) => m.defId)).toEqual(['zoro']);
  });

  it('le capitaine peut aller en réserve, mais tout l’équipage le prend mal', () => {
    const run = runWithBench(['zoro'], ['nami'], { phase: 'prefight' });
    const captain = run.crew[0];
    const nami = run.crew.find((m) => m.defId === 'nami')!;
    const next = moveMember(run, nami.uid, captain.pos);
    expect(next.crew[0].bench).toBe(true);
    const zoro = next.crew.find((m) => m.defId === 'zoro')!;
    expect(computeRisk(next, zoro).lines).toContainEqual({ label: 'Capitaine en réserve', value: 3 });
    expect(computeRisk(run, zoro).lines.some((l) => l.label === 'Capitaine en réserve')).toBe(false);
    expect(buildFight(next).units.some((u) => u.defId === captain.defId)).toBe(false);
  });

  it('le terrain ne reste jamais vide', () => {
    const run = runWith([], { phase: 'prefight' });
    expect(benchMember(run, run.crew[0].uid)).toBe(run);
  });

  it('la réserve est limitée, le boon Cabine supplémentaire l’agrandit', () => {
    const run = runWithBench(['zoro', 'usopp'], ['nami'], { phase: 'prefight' });
    const zoro = run.crew.find((m) => m.defId === 'zoro')!;
    expect(reserveSlots(run)).toBe(1);
    expect(benchMember(run, zoro.uid)).toBe(run);
    const bigger = { ...run, boons: [{ id: 'cabine' }] };
    expect(inReserve(benchMember(bigger, zoro.uid).crew)).toHaveLength(2);
  });

  it('après une victoire contre le boss, l’intention des combattants baisse et celle des réservistes monte', () => {
    const mob = runWithBench(['zoro'], ['nami'], { phase: 'combat', fightIndex: 0 });
    const afterMob = resolveCombat(mob, true).crew; // mobs : seuls les réservistes bougent (ils boudent)
    expect(afterMob.find((m) => m.defId === 'zoro')!.intention).toBe(C.zoro.traitriseBase);
    expect(afterMob.find((m) => m.defId === 'nami')!.intention).toBe(C.nami.traitriseBase + 1);
    const run = { ...mob, fightIndex: ISLANDS[0].mobs.length };
    const next = resolveCombat(run, true);
    expect(next.crew.find((m) => m.defId === 'zoro')!.intention).toBe(C.zoro.traitriseBase - 1);
    expect(next.crew.find((m) => m.defId === 'nami')!.intention).toBe(C.nami.traitriseBase + 1);
    const nami = next.crew.find((m) => m.defId === 'nami')!;
    expect(computeRisk(next, nami).lines[0]).toEqual({ label: 'Intention de trahir', value: C.nami.traitriseBase + 1 });
  });

  it('les modificateurs d’équipage disparaissent avec leur cause', () => {
    const run = runWith(['nami', 'arlong']);
    const nami = run.crew.find((m) => m.defId === 'nami')!;
    const without = { ...run, crew: run.crew.filter((m) => m.defId !== 'arlong') };
    expect(computeRisk(run, nami).total - computeRisk(without, nami).total).toBe(20);
  });
});

describe('trahison', () => {
  it('la trahison vaut un dixième du risque de départ, au moins 1 %', () => {
    expect(betrayChance(0)).toBe(0);
    expect(betrayChance(5)).toBe(1);
    expect(betrayChance(30)).toBe(3);
  });

  it('un vaincu accepté rejoint l’équipage, puis vient le recrutement', () => {
    const run = runWith(['zoro'], { phase: 'vaincu', vanquishedOffer: 'morgan' });
    const next = recruit(run, 'morgan');
    expect(allies(next).map((m) => m.defId)).toContain('morgan');
    expect(next.phase).toBe('recruit');
    expect(next.vanquishedOffer).toBeNull();
  });

  it('un traître (banni) n’est jamais proposé comme vaincu', () => {
    const island = ISLANDS[0];
    const run = runWith(['zoro'], {
      phase: 'combat',
      fightIndex: island.mobs.length,
      banned: ['morgan', 'helmeppo'],
    });
    expect(leaveRolls(resolveCombat(run, true)).phase).toBe('recruit');
  });
});

describe('jet après le boss', () => {
  it('un traître désigné après le boss rejoint le boss de l’île suivante, pas celui-ci', () => {
    // Moral très bas : Arlong (risque 100) part à coup sûr ; on cherche une graine où c'est une trahison.
    for (let seed = 0; seed < 300; seed++) {
      const run = runWith(['arlong'], {
        seed,
        phase: 'combat',
        fightIndex: ISLANDS[0].mobs.length,
        moral: 100,
      });
      const after = resolveCombat(run, true);
      expect(after.phase).toBe('jet');
      if (!after.rolls?.departed?.critical) continue;
      expect(after.traitors).toEqual(['arlong']);
      expect(after.departures[0].island).toBe(0);
      let next = leaveRolls(after);
      if (next.phase === 'vaincu') next = recruit(next, next.vanquishedOffer!);
      next = recruit(next, next.recruitOffers[0]);
      expect(next.islandIndex).toBe(1);
      expect(next.traitors).toEqual(['arlong']);
      return;
    }
    throw new Error('aucune trahison trouvée');
  });

  it('une recrue ne fait pas de jet avant d’avoir joué une île', () => {
    const run = runWith(['zoro'], { phase: 'recruit' });
    const next = recruit(run, 'morgan');
    expect(next.phase).toBe('arrival');
    expect(next.crew.some((m) => m.defId === 'morgan')).toBe(true);
  });
});

describe('mode Flotte', () => {
  const boss = { phase: 'combat' as const, fightIndex: ISLANDS[0].mobs.length, flotte: true };

  it('un allié K.O. dans un combat gagné meurt ; deuil pour les survivants, colère pour ses ennemis jurés', () => {
    const run = runWith(['nami', 'zoro', 'arlong'], { phase: 'combat', flotte: true });
    const next = resolveCombat(run, true, undefined, ['m0']);
    expect(next.crew.map((m) => m.defId)).not.toContain('nami');
    expect(next.deaths.map((d) => d.defId)).toEqual(['nami']);
    expect(next.crew.find((m) => m.defId === 'zoro')!.intention).toBe(C.zoro.traitriseBase - 3);
    expect(next.crew.find((m) => m.defId === 'arlong')!.intention).toBe(C.arlong.traitriseBase + 10);
  });

  it('personne ne meurt sur une défaite, ni en mode normal', () => {
    const run = runWith(['nami'], { phase: 'combat', flotte: true });
    expect(resolveCombat(run, false, undefined, ['m0']).crew).toHaveLength(1);
    expect(resolveCombat({ ...run, flotte: false }, true, undefined, ['m0']).crew).toHaveLength(1);
  });

  it('un mort n’est plus jamais proposé', () => {
    const offersAfterBoss = (seed: number, fallen: string[]) => {
      const run = runWith(['zoro', 'nami'], { ...boss, seed, noDepartureNext: true });
      const invite = leaveRolls(resolveCombat(run, true, undefined, fallen));
      return recruit(invite, invite.inviteOffers[0]).recruitOffers;
    };
    const seeds = Array.from({ length: 30 }, (_, i) => i);
    expect(seeds.some((seed) => offersAfterBoss(seed, ['m0']).includes('zoro'))).toBe(false);
    expect(seeds.every((seed) => !offersAfterBoss(seed, ['m1']).includes('nami'))).toBe(true);
  });

  it('après le boss : on invite un perso nommé, les autres gardent de la rancune', () => {
    const run = runWith(['zoro'], { ...boss, noDepartureNext: true });
    const invite = leaveRolls(resolveCombat(run, true));
    expect(invite.phase).toBe('vaincu');
    expect(invite.inviteOffers.sort()).toEqual(['helmeppo', 'morgan']);
    const next = recruit(invite, 'morgan');
    expect(next.phase).toBe('recruit');
    expect(next.crew.some((m) => m.defId === 'morgan')).toBe(true);
    expect(next.grudges).toEqual({ helmeppo: 10 });
  });

  it('la rancune s’ajoute à l’intention d’une recrue', () => {
    const run = runWith(['zoro'], { ...boss, noDepartureNext: true });
    const next = recruit(leaveRolls(resolveCombat(run, true)), 'morgan');
    const after = recruit({ ...next, recruitOffers: ['helmeppo'] }, 'helmeppo');
    expect(after.crew.find((m) => m.defId === 'helmeppo')!.intention).toBe(C.helmeppo.traitriseBase + 10);
  });

  it('la flotte est illimitée : une recrue y va quand le terrain est plein', () => {
    const run = runWith(['zoro', 'nami', 'usopp', 'coby', 'sanji'], { flotte: true });
    expect(maxCrew(run)).toBe(Infinity);
    const next = recruit(run, 'helmeppo');
    expect(next.crew.find((m) => m.defId === 'helmeppo')!.bench).toBe(true);
  });

  it('pas de boon Cabine supplémentaire en mode Flotte', () => {
    for (let seed = 0; seed < 40; seed++) {
      const run = runWith(['zoro'], { seed, phase: 'combat', fightIndex: ISLANDS[0].mobs.length - 1, flotte: true });
      const next = resolveCombat(run, true);
      expect(next.phase).toBe('boon');
      expect(next.boonOffers.map((b) => b.id)).not.toContain('cabine');
    }
  });

  it('échanges avec la flotte avant chaque combat', () => {
    const run = runWith(['zoro', 'nami'], { flotte: true, phase: 'prefight' });
    const benched = benchMember(run, 'm0');
    expect(inReserve(benched.crew).map((m) => m.defId)).toEqual(['zoro']);
    const nami = benched.crew.find((m) => m.defId === 'nami')!;
    const back = moveMember(benched, 'm0', nami.pos);
    expect(inReserve(back.crew).map((m) => m.defId)).toEqual(['nami']);
  });

  it('la flotte ne fait pas de jet de traîtrise et n’influe pas sur le risque, mais boude', () => {
    let run = runWith(['nami', 'arlong'], { ...boss, noDepartureNext: false });
    run = { ...run, crew: run.crew.map((m) => (m.defId === 'arlong' ? { ...m, bench: true, pos: { row: -1, col: -1 } } : m)) };
    const nami = run.crew.find((m) => m.defId === 'nami')!;
    expect(computeRisk(run, nami).lines.some((l) => l.label.includes('Arlong'))).toBe(false);
    expect(rollTreachery(run).report.lines.map((l) => l.name)).not.toContain('Arlong');
    const mob = { ...run, fightIndex: 0 };
    expect(resolveCombat(mob, true).crew.find((m) => m.defId === 'arlong')!.intention).toBe(C.arlong.traitriseBase + 1);
  });
});

describe('mode Flotte : capitaine en retrait', () => {
  const fleet = (patch: Partial<CaptainChoices>): CaptainChoices => ({
    ...DEFAULT_CHOICES,
    origin: 'revolutionnaire',
    dream: 'nakama',
    starter: 'hack',
    ...patch,
  });
  const boss = { phase: 'combat' as const, fightIndex: ISLANDS[0].mobs.length, flotte: true };
  const withDream = (dream: string, defIds: string[], patch: Partial<RunState> = {}) => {
    const run = runWith(defIds, { flotte: true, ...patch });
    return { ...run, captain: { ...run.captain, dream } };
  };

  it('le starter arrive seul, sans capitaine sur le plateau, et l’île a une place de moins', () => {
    const run = newRun(fleet({}), 5, true);
    expect(run.phase).toBe('arrival');
    expect(run.crew.map((m) => m.defId)).toEqual(['hack']);
    expect(run.crew.some((m) => m.defId === CAPTAIN_ID)).toBe(false);
    expect(fieldSlots(run)).toBe(ISLANDS[0].fieldSlots - 1);
    expect(buildFight(leaveArrival(run)).units.some((u) => u.defId === CAPTAIN_ID)).toBe(false);
  });

  it('Shells Town : un recrutement entre le boon et le boss, et seulement là', () => {
    let run = leaveArrival(newRun(fleet({}), 5, true));
    for (let i = 0; i < ISLANDS[0].mobs.length; i++) run = resolveCombat(run, true);
    run = chooseBoon(run, null);
    expect(run.phase).toBe('boss-recruit');
    expect(run.recruitOffers).toHaveLength(3);
    run = recruit(run, run.recruitOffers[0]);
    expect(run.phase).toBe('prefight');
    expect(onField(run.crew)).toHaveLength(2);
    expect(buildFight(run).kind).toBe('boss');
    const island2 = runWith(['zoro'], { flotte: true, islandIndex: 1, phase: 'boon' });
    expect(chooseBoon(island2, null).phase).toBe('prefight');
    expect(chooseBoon({ ...island2, islandIndex: 0, flotte: false }, null).phase).toBe('prefight');
  });

  it('un starter hors de l’origine est remplacé par le premier de l’origine', () => {
    expect(newRun(fleet({ starter: 'mihawk' }), 5, true).crew[0].defId).toBe('hack');
  });

  it('l’origine compte +1 pour sa synergie', () => {
    const run = leaveArrival(newRun(fleet({}), 5, true));
    const rev = buildFight(run).playerSynergies.find((s) => s.traitId === 'revolutionnaire')!;
    expect(rev.count).toBe(2);
    expect(rev.activeTier).toBe(0);
  });

  it('pas de boon Éveil du Haki : il n’y a pas de capitaine à éveiller', () => {
    for (let seed = 0; seed < 40; seed++) {
      const run = runWith(['zoro'], { seed, phase: 'combat', fightIndex: ISLANDS[0].mobs.length - 1, flotte: true });
      expect(resolveCombat(run, true).boonOffers.map((b) => b.id)).not.toContain('haki');
    }
  });

  it('Nakama : la flotte ne boude pas, deuil doublé', () => {
    let run = withDream('nakama', ['nami', 'zoro'], { phase: 'combat' });
    run = { ...run, crew: run.crew.map((m) => (m.defId === 'nami' ? { ...m, bench: true, pos: { row: -1, col: -1 } } : m)) };
    expect(resolveCombat(run, true).crew.find((m) => m.defId === 'nami')!.intention).toBe(C.nami.traitriseBase);
    const mourn = resolveCombat(withDream('nakama', ['nami', 'kuro'], { phase: 'combat' }), true, undefined, ['m0']);
    expect(mourn.crew.find((m) => m.defId === 'kuro')!.intention).toBe(C.kuro.traitriseBase - 6);
  });

  it('Devenir le plus fort : +5 % ATK par boss vaincu', () => {
    const atk = (dream: string, islandIndex: number) =>
      buildFight(withDream(dream, ['zoro'], { phase: 'prefight', fightIndex: 0, islandIndex })).units.find((u) => u.defId === 'zoro')!.atk;
    expect(atk('plus-fort', 0)).toBe(atk('nakama', 0)); // aucun boss vaincu : pas encore de bonus
    expect(atk('plus-fort', 2)).toBe(Math.round(atk('nakama', 2) * 1.1)); // 2 boss : +10 %
    expect(atk('plus-fort', 4)).toBeGreaterThan(atk('plus-fort', 2));
  });

  it('Liberté : un choix de recrue et de boon en plus, sans hausse d’intention', () => {
    const mobs = withDream('liberte', ['zoro'], { phase: 'combat', fightIndex: ISLANDS[0].mobs.length - 1 });
    expect(resolveCombat(mobs, true).boonOffers).toHaveLength(4);
    const invite = leaveRolls(resolveCombat(withDream('liberte', ['zoro'], { ...boss, noDepartureNext: true }), true));
    const recruitPhase = recruit(invite, invite.inviteOffers[0]);
    expect(recruitPhase.recruitOffers).toHaveLength(4);
    const id = recruitPhase.recruitOffers[0];
    expect(recruit(recruitPhase, id).crew.find((m) => m.defId === id)!.intention).toBe(C[id].traitriseBase);
  });

  it('Justice : aucune trahison, et l’invitation reste', () => {
    for (let seed = 0; seed < 50; seed++) {
      const run = withDream('justice', ['arlong', 'kuro', 'don-krieg', 'baggy'], { seed, moral: 60, islandIndex: 2 });
      const r = rollTreachery(run);
      expect(r.traitors).toEqual([]);
      expect(r.report.departed?.critical ?? false).toBe(false);
      expect(computeRisk(run, run.crew[0]).betray).toBe(0);
    }
    const after = leaveRolls(resolveCombat(withDream('justice', ['zoro'], { ...boss, noDepartureNext: true }), true));
    expect(after.phase).toBe('vaincu');
    expect(after.inviteOffers.sort()).toEqual(['helmeppo', 'morgan']);
  });
});

describe('rembobinage et aperçu d’échange', () => {
  it('mode Flotte : une victoire se rembobine sans mort, ni score, ni bilan', () => {
    const run = runWith(['nami', 'zoro'], { phase: 'combat', flotte: true });
    const back = rewindVictory(run);
    expect(back.phase).toBe('prefight');
    expect(back.crew).toEqual(run.crew);
    expect(back.score).toBe(run.score);
    expect(back.history).toEqual(run.history);
    expect(rewindVictory({ ...run, flotte: false }).phase).toBe('combat');
  });

  it('échanger un combattant et un membre de la flotte montre les paliers gagnés et perdus', () => {
    let run = runWith(['zoro', 'nami', 'coby'], { flotte: true, phase: 'prefight' });
    run = { ...run, crew: run.crew.map((m) => (m.defId === 'coby' ? { ...m, bench: true, pos: { row: -1, col: -1 } } : m)) };
    const deltas = previewSwap(run, 'm1', 'm2'); // Nami sort, Coby entre
    expect(deltas.find((d) => d.traitId === 'mugiwara')).toMatchObject({ before: 2, after: 1, tierBefore: 0, tierAfter: -1 });
    expect(deltas.find((d) => d.traitId === 'marine')).toMatchObject({ before: 0, after: 1 });
  });
});
