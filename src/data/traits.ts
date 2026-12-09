import type { AbilityKind } from '../engine/abilities';
import type { StatMod } from '../engine/modifiers';

export type TraitFamily = 'affiliation' | 'faction' | 'style';

export interface SynergyTier {
  /** Nombre de persos différents requis. */
  count: number;
  /** 'members' : seuls les porteurs du trait ; 'team' : tout l'équipage. */
  scope: 'members' | 'team';
  mod: StatMod;
  desc: string;
  /** Capacité accordée aux persos concernés (haut palier). */
  grant?: AbilityKind;
}

export interface TraitDef {
  id: string;
  label: string;
  family: TraitFamily;
  /** Effet permanent ou rôle du trait, affiché dans les infobulles. */
  desc: string;
  /** Paliers croissants ; seul le plus haut atteint s'applique. Valeurs à équilibrer. */
  tiers?: SynergyTier[];
}

const m = (count: number, mod: StatMod, desc: string): SynergyTier => ({ count, scope: 'members', mod, desc });
const t = (count: number, mod: StatMod, desc: string): SynergyTier => ({ count, scope: 'team', mod, desc });
/** Palier « vertical » : stats + une capacité pour les porteurs du trait. */
const g = (count: number, mod: StatMod, grant: AbilityKind, desc: string): SynergyTier => ({
  count, scope: 'members', mod, desc, grant,
});

const list: TraitDef[] = [
  // Affiliations
  { id: 'mugiwara', label: 'Mugiwara', family: 'affiliation', desc: 'L’équipage au chapeau de paille.', tiers: [
    m(2, { atkPct: 0.1, pvPct: 0.1 }, 'Mugiwara : +10 % ATK et PV'),
    m(3, { atkPct: 0.2, pvPct: 0.2 }, 'Mugiwara : +20 % ATK et PV'),
    m(4, { atkPct: 0.3, pvPct: 0.3 }, 'Mugiwara : +30 % ATK et PV'),
    g(5, { atkPct: 0.4, pvPct: 0.4 }, 'increvable', 'Mugiwara : +40 % ATK et PV, et Increvable'),
  ] },
  { id: 'baggy-pirates', label: 'Équipage de Baggy', family: 'affiliation', desc: 'L’équipage du clown Baggy.', tiers: [
    t(2, { pvPct: 0.1 }, 'Tout l’équipage : +10 % PV'),
    t(3, { pvPct: 0.2 }, 'Tout l’équipage : +20 % PV'),
  ] },
  { id: 'black-cat', label: 'Chats Noirs', family: 'affiliation', desc: 'Les pirates du Chat Noir, menés par Kuro.', tiers: [
    m(2, { vitFlat: 2, atkPct: 0.1 }, 'Chats Noirs : +2 VIT, +10 % ATK'),
    g(3, { vitFlat: 3, atkPct: 0.2 }, 'opportuniste', 'Chats Noirs : +3 VIT, +20 % ATK, et Opportuniste'),
  ] },
  { id: 'krieg-pirates', label: 'Flotte de Don Krieg', family: 'affiliation', desc: 'L’armada de Don Krieg.', tiers: [
    m(2, { defFlat: 10 }, 'Flotte de Krieg : +10 DEF'),
    g(3, { defFlat: 20 }, 'rempart', 'Flotte de Krieg : +20 DEF, et Rempart'),
  ] },
  { id: 'baratie', label: 'Baratie', family: 'affiliation', desc: 'Le restaurant flottant de Zeff.', tiers: [
    m(2, { atkPct: 0.1, pvPct: 0.1 }, 'Baratie : +10 % ATK et PV'),
  ] },
  { id: 'arlong-pirates', label: "Équipage d'Arlong", family: 'affiliation', desc: 'L’équipage d’hommes-poissons d’Arlong.', tiers: [
    m(2, { atkPct: 0.15 }, "Équipage d'Arlong : +15 % ATK"),
    g(4, { atkPct: 0.3 }, 'rage', "Équipage d'Arlong : +30 % ATK, et Rage"),
  ] },
  { id: 'homme-poisson', label: 'Homme-poisson', family: 'affiliation', desc: 'Robustes, et plus forts près de l’eau.', tiers: [
    m(2, { pvPct: 0.2 }, 'Hommes-poissons : +20 % PV'),
    m(3, { pvPct: 0.35 }, 'Hommes-poissons : +35 % PV'),
    g(4, { pvPct: 0.5 }, 'riposte', 'Hommes-poissons : +50 % PV, et Riposte'),
  ] },
  { id: 'chasseur-de-primes', label: 'Chasseur de primes', family: 'affiliation', desc: 'Traquent les pirates pour leur prime.', tiers: [
    m(2, { atkPct: 0.15 }, 'Chasseurs de primes : +15 % ATK'),
  ] },
  { id: 'shichibukai', label: 'Shichibukai', family: 'affiliation', desc: 'Grands Corsaires au service du Gouvernement.', tiers: [
    m(2, { atkPct: 0.15, pvPct: 0.15 }, 'Shichibukai : +15 % ATK et PV'),
    g(3, { atkPct: 0.3, pvPct: 0.3 }, 'opportuniste', 'Shichibukai : +30 % ATK et PV, et Opportuniste'),
  ] },
  { id: 'barbe-blanche', label: 'Pirates de Barbe Blanche', family: 'affiliation', desc: 'La famille de Barbe Blanche, venue de Grand Line.', tiers: [
    m(2, { atkPct: 0.2, pvPct: 0.2 }, 'Barbe Blanche : +20 % ATK et PV'),
  ] },

  // Factions
  { id: 'pirate', label: 'Pirate', family: 'faction', desc: 'Faction. Tensions avec les Marines du même équipage (+5 traîtrise).', tiers: [
    m(2, { atkPct: 0.1 }, 'Pirates : +10 % ATK'),
    m(4, { atkPct: 0.2 }, 'Pirates : +20 % ATK'),
    g(6, { atkPct: 0.3 }, 'rage', 'Pirates : +30 % ATK, et Rage'),
  ] },
  { id: 'marine', label: 'Marine', family: 'faction', desc: 'Faction. Granite marin : +25 % de dégâts contre les utilisateurs de fruit. Tensions avec les Pirates (+5 traîtrise).', tiers: [
    m(2, { defFlat: 10 }, 'Marines : +10 DEF'),
    m(4, { defFlat: 25 }, 'Marines : +25 DEF'),
    g(6, { defFlat: 40 }, 'rempart', 'Marines : +40 DEF, et Rempart'),
  ] },
  { id: 'revolutionnaire', label: 'Révolutionnaire', family: 'faction', desc: 'Faction de Dragon.', tiers: [
    m(2, { atkPct: 0.2 }, 'Révolutionnaires : +20 % ATK'),
    g(3, { atkPct: 0.3 }, 'galvanise', 'Révolutionnaires : +30 % ATK, et Galvanise'),
  ] },

  // Styles
  { id: 'epeiste', label: 'Épéiste', family: 'style', desc: 'Ignore 30 % de la DEF adverse.', tiers: [
    m(2, { armorPen: 0.15 }, 'Épéistes : ignorent +15 % de DEF'),
    m(3, { armorPen: 0.3 }, 'Épéistes : ignorent +30 % de DEF'),
  ] },
  { id: 'bagarreur', label: 'Bagarreur', family: 'style', desc: 'Combattant au corps à corps, solide.', tiers: [
    m(2, { defFlat: 10 }, 'Bagarreurs : +10 DEF'),
    m(4, { defFlat: 25 }, 'Bagarreurs : +25 DEF'),
  ] },
  { id: 'tireur', label: 'Tireur', family: 'style', desc: 'Attaque à distance.', tiers: [
    m(2, { atkPct: 0.15 }, 'Tireurs : +15 % ATK'),
    m(3, { atkPct: 0.15, porteeFlat: 1 }, 'Tireurs : +15 % ATK, +1 portée'),
  ] },
  { id: 'support', label: 'Support', family: 'style', desc: 'Une action sur deux, soigne l’allié le plus blessé (sous 70 % PV) à 2 cases ou moins. −3 traîtrise pour chaque autre membre.', tiers: [
    m(2, { healMult: 0.5 }, 'Supports : soins +50 %'),
    m(3, { healMult: 1 }, 'Supports : soins +100 %'),
  ] },
  { id: 'paramecia', label: 'Paramecia', family: 'style', desc: 'Fruit du démon. Faible au granite marin et à l’eau.', tiers: [
    m(2, { atkPct: 0.15 }, 'Paramecia : +15 % ATK'),
  ] },
  { id: 'logia', label: 'Logia', family: 'style', desc: 'Fruit du démon. Intangible : −50 % de dégâts reçus des attaquants sans Haki. Faible au granite marin et à l’eau.' },
  { id: 'zoan', label: 'Zoan', family: 'style', desc: 'Fruit du démon. Sous 50 % PV, se transforme une fois : +30 % ATK, +20 DEF, soin de 15 %. Faible au granite marin et à l’eau.' },
  { id: 'haki', label: 'Haki', family: 'style', desc: 'Touche pleinement les Logia. +10 % de dégâts.' },
];

export const TRAITS: Record<string, TraitDef> = Object.fromEntries(list.map((x) => [x.id, x]));

export const traitLabel = (id: string): string => TRAITS[id]?.label ?? id;

export const FAMILY_LABEL: Record<TraitFamily, string> = {
  affiliation: 'Affiliation',
  faction: 'Faction',
  style: 'Style',
};
