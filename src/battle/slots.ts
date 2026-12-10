/** Touches des slots, par position physique (lettres d'un clavier AZERTY). */
export const SLOT_KEYS = [
  { code: 'KeyQ', label: 'A' },
  { code: 'KeyW', label: 'Z' },
  { code: 'KeyE', label: 'E' },
  { code: 'KeyR', label: 'R' },
];

/** Le mode auto appartient au slot : il reste en place quand les persos bougent. */
export interface Slot {
  uid: string | null;
  auto: boolean;
}

export const emptySlots = (): Slot[] => SLOT_KEYS.map(() => ({ uid: null, auto: false }));

/** Range un perso dans le premier slot libre (sans effet si tout est plein). */
export function assignSlot(slots: Slot[], uid: string): Slot[] {
  const free = slots.findIndex((s) => s.uid === null);
  return slots.map((s, i) => (i === free ? { ...s, uid } : s));
}

export const clearSlot = (slots: Slot[], uid: string): Slot[] =>
  slots.map((s) => (s.uid === uid ? { ...s, uid: null } : s));

export const swapSlots = (slots: Slot[], a: number, b: number): Slot[] =>
  slots.map((s, i) => (i === a ? { ...s, uid: slots[b].uid } : i === b ? { ...s, uid: slots[a].uid } : s));

export const toggleSlot = (slots: Slot[], index: number): Slot[] =>
  slots.map((s, i) => (i === index ? { ...s, auto: !s.auto } : s));
