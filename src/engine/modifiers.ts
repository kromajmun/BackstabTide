import type { AbilityKind } from './abilities';
import type { CharacterDef, Pos, Side, Unit } from './types';

/** Bonus de stats. Les % s'additionnent entre eux avant d'être appliqués. */
export interface StatMod {
  atkPct?: number;
  pvPct?: number;
  defFlat?: number;
  vitFlat?: number;
  porteeFlat?: number;
  armorPen?: number;
  healMult?: number;
}

/**
 * Un modificateur appliqué au début du combat (synergie, boon, île, capitaine).
 * S'applique aux persos du camp `side` qui ont au moins un des traits de `traits`
 * (ou à tout le camp si `traits` est absent).
 */
export interface Modifier extends StatMod {
  source: string;
  side: Side | 'both';
  traits?: string[];
  /** Capacité accordée (haut palier de synergie). */
  grantAbility?: AbilityKind;
}

export const BASE_ARMOR_PEN_EPEISTE = 0.3;
const MAX_ARMOR_PEN = 0.8;

const applies = (m: Modifier, side: Side, traits: string[]) =>
  (m.side === 'both' || m.side === side) &&
  (!m.traits || m.traits.some((t) => traits.includes(t)));

export function buildUnit(
  def: CharacterDef,
  side: Side,
  pos: Pos,
  uid: string,
  mods: Modifier[],
): Unit {
  const sum: Required<StatMod> = {
    atkPct: 0, pvPct: 0, defFlat: 0, vitFlat: 0, porteeFlat: 0, armorPen: 0, healMult: 0,
  };
  const abilities: AbilityKind[] = def.signature ? [def.signature] : [];
  for (const m of mods) {
    if (!applies(m, side, def.traits)) continue;
    for (const k of Object.keys(sum) as (keyof StatMod)[]) sum[k] += m[k] ?? 0;
    if (m.grantAbility && !abilities.includes(m.grantAbility)) abilities.push(m.grantAbility);
  }
  const s = def.stats;
  const pv = Math.max(1, Math.round(s.pv * (1 + sum.pvPct)));
  const basePen = def.traits.includes('epeiste') ? BASE_ARMOR_PEN_EPEISTE : 0;
  return {
    uid,
    defId: def.id,
    name: def.name,
    emoji: def.emoji,
    side,
    traits: [...def.traits],
    pos: { ...pos },
    pv,
    maxPv: pv,
    atk: Math.max(1, Math.round(s.atk * (1 + sum.atkPct))),
    def: Math.max(0, s.def + sum.defFlat),
    vit: s.vit + sum.vitFlat,
    portee: Math.max(1, s.portee + sum.porteeFlat),
    armorPen: Math.min(MAX_ARMOR_PEN, basePen + sum.armorPen),
    healMult: Math.max(0, 1 + sum.healMult),
    healReady: true,
    transformed: false,
    targetUid: null,
    abilities,
    burn: null,
    blinded: false,
    stunned: false,
    survived: false,
    attacks: 0,
    actions: 0,
    rage: 0,
  };
}
