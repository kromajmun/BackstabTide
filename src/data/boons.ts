export type BoonKind = 'permanent' | 'temporaire';

export interface BoonDef {
  id: string;
  name: string;
  emoji: string;
  kind: BoonKind;
  /** {trait} est remplacé par le trait tiré au sort (emblème). */
  desc: string;
  /** Ne peut être pris qu'une fois par run. */
  unique?: boolean;
  /** Le boon cible un trait de l'équipage. */
  needsTrait?: boolean;
}

/** Valeurs à équilibrer. */
export const BOONS: BoonDef[] = [
  { id: 'entrainement', name: 'Entraînement intensif', emoji: '🏋️', kind: 'permanent',
    desc: 'Tout l’équipage : +10 % ATK.' },
  { id: 'coque', name: 'Coque renforcée', emoji: '🪵', kind: 'permanent',
    desc: 'Tout l’équipage : +10 % PV.' },
  { id: 'sake', name: 'Sake de fraternité', emoji: '🍶', kind: 'permanent',
    desc: '−5 traîtrise pour tout l’équipage.' },
  { id: 'embleme', name: 'Emblème', emoji: '🔰', kind: 'permanent', needsTrait: true,
    desc: 'Le trait {trait} compte un perso de plus pour les synergies.' },
  { id: 'haki', name: 'Éveil du Haki', emoji: '✨', kind: 'permanent', unique: true,
    desc: 'Le capitaine gagne le trait Haki (touche les Logia).' },
  { id: 'vivre-card', name: 'Vivre Card', emoji: '📜', kind: 'permanent',
    desc: 'Les membres partis peuvent à nouveau être recrutés.' },
  { id: 'cabine', name: 'Cabine supplémentaire', emoji: '🛏️', kind: 'permanent',
    desc: '+1 place de réserve.' },
  { id: 'equipe-soudee', name: 'Équipe soudée', emoji: '🤝', kind: 'temporaire',
    desc: 'Aucun départ au jet de fin de cette île.' },
  { id: 'festin', name: 'Festin', emoji: '🍖', kind: 'temporaire',
    desc: 'Combat de boss de cette île : +20 % ATK et PV.' },
  { id: 'log-pose', name: 'Log Pose', emoji: '🧭', kind: 'temporaire',
    desc: '+2 choix au prochain recrutement.' },
];

export const BOON_BY_ID: Record<string, BoonDef> = Object.fromEntries(BOONS.map((b) => [b.id, b]));
