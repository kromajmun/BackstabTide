import { useState } from 'react';
import { ABILITIES } from '../data/abilities';
import { DREAM_TUNING } from '../data/captain';
import { artUrl } from '../data/characters';
import { ISLANDS } from '../data/islands';
import { traitLabel, TRAITS } from '../data/traits';
import type { AbilityKind } from '../engine/abilities';
import type { CharacterDef } from '../engine/types';
import { RISK_TUNING, type Risk } from '../game/treachery';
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
  const betray = risk.betray;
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
  return <Illustration url={artUrl(id)} emoji={emoji} className={className} />;
}

export function Illustration({ url, emoji, className }: { url: string | null; emoji: string; className?: string }) {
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

/** Ce que change un rêve du capitaine, concrètement, avec les chiffres du jeu (infobulles). */
export function DreamDetails({ id }: { id: string }) {
  const T = RISK_TUNING;
  switch (id) {
    case 'nakama':
      return (
        <>
          <div>
            <b>Sans ce rêve</b>, chaque membre de la ⚓ flotte gagne +{T.sulkPerWin} d’intention de trahir à chaque
            victoire, mobs compris : il boude d’être laissé de côté. Il ne fait pas de jet tant qu’il est dans la flotte,
            mais cette rancœur compte dès qu’il revient sur le terrain.
          </div>
          <div className="tip-sep">
            <b>Avec Nakama</b>, la flotte ne boude plus : tu peux garder des remplaçants aussi longtemps que tu veux.
          </div>
          <div className="tip-sep">
            <b>Deuil</b> : à chaque mort, l’intention de trahir des survivants baisse de{' '}
            {T.mourning * DREAM_TUNING.nakamaMourning} au lieu de {T.mourning}. Ses ennemis jurés, eux, gagnent toujours +
            {T.rivalDeath}.
          </div>
          <div className="muted">Pour une grosse flotte et un équipage qui tourne.</div>
        </>
      );
    case 'plus-fort': {
      const pct = DREAM_TUNING.plusFortAtkPerBoss * 100;
      return (
        <>
          <div>
            Tout l’équipage gagne <b>+{pct} % ATK par boss vaincu</b>, cumulé sur la run. Le bonus s’affiche dans les
            effets avant chaque combat.
          </div>
          <div className="tip-sep">
            {ISLANDS.map((isl, i) => (
              <div key={isl.id}>
                {isl.emoji} {isl.name} : +{i * pct} %
              </div>
            ))}
          </div>
          <div className="muted">Rien au départ, fort en fin de route.</div>
        </>
      );
    }
    case 'liberte':
      return (
        <>
          <div>
            <b>Recrutement</b> : 4 persos proposés au lieu de 3, recrutement avant le boss de Shells Town compris. S’ajoute au Log Pose.
          </div>
          <div>
            <b>Boon</b> : 4 choix au lieu de 3 après les mobs.
          </div>
          <div>L’invitation après le boss ne change pas.</div>
          <div className="muted">Pour trouver plus vite la pièce qui manque à une synergie.</div>
        </>
      );
    case 'justice':
      return (
        <>
          <div>
            <b>Sans ce rêve</b>, un jet de loyauté très raté (échec critique : jet ≤ risque ÷ {T.criticalDivisor}) fait du
            perso un traître : il rejoint le boss de l’île suivante et tu dois l’affronter.
          </div>
          <div className="tip-sep">
            <b>Avec Justice</b>, il part simplement : 🗡️ risque de trahison à 0 % pour tout le monde. Les départs restent
            possibles.
          </div>
          <div className="muted">Pour recruter des méchants à forte traîtrise (Arlong, Kuro, Crocodile…) sans craindre de les affronter.</div>
        </>
      );
    default:
      return null;
  }
}
