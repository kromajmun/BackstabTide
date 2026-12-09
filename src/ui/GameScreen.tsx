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
  hasDream,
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
import { CANDIDATE_UID, previewRecruit, previewSwap } from '../game/preview';
import { summarizeCombat, type FightRecord } from '../game/runStats';
import { betrayChance, canBetray, computeRisk, RISK_TUNING, rollsTreachery } from '../game/treachery';
import { Arena, DRAG_TYPE, getDragging, setDragging } from './Arena';
import { RunSummary } from './RunSummary';
import { useImpact } from './feel';
import { AbilityChips, GrandLineTag, KindTag, Portrait, RareTag, RiskBadge, TraitChips } from './common';
import { Tip } from './Tip';
import { AbandonButton, CrewPanel, SynergyTracker, TopBar, UnitSheet } from './panels';
import { actorOf, fxOf, logLines, SPEEDS, strikeOf, targetOf, useReplay, type Replay } from './replay';

export interface GameActions {
  recruit: (defId: string, replaceUid?: string) => void;
  leaveArrival: () => void;
  leaveRolls: () => void;
  move: (uid: string, pos: Pos) => void;
  /** Terrain → réserve (en échange de swapUid si donné). */
  bench: (uid: string, swapUid?: string) => void;
  fight: () => void;
  /** `fallen` : alliés K.O. pendant le combat (mode Flotte : ils meurent si le combat est gagné). */
  resolve: (won: boolean, record?: FightRecord, fallen?: string[]) => void;
  /** Arrête la run sur son bilan. */
  abandon: () => void;
  chooseBoon: (b: BoonPick | null) => void;
  quit: () => void;
  /** Mode Flotte : rembobiner une victoire (retour au placement, sans coût). */
  rewind: () => void;
}

/** Les phases où l'on ne voit que son équipage (pas d'adversaire à venir sur le plateau). */
const crewOnly = (run: RunState) =>
  run.phase === 'start-recruit' ||
  run.phase === 'jet' ||
  run.phase === 'vaincu' ||
  run.phase === 'recruit' ||
  run.phase === 'won' ||
  run.phase === 'abandoned';

export function GameScreen({ run, actions }: { run: RunState; actions: GameActions }) {
  const setup = useMemo(() => buildFight(run), [run]);
  const island = currentIsland(run);
  const inCombat = run.phase === 'combat';
  const choosing =
    run.phase === 'start-recruit' ||
    run.phase === 'vaincu' ||
    run.phase === 'recruit' ||
    run.phase === 'boss-recruit' ||
    run.phase === 'boon';
  // « Voir le plateau » : masque la fenêtre de choix le temps de regarder.
  const [peek, setPeek] = useState(false);
  // Perso choisi pour le placement au clic (plateau ou réserve).
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    setPeek(false);
    setSelected(null);
  }, [run.phase]);
  // Survol d'un perso du plateau ou d'une carte de réserve : sert à l'aperçu d'un échange.
  const [unitHover, setUnitHover] = useState<string | null>(null);
  const [benchHover, setBenchHover] = useState<string | null>(null);
  useEffect(() => {
    setUnitHover(null);
    setBenchHover(null);
  }, [run.crew]);
  const swap = swapUnderCursor(run, getDragging() ?? selected, unitHover, benchHover);

  const sheet = (u: Unit) => {
    const member = u.side === 'player' ? run.crew.find((m) => m.uid === u.uid) : undefined;
    const risk = member && rollsTreachery(run, member) ? computeRisk(run, member) : null;
    return <UnitSheet unit={u} risk={risk} />;
  };
  const memberSheet = (m: CrewMember) => sheet(memberUnit(run, setup, m));

  return (
    <div className="game">
      <TopBar run={run} onAbandon={actions.abandon} />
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
            {swap && <SwapPreview run={run} {...swap} />}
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
              selected={selected}
              onSelect={setSelected}
              onUnitHover={setUnitHover}
            />
            <ReserveBench
              run={run}
              onBench={actions.bench}
              renderSheet={memberSheet}
              selected={selected}
              onSelect={setSelected}
              onCardHover={setBenchHover}
            />
          </div>
          <aside className="col-right">
            {crewOnly(run) ? choosing && <NextIslandPanel run={run} /> : <OpponentPanel run={run} setup={setup} />}
          </aside>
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
      {run.phase === 'abandoned' && <AbandonedOverlay run={run} onNewRun={actions.quit} />}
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

/** Pendant les choix : l'île qui vient (au lieu d'une colonne vide). */
function NextIslandPanel({ run }: { run: RunState }) {
  const island = currentIsland(run);
  return (
    <section className="panel opponent">
      <div className="opp-head">
        <span className="opp-emoji">{island.emoji}</span>
        <div>
          <b>Prochaine île : {island.name}</b>
          <div className="muted small">
            {island.mobs.length} combat{island.mobs.length > 1 ? 's' : ''} de mobs, puis {island.bossName}.
          </div>
        </div>
      </div>
      {island.rule && <p className="rule small">⚠️ {island.rule}</p>}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Panneau du bas (selon la phase)

function BottomPanel({ run, setup, actions }: { run: RunState; setup: FightSetup; actions: GameActions }) {
  switch (run.phase) {
    case 'prefight':
    case 'arrival':
      return <FightPanel run={run} setup={setup} onFight={actions.fight} onAbandon={actions.abandon} />;
    default:
      return null;
  }
}

function FightPanel({
  run,
  setup,
  onFight,
  onAbandon,
}: {
  run: RunState;
  setup: FightSetup;
  onFight: () => void;
  onAbandon: () => void;
}) {
  const field = onField(run.crew).length;
  const slots = fieldSlots(run);
  const emptySlot = field < slots && inReserve(run.crew).length > 0;
  useEnterKey(run.phase === 'prefight' ? onFight : null);
  return (
    <div className="bar">
      <div className="bar-info">
        <b>{setup.title}</b>
        <span className="muted small">
          Place tes persos sur tes 3 rangées : glisse-les, ou clique sur un perso (plateau ou réserve) puis sur une
          case ou un autre perso. Survole un perso pour sa fiche.
        </span>
        {emptySlot && (
          <span className="risk-high small">⚠️ Place libre sur le terrain : fais entrer un réserviste sur le plateau.</span>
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
        {run.flotte && (
          <span className="muted small">
            ☠️ Mode Flotte : un allié K.O. dans un combat gagné meurt. Sur une défaite, personne ne meurt.
          </span>
        )}
        {run.moral > 0 && (
          <span className="risk-mid small">
            😟 Moral en berne : +{run.moral} % de risque de départ au prochain jet (après le boss).
          </span>
        )}
      </div>
      <div className="bar-actions">
        <Tip
          className="crew-count"
          content={`Sur le terrain : ${field} persos sur ${slots} places pour cette île${run.flotte ? '' : ' (capitaine compris)'}. ${run.flotte ? `Flotte : ${inReserve(run.crew).length}` : `Réserve : ${inReserve(run.crew).length}/${reserveSlots(run)}`}.`}
        >
          👥 {field}/{slots}
        </Tip>
        <AbandonButton onAbandon={onAbandon} />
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
  const invite = run.flotte && vaincu;
  const beforeBoss = run.phase === 'boss-recruit';
  // Mode Flotte : flotte illimitée, l'équipage n'est jamais plein.
  const full = run.crew.length >= maxCrew(run);
  const next = start ? ISLANDS[0] : ISLANDS[run.islandIndex + 1];
  const offers = invite ? run.inviteOffers : vaincu ? (run.vanquishedOffer ? [run.vanquishedOffer] : []) : run.recruitOffers;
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
            : invite
              ? `Vaincus : invite un des adversaires de ${currentIsland(run).bossName}`
              : vaincu
                ? `Vaincu, ${CHARACTERS[offers[0]]?.name} propose de rejoindre ton équipage`
                : beforeBoss
                  ? `Recrutement avant le boss — ${currentIsland(run).name}`
                  : `Recrutement — ${currentIsland(run).name}`
        }
        sub={
          <>
            {beforeBoss ? (
              <>Prochain combat : {currentIsland(run).bossName} · </>
            ) : (
              <>
                Prochaine île : {next.emoji} {next.name} ·{' '}
              </>
            )}
            {run.flotte
              ? `Terrain ${fieldSlots(run)} places · ⚓ Flotte illimitée : ${inReserve(run.crew).length}`
              : `Équipage ${run.crew.length}/${maxCrew(run)} (terrain ${fieldSlots(run)} + réserve ${reserveSlots(run)}, capitaine compris)`}
            {!beforeBoss && next.rule ? ` · ⚠️ ${next.rule}` : ''}
            {invite && (
              <>
                <br />
                Ceux que tu n’invites pas repartent avec de la rancune (+{RISK_TUNING.grudge} d’intention de trahir s’ils
                te rejoignent plus tard).
              </>
            )}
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
              {full && <span className="muted small">Équipage plein : tu choisiras qui il remplace.</span>}
            </button>
          );
        })}
      </div>
      <PreviewBox
        run={run}
        hovered={full ? null : hovered}
        hint={full ? 'Équipage plein : choisis une recrue, puis survole qui la remplacerait pour voir l’effet.' : undefined}
      />
    </>
  );
}

/** Ce que change la recrue survolée : synergies et loyauté de l'équipage. */
function PreviewBox({
  run,
  hovered,
  hint,
}: {
  run: RunState;
  hovered: { defId: string; replaceUid?: string } | null;
  hint?: string;
}) {
  const preview = useMemo(
    () => (hovered ? previewRecruit(run, hovered.defId, hovered.replaceUid) : null),
    [run, hovered],
  );
  if (!hovered || !preview) {
    return (
      <div className="recruit-preview muted small">
        {hint ?? 'Survole une recrue pour voir ce qu’elle change à tes synergies et à la loyauté de l’équipage.'}
      </div>
    );
  }
  const { benched, synergies, risks } = preview;
  return (
    <div className="recruit-preview">
      <div className="recruit-preview-col">
        <h4>{benched ? 'Synergies s’il entre sur le terrain' : 'Synergies'}</h4>
        {benched && (
          <div className="muted small">
            Terrain plein : il arrive {run.flotte ? 'dans la flotte' : 'en réserve'}. Fais-le entrer avant un combat.
          </div>
        )}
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
  // Alliés K.O. (hors capitaine) : en mode Flotte, ils meurent si le combat est gagné.
  const fallen = useMemo(() => {
    const allies = new Map(
      result.initial.filter((u) => u.side === 'player' && u.defId !== CAPTAIN_ID).map((u) => [u.uid, u.name]),
    );
    return [...new Set(result.steps.flatMap(({ event: e }) => (e.type === 'ko' && allies.has(e.uid) ? [e.uid] : [])))].map(
      (uid) => ({ uid, name: allies.get(uid)! }),
    );
  }, [result]);
  const deaths = run.flotte && won ? fallen : [];
  const confirm = () =>
    actions.resolve(
      won,
      summarizeCombat(result, setup.kind, run.islandIndex),
      fallen.map((f) => f.uid),
    );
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
          banner={
            replay.finished
              ? won
                ? {
                    text: '🏴‍☠️ Victoire !',
                    kind: 'win',
                    sub:
                      deaths.length > 0
                        ? `☠️ ${deaths.map((d) => d.name).join(', ')} ${deaths.length > 1 ? 'sont morts' : 'est mort'} au combat`
                        : undefined,
                  }
                : { text: '💀 Défaite', kind: 'lose' }
              : null
          }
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
                  {deaths.length > 0 && (
                    <span className="risk-high">☠️ Mort{deaths.length > 1 ? 's' : ''} au combat : {deaths.map((d) => d.name).join(', ')}</span>
                  )}
                  <span className="win">Victoire en {result.turns} tours</span>
                  {run.flotte && (
                    <Tip
                      content={
                        <div className="tip-content">
                          🌀 Pouvoir du capitaine : il rembobine ce combat comme s’il n’avait pas eu lieu. Personne n’y
                          meurt, aucun point gagné ni perdu. Change ton placement et rejoue-le.
                        </div>
                      }
                    >
                      <button onClick={actions.rewind}>🌀 Rembobiner</button>
                    </Tip>
                  )}
                  <Tip content="Raccourci : Entrée">
                    <button className="fight-btn" onClick={confirm}>
                      {last ? 'Terminer la run' : 'Continuer'}
                    </button>
                  </Tip>
                </>
              ) : (
                <>
                  <AbandonButton onAbandon={actions.abandon} />
                  <Tip
                    content={
                      run.flotte ? (
                        <div className="tip-content">
                          🌀 Pouvoir du capitaine : il rembobine le combat. Personne n’y meurt ; change ton placement
                          et retente. Raccourci : Entrée
                        </div>
                      ) : (
                        'Raccourci : Entrée'
                      )
                    }
                  >
                    <button className="fight-btn" onClick={confirm}>
                      {run.flotte ? '🌀 Rembobiner' : 'Retenter avec un autre placement'} ({SCORE.defeat} pts, moral −
                      {SCORE.moralPerDefeat})
                    </button>
                  </Tip>
                </>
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

/**
 * Délai pendant lequel Entrée est ignorée quand une action apparaît :
 * une Entrée en trop ne saute pas l'écran suivant (ex. l'arrivée puis le combat, sans placer).
 */
const ENTER_GUARD_MS = 700;

/** Touche Entrée → action principale de l'écran (hors saisie). */
export function useEnterKey(action: (() => void) | null) {
  // L'action change à chaque rendu : on ne réarme le délai que lorsqu'elle apparaît.
  const ref = useRef(action);
  ref.current = action;
  const active = action !== null;
  useEffect(() => {
    if (!active) return;
    const armedAt = performance.now() + ENTER_GUARD_MS;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || typing(e)) return;
      e.preventDefault();
      if (performance.now() >= armedAt) ref.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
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

/**
 * Bande sous le plateau : glisser un perso ici l'envoie en réserve, et inversement.
 * Au clic aussi : un réserviste se sélectionne comme un perso du plateau.
 */
/**
 * Échange terrain ↔ réserve en vue : le perso tenu (glissé, sinon sélectionné) survole
 * un perso de l'autre côté.
 */
function swapUnderCursor(
  run: RunState,
  held: string | null,
  unitHover: string | null,
  benchHover: string | null,
): { fieldUid: string; benchUid: string } | null {
  const member = (uid: string | null) => (uid ? run.crew.find((m) => m.uid === uid) : undefined);
  const h = member(held);
  if (!h) return null;
  const card = member(benchHover);
  if (!h.bench && card?.bench) return { fieldUid: h.uid, benchUid: card.uid };
  const unit = member(unitHover);
  if (h.bench && unit && !unit.bench) return { fieldUid: unit.uid, benchUid: h.uid };
  return null;
}

/** Ce que l'échange survolé change aux synergies (flottant : ne déplace rien). */
function SwapPreview({ run, fieldUid, benchUid }: { run: RunState; fieldUid: string; benchUid: string }) {
  const deltas = useMemo(() => previewSwap(run, fieldUid, benchUid), [run, fieldUid, benchUid]);
  const name = (uid: string) => defOf(run, run.crew.find((m) => m.uid === uid)!.defId).name;
  return (
    <div className="swap-preview">
      <h4>
        ⇄ {name(benchUid)} entre, {name(fieldUid)} sort
      </h4>
      {deltas.length === 0 && <div className="muted small">Aucun changement de synergie.</div>}
      {deltas.map((d) => {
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
  );
}

function ReserveBench({
  run,
  onBench,
  renderSheet,
  selected,
  onSelect,
  onCardHover,
}: {
  run: RunState;
  onBench: (uid: string, swapUid?: string) => void;
  renderSheet: (m: CrewMember) => ReactNode;
  selected: string | null;
  onSelect: (uid: string | null) => void;
  /** Carte survolée (souris, ou un perso glissé au-dessus), null en sortant. */
  onCardHover: (uid: string | null) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  const bench = inReserve(run.crew);
  // Un perso du terrain est sélectionné : cliquer en réserve l'y envoie.
  const fieldPick = selected && onField(run.crew).some((m) => m.uid === selected) ? selected : null;
  const clickCard = (uid: string) => {
    if (fieldPick) {
      onBench(fieldPick, uid);
      onSelect(null);
    } else onSelect(selected === uid ? null : uid);
  };
  const clickFree = () => {
    if (!fieldPick) return;
    onBench(fieldPick);
    onSelect(null);
  };
  // Mode Flotte : illimitée, une seule case libre pour y déposer.
  const free = run.flotte ? 1 : Math.max(0, reserveSlots(run) - bench.length);
  const drop = (target: string, swapUid?: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      setOver(target);
      if (swapUid) onCardHover(swapUid);
    },
    onDragLeave: () => {
      setOver(null);
      onCardHover(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(null);
      onCardHover(null);
      const uid = e.dataTransfer.getData(DRAG_TYPE);
      if (uid) onBench(uid, swapUid);
    },
  });
  return (
    <div className={`reserve${run.flotte ? ' fleet' : ''}`}>
      <Tip
        content={
          run.flotte ? (
            <div className="tip-content">
              Flotte illimitée. Les membres de la flotte ne combattent pas et ne comptent pas pour les synergies. Ils ne
              font pas de jet de traîtrise et ne changent pas le risque des autres.{' '}
              {hasDream(run, 'nakama')
                ? 'Rêve Nakama : ils ne boudent pas.'
                : `Mais à chaque victoire (mobs compris), leur intention de trahir monte de ${RISK_TUNING.sulkPerWin} : ils boudent.`}{' '}
              Échanges avant chaque combat.
            </div>
          ) : (
          <div className="tip-content">
            Les réservistes ne combattent pas et ne comptent pas pour les synergies, mais comptent pour la traîtrise.
            Capitaine en réserve : +{RISK_TUNING.captainBenched} d’intention de trahir pour chaque membre, tant qu’il y
            reste.
            À chaque victoire (mobs compris), l’intention de trahir des réservistes monte de 1 : ils boudent. À chaque
            victoire contre un boss, celle des combattants baisse de 1.
          </div>
          )
        }
      >
        <span className="reserve-label">
          {run.flotte ? `⚓ Flotte ${bench.length}` : `🪑 Réserve ${bench.length}/${reserveSlots(run)}`}
          {bench.some((m) => m.defId !== CAPTAIN_ID) && !hasDream(run, 'nakama') && (
            <span className="muted"> · ils boudent : +{RISK_TUNING.sulkPerWin} d’intention par victoire</span>
          )}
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
            className={`reserve-card${over === m.uid ? ' drag-over' : ''}${selected === m.uid ? ' selected' : ''}`}
            onClick={() => clickCard(m.uid)}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_TYPE, m.uid);
              e.dataTransfer.effectAllowed = 'move';
              setDragging(m.uid);
            }}
            onDragEnd={() => setDragging(null)}
            onMouseEnter={() => onCardHover(m.uid)}
            onMouseLeave={() => onCardHover(null)}
            {...drop(m.uid, m.uid)}
          >
            <Portrait id={def.id} emoji={def.emoji} className="reserve-portrait" />
            <span className="reserve-name">{def.name}</span>
            {m.defId === CAPTAIN_ID ? (
              <span className="risk-high small">+{RISK_TUNING.captainBenched} intention pour tous</span>
            ) : rollsTreachery(run, m) ? (
              <RiskBadge risk={computeRisk(run, m)} compact />
            ) : (
              <Tip content="Intention de trahir, en points de % : elle comptera s’il revient sur le terrain. Aucun jet dans la flotte.">
                <span className="muted small">intention {m.intention}</span>
              </Tip>
            )}
          </Tip>
        );
      })}
      {Array.from({ length: free }, (_, i) => (
        <div
          key={`free${i}`}
          className={`reserve-card empty${over === 'free' || fieldPick ? ' drag-over' : ''}`}
          onClick={clickFree}
          {...drop('free')}
        >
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
        <p className="muted small">
          Après la victoire, chacun se demande s’il reste à bord : chacun tire un dé de 1 à 100. Au-dessus de son risque
          de départ, il reste ✔.
        </p>
        {report?.protectedBySoudee && <p>🤝 Équipe soudée : personne ne quitte l’équipage.</p>}
        {report && report.lines.length > 0 && (
          <table className="rolls">
            <thead>
              <tr>
                <th>Membre</th>
                <th>Départ</th>
                <th>Trahison</th>
                <th>Jet (1-100)</th>
                <th>Résultat</th>
              </tr>
            </thead>
            <tbody>
              {report.lines.map((l) => (
                <tr key={l.uid} className={l.outcome === 'part' || l.outcome === 'trahit' ? 'bad' : ''}>
                  <td>{l.name}</td>
                  <td>{l.risk} %</td>
                  <td>{canBetray(run) ? betrayChance(l.risk) : 0} %</td>
                  <td>
                    {l.roll} {l.roll > l.risk ? '✔' : '✘'}
                  </td>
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

function AbandonedOverlay({ run, onNewRun }: { run: RunState; onNewRun: () => void }) {
  return (
    <div className="overlay">
      <div className="modal wide">
        <h2>🏳️ Run abandonnée à {currentIsland(run).name}</h2>
        <RunSummary run={run} />
        <button className="fight-btn" onClick={onNewRun}>
          Nouvelle partie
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
