import { CHARACTERS } from '../data/characters';
import { createUnits } from '../engine/combat';
import type { Modifier } from '../engine/modifiers';
import type { CharacterDef, Placement, Unit } from '../engine/types';
import { CAPTAIN_ID } from './captain';
import { defaultEnemyCell } from './placement';
import { DREAM_TUNING } from '../data/captain';
import {
  boonCount,
  captainRetired,
  currentIsland,
  defOf,
  hasDream,
  isBossFight,
  onField,
  originOf,
  type CrewMember,
  type RunState,
} from './run';
import { deriveSeed } from './seed';
import { countTraits, evaluateSynergies, type SynergyStatus } from './synergies';

export interface FightSetup {
  kind: 'mob' | 'boss';
  title: string;
  seed: number;
  units: Unit[];
  playerSynergies: SynergyStatus[];
  enemySynergies: SynergyStatus[];
  /** Effets hors synergies (boons, capitaine, île), pour l'affichage. */
  rules: string[];
}

const TRAITOR_PREFIX = 'traitre-';
/** Unité ennemie qui a quitté l'équipage du joueur par trahison. */
export const isTraitorUid = (uid: string) => uid.startsWith(TRAITOR_PREFIX);

export function enemyPlacements(run: RunState): Placement[] {
  const island = currentIsland(run);
  if (!isBossFight(run)) return island.mobs[run.fightIndex];
  const placements = [...island.boss];
  for (const defId of run.traitors) {
    // Cas rare : le traître fait déjà partie de cet équipage boss → pas de doublon.
    if (placements.some((p) => p.defId === defId)) continue;
    placements.push({ defId, pos: defaultEnemyCell(placements.map((p) => p.pos)), uid: `${TRAITOR_PREFIX}${defId}` });
  }
  return placements;
}

/**
 * Bonus au compteur des synergies : +1 par Emblème sur son trait,
 * et (mode Flotte) +1 sur le trait de l'origine du capitaine en retrait.
 */
export function bonusCounts(run: RunState): Record<string, number> {
  const bonus: Record<string, number> = {};
  const add = (t: string) => (bonus[t] = (bonus[t] ?? 0) + 1);
  for (const b of run.boons) if (b.id === 'embleme' && b.trait) add(b.trait);
  if (captainRetired(run)) add(originOf(run).trait);
  return bonus;
}

export function buildFight(run: RunState): FightSetup {
  const island = currentIsland(run);
  const boss = isBossFight(run);
  // Seuls les persos sur le terrain combattent et comptent pour les synergies.
  const team = onField(run.crew);
  const playerDefs = team.map((m) => defOf(run, m.defId));
  const enemyPl = enemyPlacements(run);
  const enemyDefs = enemyPl.map((p) => CHARACTERS[p.defId]);

  const player = evaluateSynergies(countTraits(playerDefs, bonusCounts(run)), 'player');
  const enemy = evaluateSynergies(countTraits(enemyDefs), 'enemy');

  const other: Modifier[] = [];
  const n = (id: string) => boonCount(run, id);
  if (n('entrainement')) other.push({ source: `Entraînement : +${10 * n('entrainement')} % ATK`, side: 'player', atkPct: 0.1 * n('entrainement') });
  if (n('coque')) other.push({ source: `Coque renforcée : +${10 * n('coque')} % PV`, side: 'player', pvPct: 0.1 * n('coque') });
  if (boss && run.festin) other.push({ source: 'Festin : +20 % ATK et PV', side: 'player', atkPct: 0.2, pvPct: 0.2 });
  // Rêve « Devenir le plus fort » : grandit avec la run, un palier par boss déjà vaincu.
  const bossesBeaten = run.islandIndex;
  if (hasDream(run, 'plus-fort') && bossesBeaten > 0) {
    const pct = Math.round(DREAM_TUNING.plusFortAtkPerBoss * bossesBeaten * 100) / 100;
    other.push({
      source: `Rêve « Devenir le plus fort » : +${Math.round(pct * 100)} % ATK (${bossesBeaten} boss vaincu${bossesBeaten > 1 ? 's' : ''})`,
      side: 'player',
      atkPct: pct,
    });
  }
  if (boss && run.captain.origin === 'chasseur') other.push({ source: 'Chasseur de primes : +10 % ATK contre le boss', side: 'player', atkPct: 0.1 });
  other.push(...(island.modifiers?.(playerDefs) ?? []));

  const mods = [...player.mods, ...enemy.mods, ...other];
  const defs: Record<string, CharacterDef> = { ...CHARACTERS, [CAPTAIN_ID]: defOf(run, CAPTAIN_ID) };
  const units = [
    ...createUnits(team.map((m) => ({ defId: m.defId, pos: m.pos, uid: m.uid })), 'player', defs, mods),
    ...createUnits(enemyPl, 'enemy', defs, mods),
  ];

  return {
    kind: boss ? 'boss' : 'mob',
    title: boss ? `Boss : ${island.bossName}` : `Combat ${run.fightIndex + 1} / ${island.mobs.length}`,
    seed: deriveSeed(run.seed, 'combat', run.islandIndex, run.fightIndex),
    units,
    playerSynergies: player.statuses,
    enemySynergies: enemy.statuses,
    rules: other.map((m) => m.source),
  };
}

/**
 * Unité affichable pour un membre d'équipage : celle du combat s'il est sur le terrain
 * (synergies comprises), sinon ses stats de base (réserviste).
 */
export function memberUnit(run: RunState, setup: FightSetup, m: CrewMember): Unit {
  const fielded = setup.units.find((u) => u.uid === m.uid);
  if (fielded) return fielded;
  return createUnits([{ defId: m.defId, pos: m.pos, uid: m.uid }], 'player', { [m.defId]: defOf(run, m.defId) })[0];
}
