import { useMemo, useState } from 'react';
import { CHARACTERS } from '../data/characters';
import { SCENARIOS } from '../data/scenarios';
import { createUnits, simulateCombat } from '../engine/combat';
import { Arena } from './Arena';
import { useImpact } from './feel';
import { CombatLog, ForceBar, ReplayControls, useReplayKeys } from './GameScreen';
import { UnitSheet } from './panels';
import { actorOf, fxOf, strikeOf, targetOf, useReplay } from './replay';
import { UnitTable } from './UnitTable';

const randomSeed = () => Math.floor(Math.random() * 1_000_000);

/** Banc de test : combats fixes, sans synergies ni boons. */
export function CombatViewer() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [seed, setSeed] = useState(randomSeed);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!;
  const result = useMemo(
    () =>
      simulateCombat(
        [
          ...createUnits(scenario.player, 'player', CHARACTERS),
          ...createUnits(scenario.enemy, 'enemy', CHARACTERS),
        ],
        seed,
      ),
    [scenario, seed],
  );
  const replay = useReplay(result, false);
  const impact = useImpact(replay);
  const [highlight, setHighlight] = useState<string[]>([]);
  useReplayKeys(replay, null);

  return (
    <div className="bench">
      <nav className="bench-nav">
        <b>Banc de test du combat</b>
        <a href="#">← Retour au jeu</a>
      </nav>
      <div className="bar">
        <label>
          Combat{' '}
          <select value={scenarioId} onChange={(e) => setScenarioId(e.target.value)}>
            {SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Seed <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} />
        </label>
        <button onClick={() => setSeed(randomSeed())}>🎲 Nouvelle seed</button>
        <ReplayControls replay={replay} />
        {replay.finished && (
          <b className={result.winner === 'player' ? 'win' : 'lose'}>
            {result.winner === 'player' ? '🏴‍☠️ Victoire' : '💀 Défaite'} en {result.turns} tours
          </b>
        )}
      </div>
      <div className="bench-main">
        <div className="bench-arena">
          <ForceBar units={replay.units} />
          <Arena
            units={replay.units}
            actorUid={actorOf(replay.event)}
            targetUid={targetOf(replay.event)}
            fx={fxOf(replay.event, replay.units, replay.stepIndex)}
            impact={impact}
            strike={strikeOf(replay.event, replay.units, replay.stepIndex)}
            highlight={highlight}
            renderTooltip={(u) => <UnitSheet unit={u} />}
          />
        </div>
        <CombatLog replay={replay} result={result} onHover={setHighlight} />
      </div>
      <UnitTable units={replay.units} />
    </div>
  );
}
