import { useState, type ReactNode } from 'react';
import {
  CAPTAIN_DREAMS,
  CAPTAIN_FRUITS,
  CAPTAIN_ORIGINS,
  CAPTAIN_STYLES,
  type CaptainOption,
} from '../data/captain';
import { CHARACTERS } from '../data/characters';
import { buildCaptainDef, type CaptainChoices } from '../game/captain';
import { ABILITIES } from '../data/abilities';
import { AbilityChips, DreamDetails, Portrait, StatLine, TraitChips } from './common';
import { HelpButton, HelpModal, helpNeverSeen } from './Help';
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

const withTrait = (desc: ReactNode, trait: string | null) => (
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

type Mode = 'normal' | 'flotte';

const MODES: { id: Mode; emoji: string; label: string; desc: string }[] = [
  {
    id: 'normal',
    emoji: '⛵',
    label: 'Normal',
    desc: 'Ton capitaine combat avec l’équipage. Un allié K.O. se relève après le combat. Réserve limitée.',
  },
  {
    id: 'flotte',
    emoji: '⚓',
    label: 'Flotte (mort définitive)',
    desc: 'Ton capitaine reste en retrait et agit par son origine et son rêve. Un allié K.O. dans un combat gagné meurt pour de bon. 🌀 Pouvoir du capitaine : il rembobine une défaite, que tu retentes sans perdre personne. En échange de la mort définitive : une flotte sans limite, et après chaque boss tu peux inviter un de ses persos.',
  },
];

/** Choix du mode, avant toute chose : la création du capitaine en dépend. */
function ModeChoice({ onPick }: { onPick: (m: Mode) => void }) {
  return (
    <>
      <p className="muted intro">
        Roguelite auto-battler : recrute un équipage, traverse les îles d’East Blue et bats leurs boss. Les combats se
        jouent seuls, mais ton équipage peut te lâcher… ou te trahir.
      </p>
      <div className="mode-grid">
        {MODES.map((m) => (
          <button key={m.id} className="mode-card" onClick={() => onPick(m.id)}>
            <span className="emoji big">{m.emoji}</span>
            <b>{m.label}</b>
            <span className="muted">{m.desc}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Mode normal : le capitaine combat (style, origine, fruit). */
function NormalCreation({ onStart }: { onStart: (c: CaptainChoices) => void }) {
  // Aucun choix présélectionné : '' = pas encore choisi.
  const [c, setC] = useState<CaptainChoices>({ name: 'Capitaine', style: '', origin: '', fruit: '' });
  const set = (patch: Partial<CaptainChoices>) => setC((prev) => ({ ...prev, ...patch }));
  const complete = Boolean(c.style && c.origin && c.fruit);
  const def = complete ? buildCaptainDef(c) : null;

  return (
    <>
      <p className="muted intro">Survole chaque option pour le détail.</p>
      <label className="name-field">
        Nom <input value={c.name} maxLength={24} onChange={(e) => set({ name: e.target.value })} />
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
    </>
  );
}

const DREAM_OPTIONS = CAPTAIN_DREAMS.map((d) => ({ ...d, label: `${d.emoji} ${d.label}`, desc: d.effect }));

/** Mode Flotte : nom → origine → rêve → starter. Le capitaine reste en retrait. */
function FleetCreation({ onStart }: { onStart: (c: CaptainChoices) => void }) {
  const [name, setName] = useState('Capitaine');
  const [origin, setOrigin] = useState('');
  const [dream, setDream] = useState('');
  const [starter, setStarter] = useState('');
  const starters = CAPTAIN_ORIGINS.find((o) => o.id === origin)?.starters ?? [];
  const complete = Boolean(origin && dream && starter);

  return (
    <>
      <p className="muted intro">
        Ton capitaine ne combat pas : il n’occupe aucune place sur le terrain et ne peut ni mourir ni trahir. Il agit
        sur l’équipage par son origine et son rêve. 🌀 Son pouvoir : rembobiner une défaite (personne n’y meurt).
        Survole chaque option pour le détail.
      </p>
      <label className="name-field">
        Nom <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="option-grid">
        <OptionGroup
          title="Origine"
          help="D’où tu viens : +1 au compteur de synergie de ton trait de faction, change qui te fait confiance, et décide de tes 3 starters."
          options={CAPTAIN_ORIGINS}
          value={origin}
          onChange={(id) => {
            setOrigin(id);
            setStarter('');
          }}
          tip={(o) => withTrait(<>{o.desc} Ce trait compte un perso de plus pour les synergies.</>, o.trait)}
        />
        <OptionGroup
          title="Rêve"
          help="Ce que poursuit ton capitaine : chaque rêve améliore un seul système de ton équipage."
          options={DREAM_OPTIONS}
          value={dream}
          onChange={setDream}
          tip={(o) => (
            <div className="tip-content">
              <div className="tip-title">
                <b>{o.label}</b> <span className="muted">{CAPTAIN_DREAMS.find((d) => d.id === o.id)?.desc}</span>
              </div>
              <DreamDetails id={o.id} />
            </div>
          )}
        />
        <fieldset className="option-group">
          <legend>
            <Tip content="Ton premier membre d’équipage, parmi 3 persos de ton origine. Il arrive seul à Shells Town : tu recrutes un compagnon juste avant le boss.">
              Starter <span className="help">?</span>
            </Tip>
          </legend>
          {starters.length === 0 && <span className="muted">Choisis une origine pour voir ses starters.</span>}
          {starters.map((id) => {
            const def = CHARACTERS[id];
            return (
              <label key={id} className={`option starter-option ${starter === id ? 'selected' : ''}`}>
                <input type="radio" checked={starter === id} onChange={() => setStarter(id)} />
                <span className="starter-head">
                  <Portrait id={id} emoji={def.emoji} className="crew-portrait" />
                  <b>{def.name}</b>
                </span>
                <span className="starter-body">
                  <TraitChips traits={def.traits} />
                  {def.signature && <AbilityChips abilities={[def.signature]} signature={def.signature} />}
                  <StatLine def={def} />
                </span>
              </label>
            );
          })}
        </fieldset>
      </div>
      {!complete && <p className="muted">Choisis une origine, un rêve et un starter pour prendre la mer.</p>}
      <button
        className="primary big-btn"
        disabled={!complete}
        onClick={() => complete && onStart({ name, style: '', origin, fruit: '', dream, starter })}
      >
        ⚓ Prendre la mer
      </button>
    </>
  );
}

export function CaptainCreation({ onStart }: { onStart: (c: CaptainChoices, flotte: boolean) => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  // Première visite : l'aide s'ouvre d'elle-même.
  const [help, setHelp] = useState(helpNeverSeen);
  const current = MODES.find((m) => m.id === mode);

  return (
    <div className="screen">
      <nav className="bench-nav">
        <h2>Backstab Tide — {current ? 'crée ton capitaine' : 'choisis ton mode'}</h2>
        <HelpButton label="❓ Comment jouer" />
      </nav>
      {current ? (
        <>
          <button className="small back-btn" onClick={() => setMode(null)}>
            ← Mode {current.emoji} {current.label} · changer
          </button>
          {current.id === 'normal' ? (
            <NormalCreation onStart={(c) => onStart(c, false)} />
          ) : (
            <FleetCreation onStart={(c) => onStart(c, true)} />
          )}
        </>
      ) : (
        <ModeChoice onPick={setMode} />
      )}
      <footer className="dev-footer">
        <a href="#banc">Banc de test du combat (outil de mise au point)</a>
      </footer>
      {help && <HelpModal onClose={() => setHelp(false)} />}
    </div>
  );
}
