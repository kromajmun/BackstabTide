import { useEffect, useState, type CSSProperties, type DragEvent, type RefObject } from 'react';
import { resolveAim } from '../../battle/aim';
import { byUid, isDrySand, shownPos } from '../../battle/effects';
import { SPELLS } from '../../battle/spells';
import { BOARD, type Battle, type Cursor, type Fighter } from '../../battle/types';
import { SPELL_INFO } from '../../data/fighters';
import { artFileUrl } from '../../data/characters';
import { distance, key } from '../../engine/grid';
import type { Pos } from '../../engine/types';
import { Illustration } from '../common';
import { FloatingBox } from '../Tip';
import { FighterSheet } from './FighterSheet';
import type { Fx } from './fx';

const FIGHTER_DRAG = 'text/x-fighter';

interface Props {
  battle: Battle;
  boardRef: RefObject<HTMLDivElement>;
  fx: Fx[];
  /** Sort en cours de visée. */
  aiming: { uid: string; cursor: Cursor } | null;
  /** Placement avant le combat. */
  onMove?: (uid: string, pos: Pos) => void;
}

const place = (p: Pos): CSSProperties => ({
  left: `${(p.col * 100) / BOARD.cols}%`,
  top: `${(p.row * 100) / BOARD.rows}%`,
});

/** Ce que montre une touche maintenue : portée, puis cases ou cible touchées. */
function previewOf(b: Battle, aiming: Props['aiming']) {
  const caster = aiming && byUid(b, aiming.uid);
  if (!caster?.def.spell) return null;
  const spell = SPELLS[caster.def.spell];
  const result = resolveAim(b, caster, spell, aiming!.cursor);
  return {
    caster,
    range: spell.aim === 'soi' || spell.aim === 'direction' ? 0 : spell.range,
    hits: new Set(result.ok ? spell.area(b, caster, result.aim).map(key) : []),
    targetUid: result.ok && result.aim.kind === 'unit' ? result.aim.uid : null,
  };
}

export function BattleBoard({ battle, boardRef, fx, aiming, onMove }: Props) {
  const [dragOver, setDragOver] = useState<string | null>(null);
  const living = battle.fighters.filter((f) => f.pv > 0);
  const preview = previewOf(battle, aiming);
  const [hoverUid, setHoverUid] = useState<string | null>(null);
  useEffect(() => setHoverUid(null), [battle]);
  // Ennemi survolé : fiche et portée, masquées pendant une visée pour ne pas brouiller l'aperçu du sort.
  const hovered = preview ? null : living.find((f) => f.uid === hoverUid) ?? null;
  const boardRect = hovered ? boardRef.current?.getBoundingClientRect() : null;

  // Cases menacées par l'ennemi, avec l'annonce la plus avancée.
  const danger = new Map<string, number>();
  for (const f of living) {
    if (!f.cast || f.side !== 'enemy') continue;
    const progress = 1 - f.cast.left / f.cast.total;
    for (const p of f.cast.cells) danger.set(key(p), Math.max(danger.get(key(p)) ?? 0, progress));
  }

  const dropProps = (pos: Pos) =>
    onMove && pos.row >= BOARD.rows / 2
      ? {
          onDragOver: (e: DragEvent) => {
            if (!e.dataTransfer.types.includes(FIGHTER_DRAG)) return;
            e.preventDefault();
            setDragOver(key(pos));
          },
          onDragLeave: () => setDragOver(null),
          onDrop: (e: DragEvent) => {
            setDragOver(null);
            const uid = e.dataTransfer.getData(FIGHTER_DRAG);
            if (!uid) return;
            e.preventDefault();
            onMove(uid, pos);
          },
        }
      : {};

  const cells = [];
  for (let row = 0; row < BOARD.rows; row++) {
    for (let col = 0; col < BOARD.cols; col++) {
      const pos = { row, col };
      const k = key(pos);
      const threat = danger.get(k);
      cells.push(
        <div
          key={k}
          className={[
            'a-cell',
            row >= BOARD.rows / 2 ? 'mine' : 'theirs',
            dragOver === k ? 'drag-over' : '',
            preview && preview.range > 0 && distance(preview.caster.pos, pos) <= preview.range ? 'bt-range' : '',
            hovered && distance(hovered.pos, pos) <= hovered.def.portee ? 'bt-enemy-range' : '',
            preview?.hits.has(k) ? 'bt-hit' : '',
            threat !== undefined ? 'bt-danger' : '',
          ].join(' ')}
          {...dropProps(pos)}
        >
          {threat !== undefined && <span className="bt-fill" style={{ transform: `scale(${threat})` }} />}
        </div>,
      );
    }
  }

  return (
    <div className="arena bt-arena">
      <div className="bt-board" ref={boardRef}>
        <div className="a-grid">{cells}</div>
        <div className="a-layer">
          {fx.map((f) =>
            f.kind === 'flash'
              ? f.cells.map((p) => <div key={`${f.key}-${key(p)}`} className={`bt-flash ${f.side}`} style={place(p)} />)
              : null,
          )}
          {living.map((f) => (
            <Token
              key={f.uid}
              fighter={f}
              targeted={preview?.targetUid === f.uid}
              casting={preview?.caster.uid === f.uid}
              draggable={!!onMove && f.side === 'player'}
              dropProps={dropProps(f.pos)}
              onHover={f.side === 'enemy' ? (on) => setHoverUid(on ? f.uid : null) : undefined}
            />
          ))}
          <Lines battle={battle} living={living} fx={fx} />
          {fx.map((f) =>
            f.kind === 'text' ? (
              <div key={f.key} className={`a-fx bt-fx ${f.tone}`} style={place(f.pos)}>
                <span>{f.text}</span>
              </div>
            ) : null,
          )}
        </div>
      </div>
      {/* Ancrée au bord du plateau, jamais dessus : il doit rester lisible en plein combat. */}
      {hovered && boardRect && (
        <FloatingBox rect={boardRect} className="tooltip" side>
          <FighterSheet def={hovered.def} enemyPv={hovered.pv} />
        </FloatingBox>
      )}
      {battle.winner && (
        <div className={`arena-banner ${battle.winner === 'player' ? 'win' : 'lose'}`}>
          <span>{battle.winner === 'player' ? '🏴‍☠️ Victoire' : '💀 Défaite'}</span>
        </div>
      )}
    </div>
  );
}

function Token({
  fighter: f,
  targeted,
  casting,
  draggable,
  dropProps,
  onHover,
}: {
  fighter: Fighter;
  targeted: boolean;
  casting: boolean;
  draggable: boolean;
  dropProps: object;
  onHover?: (on: boolean) => void;
}) {
  return (
    <div
      data-uid={f.uid}
      className={['a-unit', f.side, targeted ? 'bt-targeted' : '', casting ? 'selected' : '', draggable ? 'draggable' : ''].join(' ')}
      style={place(shownPos(f))}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData(FIGHTER_DRAG, f.uid);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      {...dropProps}
    >
      <div className={`a-unit-inner${f.stun > 0 ? ' bt-stunned' : ''}${f.shield ? ' bt-shielded' : ''}${f.exposed > 0 ? ' bt-exposed' : ''}`}>
        <div className="a-hp">
          <span style={{ width: `${(f.pv / f.def.pv) * 100}%` }} />
        </div>
        <div className="bt-castbar">
          {f.cast && <span style={{ width: `${(1 - f.cast.left / f.cast.total) * 100}%` }} />}
        </div>
        <Illustration url={artFileUrl(f.def.art)} emoji={f.def.emoji} className="a-portrait" />
        <span className="a-name">{f.def.name}</span>
        <span className="a-status">
          {isDrySand(f) && '🏜️'}
          {f.exposed > 0 && '🎯'}
          {f.wet > 0 && '💧'}
          {f.burn && '🔥'}
          {f.stun > 0 && '💫'}
          {f.shield && '🛡️'}
        </span>
        {f.cast && <span className="bt-cast-icon">{SPELL_INFO[f.cast.spell].emoji}</span>}
      </div>
    </div>
  );
}

/** Tirs, et sorts annoncés qui suivent une cible. */
function Lines({ battle, living, fx }: { battle: Battle; living: Fighter[]; fx: Fx[] }) {
  const line = (k: string | number, from: Pos, to: Pos, className: string) => (
    <line key={k} className={className} x1={from.col + 0.5} y1={from.row + 0.5} x2={to.col + 0.5} y2={to.row + 0.5} vectorEffect="non-scaling-stroke" />
  );
  return (
    <svg className="bt-lines" viewBox={`0 0 ${BOARD.cols} ${BOARD.rows}`} preserveAspectRatio="none">
      {living.map((f) => {
        const target = f.cast?.aim.kind === 'unit' ? byUid(battle, f.cast.aim.uid) : null;
        return target && target !== f ? line(f.uid, shownPos(f), shownPos(target), `aim ${f.side === target.side ? 'ally' : 'foe'}`) : null;
      })}
      {fx.map((f) => (f.kind === 'line' ? line(f.key, f.from, f.to, `shot ${f.side}`) : null))}
    </svg>
  );
}
