import { SIGNATURE_TUNING, type AbilityKind } from './abilities';
import { computeDamage } from './damage';
import { distance, key, nextStepToward } from './grid';
import { buildUnit, type Modifier } from './modifiers';
import { mulberry32 } from './rng';
import { livingEnemies, pickTarget, pickWeakest } from './targeting';
import type {
  CharacterDef,
  CombatEvent,
  CombatResult,
  CombatStep,
  Placement,
  Side,
  Unit,
} from './types';

export const MAX_TURNS = 60;

/** Réglages des capacités, à équilibrer. */
export const ABILITY_TUNING = {
  /** Support : soigne un allié sous ce % de PV, à cette distance max. */
  healThreshold: 0.7,
  healRange: 2,
  /** Soin = ATK du Support × ce facteur × healMult. */
  healFactor: 1.2,
  /** Zoan : se transforme sous ce % de PV. */
  zoanThreshold: 0.5,
  zoanAtkMult: 1.3,
  zoanDefFlat: 20,
  zoanHealPct: 0.15,
};

export function createUnits(
  placements: Placement[],
  side: Side,
  defs: Record<string, CharacterDef>,
  mods: Modifier[] = [],
): Unit[] {
  return placements.map((p, i) => {
    const def = defs[p.defId];
    if (!def) throw new Error(`Personnage inconnu : ${p.defId}`);
    return buildUnit(def, side, p.pos, p.uid ?? `${side}-${i}-${def.id}`, mods);
  });
}

const cloneUnit = (u: Unit): Unit => ({
  ...u,
  pos: { ...u.pos },
  traits: [...u.traits],
  abilities: [...u.abilities],
  burn: u.burn ? { ...u.burn } : null,
});

/** Ordre d'action : VIT décroissante, puis joueur avant ennemi, puis règle fixe. */
const actionOrder = (units: Unit[]): Unit[] =>
  units
    .filter((u) => u.pv > 0)
    .sort(
      (a, b) =>
        b.vit - a.vit ||
        (a.side === b.side ? 0 : a.side === 'player' ? -1 : 1) ||
        a.uid.localeCompare(b.uid),
    );

/**
 * Simule un combat complet. Entièrement déterministe pour une seed donnée.
 * Le joueur perd s'il n'a pas gagné au bout de `maxTurns` tours.
 */
export function simulateCombat(units: Unit[], seed: number, maxTurns = MAX_TURNS): CombatResult {
  const T = ABILITY_TUNING;
  const S = SIGNATURE_TUNING;
  const rng = mulberry32(seed);
  const state = units.map(cloneUnit);
  const initial = units.map(cloneUnit);
  const steps: CombatStep[] = [];
  const push = (event: CombatEvent) => steps.push({ event, units: state.map(cloneUnit) });
  const hasLiving = (side: Side) => state.some((u) => u.side === side && u.pv > 0);
  const byUid = (uid: string | null) => (uid ? state.find((u) => u.uid === uid) ?? null : null);
  const has = (u: Unit, a: AbilityKind) => u.abilities.includes(a);

  const maybeTransform = (u: Unit) => {
    if (!u.traits.includes('zoan') || u.transformed || u.pv === 0) return;
    if (u.pv > u.maxPv * T.zoanThreshold) return;
    u.transformed = true;
    u.atk = Math.round(u.atk * T.zoanAtkMult);
    u.def += T.zoanDefFlat;
    u.pv = Math.min(u.maxPv, u.pv + Math.round(u.maxPv * T.zoanHealPct));
    push({ type: 'transform', uid: u.uid });
  };

  /** Retire des PV. Increvable : un coup fatal laisse à 1 PV, une fois par combat. */
  const loseHp = (target: Unit, amount: number): { dealt: number; survived: boolean } => {
    if (amount >= target.pv && has(target, 'increvable') && !target.survived && target.pv > 1) {
      const dealt = target.pv - 1;
      target.pv = 1;
      target.survived = true;
      return { dealt, survived: true };
    }
    const dealt = Math.min(amount, target.pv);
    target.pv -= dealt;
    return { dealt, survived: false };
  };

  /** Après une perte de PV : survie, K.O. ou transformation. */
  const afterHit = (target: Unit, survived: boolean) => {
    if (survived) push({ type: 'survive', uid: target.uid });
    if (target.pv === 0) push({ type: 'ko', uid: target.uid });
    else maybeTransform(target);
  };

  /** Un coup : calcule, applique, journalise. Renvoie les PV retirés. */
  const strike = (attacker: Unit, target: Unit, mult: number, ability?: AbilityKind): number => {
    const { damage, notes } = computeDamage(attacker, target, rng, mult);
    const { dealt, survived } = loseHp(target, damage);
    push({ type: 'attack', uid: attacker.uid, targetUid: target.uid, damage: dealt, notes, ability });
    afterHit(target, survived);
    if (has(attacker, 'vorace') && dealt > 0 && attacker.pv > 0 && attacker.pv < attacker.maxPv) {
      const amount = Math.min(attacker.maxPv - attacker.pv, Math.round(dealt * S.vorace.pct));
      if (amount > 0) {
        attacker.pv += amount;
        push({ type: 'heal', uid: attacker.uid, targetUid: attacker.uid, amount });
      }
    }
    return dealt;
  };

  const attack = (attacker: Unit, target: Unit) => {
    if (attacker.blinded) {
      attacker.blinded = false;
      push({ type: 'miss', uid: attacker.uid, targetUid: target.uid });
      return;
    }
    const rageMult = 1 + attacker.rage * S.rage.perHit;
    const rafale = has(attacker, 'rafale');
    const hits = rafale ? S.rafale.hits : 1;
    const mult = (rafale ? S.rafale.pct : 1) * rageMult;
    for (let i = 0; i < hits && target.pv > 0; i++) strike(attacker, target, mult, i > 0 ? 'rafale' : undefined);
    attacker.attacks++;

    if (target.pv > 0) {
      if (has(attacker, 'brulure')) {
        if (!target.burn) push({ type: 'status', uid: attacker.uid, targetUid: target.uid, status: 'brule' });
        target.burn = {
          amount: Math.max(1, Math.round(attacker.atk * rageMult * S.brulure.pct)),
          left: S.brulure.actions,
          sourceUid: attacker.uid,
        };
      }
      if (has(attacker, 'aveuglement') && attacker.attacks % S.aveuglement.every === 0 && !target.blinded) {
        target.blinded = true;
        push({ type: 'status', uid: attacker.uid, targetUid: target.uid, status: 'aveugle' });
      }
      if (has(attacker, 'etourdissement') && attacker.attacks % S.etourdissement.every === 0 && !target.stunned) {
        target.stunned = true;
        push({ type: 'status', uid: attacker.uid, targetUid: target.uid, status: 'etourdi' });
      }
    }

    if (has(attacker, 'tranchant')) {
      const around = state
        .filter((e) => e.side === target.side && e.pv > 0 && e !== target && distance(e.pos, target.pos) <= 1)
        .sort((a, b) => a.uid.localeCompare(b.uid));
      for (const e of around) strike(attacker, e, S.tranchant.pct * rageMult, 'tranchant');
    }

    if (
      target.pv > 0 &&
      attacker.pv > 0 &&
      has(target, 'riposte') &&
      distance(attacker.pos, target.pos) <= 1
    ) {
      strike(target, attacker, S.riposte.pct, 'riposte');
    }

    if (has(attacker, 'rage')) attacker.rage = Math.min(S.rage.max, attacker.rage + 1);
  };

  /** Support : soigne l'allié le plus blessé à portée de soin. Une action sur deux. */
  const tryHeal = (unit: Unit): boolean => {
    if (!unit.traits.includes('support')) return false;
    if (!unit.healReady) {
      unit.healReady = true;
      return false;
    }
    const wounded = state
      .filter(
        (a) =>
          a.side === unit.side &&
          a.pv > 0 &&
          a.pv < a.maxPv * T.healThreshold &&
          distance(a.pos, unit.pos) <= T.healRange,
      )
      .sort((a, b) => a.pv / a.maxPv - b.pv / b.maxPv || a.uid.localeCompare(b.uid));
    const target = wounded[0];
    if (!target) return false;
    const amount = Math.min(
      target.maxPv - target.pv,
      Math.round(unit.atk * T.healFactor * unit.healMult),
    );
    target.pv += amount;
    unit.healReady = false;
    push({ type: 'heal', uid: unit.uid, targetUid: target.uid, amount });
    return true;
  };

  /** Foudre : une action sur N, éclair sur l'ennemi à la plus forte ATK, où qu'il soit. */
  const tryLightning = (unit: Unit): boolean => {
    if (!has(unit, 'foudre') || unit.actions % S.foudre.every !== 0) return false;
    const target = livingEnemies(unit, state).sort((a, b) => b.atk - a.atk || a.uid.localeCompare(b.uid))[0];
    if (!target) return false;
    strike(unit, target, S.foudre.pct, 'foudre');
    return true;
  };

  const act = (unit: Unit) => {
    unit.actions++;

    if (unit.burn) {
      const { amount, sourceUid } = unit.burn;
      unit.burn.left--;
      if (unit.burn.left <= 0) unit.burn = null;
      const { dealt, survived } = loseHp(unit, amount);
      push({ type: 'burn', uid: unit.uid, sourceUid, amount: dealt });
      afterHit(unit, survived);
      if (unit.pv === 0) return;
    }

    if (unit.stunned) {
      unit.stunned = false;
      push({ type: 'stunned', uid: unit.uid });
      return;
    }

    if (tryLightning(unit)) return;
    if (tryHeal(unit)) return;

    // On garde sa cible jusqu'à ce qu'elle tombe.
    const occupied = new Set(
      state.filter((u) => u.pv > 0 && u.uid !== unit.uid).map((u) => key(u.pos)),
    );
    let target = byUid(unit.targetUid);
    if (!target || target.pv === 0) {
      const enemies = livingEnemies(unit, state);
      target = has(unit, 'opportuniste') ? pickWeakest(unit, enemies) : pickTarget(unit, enemies, occupied);
      unit.targetUid = target?.uid ?? null;
    }
    if (!target) return;

    if (distance(unit.pos, target.pos) <= unit.portee) {
      attack(unit, target);
      return;
    }

    const step = nextStepToward(unit.pos, target.pos, unit.portee, occupied);
    if (step) {
      const from = unit.pos;
      unit.pos = step;
      push({ type: 'move', uid: unit.uid, from, to: step });
      return;
    }

    // Bloqué : s'il y a un autre ennemi à portée, il le prend pour cible.
    const inRange = livingEnemies(unit, state).filter(
      (e) => distance(unit.pos, e.pos) <= unit.portee,
    );
    const fallback = pickTarget(unit, inRange);
    if (fallback) {
      unit.targetUid = fallback.uid;
      attack(unit, fallback);
    } else {
      push({ type: 'wait', uid: unit.uid });
    }
  };

  // Auras de début de combat : le placement compte.
  for (const u of [...state].sort((a, b) => a.uid.localeCompare(b.uid))) {
    for (const ability of ['galvanise', 'rempart'] as const) {
      if (!has(u, ability)) continue;
      const near = state.filter((a) => a.side === u.side && a !== u && distance(a.pos, u.pos) <= 1);
      if (near.length === 0) continue;
      for (const a of near) {
        if (ability === 'galvanise') a.atk = Math.round(a.atk * (1 + S.galvanise.atkPct));
        else a.def += S.rempart.defFlat;
      }
      push({ type: 'aura', uid: u.uid, ability, targets: near.map((a) => a.uid) });
    }
  }

  let turn = 0;
  let winner: Side;
  for (;;) {
    if (!hasLiving('enemy')) {
      winner = 'player';
      push({ type: 'end', winner, reason: 'elimination' });
      break;
    }
    if (!hasLiving('player')) {
      winner = 'enemy';
      push({ type: 'end', winner, reason: 'elimination' });
      break;
    }
    if (turn >= maxTurns) {
      winner = 'enemy';
      push({ type: 'end', winner, reason: 'timeout' });
      break;
    }
    turn++;
    push({ type: 'turn', turn });
    for (const unit of actionOrder(state)) {
      if (unit.pv === 0) continue; // tombé plus tôt dans ce tour
      if (!hasLiving(unit.side === 'player' ? 'enemy' : 'player')) break;
      act(unit);
    }
  }

  return { winner, turns: turn, initial, steps };
}
