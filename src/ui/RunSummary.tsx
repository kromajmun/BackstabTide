import { CHARACTERS } from '../data/characters';
import { ISLANDS } from '../data/islands';
import { CAPTAIN_ID } from '../game/captain';
import { defOf, SCORE, type RunState } from '../game/run';
import { aggregate, biggestOf, emptyTally, type UnitTally } from '../game/runStats';
import { Portrait } from './common';
import { Tip } from './Tip';

interface Row {
  defId: string;
  name: string;
  emoji: string;
  tally: UnitTally;
  status: 'captain' | 'crew' | 'dead' | 'left' | 'traitor' | 'replaced';
  islands: number | null;
}

/** Bilan chiffré de la run, tiré uniquement des journaux de combat. */
export function RunSummary({ run }: { run: RunState }) {
  const totals = aggregate(run.history);
  const nameOf = (defId: string) => (defId === CAPTAIN_ID ? defOf(run, CAPTAIN_ID).name : CHARACTERS[defId]?.name ?? defId);
  const emojiOf = (defId: string) => (defId === CAPTAIN_ID ? defOf(run, CAPTAIN_ID).emoji : CHARACTERS[defId]?.emoji ?? '?');

  const rows: Row[] = run.crew.map((m) => ({
    defId: m.defId,
    name: nameOf(m.defId),
    emoji: emojiOf(m.defId),
    tally: totals[m.defId] ?? emptyTally(),
    status: m.defId === CAPTAIN_ID ? 'captain' : 'crew',
    islands: m.islands,
  }));
  for (const defId of Object.keys(totals)) {
    if (rows.some((r) => r.defId === defId)) continue;
    const dep = run.departures.find((d) => d.defId === defId);
    const dead = run.deaths.some((d) => d.defId === defId);
    rows.push({
      defId,
      name: nameOf(defId),
      emoji: emojiOf(defId),
      tally: totals[defId],
      status: dead ? 'dead' : dep ? (dep.critical ? 'traitor' : 'left') : 'replaced',
      islands: null,
    });
  }

  const best = (key: keyof UnitTally) => {
    const r = [...rows].sort((a, b) => b.tally[key] - a.tally[key])[0];
    return r && r.tally[key] > 0 ? r : null;
  };
  const mvp = best('dealt');
  const wall = best('taken');
  const medic = best('healed');
  const reaper = best('kos');
  const hit = biggestOf(run.history);

  const wins = run.history.filter((f) => f.won);
  const bosses = wins.filter((f) => f.kind === 'boss').length;
  const mobs = wins.length - bosses;
  const islandsDone = bosses;

  return (
    <div className="summary">
      <div className="summary-head">
        <div className="summary-score">
          <span className="muted small">Score</span>
          <b>{run.score}</b>
        </div>
        <div className="summary-facts">
          <span>
            🏝️ {islandsDone}/{ISLANDS.length} îles
          </span>
          <span>⚔️ {wins.length} victoires</span>
          <span>💀 {run.defeats} défaites</span>
          <Tip
            content={
              <div className="tip-content">
                <div>
                  {mobs} mobs × {SCORE.mobWin} = {mobs * SCORE.mobWin}
                </div>
                <div>
                  {bosses} boss × {SCORE.bossWin} = {bosses * SCORE.bossWin}
                </div>
                <div>
                  {run.defeats} défaites × {SCORE.defeat} = {run.defeats * SCORE.defeat}
                </div>
              </div>
            }
          >
            <span className="small muted">détail du score</span>
          </Tip>
        </div>
      </div>

      <div className="awards">
        <Award title="MVP" icon="⚔️" row={mvp} value={mvp && `${mvp.tally.dealt} dégâts`} />
        <Award title="Mur" icon="🛡️" row={wall} value={wall && `${wall.tally.taken} encaissés`} />
        <Award title="Médecin" icon="💚" row={medic} value={medic && `${medic.tally.healed} soignés`} />
        <Award title="Bourreau" icon="💀" row={reaper} value={reaper && `${reaper.tally.kos} K.O.`} />
        {hit && (
          <Award
            title="Plus gros coup"
            icon="💥"
            row={rows.find((r) => r.defId === hit.defId) ?? null}
            value={`${hit.amount} sur ${hit.targetName}`}
          />
        )}
      </div>

      {run.history.length === 0 ? (
        <p className="muted small">Aucun combat joué pour l’instant.</p>
      ) : (
        <table className="summary-table">
          <thead>
            <tr>
              <th>Perso</th>
              <th>⚔️ Dégâts</th>
              <th>🛡️ Subis</th>
              <th>💚 Soins</th>
              <th>💀 K.O.</th>
              <th>💥 Max</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.defId} className={r.status === 'crew' || r.status === 'captain' ? '' : 'gone'}>
                <td className="summary-who">
                  <Portrait id={r.defId} emoji={r.emoji} className="summary-portrait" />
                  <span>
                    {r.name}
                    <span className="muted small"> {STATUS_LABEL[r.status]}</span>
                  </span>
                </td>
                <td>{r.tally.dealt}</td>
                <td>{r.tally.taken}</td>
                <td>{r.tally.healed}</td>
                <td>{r.tally.kos}</td>
                <td>{r.tally.biggest}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {run.departures.length + run.deaths.length > 0 && (
        <ul className="summary-departures small">
          {run.departures.map((d, i) => (
            <li key={i}>
              {d.critical ? '🗡️' : '🚪'} <b>{d.name}</b> {d.critical ? 'a trahi' : 'est parti'} en quittant{' '}
              {ISLANDS[d.island]?.name}
            </li>
          ))}
          {run.deaths.map((d, i) => (
            <li key={`mort${i}`}>
              ☠️ <b>{d.name}</b> est mort à {ISLANDS[d.island]?.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const STATUS_LABEL: Record<Row['status'], string> = {
  captain: '(capitaine)',
  crew: '',
  dead: '(mort)',
  left: '(parti)',
  traitor: '(traître)',
  replaced: '(remplacé)',
};

function Award({ title, icon, row, value }: { title: string; icon: string; row: Row | null; value: string | null }) {
  if (!row || !value) return null;
  return (
    <div className="award">
      <Portrait id={row.defId} emoji={row.emoji} className="award-portrait" />
      <div>
        <div className="muted small">
          {icon} {title}
        </div>
        <b>{row.name}</b>
        <div className="small">{value}</div>
      </div>
    </div>
  );
}
