import type { BoardSize } from '../engine/grid';
import type { Pos, Side } from '../engine/types';

/** Durée d'un pas de simulation. Toutes les durées du moteur sont en ms. */
export const TICK_MS = 50;
export const BOARD: BoardSize = { rows: 6, cols: 7 };
/** Au-delà, le joueur a perdu. */
export const TIME_LIMIT_MS = 120_000;

export type SpellId =
  | 'rocket'
  | 'averse'
  | 'eclair'
  | 'hiken'
  | 'diable-jambe'
  | 'shambles'
  | 'tatsumaki'
  | 'barriere'
  | 'boulet'
  | 'charge'
  | 'soin'
  | 'tempete';

/** Ce que l'IA normale préfère quand elle choisit sa cible. */
export type Archetype = 'assassin' | 'cogneur' | 'artilleur' | 'protecteur';

export interface FighterDef {
  id: string;
  name: string;
  emoji: string;
  /** Fichier d'illustration sur oparchive.com (sans extension). */
  art?: string;
  pv: number;
  atk: number;
  def: number;
  /** Distance d'attaque en cases (1 = corps à corps). */
  portee: number;
  /** Temps entre deux attaques de base. */
  attackMs: number;
  /** Temps pour avancer d'une case. */
  moveMs: number;
  archetype: Archetype;
  spell?: SpellId;
  /** Corps de sable : encaisse bien mieux, sauf mouillé ou vulnérable (sort interrompu ou tout juste lancé). */
  sand?: boolean;
}

/** Type de visée d'un sort : il fixe l'aide apportée au joueur. */
export type AimKind = 'soi' | 'ennemi' | 'allie' | 'perso' | 'zone' | 'direction' | 'ruee';

/** Cible d'un sort, une fois la visée résolue. */
export type Aim =
  | { kind: 'self' }
  | { kind: 'unit'; uid: string }
  | { kind: 'cell'; pos: Pos }
  | { kind: 'dir'; dx: number; dy: number };

/** Position de la souris, en cases (0,0 = coin haut gauche du plateau). */
export interface Cursor {
  x: number;
  y: number;
}

/** Sort annoncé, pas encore parti. */
export interface Cast {
  spell: SpellId;
  aim: Aim;
  /** Cases menacées, fixées à l'annonce (vide si le sort suit une cible). */
  cells: Pos[];
  left: number;
  total: number;
}

export interface Fighter {
  uid: string;
  def: FighterDef;
  side: Side;
  pos: Pos;
  /** Glissement en cours vers `pos` (position affichée). */
  slide: { from: Pos; left: number; total: number } | null;
  pv: number;
  /** Temps avant la prochaine attaque ou le prochain pas. */
  actionIn: number;
  cooldown: number;
  cast: Cast | null;
  auto: boolean;
  /** Temps restant de chaque statut. */
  wet: number;
  /** Corps de sable redevenu solide. */
  exposed: number;
  stun: number;
  burn: { left: number; nextIn: number; amount: number } | null;
  shield: { left: number; amount: number } | null;
  targetUid: string | null;
}

export type Status = 'mouille' | 'brulure' | 'etourdi' | 'bouclier' | 'vulnerable';

export type BattleEvent =
  | { type: 'attack'; uid: string; targetUid: string }
  | { type: 'damage'; uid: string; amount: number; absorbed: number; big: boolean }
  | { type: 'heal'; uid: string; amount: number }
  | { type: 'status'; uid: string; status: Status }
  | { type: 'cast'; uid: string; spell: SpellId; cells: Pos[] }
  | { type: 'windup'; uid: string; spell: SpellId }
  | { type: 'interrupt'; uid: string }
  | { type: 'refused'; uid: string; reason: string }
  | { type: 'ko'; uid: string }
  | { type: 'end'; winner: Side };

export type Command =
  | { type: 'cast'; uid: string; cursor: Cursor }
  | { type: 'auto'; uid: string; auto: boolean };

export interface Battle {
  time: number;
  fighters: Fighter[];
  winner: Side | null;
  /** Événements du dernier pas. */
  events: BattleEvent[];
}

export interface FighterPlacement {
  defId: string;
  pos: Pos;
  uid?: string;
  auto?: boolean;
}
