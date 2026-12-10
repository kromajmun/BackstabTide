import { useEffect, useMemo, useRef, useState } from 'react';
import { createBattle } from '../../battle/battle';
import { assignSlot, clearSlot, emptySlots, SLOT_KEYS, swapSlots, toggleSlot } from '../../battle/slots';
import { type Battle, type FighterPlacement } from '../../battle/types';
import { artFileUrl } from '../../data/characters';
import { ENCOUNTERS } from '../../data/encounters';
import { FIGHTERS, HERO_IDS, SAND_TEXT, SPELL_INFO } from '../../data/fighters';
import { key } from '../../engine/grid';
import type { Pos } from '../../engine/types';
import { Illustration } from '../common';
import { isMuted, setMuted } from '../sfx';
import { Tip } from '../Tip';
import { BattleBoard } from './BattleBoard';
import { FighterSheet } from './FighterSheet';
import { collectFx, playSounds, shake, type Fx } from './fx';
import { KeySlots } from './KeySlots';
import { useBattle } from './useBattle';
import { useSpellKeys } from './useSpellKeys';

/** Un perso choisi : son identifiant sert aussi d'uid (pas de doublon dans l'équipe). */
interface Member {
  id: string;
  pos: Pos;
}

/** Première case libre : mêlée devant, distance au fond, du centre vers les bords. */
function firstCell(id: string, team: Member[]): Pos {
  const taken = new Set(team.map((m) => key(m.pos)));
  const rows = FIGHTERS[id].portee === 1 ? [3, 4, 5] : [5, 4, 3];
  for (const row of rows)
    for (const col of [3, 2, 4, 1, 5, 0, 6]) if (!taken.has(key({ row, col }))) return { row, col };
  throw new Error('Plateau plein');
}

/** Prototype du combat en temps réel : on compose une équipe, on la place, on joue ses sorts. */
export function BattleBench() {
  const [encounterId, setEncounterId] = useState(ENCOUNTERS[0].id);
  const [team, setTeam] = useState<Member[]>([]);
  const [slots, setSlots] = useState(emptySlots);
  const [fight, setFight] = useState<Battle | null>(null);
  const [muted, setMutedState] = useState(isMuted);
  const boardRef = useRef<HTMLDivElement>(null);
  const fx = useRef<Fx[]>([]);

  const index = ENCOUNTERS.findIndex((e) => e.id === encounterId);
  const encounter = ENCOUNTERS[index];
  const autoOf = (id: string) => slots.find((s) => s.uid === id)?.auto ?? false;
  const build = () =>
    createBattle(
      team.map((m): FighterPlacement => ({ defId: m.id, uid: m.id, pos: m.pos, auto: autoOf(m.id) })),
      encounter.enemies,
      FIGHTERS,
    );
  // Avant le combat, le plateau montre la mise en place.
  const placement = useMemo(build, [team, encounter]); // eslint-disable-line react-hooks/exhaustive-deps
  const battle = fight ?? placement;
  const running = !!fight && !fight.winner;

  const send = useBattle(fight, (events) => {
    if (!fight) return;
    fx.current = collectFx(fx.current, fight);
    playSounds(events);
    shake(boardRef.current, fight);
  });
  const { held, cursor } = useSpellKeys(running, boardRef, (slot, at) => {
    const uid = slots[slot].uid;
    if (uid) send({ type: 'cast', uid, cursor: { ...at } });
  });
  const aimingUid = held === null ? null : slots[held].uid;

  const start = () => {
    fx.current = [];
    setFight(build());
  };
  // Espace ou Entrée : on lance (ou rejoue) sans quitter le plateau des yeux ni de la souris.
  const canStart = !running && team.length > 0;
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (!canStart) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.code !== 'Space' && e.code !== 'Enter') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      // Sinon la touche activerait aussi le dernier bouton cliqué.
      e.preventDefault();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      startRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canStart]);
  const stop = () => {
    fx.current = [];
    setFight(null);
  };
  const toggleMember = (id: string) => {
    if (team.some((m) => m.id === id)) {
      setTeam(team.filter((m) => m.id !== id));
      setSlots(clearSlot(slots, id));
    } else if (team.length < SLOT_KEYS.length) {
      setTeam([...team, { id, pos: firstCell(id, team) }]);
      setSlots(assignSlot(slots, id));
    }
  };
  const move = (id: string, pos: Pos) => {
    const from = team.find((m) => m.id === id)?.pos;
    if (!from) return;
    setTeam(team.map((m) => (m.id === id ? { ...m, pos } : key(m.pos) === key(pos) ? { ...m, pos: from } : m)));
  };
  const toggleAuto = (i: number) => {
    const next = toggleSlot(slots, i);
    setSlots(next);
    const uid = next[i].uid;
    if (running && uid) send({ type: 'auto', uid, auto: next[i].auto });
  };

  const enemyDefs = [...new Set(encounter.enemies.map((e) => e.defId))].map((id) => FIGHTERS[id]);
  return (
    <div className="bench">
      <nav className="bench-nav">
        <b>Prototype : combat en temps réel</b>
        <a href="#">← Retour au jeu</a>
        <button
          onClick={() => {
            setMuted(!muted);
            setMutedState(!muted);
          }}
        >
          {muted ? '🔇' : '🔊'}
        </button>
      </nav>
      <div className="bt-encounters">
        {ENCOUNTERS.map((e) => (
          <button
            key={e.id}
            className={e.id === encounterId ? 'primary' : ''}
            disabled={running}
            onClick={() => {
              stop();
              setEncounterId(e.id);
            }}
          >
            {e.name}
          </button>
        ))}
      </div>

      <div className="bt-main">
        <section className="bt-roster">
          <h3>
            Ton équipe {team.length}/{SLOT_KEYS.length}
          </h3>
          {HERO_IDS.map((id) => {
            const def = FIGHTERS[id];
            const spell = SPELL_INFO[def.spell!];
            const picked = team.some((m) => m.id === id);
            // Pas `disabled` : un bouton désactivé bloquerait la fiche au survol.
            const locked = !!fight || (!picked && team.length >= SLOT_KEYS.length);
            return (
              <Tip key={id} as="div" sheet content={<FighterSheet def={def} />}>
                <button
                  className={`bt-hero${picked ? ' picked' : ''}`}
                  aria-disabled={locked}
                  onClick={() => !locked && toggleMember(id)}
                >
                  <Illustration url={artFileUrl(def.art)} emoji={def.emoji} className="crew-portrait" />
                  <span>
                    <b>{def.name}</b> · {spell.emoji} {spell.name}
                    <span className="muted small">{spell.desc}</span>
                  </span>
                </button>
              </Tip>
            );
          })}
        </section>

        <div className="bt-center">
          <BattleBoard
            battle={battle}
            boardRef={boardRef}
            fx={fight ? fx.current : []}
            aiming={running && aimingUid ? { uid: aimingUid, cursor: cursor.current } : null}
            onMove={fight ? undefined : move}
          />
          <KeySlots
            slots={slots}
            battle={battle}
            held={held}
            onToggle={toggleAuto}
            onSwap={fight ? undefined : (a, b) => setSlots(swapSlots(slots, a, b))}
          />
          <div className="bt-actions">
            {!fight && (
              <button className="fight-btn" disabled={team.length === 0} onClick={start}>
                ⚔️ Combattre (Espace)
              </button>
            )}
            {running && <button onClick={stop}>🏳️ Arrêter</button>}
            {fight?.winner && (
              <>
                <button className="fight-btn" onClick={start}>
                  🔁 Rejouer (Espace)
                </button>
                <button onClick={stop}>Changer l’équipe ou le placement</button>
                {fight.winner === 'player' && ENCOUNTERS[index + 1] && (
                  <button
                    onClick={() => {
                      stop();
                      setEncounterId(ENCOUNTERS[index + 1].id);
                    }}
                  >
                    Combat suivant →
                  </button>
                )}
              </>
            )}
            <span className="muted small">{Math.floor(battle.time / 1000)} s</span>
          </div>
        </div>

        <aside className="bt-info">
          <section className="panel">
            <h3>{encounter.name}</h3>
            <p className="small">{encounter.hint}</p>
            {enemyDefs.map((def) => (
              <p key={def.id} className="small">
                <b>
                  {def.emoji} {def.name}
                </b>{' '}
                · ❤️ {def.pv}
                {def.sand && ` · ${SAND_TEXT}`}
                {def.spell && ` · ${SPELL_INFO[def.spell].name} : ${SPELL_INFO[def.spell].desc}`}
              </p>
            ))}
          </section>
          <section className="panel small">
            <h3>Commandes</h3>
            <p>
              <b>Espace</b> lance le combat : pose d’abord ta souris sur le plateau.
            </p>
            <p>Tes persos marchent et frappent seuls. À toi de jouer leurs sorts.</p>
            <p>
              <b>Maintiens une touche</b> pour voir la zone, <b>relâche</b> pour lancer là où est ta souris. Échap ou clic
              droit annule.
            </p>
            <p>
              <b>Clic sur une touche</b> : auto ou manuel, même en plein combat.
            </p>
            <p>
              <b>Avant le combat</b> : glisse un perso sur le plateau, ou une touche sur une autre pour les intervertir.
            </p>
            <p>
              <b>Survole un ennemi</b> : sa fiche, et en rouge les cases que son attaque de base atteint.
            </p>
            <p>💧 mouillé · 🔥 brûle · 💫 étourdi · 🛡️ bouclier · 🎯 vulnérable</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
