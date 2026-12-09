export type Side = 'player' | 'enemy';

export interface Pos {
  row: number;
  col: number;
}

export interface Stats {
  pv: number;
  atk: number;
  def: number;
  vit: number;
  /** Distance d'attaque en cases (1 = corps à corps). */
  portee: number;
}

import type { AbilityKind } from './abilities';

export interface CharacterDef {
  id: string;
  name: string;
  emoji: string;
  traits: string[];
  stats: Stats;
  /** 1–100 */
  traitriseBase: number;
  /** Ennemis jurés : forte hausse de traîtrise s'ils sont dans le même équipage. */
  rivals?: string[];
  /** false = sbire, jamais proposé au recrutement. */
  recruitable?: boolean;
  /** Proposé plus rarement en recrue aléatoire. */
  rare?: boolean;
  /** Capacité signature. */
  signature?: AbilityKind;
  /** Hors East Blue : recrue rare de passage. */
  grandLine?: boolean;
  /** Nom du fichier d'illustration sur oparchive.com (sans extension). */
  art?: string;
}

export interface Placement {
  defId: string;
  pos: Pos;
  /** Identifiant stable (ex. membre d'équipage). Généré sinon. */
  uid?: string;
}

/** Un combattant pendant un combat. pv = 0 → hors combat. */
export interface Unit {
  uid: string;
  defId: string;
  name: string;
  emoji: string;
  side: Side;
  traits: string[];
  pos: Pos;
  pv: number;
  maxPv: number;
  atk: number;
  def: number;
  vit: number;
  portee: number;
  /** Part de la DEF adverse ignorée (0–0.8). */
  armorPen: number;
  /** Multiplicateur de soin (Supports). */
  healMult: number;
  /** Support : peut soigner à sa prochaine action. */
  healReady: boolean;
  /** Zoan : déjà transformé. */
  transformed: boolean;
  targetUid: string | null;
  /** Signature + capacités accordées par les synergies. */
  abilities: AbilityKind[];
  /** Brûlure en cours : dégâts par action, actions restantes. */
  burn: { amount: number; left: number; sourceUid: string } | null;
  /** Aveuglé : sa prochaine attaque rate. */
  blinded: boolean;
  /** Étourdi : perd sa prochaine action. */
  stunned: boolean;
  /** Increvable déjà utilisé. */
  survived: boolean;
  /** Attaques portées (aveuglement, étourdissement). */
  attacks: number;
  /** Actions faites (foudre). */
  actions: number;
  /** Cumuls de rage. */
  rage: number;
}

export type CombatEvent =
  | { type: 'turn'; turn: number }
  | { type: 'move'; uid: string; from: Pos; to: Pos }
  | {
      type: 'attack';
      uid: string;
      targetUid: string;
      damage: number;
      notes: string[];
      /** Coup secondaire déclenché par une capacité (riposte, tranchant, foudre…). */
      ability?: AbilityKind;
    }
  | { type: 'miss'; uid: string; targetUid: string }
  | { type: 'burn'; uid: string; sourceUid: string; amount: number }
  | { type: 'stunned'; uid: string }
  | { type: 'survive'; uid: string }
  | { type: 'aura'; uid: string; ability: AbilityKind; targets: string[] }
  | { type: 'status'; uid: string; targetUid: string; status: 'aveugle' | 'etourdi' | 'brule' }
  | { type: 'heal'; uid: string; targetUid: string; amount: number }
  | { type: 'transform'; uid: string }
  | { type: 'ko'; uid: string }
  | { type: 'wait'; uid: string }
  | { type: 'end'; winner: Side; reason: 'elimination' | 'timeout' };

/** Un événement et l'état du plateau juste après. */
export interface CombatStep {
  event: CombatEvent;
  units: Unit[];
}

export interface CombatResult {
  winner: Side;
  turns: number;
  initial: Unit[];
  steps: CombatStep[];
}
