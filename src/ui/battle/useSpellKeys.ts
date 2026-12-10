import { useEffect, useRef, useState, type RefObject } from 'react';
import { SLOT_KEYS } from '../../battle/slots';
import { BOARD, type Cursor } from '../../battle/types';

/**
 * Touches des sorts : maintenir montre la zone, relâcher lance là où est la souris.
 * Échap ou clic droit annule. Renvoie le slot en cours de visée et la souris, en cases.
 */
export function useSpellKeys(
  active: boolean,
  boardRef: RefObject<HTMLElement>,
  onCast: (slot: number, cursor: Cursor) => void,
) {
  const cursor = useRef<Cursor>({ x: BOARD.cols / 2, y: BOARD.rows / 2 });
  // Plusieurs touches peuvent se chevaucher : chacune lance à son relâchement.
  const heldKeys = useRef<number[]>([]);
  const [held, setHeld] = useState<number | null>(null);
  const cast = useRef(onCast);
  cast.current = onCast;

  // Suivie aussi avant le combat : la visée est juste dès le premier sort, sans bouger la souris.
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect) return;
      cursor.current = {
        x: ((e.clientX - rect.left) / rect.width) * BOARD.cols,
        y: ((e.clientY - rect.top) / rect.height) * BOARD.rows,
      };
    };
    // `dragover` : le navigateur n'envoie pas de `mousemove` pendant un glisser-déposer.
    window.addEventListener('mousemove', onMove);
    window.addEventListener('dragover', onMove);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('dragover', onMove);
    };
  }, [boardRef]);

  useEffect(() => {
    if (!active) return;
    const update = (next: number[]) => {
      heldKeys.current = next;
      setHeld(next[next.length - 1] ?? null);
    };
    const cancel = () => update([]);
    const slotOf = (e: KeyboardEvent) => SLOT_KEYS.findIndex((k) => k.code === e.code);

    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return cancel();
      const slot = slotOf(e);
      // Les raccourcis du navigateur (Cmd+R, Ctrl+W…) restent disponibles.
      if (slot < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) update([...heldKeys.current.filter((s) => s !== slot), slot]);
    };
    const onUp = (e: KeyboardEvent) => {
      const slot = slotOf(e);
      if (!heldKeys.current.includes(slot)) return;
      update(heldKeys.current.filter((s) => s !== slot));
      cast.current(slot, cursor.current);
    };
    const onContextMenu = (e: MouseEvent) => {
      if (heldKeys.current.length === 0) return;
      e.preventDefault();
      cancel();
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', cancel);
      cancel();
    };
  }, [active, boardRef]);

  return { held, cursor };
}
