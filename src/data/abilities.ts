import { SIGNATURE_TUNING as S, type AbilityKind } from '../engine/abilities';

export interface AbilityInfo {
  label: string;
  emoji: string;
  desc: string;
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Textes générés depuis les réglages : ils ne divergent jamais des valeurs du moteur. */
export const ABILITIES: Record<AbilityKind, AbilityInfo> = {
  brulure: {
    label: 'Brûlure', emoji: '🔥',
    desc: `Ses attaques enflamment la cible : ${pct(S.brulure.pct)} de son ATK en dégâts à chacune des ${S.brulure.actions} prochaines actions de la cible.`,
  },
  aveuglement: {
    label: 'Aveuglement', emoji: '🌫️',
    desc: `Une attaque sur ${S.aveuglement.every} aveugle la cible : sa prochaine attaque rate.`,
  },
  etourdissement: {
    label: 'Étourdissement', emoji: '💫',
    desc: `Une attaque sur ${S.etourdissement.every} étourdit la cible : elle perd sa prochaine action.`,
  },
  riposte: {
    label: 'Riposte', emoji: '↩️',
    desc: `Frappé au corps à corps, il riposte aussitôt à ${pct(S.riposte.pct)} de son ATK.`,
  },
  increvable: {
    label: 'Increvable', emoji: '💪',
    desc: 'Une fois par combat, un coup fatal le laisse à 1 PV.',
  },
  tranchant: {
    label: 'Tranchant', emoji: '🌀',
    desc: `Ses attaques touchent aussi les ennemis collés à la cible, à ${pct(S.tranchant.pct)} des dégâts.`,
  },
  rafale: {
    label: 'Rafale', emoji: '⚡',
    desc: `Frappe ${S.rafale.hits} fois par attaque, à ${pct(S.rafale.pct)} de son ATK chaque fois.`,
  },
  opportuniste: {
    label: 'Opportuniste', emoji: '🎯',
    desc: 'Choisit toujours l’ennemi qui a le moins de PV, où qu’il soit.',
  },
  vorace: {
    label: 'Vorace', emoji: '🩸',
    desc: `Récupère ${pct(S.vorace.pct)} des dégâts qu’il inflige.`,
  },
  galvanise: {
    label: 'Galvanise', emoji: '📣',
    desc: `Début du combat : les alliés collés à lui gagnent +${pct(S.galvanise.atkPct)} ATK.`,
  },
  rempart: {
    label: 'Rempart', emoji: '🧱',
    desc: `Début du combat : les alliés collés à lui gagnent +${S.rempart.defFlat} DEF.`,
  },
  rage: {
    label: 'Rage', emoji: '😤',
    desc: `Chaque attaque lui donne +${pct(S.rage.perHit)} ATK, jusqu’à ${S.rage.max} fois.`,
  },
  foudre: {
    label: 'Foudre', emoji: '🌩️',
    desc: `Une action sur ${S.foudre.every}, frappe l’ennemi à la plus forte ATK où qu’il soit, à ${pct(S.foudre.pct)} de son ATK.`,
  },
  'bara-bara': {
    label: 'Bara Bara', emoji: '✂️',
    desc: `Son corps se découpe : les Épéistes ne lui infligent que ${pct(S['bara-bara'].mult)} des dégâts.`,
  },
};
