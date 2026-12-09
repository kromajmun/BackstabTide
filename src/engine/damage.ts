import { SIGNATURE_TUNING } from './abilities';
import type { Rng } from './rng';
import type { Unit } from './types';

const FRUIT_TRAITS = ['logia', 'paramecia', 'zoan'];

/** Réglages de départ, à équilibrer. */
export const DAMAGE_TUNING = {
  hakiBonus: 1.1,
  logiaReduction: 0.5,
  graniteMarinBonus: 1.25,
  variance: 0.1,
};

export const isFruitUser = (u: { traits: string[] }): boolean =>
  u.traits.some((t) => FRUIT_TRAITS.includes(t));

/** dégâts = ATK × multiplicateurs × 100 / (100 + DEF effective), ± variance. */
export function computeDamage(
  attacker: Unit,
  defender: Unit,
  rng: Rng,
  /** Multiplicateur externe (rafale, tranchant, rage…). */
  extraMult = 1,
): { damage: number; notes: string[] } {
  const t = DAMAGE_TUNING;
  const notes: string[] = [];
  let mult = extraMult;
  const def = defender.def * (1 - attacker.armorPen);

  if (attacker.armorPen > 0) notes.push('tranche la défense');
  if (attacker.traits.includes('haki')) {
    mult *= t.hakiBonus;
  }
  if (defender.traits.includes('logia') && !attacker.traits.includes('haki')) {
    mult *= t.logiaReduction;
    notes.push('intangible (Logia)');
  }
  if (attacker.traits.includes('marine') && isFruitUser(defender)) {
    mult *= t.graniteMarinBonus;
    notes.push('granite marin');
  }
  if (defender.abilities.includes('bara-bara') && attacker.traits.includes('epeiste')) {
    mult *= SIGNATURE_TUNING['bara-bara'].mult;
    notes.push('Bara Bara : les lames glissent');
  }

  const roll = 1 - t.variance + rng() * 2 * t.variance;
  const damage = Math.max(1, Math.round(((attacker.atk * mult * 100) / (100 + def)) * roll));
  return { damage, notes };
}

/**
 * Avantage d'un attaquant sur une cible, d'après les forces et faiblesses
 * (pas la DEF, pas les PV). 1 = neutre, 2 = il la contre, 0,5 = elle le contre.
 * Sert au choix de cible, pas au calcul des dégâts.
 */
export function matchup(attacker: { traits: string[] }, defender: { traits: string[]; abilities: string[] }): number {
  const t = DAMAGE_TUNING;
  let m = 1;
  if (defender.traits.includes('logia')) {
    // Le Haki est la seule réponse à un Logia : cible de choix pour son porteur.
    m *= attacker.traits.includes('haki') ? 1 / t.logiaReduction : t.logiaReduction;
  }
  if (attacker.traits.includes('marine') && isFruitUser(defender)) m *= t.graniteMarinBonus;
  if (defender.abilities.includes('bara-bara') && attacker.traits.includes('epeiste')) {
    m *= SIGNATURE_TUNING['bara-bara'].mult;
  }
  return m;
}
