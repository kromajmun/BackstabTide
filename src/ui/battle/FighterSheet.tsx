import { BASIC_ATTACK } from '../../battle/battle';
import { SPELLS } from '../../battle/spells';
import { BOARD, type FighterDef } from '../../battle/types';
import { artFileUrl } from '../../data/characters';
import { ARCHETYPE_INFO, SAND_TEXT, seconds, SPELL_INFO } from '../../data/fighters';
import { Illustration } from '../common';

/** Fiche au survol d'un perso : ses chiffres et le détail de son sort. `enemyPv` : PV actuels, pour un ennemi. */
export function FighterSheet({ def, enemyPv }: { def: FighterDef; enemyPv?: number }) {
  const enemy = enemyPv !== undefined;
  const spell = def.spell ? { ...SPELLS[def.spell], ...SPELL_INFO[def.spell] } : null;
  const reach = (cells: number) =>
    cells >= BOARD.cols ? 'tout le plateau' : cells === 1 ? 'au contact' : `${cells} cases`;
  const range = spell && spell.aim !== 'soi' ? reach(spell.range) : null;
  return (
    <div className="sheet">
      <div className="sheet-head">
        <Illustration url={artFileUrl(def.art)} emoji={def.emoji} className="sheet-portrait" />
        <b>{def.name}</b>
        <span className="muted small">{def.portee === 1 ? 'Corps à corps' : `À distance (${def.portee} cases)`}</span>
      </div>
      <div className="sheet-stats">
        <span>❤️ {enemy ? `${enemyPv}/${def.pv}` : def.pv} PV</span>
        <span>⚔️ {def.atk} ATK</span>
        <span>🛡️ {def.def} DEF</span>
      </div>
      <div className="small">
        Attaque de base : {Math.round(def.atk * BASIC_ATTACK)} dégâts toutes les {seconds(def.attackMs)}, avant la DEF de
        la cible.
      </div>
      {def.sand && <div className="small">{SAND_TEXT}</div>}
      {!spell && <div className="muted small">Aucun sort.</div>}
      {spell && (
        <div className="bt-sheet-spell small">
          <b>
            {spell.emoji} {spell.name}
          </b>
          <div>
            <span className="bt-tag">{spell.type}</span>
            {range && <span className="bt-tag">Portée : {range}</span>}
            <span className="bt-tag">Recharge : {seconds(spell.cooldown)}</span>
            {enemy && <span className="bt-tag">Annoncé {seconds(spell.windup)} avant</span>}
          </div>
          <div>{spell.desc}</div>
          <div className="muted">
            {enemy ? 'Son IA' : '🤖 En auto'} : {ARCHETYPE_INFO[def.archetype]}
          </div>
        </div>
      )}
    </div>
  );
}
