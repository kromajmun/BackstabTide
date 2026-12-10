import type { Archetype, FighterDef, SpellId } from '../battle/types';
import { SPELL_TUNING as T } from '../battle/spells';

/** Roster du combat en temps réel. Valeurs de départ, à régler en jouant. */
const fighter = (
  id: string,
  name: string,
  emoji: string,
  archetype: Archetype,
  [pv, atk, def, portee, attackMs, moveMs]: [number, number, number, number, number, number],
  extra: Partial<FighterDef> = {},
): FighterDef => ({ id, name, emoji, archetype, pv, atk, def, portee, attackMs, moveMs, ...extra });

const HEROES = [
  fighter('luffy', 'Luffy', '👒', 'assassin', [1300, 52, 30, 1, 650, 300], { spell: 'rocket', art: 'Monkey_D._Luffy' }),
  fighter('nami', 'Nami', '🌧️', 'artilleur', [810, 40, 10, 3, 800, 300], { spell: 'averse', art: 'Nami' }),
  fighter('ener', 'Ener', '⚡', 'artilleur', [880, 48, 12, 3, 850, 300], { spell: 'eclair', art: 'Enel' }),
  fighter('ace', 'Ace', '🔥', 'artilleur', [1010, 50, 18, 2, 700, 300], { spell: 'hiken', art: 'Ace' }),
  fighter('sanji', 'Sanji', '🦵', 'cogneur', [1170, 54, 25, 1, 600, 250], { spell: 'diable-jambe', art: 'Sanji' }),
  fighter('law', 'Law', '🫀', 'assassin', [1170, 56, 24, 1, 700, 300], { spell: 'shambles', art: 'Trafalgar_D._Water_Law' }),
  fighter('zoro', 'Zoro', '⚔️', 'cogneur', [1240, 62, 25, 1, 700, 300], { spell: 'tatsumaki', art: 'Roronoa_Zoro' }),
  fighter('bartolomeo', 'Bartolomeo', '🛡️', 'protecteur', [1620, 38, 50, 1, 800, 300], { spell: 'barriere', art: 'Bartolomeo' }),
];

const ENEMIES = [
  fighter('sbire', 'Sbire', '🗡️', 'cogneur', [620, 34, 10, 1, 800, 300]),
  fighter('tireur', 'Tireur', '🔫', 'artilleur', [470, 32, 5, 4, 950, 350]),
  fighter('canonnier', 'Canonnier', '💣', 'artilleur', [680, 46, 15, 4, 1300, 400], { spell: 'boulet' }),
  fighter('brute', 'Brute', '🐗', 'cogneur', [1300, 52, 30, 1, 950, 350], { spell: 'charge' }),
  fighter('medecin', 'Médecin', '💉', 'protecteur', [600, 24, 10, 3, 1000, 350], { spell: 'soin' }),
  fighter('crocodile', 'Crocodile', '🐊', 'artilleur', [3380, 88, 30, 2, 850, 350], {
    spell: 'tempete',
    sand: true,
    art: 'Crocodile',
  }),
];

export const FIGHTERS: Record<string, FighterDef> = Object.fromEntries([...HEROES, ...ENEMIES].map((f) => [f.id, f]));
export const HERO_IDS = HEROES.map((f) => f.id);

/** Durée lisible : « 1,5 s ». */
export const seconds = (ms: number) => `${String(ms / 1000).replace('.', ',')} s`;
const pct = (x: number) => `${Math.round(x * 100)} %`;

export interface SpellInfo {
  name: string;
  emoji: string;
  /** Type d'effet : qui ou quoi le sort touche. */
  type: string;
  desc: string;
}

/** Textes générés depuis les réglages : ils ne divergent jamais du moteur. */
/** Rappel de la règle du corps de sable. */
export const SAND_TEXT =
  '🏜️ Corps de sable : il encaisse bien mieux, sauf 💧 mouillé ou 🎯 vulnérable (4 s après sa tempête, lancée ou interrompue).';

/** Ce que cherche chaque perso quand il joue seul. */
export const ARCHETYPE_INFO: Record<Archetype, string> = {
  assassin: 'vise le fond et les ennemis fragiles.',
  cogneur: 'vise les ennemis proches, le plus possible à la fois.',
  artilleur: 'vise là où il fait le plus de dégâts.',
  protecteur: 'aide les alliés blessés ou menacés.',
};

export const SPELL_INFO: Record<SpellId, SpellInfo> = {
  rocket: {
    name: 'Gomu Gomu no Rocket',
    emoji: '🪝',
    type: 'Cible : un ennemi',
    desc: `S’accroche à un ennemi (portée ${T.rocket.range}) et se propulse contre lui : ${pct(T.rocket.dmg)} de son ATK et étourdit ${seconds(T.rocket.stun)}.`,
  },
  averse: {
    name: 'Averse',
    emoji: '🌧️',
    type: 'Zone 3×3',
    desc: `Zone 3×3 : ${pct(T.averse.dmg)} de son ATK et mouille ${seconds(T.averse.wet)}. Un ennemi mouillé conduit l’éclair d’Ener.`,
  },
  eclair: {
    name: 'Éclair',
    emoji: '🌩️',
    type: 'Cible : un ennemi',
    desc: `Frappe un ennemi où qu’il soit : ${pct(T.eclair.dmg)} de son ATK. S’il est mouillé, touche tous les ennemis mouillés à ${pct(T.eclair.dmg * T.eclair.soakedMult)} et les étourdit ${seconds(T.eclair.stun)}.`,
  },
  hiken: {
    name: 'Hiken',
    emoji: '🔥',
    type: 'Ligne',
    desc: `Ligne de feu : ${pct(T.hiken.dmg)} de son ATK et brûle ${seconds(T.hiken.burn)}. Un ennemi qui brûle explose sous le pied de Sanji.`,
  },
  'diable-jambe': {
    name: 'Diable Jambe',
    emoji: '🦵',
    type: 'Cible : un ennemi',
    desc: `Repousse un ennemi collé de ${T['diable-jambe'].push} cases : ${pct(T['diable-jambe'].dmg)} de son ATK. S’il cogne un bord ou un perso, dégâts en plus et étourdi ${seconds(T['diable-jambe'].stun)}. S’il brûle, il explose sur ceux qui l’entourent.`,
  },
  shambles: {
    name: 'Shambles',
    emoji: '🔄',
    type: 'Cible : allié ou ennemi',
    desc: `Échange sa place avec un allié ou un ennemi (portée ${T.shambles.range}). Interrompt un ennemi.`,
  },
  tatsumaki: {
    name: 'Tatsumaki',
    emoji: '🌪️',
    type: 'Ruée + zone autour',
    desc: `Bondit sur une case libre, ou à côté de l’ennemi visé, et frappe tout autour : ${pct(T.tatsumaki.dmg)} de son ATK, +${pct(T.tatsumaki.stunnedMult - 1)} contre les étourdis.`,
  },
  barriere: {
    name: 'Barrière',
    emoji: '🛡️',
    type: 'Sur lui + alliés collés',
    desc: `Bouclier de ${pct(T.barriere.shield)} de son ATK pendant ${seconds(T.barriere.duration)}, pour lui et les alliés collés à lui.`,
  },
  boulet: { name: 'Boulet', emoji: '💣', type: 'Zone 3×3', desc: 'Zone 3×3 annoncée : gros dégâts à l’impact.' },
  charge: {
    name: 'Charge',
    emoji: '🐗',
    type: 'Ruée en ligne',
    desc: `Fonce en ligne après une annonce : gros dégâts et étourdit ${seconds(T.charge.stun)}.`,
  },
  soin: { name: 'Soin', emoji: '💉', type: 'Cible : un allié', desc: 'Long à lancer, rend beaucoup de PV. À interrompre.' },
  tempete: { name: 'Desert Spada', emoji: '🏜️', type: 'Zone 5×5', desc: 'Immense zone 5×5 annoncée : dégâts énormes. À interrompre ou à encaisser sous un bouclier.' },
};
