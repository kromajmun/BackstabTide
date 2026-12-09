import { useEffect, useMemo } from 'react';
import { impactOf, type Impact, type Replay } from './replay';
import * as sfx from './sfx';

/** Temps fort de l'étape en cours, et son son (joué à chaque nouvelle étape). */
export function useImpact(replay: Replay): Impact | null {
  const impact = useMemo(
    () => impactOf(replay.event, replay.units, replay.stepIndex),
    [replay.event, replay.units, replay.stepIndex],
  );
  useEffect(() => {
    const e = replay.event;
    if (!e) return;
    if (e.type === 'end') {
      if (e.winner === 'player') sfx.victory();
      else sfx.defeat();
      return;
    }
    sfx.playImpact(impact, replay.speed < 150);
  }, [replay.stepIndex]); // eslint-disable-line react-hooks/exhaustive-deps
  return impact;
}
