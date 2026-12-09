import { useState, type ReactNode } from 'react';
import {
  CAPTAIN_FRUITS,
  CAPTAIN_ORIGINS,
  CAPTAIN_STYLES,
  type CaptainOption,
} from '../data/captain';
import { buildCaptainDef, type CaptainChoices } from '../game/captain';
import { ABILITIES } from '../data/abilities';
import { AbilityChips, StatLine, TraitChips } from './common';
import { Tip, TraitInfo } from './Tip';

function OptionGroup<T extends CaptainOption>({
  title,
  help,
  options,
  value,
  onChange,
  tip,
}: {
  title: string;
  help: string;
  options: T[];
  value: string;
  onChange: (id: string) => void;
  tip: (o: T) => ReactNode;
}) {
  return (
    <fieldset className="option-group">
      <legend>
        <Tip content={help}>
          {title} <span className="help">?</span>
        </Tip>
      </legend>
      {options.map((o) => (
        <Tip key={o.id} content={tip(o)} className="option-tip">
          <label className={`option ${value === o.id ? 'selected' : ''}`}>
            <input type="radio" checked={value === o.id} onChange={() => onChange(o.id)} />
            <b>{o.label}</b>
            <span className="muted">{o.desc}</span>
          </label>
        </Tip>
      ))}
    </fieldset>
  );
}

const withTrait = (desc: string, trait: string | null) => (
  <div className="tip-content">
    <div>{desc}</div>
    {trait && (
      <div className="tip-sep">
        Donne le trait :
        <TraitInfo id={trait} />
      </div>
    )}
  </div>
);

export function CaptainCreation({ onStart }: { onStart: (c: CaptainChoices) => void }) {
  // Aucun choix présélectionné : '' = pas encore choisi.
  const [c, setC] = useState<CaptainChoices>({ name: 'Capitaine', style: '', origin: '', fruit: '' });
  const set = (patch: Partial<CaptainChoices>) => setC((prev) => ({ ...prev, ...patch }));
  const complete = Boolean(c.style && c.origin && c.fruit);
  const def = complete ? buildCaptainDef(c) : null;

  return (
    <div className="screen">
      <nav className="bench-nav">
        <h2>Backstab Tide — crée ton capitaine</h2>
        <a href="#banc">Banc de test du combat</a>
      </nav>
      <label className="name-field">
        Nom{' '}
        <input value={c.name} maxLength={24} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <div className="option-grid">
        <OptionGroup
          title="Style"
          help="Ta façon de te battre : fixe tes stats de départ et ton trait de style."
          options={CAPTAIN_STYLES}
          value={c.style}
          onChange={(style) => set({ style })}
          tip={(o) => (
            <div className="tip-content">
              <div>
                ❤️ {o.stats.pv} · ⚔️ {o.stats.atk} · 🛡️ {o.stats.def} · 💨 {o.stats.vit} · 🎯 {o.stats.portee}
              </div>
              {withTrait(o.desc, o.trait)}
              <div className="tip-sep">
                Signature : {ABILITIES[o.signature].emoji} <b>{ABILITIES[o.signature].label}</b> — {ABILITIES[o.signature].desc}
              </div>
            </div>
          )}
        />
        <OptionGroup
          title="Origine"
          help="D’où tu viens : te donne un trait de faction et change qui te fait confiance."
          options={CAPTAIN_ORIGINS}
          value={c.origin}
          onChange={(origin) => set({ origin })}
          tip={(o) => withTrait(o.desc, o.trait)}
        />
        <OptionGroup
          title="Fruit du démon"
          help="Un pouvoir avec un compromis : chaque fruit a une force et des faiblesses (granite marin, eau)."
          options={CAPTAIN_FRUITS}
          value={c.fruit}
          onChange={(fruit) => set({ fruit })}
          tip={(o) => withTrait(o.desc, o.trait)}
        />
      </div>
      {def ? (
        <div className="card preview">
          <div className="card-head">
            <span className="emoji big">{def.emoji}</span>
            <b>{def.name}</b>
          </div>
          <TraitChips traits={def.traits} />
          {def.signature && <AbilityChips abilities={[def.signature]} signature={def.signature} />}
          <StatLine def={def} />
          <p className="muted">Le capitaine ne trahit jamais et compte dans les synergies.</p>
        </div>
      ) : (
        <p className="muted">Choisis un style, une origine et un fruit pour prendre la mer.</p>
      )}
      <button className="primary big-btn" disabled={!complete} onClick={() => complete && onStart(c)}>
        ⛵ Prendre la mer
      </button>
    </div>
  );
}
