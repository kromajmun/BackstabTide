import { useState } from 'react';
import { SPELLS } from '../../battle/spells';
import { SLOT_KEYS, type Slot } from '../../battle/slots';
import type { Battle } from '../../battle/types';
import { artFileUrl } from '../../data/characters';
import { FIGHTERS, SPELL_INFO } from '../../data/fighters';
import { Illustration } from '../common';
import { Tip } from '../Tip';

const SLOT_DRAG = 'text/x-slot';

/** Les slots de touches : clic = auto ou manuel, glisser = intervertir (avant le combat). */
export function KeySlots({
  slots,
  battle,
  held,
  onToggle,
  onSwap,
}: {
  slots: Slot[];
  battle: Battle;
  held: number | null;
  onToggle: (index: number) => void;
  onSwap?: (from: number, to: number) => void;
}) {
  const [over, setOver] = useState<number | null>(null);
  return (
    <div className="bt-slots">
      {slots.map((slot, i) => {
        const def = slot.uid ? FIGHTERS[slot.uid] : null;
        const fighter = battle.fighters.find((f) => f.uid === slot.uid);
        const spell = def?.spell ? { ...SPELL_INFO[def.spell], cooldown: SPELLS[def.spell].cooldown } : null;
        const left = fighter?.cooldown ?? 0;
        const down = !!fighter && fighter.pv === 0;
        return (
          <Tip
            key={SLOT_KEYS[i].code}
            className="bt-slot-wrap"
            content={
              <>
                {spell && (
                  <div>
                    <b>
                      {spell.emoji} {spell.name}
                    </b>{' '}
                    ({spell.cooldown / 1000} s) : {spell.desc}
                  </div>
                )}
                <div>Clic : {slot.auto ? 'repasser en manuel' : 'passer en auto'}. Le mode reste sur cette touche.</div>
              </>
            }
          >
            <button
              className={[
                'bt-slot',
                slot.auto ? 'auto' : '',
                down ? 'down' : '',
                held === i ? 'held' : '',
                over === i ? 'over' : '',
                spell && left === 0 && !down ? 'ready' : '',
              ].join(' ')}
              draggable={!!onSwap && !!slot.uid}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggle(i);
              }}
              onDragStart={(e) => {
                e.dataTransfer.setData(SLOT_DRAG, String(i));
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                if (!onSwap || !e.dataTransfer.types.includes(SLOT_DRAG)) return;
                e.preventDefault();
                setOver(i);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                setOver(null);
                const from = e.dataTransfer.getData(SLOT_DRAG);
                if (!onSwap || from === '') return;
                e.preventDefault();
                onSwap(Number(from), i);
              }}
            >
              <kbd>{SLOT_KEYS[i].label}</kbd>
              <span className="bt-slot-art">
                {def ? <Illustration key={def.id} url={artFileUrl(def.art)} emoji={def.emoji} className="bt-slot-portrait" /> : '—'}
                {spell && left > 0 && !down && (
                  <span className="bt-cooldown" style={{ height: `${(left / spell.cooldown) * 100}%` }} />
                )}
                {spell && left > 0 && !down && <b className="bt-cooldown-text">{Math.ceil(left / 1000)}</b>}
              </span>
              <span className="bt-slot-name">{down ? 'K.O.' : spell ? spell.name : 'Libre'}</span>
              <span className="bt-slot-mode">{slot.auto ? '🤖 Auto' : '✋ Manuel'}</span>
            </button>
          </Tip>
        );
      })}
    </div>
  );
}
