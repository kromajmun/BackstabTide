import { useState } from 'react';
import { ABILITIES } from '../data/abilities';
import { artUrl } from '../data/characters';
import { traitLabel, TRAITS } from '../data/traits';
import type { AbilityKind } from '../engine/abilities';
import type { CharacterDef } from '../engine/types';
import { betrayChance, type Risk } from '../game/treachery';
import { Tip, TraitInfo } from './Tip';

export function TraitChips({ traits }: { traits: string[] }) {
  return (
    <span className="chips">
      {traits.map((t) => (
        <Tip key={t} content={<TraitInfo id={t} />}>
          <span className={`chip fam-${TRAITS[t]?.family ?? 'style'}`}>{traitLabel(t)}</span>
        </Tip>
      ))}
    </span>
  );
}

export function StatLine({ def }: { def: CharacterDef }) {
  const s = def.stats;
  return (
    <Tip content={<StatLegend />}>
      <span className="stats">
        ❤️ {s.pv} · ⚔️ {s.atk} · 🛡️ {s.def} · 💨 {s.vit} · 🎯 {s.portee}
      </span>
    </Tip>
  );
}

export function StatLegend() {
  return (
    <div className="tip-content">
      <div>❤️ PV : points de vie</div>
      <div>⚔️ ATK : dégâts infligés</div>
      <div>🛡️ DEF : réduit les dégâts subis</div>
      <div>💨 VIT : ordre d’action dans le tour</div>
      <div>🎯 Portée : distance d’attaque en cases (1 = corps à corps)</div>
    </div>
  );
}

export const riskClass = (total: number): string =>
  total >= 30 ? 'risk-high' : total >= 10 ? 'risk-mid' : 'risk-low';

/** compact : sans espaces, pour les listes étroites (le détail reste au survol). */
export function RiskBadge({ risk, compact = false }: { risk: Risk; compact?: boolean }) {
  const betray = betrayChance(risk.total);
  return (
    <Tip
      content={
        <div className="tip-content">
          <div className="tip-title">
            <b>🚪 Risque de départ : {risk.total} %</b>
          </div>
          <RiskDetail risk={risk} />
          <div>
            <b>🗡️ Risque de trahison : {betray} %</b>
          </div>
          <div className="muted">
            Jet après la victoire contre le boss de l’île. S’il échoue, le perso quitte l’équipage. Sur un échec
            critique (inclus dans le risque de départ), il te trahit : il rejoint le boss de l’île suivante et tu
            devras l’affronter.
          </div>
        </div>
      }
    >
      <span className={`risk ${riskClass(risk.total)}${compact ? ' compact' : ''}`}>
        {compact ? `🚪${risk.total}% 🗡️${betray}%` : `🚪 ${risk.total} % · 🗡️ ${betray} %`}
      </span>
    </Tip>
  );
}

export function RiskDetail({ risk }: { risk: Risk }) {
  return (
    <ul className="risk-detail">
      {risk.lines.map((l, i) => (
        <li key={i}>
          {l.label} <b>{l.value > 0 ? `+${l.value}` : l.value}</b>
        </li>
      ))}
    </ul>
  );
}

export function RareTag() {
  return (
    <Tip content="Perso rare : proposé moins souvent en recrue aléatoire.">
      <span className="rare">rare</span>
    </Tip>
  );
}

export function KindTag({ kind }: { kind: 'permanent' | 'temporaire' }) {
  return (
    <Tip
      content={
        kind === 'permanent'
          ? 'Permanent : l’effet dure jusqu’à la fin de la run.'
          : 'Temporaire : l’effet ne vaut que pour le moment indiqué, puis disparaît.'
      }
    >
      <span className={`kind ${kind}`}>{kind}</span>
    </Tip>
  );
}

export function AbilityInfo({ kind, granted }: { kind: AbilityKind; granted?: boolean }) {
  const a = ABILITIES[kind];
  return (
    <div className="tip-content">
      <div className="tip-title">
        <b>
          {a.emoji} {a.label}
        </b>{' '}
        <span className="muted">· {granted ? 'accordée par une synergie' : 'capacité signature'}</span>
      </div>
      <div>{a.desc}</div>
    </div>
  );
}

export function AbilityChip({ kind, granted }: { kind: AbilityKind; granted?: boolean }) {
  const a = ABILITIES[kind];
  return (
    <Tip content={<AbilityInfo kind={kind} granted={granted} />}>
      <span className={`chip ability${granted ? ' granted' : ''}`}>
        {a.emoji} {a.label}
      </span>
    </Tip>
  );
}

/** Capacités d'un perso : la signature d'abord, puis celles accordées. */
export function AbilityChips({ abilities, signature }: { abilities: AbilityKind[]; signature?: AbilityKind }) {
  if (abilities.length === 0) return null;
  return (
    <span className="chips">
      {abilities.map((k) => (
        <AbilityChip key={k} kind={k} granted={k !== signature} />
      ))}
    </span>
  );
}

export function GrandLineTag() {
  return (
    <Tip content="Venu de Grand Line : recrue rare de passage, plus forte que la moyenne d’East Blue.">
      <span className="rare gl">Grand Line</span>
    </Tip>
  );
}

/** Illustration d'un perso, avec repli sur son emoji si l'image manque. */
export function Portrait({ id, emoji, className }: { id: string; emoji: string; className?: string }) {
  const url = artUrl(id);
  const [failed, setFailed] = useState(false);
  return (
    <span className={['portrait', className ?? ''].join(' ')}>
      {url && !failed ? (
        <img src={url} alt="" loading="lazy" draggable={false} onError={() => setFailed(true)} />
      ) : (
        <span className="portrait-emoji">{emoji}</span>
      )}
    </span>
  );
}
