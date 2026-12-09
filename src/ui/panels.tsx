import { useState, type ReactNode } from 'react';
import { ABILITIES } from '../data/abilities';
import { BOON_BY_ID } from '../data/boons';
import { CAPTAIN_DREAMS } from '../data/captain';
import { CHARACTERS } from '../data/characters';
import { ISLANDS } from '../data/islands';
import { traitLabel, TRAITS } from '../data/traits';
import type { Unit } from '../engine/types';
import { CAPTAIN_ID } from '../game/captain';
import { isTraitorUid } from '../game/fight';
import {
  captainRetired,
  defOf,
  fieldSlots,
  inReserve,
  onField,
  originOf,
  reserveSlots,
  type CrewMember,
  type RunState,
} from '../game/run';
import type { SynergyStatus } from '../game/synergies';
import { computeRisk, rollsTreachery, type Risk } from '../game/treachery';
import { AbilityChips, AbilityInfo, DreamDetails, KindTag, Portrait, RiskBadge, RiskDetail, StatLegend, TraitChips } from './common';
import { RunSummary } from './RunSummary';
import { isMuted, setMuted } from './sfx';
import { HelpButton } from './Help';
import { Tip, TraitInfo } from './Tip';

// ---------------------------------------------------------------------------
// Fiche perso (survol)

export function UnitSheet({ unit, risk }: { unit: Unit; risk?: Risk | null }) {
  const hints = unit.traits
    .filter((t) => TRAITS[t]?.family === 'style')
    .map((t) => `${traitLabel(t)} : ${TRAITS[t].desc}`);
  // Le capitaine n'est pas dans CHARACTERS : sa signature est sa première capacité.
  const signature = unit.defId === CAPTAIN_ID ? unit.abilities[0] : CHARACTERS[unit.defId]?.signature;
  const abilities = unit.abilities.map((k) => `${ABILITIES[k].emoji} ${ABILITIES[k].label} : ${ABILITIES[k].desc}`);
  return (
    <div className="sheet">
      <div className="sheet-head">
        <Portrait id={unit.defId} emoji={unit.emoji} className="sheet-portrait" />
        <b>{unit.name}</b>
        <span className={`side-tag ${unit.side}`}>{unit.side === 'player' ? 'Équipage' : 'Ennemi'}</span>
        {isTraitorUid(unit.uid) && <span className="traitor-tag">🗡️ Traître</span>}
      </div>
      {isTraitorUid(unit.uid) && <div className="risk-high small">Il a quitté ton équipage pour rejoindre le boss.</div>}
      <TraitChips traits={unit.traits} />
      <AbilityChips abilities={unit.abilities} signature={signature} />
      <Tip content={<StatLegend />}>
      <div className="sheet-stats">
        <span>❤️ {unit.pv}/{unit.maxPv}</span>
        <span>⚔️ {unit.atk}</span>
        <span>🛡️ {unit.def}</span>
        <span>💨 {unit.vit}</span>
        <span>🎯 {unit.portee}</span>
      </div>
      </Tip>
      {hints.length + abilities.length > 0 && (
        <ul className="sheet-hints">
          {[...abilities, ...hints].map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
      {risk && (
        <div className="sheet-risk">
          Risque au prochain jet (après le boss) : <RiskBadge risk={risk} />
          <RiskDetail risk={risk} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Synergies

export function SynergyTracker({
  title,
  statuses,
  units,
}: {
  title: string;
  statuses: SynergyStatus[];
  units: Unit[];
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="panel synergy-tracker">
      <h3>{title}</h3>
      {statuses.length === 0 && <p className="muted small">Aucune synergie</p>}
      {statuses.map((s) => {
        const trait = TRAITS[s.traitId];
        const next = s.thresholds[s.activeTier + 1];
        const members = [...new Map(units.filter((u) => u.traits.includes(s.traitId)).map((u) => [u.defId, u])).values()];
        // Palier vertical : capacité accordée à son niveau.
        const grantIndex = trait.tiers?.findIndex((t) => t.grant) ?? -1;
        const grant = grantIndex >= 0 ? { grant: trait.tiers![grantIndex].grant, index: grantIndex } : null;
        return (
          <div key={s.traitId} className={`syn ${s.activeTier >= 0 ? 'on' : 'off'}`}>
            <button className="syn-row" onClick={() => setOpen(open === s.traitId ? null : s.traitId)}>
              <span className={`syn-badge fam-${trait.family}`}>{s.count}</span>
              <Tip className="syn-name" content={<TraitInfo id={s.traitId} />}>
                {s.label}
              </Tip>
              {grant && (
                <Tip content={<AbilityInfo kind={grant.grant!} granted />}>
                  <span className={`syn-grant ${s.activeTier >= grant.index ? 'lit' : ''}`}>
                    {ABILITIES[grant.grant!].emoji}
                  </span>
                </Tip>
              )}
              <span className="syn-next">
                {s.thresholds.map((th, i) => (
                  <span key={th} className={i <= s.activeTier ? 'lit' : ''}>
                    {th}
                  </span>
                ))}
              </span>
            </button>
            {open === s.traitId && (
              <div className="syn-detail">
                {trait.tiers?.map((tier, i) => (
                  <div key={tier.count} className={i === s.activeTier ? 'lit' : 'muted'}>
                    ({tier.count}) {tier.desc}
                  </div>
                ))}
                {next && <div className="muted small">Encore {next - s.count} pour le palier suivant.</div>}
                <div className="syn-members">
                  {members.map((u) => (
                    <Tip key={u.defId} content={u.name}>
                      <Portrait id={u.defId} emoji={u.emoji} className="syn-portrait" />
                    </Tip>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Loyauté

export function CrewPanel({ run, renderSheet }: { run: RunState; renderSheet: (m: CrewMember) => ReactNode }) {
  return (
    <section className="panel">
      <h3 className="crew-head">
        Équipage
        <Tip
          content={
            run.flotte
              ? 'Sur le terrain / places de l’île · dans la flotte (illimitée)'
              : 'Sur le terrain / places de l’île (capitaine compris) · en réserve / places de réserve'
          }
        >
          <span className="crew-counts">
            ⚔️ {onField(run.crew).length}/{fieldSlots(run)} ·{' '}
            {run.flotte ? `⚓ ${inReserve(run.crew).length}` : `🪑 ${inReserve(run.crew).length}/${reserveSlots(run)}`}
          </span>
        </Tip>
      </h3>
      {captainRetired(run) && <RetiredCaptain run={run} />}
      <ul className="crew-list">
        {[...onField(run.crew), ...inReserve(run.crew)].map((m, i, all) => {
          const def = defOf(run, m.defId);
          const captain = m.defId === CAPTAIN_ID;
          const sig = def.signature;
          return (
            <Tip
              as="li"
              sheet
              content={renderSheet(m)}
              key={m.uid}
              className={[m.bench ? 'benched' : '', m.bench && !all[i - 1]?.bench ? 'first-benched' : ''].join(' ')}
            >
              <Portrait id={def.id} emoji={def.emoji} className="crew-portrait" />
              <span className="crew-name">
                {def.name}
                {captain && <span className="muted small"> capitaine</span>}
              </span>
              {sig ? (
                <Tip content={<AbilityInfo kind={sig} />}>
                  <span className="crew-sig">{ABILITIES[sig].emoji}</span>
                </Tip>
              ) : (
                <span className="crew-sig" />
              )}
              <span className="crew-risk">
                {rollsTreachery(run, m) ? (
                  <RiskBadge risk={computeRisk(run, m)} compact />
                ) : (
                  !captain && <span className="muted small">⚓</span>
                )}
              </span>
            </Tip>
          );
        })}
      </ul>
    </section>
  );
}

/** Mode Flotte : le capitaine reste en retrait et agit par son origine et son rêve. */
function RetiredCaptain({ run }: { run: RunState }) {
  const origin = originOf(run);
  const dream = CAPTAIN_DREAMS.find((d) => d.id === run.captain.dream);
  const name = run.captain.name.trim() || 'Capitaine';
  return (
    <Tip
      as="div"
      className="captain-line"
      content={
        <div className="tip-content">
          <div className="tip-title">
            <b>👒 {name}, capitaine en retrait</b>
          </div>
          <div>Il ne combat pas : ni place sur le terrain, ni mort, ni trahison.</div>
          <div className="tip-sep">
            <b>Origine : {origin.label}</b> — {origin.desc} +1 au compteur de synergie :
            <TraitInfo id={origin.trait} />
          </div>
          {dream && (
            <div className="tip-sep">
              <b>
                Rêve : {dream.emoji} {dream.label}
              </b>
              <DreamDetails id={dream.id} />
            </div>
          )}
          <div className="tip-sep">🌀 Rembobinage : une défaite se retente, personne n’y meurt.</div>
        </div>
      }
    >
      <span className="emoji">👒</span> <b>{name}</b>
      <span className="muted small">
        {' '}
        {origin.label}
        {dream && ` · ${dream.emoji} ${dream.label}`}
      </span>
    </Tip>
  );
}

// ---------------------------------------------------------------------------
// Barre du haut

export function TopBar({ run, onAbandon }: { run: RunState; onAbandon: () => void }) {
  const [summary, setSummary] = useState(false);
  const started = run.phase !== 'start-recruit';
  const islandDone = run.phase === 'jet' || run.phase === 'vaincu' || run.phase === 'recruit' || run.phase === 'won';
  return (
    <header className="topbar">
      <div className="route">
        {ISLANDS.map((island, i) => {
          const current = started && i === run.islandIndex;
          const done = started && (i < run.islandIndex || (current && islandDone));
          return (
            <Tip
              key={island.id}
              className={['node', current ? 'current' : '', done ? 'done' : ''].join(' ')}
              content={
                <div className="tip-content">
                  <div className="tip-title">
                    <b>
                      {island.emoji} {island.name}
                    </b>
                  </div>
                  <div>
                    {island.mobs.length} combat{island.mobs.length > 1 ? 's' : ''} de mobs, puis {island.bossName}.
                  </div>
                  {island.rule && <div>⚠️ {island.rule}</div>}
                </div>
              }
            >
              <span className="node-emoji">{island.emoji}</span>
              <span className="node-name">{island.name}</span>
              {current && !islandDone && (
                <span className="pips">
                  {island.mobs.map((_, f) => (
                    <span key={f} className={f < run.fightIndex ? 'pip done' : f === run.fightIndex ? 'pip now' : 'pip'} />
                  ))}
                  <span className={run.fightIndex >= island.mobs.length ? 'pip boss now' : 'pip boss'}>☠</span>
                </span>
              )}
            </Tip>
          );
        })}
      </div>
      <div className="topbar-stats">
        <Tip content="Score : +20 par mob, +100 par boss, −25 par défaite.">🏆 {run.score}</Tip>
        <Tip content="Défaites : chaque défaite coûte 25 points et fait baisser le moral.">💀 {run.defeats}</Tip>
        {run.moral > 0 && (
          <Tip
            className="risk-high"
            content={`Moral en berne (défaites) : +${run.moral} % de risque de départ pour chacun au prochain jet, après le boss. Remis à zéro ensuite.`}
          >
            😟 +{run.moral} %
          </Tip>
        )}
        <span className="boons">
          {run.boons.map((b, i) => {
            const def = BOON_BY_ID[b.id];
            return (
              <Tip
                key={i}
                content={
                  <div className="tip-content">
                    <div className="tip-title">
                      <b>{def.name}</b> <KindTag kind={def.kind} />
                    </div>
                    <div>{def.desc.replace('{trait}', b.trait ? traitLabel(b.trait) : '')}</div>
                  </div>
                }
              >
                {def.emoji}
              </Tip>
            );
          })}
        </span>
        <Tip content="Bilan de la run : dégâts, soins, K.O., départs.">
          <button className="small" onClick={() => setSummary(true)}>
            📊 Bilan
          </button>
        </Tip>
        <HelpButton />
        <MuteButton />
        {run.phase !== 'won' && run.phase !== 'abandoned' && <AbandonButton onAbandon={onAbandon} />}
      </div>
      {summary && (
        <div className="overlay" onClick={() => setSummary(false)}>
          <div className="modal wide" onClick={(e) => e.stopPropagation()}>
            <div className="choice-head">
              <h2>📊 Bilan de la run</h2>
              <button className="small" onClick={() => setSummary(false)}>
                Fermer
              </button>
            </div>
            <RunSummary run={run} />
          </div>
        </div>
      )}
    </header>
  );
}

/** Arrête la run (après confirmation) et affiche son bilan, avant d'en recommencer une. */
export function AbandonButton({ onAbandon }: { onAbandon: () => void }) {
  return (
    <Tip content="Arrête la run et affiche son bilan. Tu pourras ensuite en commencer une nouvelle.">
      <button
        className="small"
        onClick={() => {
          if (window.confirm('Abandonner cette run ? Tu verras son bilan, puis tu pourras recommencer.')) onAbandon();
        }}
      >
        🏳️ Abandonner
      </button>
    </Tip>
  );
}

function MuteButton() {
  const [muted, setMutedState] = useState(isMuted);
  return (
    <Tip content={muted ? 'Sons coupés. Cliquer pour les remettre.' : 'Sons du combat. Cliquer pour les couper.'}>
      <button
        className="small"
        onClick={() => {
          setMuted(!muted);
          setMutedState(!muted);
        }}
      >
        {muted ? '🔇' : '🔊'}
      </button>
    </Tip>
  );
}
