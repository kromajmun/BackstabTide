import { useCallback, useEffect, useReducer, useRef } from 'react';
import { tick } from '../../battle/battle';
import { TICK_MS, type Battle, type BattleEvent, type Command } from '../../battle/types';

/** Retard rattrapé au plus par image : changer d'onglet ne fait pas sauter le combat. */
const MAX_CATCH_UP_MS = 150;

/**
 * Fait vivre un combat en temps réel. `battle` est modifié sur place à chaque pas ;
 * `speed` multiplie le temps (1 = normal).
 */
export function useBattle(battle: Battle | null, onEvents: (events: BattleEvent[]) => void, speed = 1) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const queue = useRef<Command[]>([]);
  const handler = useRef(onEvents);
  handler.current = onEvents;

  useEffect(() => {
    queue.current = [];
    if (!battle) return;
    let frame = 0;
    let last = performance.now();
    let pending = 0;
    const loop = (now: number) => {
      pending += Math.min(MAX_CATCH_UP_MS, now - last) * speed;
      last = now;
      while (pending >= TICK_MS && !battle.winner) {
        pending -= TICK_MS;
        tick(battle, queue.current.splice(0));
        handler.current(battle.events);
      }
      redraw();
      if (!battle.winner) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [battle, speed]);

  return useCallback((command: Command) => void queue.current.push(command), []);
}
