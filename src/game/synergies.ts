import { TRAITS } from '../data/traits';
import type { Modifier } from '../engine/modifiers';
import type { CharacterDef, Side } from '../engine/types';

export interface SynergyStatus {
  traitId: string;
  label: string;
  count: number;
  thresholds: number[];
  /** Index du palier atteint, -1 si aucun. */
  activeTier: number;
  activeDesc: string | null;
}

/** Compte les persos différents (par id) qui portent chaque trait, + bonus (emblèmes). */
export function countTraits(
  defs: CharacterDef[],
  extra: Record<string, number> = {},
): Record<string, number> {
  const seen = new Set<string>();
  const counts: Record<string, number> = { ...extra };
  for (const d of defs) {
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    for (const t of d.traits) counts[t] = (counts[t] ?? 0) + 1;
  }
  return counts;
}

/** Statut de chaque trait à paliers présent, et les modificateurs actifs. */
export function evaluateSynergies(
  counts: Record<string, number>,
  side: Side,
): { statuses: SynergyStatus[]; mods: Modifier[] } {
  const statuses: SynergyStatus[] = [];
  const mods: Modifier[] = [];
  for (const [traitId, count] of Object.entries(counts)) {
    const trait = TRAITS[traitId];
    if (!trait?.tiers || count <= 0) continue;
    let activeTier = -1;
    trait.tiers.forEach((tier, i) => {
      if (count >= tier.count) activeTier = i;
    });
    const tier = activeTier >= 0 ? trait.tiers[activeTier] : null;
    statuses.push({
      traitId,
      label: trait.label,
      count,
      thresholds: trait.tiers.map((x) => x.count),
      activeTier,
      activeDesc: tier?.desc ?? null,
    });
    if (tier) {
      mods.push({
        source: tier.desc,
        side,
        traits: tier.scope === 'members' ? [traitId] : undefined,
        grantAbility: tier.grant,
        ...tier.mod,
      });
    }
  }
  statuses.sort((a, b) => b.activeTier - a.activeTier || b.count - a.count || a.label.localeCompare(b.label));
  return { statuses, mods };
}
