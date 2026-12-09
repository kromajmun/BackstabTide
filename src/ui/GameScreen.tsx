import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BOON_BY_ID } from '../data/boons';
import { CHARACTERS } from '../data/characters';
import { ISLANDS } from '../data/islands';
import { traitLabel } from '../data/traits';
import { simulateCombat } from '../engine/combat';
import type { CombatResult, Pos, Unit } from '../engine/types';
import { CAPTAIN_ID } from '../game/captain';
import { buildFight, memberUnit, type FightSetup } from '../game/fight';
import {
  allies,
  crewWith,
  currentIsland,
  defOf,
  fieldSlots,
  inReserve,
  isBossFight,
  maxCrew,
  onField,
  reserveSlots,
  SCORE,
  type BoonPick,
  type CrewMember,
  type RunState,
} from '../game/run';
import { CANDIDATE_UID, previewRecruit } from '../game/preview';
import { summarizeCombat, type FightRecord } from '../game/runStats';
import { betrayChance, computeRisk, RISK_TUNING } from '../game/treachery';
import { Arena, DRAG_TYPE } from './Arena';
import { RunSummary } from './RunSummary';
import { useImpact } from './feel';
import { AbilityChips, GrandLineTag, KindTag, Portrait, RareTag, RiskBadge, TraitChips } from './common';
import { Tip } from './Tip';
import { CrewPanel, SynergyTracker, TopBar, UnitSheet } from './panels';
import { actorOf, fxOf, logLines, SPEEDS, strikeOf, targetOf, useReplay, type Replay } from './replay';

export interface GameActions {
  recruit: (defId: string, replaceUid?: string) => void;
  skipRecruit: () => void;
  leaveArrival: () => void;
  leaveRolls: () => void;
  move: (uid: string, pos: Pos) => void;
  /** Terrain → réserve (en échange de swapUid si donné). */
  bench: (uid: string, swapUid?: string) => void;
  fight: () => void;
  resolve: (won: boolean, record?: FightRecord) => void;
  chooseBoon: (b: BoonPick | null) => void;
  quit: () => void;
}

/** Les phases où l'on ne voit que son équipage (pas d'adversaire à venir sur le plateau). */
const crewOnly = (run: RunState) =>
  run.phase === 'start-recruit' ||
  run.phase === 'jet' ||
  run.phase === 'vaincu' ||
  run.phase === 'recruit' ||
  run.phase === 'won';

export function GameScreen({ run, actions }: { run: RunState; actions: GameActions }) {
  const setup = useMemo(() => buildFight(run), [run]);
  const island = currentIsland(run);
  const inCombat = run.phase === 'combat';
  const choosing =
    run.phase === 'start-recruit' || run.phase === 'vaincu' || run.phase === 'recruit' || run.phase === 'boon';
  // « Voir le plateau » : masque la fenêtre de choix le temps de regarder.
  const [peek, setPeek] = useState(false);
  useEffect(() => setPeek(false), [run.phase]);

  const sheet = (u: Unit) => {
    const member = u.side === 'player' ? run.crew.find((m) => m.uid === u.uid) : undefined;
    const risk = member && member.defId !== CAPTAIN_ID ? computeRisk(run, member) : null;
    return <UnitSheet unit={u} risk={risk} />;
  };
  const memberSheet = (m: CrewMember) => sheet(memberUnit(run, setup, m));

  return (
    <div className="game">
      <TopBar run={run} onQuit={actions.quit} />
      {inCombat ? (
        <CombatView run={run} setup={setup} actions={actions} sheet={sheet} />
      ) : (
        <div className="game-main">
          <aside className="col-left">
            <SynergyTracker
              title="Tes synergies"
              statuses={setup.playerSynergies}
              units={setup.units.filter((u) => u.side === 'player')}
            />
            <CrewPanel run={run} renderSheet={memberSheet} />
          </aside>
          <div className="col-center">
            {/* Même hauteur qu'en combat : le plateau ne saute pas en changeant de phase. */}
            <ForceBar units={crewOnly(run) ? [] : setup.units} />
            <Arena
              units={crewOnly(run) ? setup.units.filter((u) => u.side === 'player') : setup.units}
              theme={island.theme}
              editable
              onMove={actions.move}
              renderTooltip={sheet}
            />
            <ReserveBench run={run} onBench={actions.bench} renderSheet={memberSheet} />
          </div>
          <aside className="col-right">{!crewOnly(run) && <OpponentPanel run={run} setup={setup} />}</aside>
          <div className="bottom">
            {choosing ? (
              peek && (
                <div className="bar">
                  <span className="muted">Tu regardes le plateau. Tu peux encore déplacer tes persos.</span>
                  <button className="fight-btn" onClick={() => setPeek(false)}>
                    ↩ Revenir au choix
                  </button>
                </div>
              )
            ) : (
              <BottomPanel run={run} setup={setup} actions={actions} />
            )}
          </div>
        </div>
      )}
      {choosing && !peek && (
        <div className="overlay">
          <div className="modal wide">
            {run.phase === 'boon' ? (
              <BoonPanel run={run} onChoose={actions.chooseBoon} onPeek={() => setPeek(true)} />
            ) : (
              <RecruitPanel run={run} actions={actions} onPeek={() => setPeek(true)} />
            )}
          </div>
        </div>
      )}
      {run.phase === 'arrival' && <ArrivalOverlay run={run} onContinue={actions.leaveArrival} />}
      {run.phase === 'jet' && <RollsOverlay run={run} onContinue={actions.leaveRolls} />}
      {run.phase === 'won' && <WonOverlay run={run} onNewRun={actions.quit} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Adversaire

function OpponentPanel({ run, setup }: { run: RunState; setup: FightSetup }) {
  const island = currentIsland(run);
  const boss = isBossFight(run);
  const enemies = setup.units.filter((u) => u.side === 'enemy');
  return (
    <>
      <section className="panel opponent">
        <div className="opp-head">
          <span className="opp-emoji">{boss ? enemies[0]?.emoji : '⚓'}</span>
          <div>
            <b>{boss ? island.bossName : 'Mobs'}</b>
            <div className="muted small">{setup.title}</div>
          </div>
        </div>
        {island.rule && <p className="rule small">⚠️ {island.rule}</p>}
        {run.traitors.length > 0 && boss && (
          <p className="risk-high small">
            🗡️ Traître : {run.traitors.map((id) => CHARACTERS[id]?.name).join(', ')}
          </p>
        )}
      </section>
      <SynergyTracker title="Synergies ennemies" statuses={setup.enemySynergies} units={enemies} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Panneau du bas (selon la phase)

function BottomPanel({ run, setup, actions }: { run: RunState; setup: FightSetup; actions: GameActions }) {
  switch (run.phase) {
    case 'prefight':
    case 'arrival':
      return <FightPanel run={run} setup={setup} onFight={actions.fight} />;
    default:
      return null;
  }
}

function FightPanel({ run, setup, onFight }: { run: RunState; setup: FightSetup; onFight: () => void }) {
  const field = onField(run.crew).length;
  const slots = fieldSlots(run);
  const emptySlot = field < slots && inReserve(run.crew).length > 0;
  useEnterKey(run.phase === 'prefight' ? onFight : null);
  return (
    <div className="bar">
      <div className="bar-info">
        <b>{setup.title}</b>
        <span className="muted small">
          Glisse tes persos sur tes 3 rangées (ou clique sur un perso puis sur une case). Glisse-les entre le
          terrain et la réserve pour changer qui combat. Survole un perso pour sa fiche.
        </span>
        {emptySlot && (
          <span className="risk-high small">Place libre sur le terrain : glisse un réserviste sur le plateau.</span>
        )}
        {setup.rules.length > 0 && (
          <span className="effects">
            {setup.rules.map((r) => (
              <span key={r} className="effect">
                {r}
              </span>
            ))}
          </span>
        )}
        {run.moral > 0 && (
          <span className="risk-high small">Moral en berne : +{run.moral} % de risque de départ au prochain jet (après le boss).</span>
        )}
      </div>
      <div className="bar-actions">
        <Tip
          className="crew-count"
          content={`Sur le terrain : ${field} persos sur ${slots} places pour cette île (capitaine compris). Réserve : ${inReserve(run.crew).length}/${reserveSlots(run)}.`}
        >
          👥 {field}/{slots}
        </Tip>
        <Tip content="Raccourci : Entrée">
          <button className="fight-btn" onClick={onFight}>
            ⚔️ Combattre
          </button>
        </Tip>
      </div>
    </div>
  );
}

function ChoiceHeader({ title, sub, onPeek }: { title: string; sub?: ReactNode; onPeek: () => void }) {
  return (
    <div className="choice-head">
      <div>
        <h2>{title}</h2>
        {sub && <div className="muted small">{sub}</div>}
      </div>
      <button className="small" onClick={onPeek}>
        👁 Voir le plateau
      </button>
    </div>
  );
}

function RecruitPanel({ run, actions, onPeek }: { run: RunState; actions: GameActions; onPeek: () => void }) {
  const [pending, setPending] = useState<string | null>(null);
  const [hovered, setHovered] = useState<{ defId: string; replaceUid?: string } | null>(null);
  const start = run.phase === 'start-recruit';
  const vaincu = run.phase === 'vaincu';
  const full = run.crew.length >= maxCrew(run);
  const next = start ? ISLANDS[0] : ISLANDS[run.islandIndex + 1];
  const offers = vaincu ? (run.vanquishedOffer ? [run.vanquishedOffer] : []) : run.recruitOffers;
  useEffect(() => setHovered(null), [pending]);

  const candidateRisk = (defId: string) => {
    const crew = crewWith(run, defId, CANDIDATE_UID);
    return computeRisk(run, crew[crew.length - 1], crew);
  };

  if (pending) {
    return (
      <>
        <ChoiceHeader
          title={`Équipage plein : qui laisses-tu partir pour ${CHARACTERS[pending].name} ?`}
          sub="Il part sans rancune et pourra être recruté à nouveau. La recrue prend sa place (terrain ou réserve)."
          onPeek={onPeek}
        />
        <div className="shop">
          {allies(run).map((m) => {
            const def = defOf(run, m.defId);
            return (
              <button
                key={m.uid}
                className="shop-card"
                onClick={() => actions.recruit(pending, m.uid)}
                onMouseEnter={() => setHovered({ defId: pending, replaceUid: m.uid })}
                onMouseLeave={() => setHovered(null)}
              >
                <Portrait id={def.id} emoji={def.emoji} className="shop-portrait" />
                <b>
                  {def.name} {m.bench && <span className="muted small">(réserve)</span>}
                </b>
                <TraitChips traits={def.traits} />
                {def.signature && <AbilityChips abilities={[def.signature]} signature={def.signature} />}
              </button>
            );
          })}
          <button className="shop-skip" onClick={() => setPending(null)}>
            Annuler
          </button>
        </div>
        <PreviewBox run={run} hovered={hovered} />
      </>
    );
  }

  return (
    <>
      <ChoiceHeader
        title={
          start
            ? 'Choisis ton premier compagnon'
            : vaincu
              ? `Vaincu, ${CHARACTERS[offers[0]]?.name} propose de rejoindre ton équipage`
              : `Recrutement — ${currentIsland(run).name}`
        }
        sub={
          <>
            Prochaine île : {next.emoji} {next.name} · Équipage {run.crew.length}/{maxCrew(run)} (terrain{' '}
            {fieldSlots(run)} + réserve {reserveSlots(run)}, capitaine compris)
            {next.rule ? ` · ⚠️ ${next.rule}` : ''}
          </>
        }
        onPeek={onPeek}
      />
      <div className="shop">
        {offers.map((id) => {
          const def = CHARACTERS[id];
          const risk = candidateRisk(id);
          const s = def.stats;
          return (
            <button
              key={id}
              className={`shop-card${def.grandLine ? ' grand-line' : ''}`}
              onClick={() => (full ? setPending(id) : actions.recruit(id))}
              onMouseEnter={() => setHovered({ defId: id })}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="shop-art">
                <Portrait id={id} emoji={def.emoji} className="shop-portrait" />
                <RiskBadge risk={risk} />
              </span>
              <b>
                {def.name} {def.grandLine ? <GrandLineTag /> : def.rare && <RareTag />}
              </b>
              <TraitChips traits={def.traits} />
              {def.signature && <AbilityChips abilities={[def.signature]} signature={def.signature} />}
              <span className="shop-stats">
                ❤️ {s.pv} ⚔️ {s.atk} 🛡️ {s.def} 💨 {s.vit} 🎯 {s.portee}
              </span>
            </button>
          );
        })}
        <button className="shop-skip" onClick={actions.skipRecruit}>
          {start ? 'Partir seul' : vaincu ? 'Refuser' : 'Ne recruter personne'}
        </button>
      </div>
      <PreviewBox run={run} hovered={full ? null : hovered} fullHint={full} />
    </>
  );
}

/** Ce que change la recrue survolée : synergies et loyauté de l'équipage. */
function PreviewBox({
  run,
  hovered,
  fullHint,
}: {
  run: RunState;
  hovered: { defId: string; replaceUid?: string } | null;
  fullHint?: boolean;
}) {
  const preview = useMemo(
    () => (hovered ? previewRecruit(run, hovered.defId, hovered.replaceUid) : null),
    [run, hovered],
  );
  if (!hovered || !preview) {
    return (
      <div className="recruit-preview muted small">
        {fullHint
          ? 'Équipage plein : choisis une recrue, puis survole qui la remplacerait pour voir l’effet.'
          : 'Survole une recrue pour voir ce qu’elle change à tes synergies et à la loyauté de l’équipage.'}
      </div>
    );
  }
  const { synergies, risks } = preview;
  return (
    <div className="recruit-preview">
      <div className="recruit-preview-col">
        <h4>Synergies</h4>
        {synergies.length === 0 && <div className="muted small">Aucun changement.</div>}
        {synergies.map((d) => {
          const up = d.tierAfter > d.tierBefore;
          const down = d.tierAfter < d.tierBefore;
          const nextTh = d.thresholds.find((t) => t > d.after);
          return (
            <div key={d.traitId} className={`recruit-preview-line${up ? ' up' : down ? ' down' : ''}`}>
              <b>{d.label}</b> {d.before} → {d.after}
              {up && <> ✨ {d.desc}</>}
              {down && <> ⚠️ palier perdu</>}
              {!up && !down && nextTh && <span className="muted"> (palier à {nextTh})</span>}
            </div>
          );
        })}
      </div>
      <div className="recruit-preview-col">
        <h4>Loyauté</h4>
        {risks.length === 0 && <div className="muted small">Aucun changement.</div>}
        {risks.map((r) => (
          <div key={r.uid} className={`recruit-preview-line ${r.after > r.before ? 'down' : 'up'}`}>
            {r.name} : 🚪 {r.before} % → <b>{r.after} %</b> ({r.after > r.before ? '+' : ''}
            {r.after - r.before})
          </div>
        ))}
      </div>
    </div>
  );
}

function BoonPanel({
  run,
  onChoose,
  onPeek,
}: {
  run: RunState;
  onChoose: (b: BoonPick | null) => void;
  onPeek: () => void;
}) {
  return (
    <>
      <ChoiceHeader
        title={`Choisis un boon avant d’affronter ${currentIsland(run).bossName}`}
        sub="Permanent : jusqu’à la fin de la run. Temporaire : pour le moment indiqué seulement."
        onPeek={onPeek}
      />
      <div className="shop">
        {run.boonOffers.map((b, i) => {
          const def = BOON_BY_ID[b.id];
          return (
            <button key={i} className="shop-card boon" onClick={() => onChoose(b)}>
              <span className="shop-top">
                <span className="shop-emoji">{def.emoji}</span>
                <KindTag kind={def.kind} />
              </span>
              <b>{def.name}</b>
              <span className="small">{def.desc.replace('{trait}', b.trait ? traitLabel(b.trait) : '')}</span>
            </button>
          );
        })}
        <button className="shop-skip" onClick={() => onChoose(null)}>
          Passer
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Combat

function CombatView({
  run,
  setup,
  actions,
  sheet,
}: {
  run: RunState;
  setup: FightSetup;
  actions: GameActions;
  sheet: (u: Unit) => ReactNode;
}) {
  const result = useMemo(() => simulateCombat(setup.units, setup.seed), [setup]);
  const replay = useReplay(result, true);
  const impact = useImpact(replay);
  const [highlight, setHighlight] = useState<string[]>([]);
  const island = currentIsland(run);
  const last = isBossFight(run) && run.islandIndex === ISLANDS.length - 1;
  const won = result.winner === 'player';
  const confirm = () => actions.resolve(won, summarizeCombat(result, setup.kind, run.islandIndex));
  useReplayKeys(replay, replay.finished ? confirm : null);

  return (
    <div className="game-main">
      <aside className="col-left">
        <SynergyTracker
          title="Tes synergies"
          statuses={setup.playerSynergies}
          units={setup.units.filter((u) => u.side === 'player')}
        />
      </aside>
      <div className="col-center">
        <ForceBar units={replay.units} />
        <Arena
          units={replay.units}
          theme={island.theme}
          actorUid={actorOf(replay.event)}
          targetUid={targetOf(replay.event)}
          fx={fxOf(replay.event, replay.units, replay.stepIndex)}
          impact={impact}
          strike={strikeOf(replay.event, replay.units, replay.stepIndex)}
          highlight={highlight}
          banner={replay.finished ? (won ? { text: '🏴‍☠️ Victoire !', kind: 'win' } : { text: '💀 Défaite', kind: 'lose' }) : null}
          renderTooltip={sheet}
        />
      </div>
      <aside className="col-right">
        <CombatLog replay={replay} result={result} onHover={setHighlight} />
      </aside>
      <div className="bottom">
        <div className="bar">
          <ReplayControls replay={replay} />
          <div className="bar-actions">
            {replay.finished ? (
              won ? (
                <>
                  <span className="win">Victoire en {result.turns} tours</span>
                  <Tip content="Raccourci : Entrée">
                    <button className="fight-btn" onClick={confirm}>
                      {last ? 'Terminer la run' : 'Continuer'}
                    </button>
                  </Tip>
                </>
              ) : (
                <Tip content="Raccourci : Entrée">
                  <button className="fight-btn" onClick={confirm}>
                    Retenter avec un autre placement ({SCORE.defeat} pts, moral −{SCORE.moralPerDefeat})
                  </button>
                </Tip>
              )
            ) : (
              <span className="muted small">{setup.title}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const typing = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
};

/** Touche Entrée → action principale de l'écran (hors saisie). */
export function useEnterKey(action: (() => void) | null) {
  useEffect(() => {
    if (!action) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || typing(e)) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [action]);
}

/**
 * Raccourcis de lecture : Espace lecture/pause, ← → étape par étape,
 * Maj maintenue pour accélérer, Entrée pour l'action de fin.
 */
export function useReplayKeys(replay: Replay, onConfirm: (() => void) | null) {
  const ref = useRef(replay);
  ref.current = replay;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const r = ref.current;
      if (e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) r.toggle();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        r.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        r.prev();
      } else if (e.key === 'Shift') {
        r.setBoost(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Shift') ref.current.setBoost(false);
    };
    const blur = () => ref.current.setBoost(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);
  useEnterKey(onConfirm);
}

/** Rapport de force : PV restants de chaque camp. */
export function ForceBar({ units }: { units: Unit[] }) {
  const sum = (side: Unit['side'], f: (u: Unit) => number) =>
    units.filter((u) => u.side === side).reduce((s, u) => s + f(u), 0);
  const mine = sum('player', (u) => u.pv);
  const theirs = sum('enemy', (u) => u.pv);
  const total = mine + theirs || 1;
  if (units.length === 0) return <span className="force-bar empty" />;
  const pct = (x: number, max: number) => Math.round((100 * x) / (max || 1));
  return (
    <Tip
      className="force-bar"
      content={
        <div className="tip-content">
          <div>
            Ton équipage : {mine} / {sum('player', (u) => u.maxPv)} PV ({pct(mine, sum('player', (u) => u.maxPv))} %)
          </div>
          <div>
            Ennemis : {theirs} / {sum('enemy', (u) => u.maxPv)} PV ({pct(theirs, sum('enemy', (u) => u.maxPv))} %)
          </div>
        </div>
      }
    >
      <span className="force-mine" style={{ width: `${(100 * mine) / total}%` }} />
      <span className="force-theirs" />
    </Tip>
  );
}

export function ReplayControls({ replay }: { replay: Replay }) {
  const stopBoost = () => replay.setBoost(false);
  return (
    <div className="replay-controls">
      <Tip content="Début">
        <button onClick={replay.restart}>⏮</button>
      </Tip>
      <Tip content="Étape précédente (←)">
        <button onClick={replay.prev}>◀</button>
      </Tip>
      <Tip content="Lecture / pause (Espace)">
        <button className="primary" onClick={replay.toggle}>
          {replay.playing ? '⏸' : '▶'}
        </button>
      </Tip>
      <Tip content="Étape suivante (→)">
        <button onClick={replay.next}>▶︎|</button>
      </Tip>
      <Tip content="Aller à la fin">
        <button onClick={replay.end}>⏭</button>
      </Tip>
      <Tip content="Maintenir pour accélérer (ou Maj maintenue)">
        <button
          className={replay.boost ? 'boosting' : ''}
          onPointerDown={() => replay.setBoost(true)}
          onPointerUp={stopBoost}
          onPointerLeave={stopBoost}
          onPointerCancel={stopBoost}
        >
          ⏩
        </button>
      </Tip>
      <select value={replay.baseSpeed} onChange={(e) => replay.setSpeed(Number(e.target.value))}>
        {SPEEDS.map((s) => (
          <option key={s.ms} value={s.ms}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CombatLog({
  replay,
  result,
  onHover,
}: {
  replay: Replay;
  result: CombatResult;
  onHover?: (uids: string[]) => void;
}) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLOListElement>(null);
  const lines = useMemo(
    () => logLines(result.steps, replay.stepIndex, replay.names),
    [result, replay.stepIndex, replay.names],
  );
  useEffect(() => {
    ref.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [lines.length]);
  return (
    <section className="panel log-panel">
      <button className="panel-toggle" onClick={() => setOpen(!open)}>
        <h3>Journal {open ? '▾' : '▸'}</h3>
      </button>
      {open && (
        <ol className="log" ref={ref} onMouseLeave={() => onHover?.([])}>
          {lines.map((l) => (
            <li
              key={l.key}
              className={`log-${l.type}${l.uids.length && onHover ? ' hoverable' : ''}`}
              onMouseEnter={() => onHover?.(l.uids)}
            >
              {l.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Réserve

/** Bande sous le plateau : glisser un perso ici l'envoie en réserve, et inversement. */
function ReserveBench({
  run,
  onBench,
  renderSheet,
}: {
  run: RunState;
  onBench: (uid: string, swapUid?: string) => void;
  renderSheet: (m: CrewMember) => ReactNode;
}) {
  const [over, setOver] = useState<string | null>(null);
  const bench = inReserve(run.crew);
  const free = Math.max(0, reserveSlots(run) - bench.length);
  const drop = (target: string, swapUid?: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      setOver(target);
    },
    onDragLeave: () => setOver(null),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(null);
      const uid = e.dataTransfer.getData(DRAG_TYPE);
      if (uid) onBench(uid, swapUid);
    },
  });
  return (
    <div className="reserve">
      <Tip
        content={
          <div className="tip-content">
            Les réservistes ne combattent pas et ne comptent pas pour les synergies, mais comptent pour la traîtrise.
            Capitaine en réserve : +{RISK_TUNING.captainBenched} d’intention de trahir pour chaque membre, tant qu’il y
            reste.
            À chaque victoire (mobs compris), l’intention de trahir des réservistes monte de 1 : ils boudent. À chaque
            victoire contre un boss, celle des combattants baisse de 1.
          </div>
        }
      >
        <span className="reserve-label">
          🪑 Réserve {bench.length}/{reserveSlots(run)}
        </span>
      </Tip>
      <div className="reserve-row">
      {bench.map((m) => {
        const def = defOf(run, m.defId);
        return (
          <Tip
            as="div"
            sheet
            content={renderSheet(m)}
            key={m.uid}
            className={`reserve-card${over === m.uid ? ' drag-over' : ''}`}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_TYPE, m.uid);
              e.dataTransfer.effectAllowed = 'move';
            }}
            {...drop(m.uid, m.uid)}
          >
            <Portrait id={def.id} emoji={def.emoji} className="reserve-portrait" />
            <span className="reserve-name">{def.name}</span>
            {m.defId === CAPTAIN_ID ? (
              <span className="risk-high small">+{RISK_TUNING.captainBenched} intention pour tous</span>
            ) : (
              <RiskBadge risk={computeRisk(run, m)} compact />
            )}
          </Tip>
        );
      })}
      {Array.from({ length: free }, (_, i) => (
        <div key={`free${i}`} className={`reserve-card empty${over === 'free' ? ' drag-over' : ''}`} {...drop('free')}>
          place libre
        </div>
      ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Fenêtres par-dessus le plateau

const OUTCOME_LABEL = {
  reste: 'reste',
  part: '🚪 part',
  trahit: '🗡️ trahit !',
  'echec-sans-effet': 'reste (un autre est déjà parti)',
};

function ArrivalOverlay({ run, onContinue }: { run: RunState; onContinue: () => void }) {
  const island = currentIsland(run);
  useEnterKey(onContinue);
  const traitors = run.traitors.map((id) => CHARACTERS[id]?.name).filter(Boolean);
  return (
    <div className="overlay">
      <div className="modal">
        <h2>
          {island.emoji} {island.name}
        </h2>
        <p>
          {island.mobs.length} combat{island.mobs.length > 1 ? 's' : ''} de mobs, puis le boss :{' '}
          <b>{island.bossName}</b>.
        </p>
        {island.rule && <p className="rule">⚠️ {island.rule}</p>}
        {traitors.length > 0 && (
          <p className="rule">
            🗡️ <b>{traitors.join(', ')}</b> t’attend aux côtés de {island.bossName}.
          </p>
        )}
        <button className="fight-btn" onClick={onContinue}>
          Débarquer
        </button>
      </div>
    </div>
  );
}

/** Jets de traîtrise, après la victoire contre le boss. */
function RollsOverlay({ run, onContinue }: { run: RunState; onContinue: () => void }) {
  const island = currentIsland(run);
  const next = ISLANDS[run.islandIndex + 1];
  useEnterKey(onContinue);
  const report = run.rolls;
  return (
    <div className="overlay">
      <div className="modal">
        <h2>🌙 Le soir, à {island.name}</h2>
        <p className="muted small">Après la victoire, chacun se demande s’il reste à bord.</p>
        {report?.protectedBySoudee && <p>🤝 Équipe soudée : personne ne quitte l’équipage.</p>}
        {report && report.lines.length > 0 && (
          <table className="rolls">
            <thead>
              <tr>
                <th>Membre</th>
                <th>Départ</th>
                <th>Trahison</th>
                <th>Jet</th>
                <th>Résultat</th>
              </tr>
            </thead>
            <tbody>
              {report.lines.map((l) => (
                <tr key={l.uid} className={l.outcome === 'part' || l.outcome === 'trahit' ? 'bad' : ''}>
                  <td>{l.name}</td>
                  <td>{l.risk} %</td>
                  <td>{betrayChance(l.risk)} %</td>
                  <td>{l.roll}</td>
                  <td>{OUTCOME_LABEL[l.outcome]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {report && report.lines.length > 0 && (
          <p className="muted small">
            Un jet ≤ au risque de départ : le perso quitte l’équipage. Un jet ≤ au risque de trahison (échec critique) :
            il rejoint le boss de l’île suivante. Au plus un départ par île.
          </p>
        )}
        {report?.departed &&
          (report.departed.critical ? (
            <p className="rule">
              🗡️ Échec critique : <b>{report.departed.name}</b> te trahit et rejoint {next?.bossName} ! Tu l’affronteras
              à {next?.name}.
            </p>
          ) : (
            <p>
              🚪 <b>{report.departed.name}</b> quitte l’équipage. Il ne reviendra pas. Tu peux le remplacer au
              recrutement.
            </p>
          ))}
        {report && !report.departed && !report.protectedBySoudee && <p>Tout l’équipage reste à bord.</p>}
        <button className="fight-btn" onClick={onContinue}>
          Continuer
        </button>
      </div>
    </div>
  );
}

function WonOverlay({ run, onNewRun }: { run: RunState; onNewRun: () => void }) {
  return (
    <div className="overlay">
      <div className="modal wide">
        <h2>🏴‍☠️ East Blue conquis !</h2>
        <RunSummary run={run} />
        <button className="fight-btn" onClick={onNewRun}>
          Nouvelle partie
        </button>
      </div>
    </div>
  );
}
