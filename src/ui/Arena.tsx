import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
} from 'react';
import type { IslandTheme } from '../data/islands';
import { ABILITIES } from '../data/abilities';
import { COLS, distance, key, ROWS } from '../engine/grid';
import type { Pos, Unit } from '../engine/types';
import { isTraitorUid } from '../game/fight';
import { Portrait } from './common';
import { FloatingBox } from './Tip';
import type { Fx, Impact, Strike } from './replay';

const DEFAULT_THEME: IslandTheme = { sky: '#8fb8de', ground: '#5a7f5a' };
/** Type du glisser-déposer des persos (plateau et réserve). */
export const DRAG_TYPE = 'text/x-idlepiece-uid';

/** Perso en cours de glisser-déposer (plateau ou réserve) : le navigateur ne le donne qu'au dépôt. */
let draggingUid: string | null = null;
export const setDragging = (uid: string | null) => {
  draggingUid = uid;
};
export const getDragging = () => draggingUid;

interface Props {
  units: Unit[];
  theme?: IslandTheme;
  /** Placement autorisé (glisser-déposer ou clic puis clic). */
  editable?: boolean;
  onMove?: (uid: string, pos: Pos) => void;
  actorUid?: string | null;
  targetUid?: string | null;
  fx?: Fx[];
  /** Temps fort de l'étape : secousse proportionnelle. */
  impact?: Impact | null;
  /** Trait de l'attaquant vers sa cible. */
  strike?: Strike | null;
  /** Persos mis en valeur (survol du journal). */
  highlight?: string[];
  /** Résultat affiché en grand au centre. */
  banner?: { text: string; kind: 'win' | 'lose'; sub?: string } | null;
  /** Contenu de la fiche affichée au survol d'un perso. */
  renderTooltip?: (u: Unit) => ReactNode;
  /** Sélection partagée (clic puis clic, avec la réserve) ; sinon gérée ici. */
  selected?: string | null;
  onSelect?: (uid: string | null) => void;
  /** Perso survolé (souris, ou un perso glissé au-dessus), null en sortant. */
  onUnitHover?: (uid: string | null) => void;
}

const cellStyle = (p: Pos): CSSProperties => ({
  left: `${(p.col * 100) / COLS}%`,
  top: `${(p.row * 100) / ROWS}%`,
});

/** Plateau en perspective : cases en fond, persos et effets par-dessus. */
export function Arena({
  units,
  theme = DEFAULT_THEME,
  editable = false,
  onMove,
  actorUid,
  targetUid,
  fx = [],
  impact = null,
  strike = null,
  highlight = [],
  banner = null,
  renderTooltip,
  selected: selectedProp,
  onSelect,
  onUnitHover,
}: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const unitRefs = useRef(new Map<string, HTMLDivElement>());
  useImpactShake(impact, boardRef, unitRefs);
  const [ownSelected, setOwnSelected] = useState<string | null>(null);
  const selected = onSelect ? selectedProp ?? null : ownSelected;
  const setSelected = onSelect ?? setOwnSelected;
  const [hover, setHover] = useState<{ unit: Unit; rect: DOMRect } | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const alive = units.filter((u) => u.pv > 0);
  const canEdit = editable && !!onMove;
  // Perso dont on montre la portée et les auras : survolé, sinon sélectionné.
  const focusUid = hover?.unit.uid ?? selected;
  const focus = focusUid ? alive.find((u) => u.uid === focusUid) ?? null : null;
  const hasAura = !!focus && (focus.abilities.includes('galvanise') || focus.abilities.includes('rempart'));

  const moveTo = (uid: string, pos: Pos) => {
    onMove?.(uid, pos);
    setSelected(null);
  };

  const dropProps = (pos: Pos) =>
    canEdit && pos.row >= ROWS / 2
      ? {
          onDragOver: (e: DragEvent) => {
            if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
            e.preventDefault();
            setDragOver(key(pos));
          },
          onDragLeave: () => setDragOver(null),
          onDrop: (e: DragEvent) => {
            e.preventDefault();
            setDragOver(null);
            const uid = e.dataTransfer.getData(DRAG_TYPE);
            if (uid) moveTo(uid, pos);
          },
        }
      : {};

  /** Dépôt sur un perso : comme sur sa case, en signalant aussi le survol. */
  const unitDropProps = (u: Unit) => {
    const base: Partial<{ onDragOver: (e: DragEvent) => void; onDragLeave: () => void; onDrop: (e: DragEvent) => void }> =
      dropProps(u.pos);
    if (!base.onDragOver) return base;
    return {
      onDragOver: (e: DragEvent) => {
        base.onDragOver?.(e);
        onUnitHover?.(u.uid);
      },
      onDragLeave: () => {
        base.onDragLeave?.();
        onUnitHover?.(null);
      },
      onDrop: (e: DragEvent) => {
        onUnitHover?.(null);
        base.onDrop?.(e);
      },
    };
  };

  const cells = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const pos = { row, col };
      const player = row >= ROWS / 2;
      const d = focus ? distance(focus.pos, pos) : -1;
      cells.push(
        <div
          key={key(pos)}
          className={[
            'a-cell',
            player ? 'mine' : 'theirs',
            canEdit && player ? 'droppable' : '',
            dragOver === key(pos) ? 'drag-over' : '',
            focus && d > 0 && d <= focus.portee ? `in-range ${focus.side}` : '',
            hasAura && d === 1 ? 'in-aura' : '',
          ].join(' ')}
          onClick={() => {
            if (canEdit && player && selected) moveTo(selected, pos);
          }}
          {...dropProps(pos)}
        />,
      );
    }
  }

  return (
    <div
      className="arena"
      style={{ '--sky': theme.sky, '--ground': theme.ground } as CSSProperties}
    >
      <div className="arena-board" ref={boardRef}>
        <div className="a-grid">{cells}</div>
        <div className="a-layer">
          {alive.map((u) => {
            const draggable = canEdit && u.side === 'player';
            return (
              <div
                key={u.uid}
                className={[
                  'a-unit',
                  u.side,
                  u.uid === actorUid ? 'actor' : '',
                  u.uid === targetUid ? 'target' : '',
                  u.uid === selected ? 'selected' : '',
                  highlight.includes(u.uid) ? 'highlight' : '',
                  u.transformed ? 'transformed' : '',
                  draggable ? 'draggable' : '',
                  isTraitorUid(u.uid) ? 'traitor' : '',
                ].join(' ')}
                style={cellStyle(u.pos)}
                ref={(el) => {
                  if (el) unitRefs.current.set(u.uid, el);
                  else unitRefs.current.delete(u.uid);
                }}
                draggable={draggable}
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_TYPE, u.uid);
                  e.dataTransfer.effectAllowed = 'move';
                  setDragging(u.uid);
                  setHover(null);
                }}
                onDragEnd={() => setDragging(null)}
                onClick={() => {
                  if (!canEdit || u.side !== 'player') return;
                  if (selected && selected !== u.uid) moveTo(selected, u.pos);
                  else setSelected(selected === u.uid ? null : u.uid);
                }}
                onMouseEnter={(e) => {
                  setHover({ unit: u, rect: e.currentTarget.getBoundingClientRect() });
                  onUnitHover?.(u.uid);
                }}
                onMouseLeave={() => {
                  setHover(null);
                  onUnitHover?.(null);
                }}
                {...unitDropProps(u)}
              >
                <div className="a-unit-inner">
                  <div className="a-hp">
                    <span style={{ width: `${(u.pv / u.maxPv) * 100}%` }} />
                  </div>
                  <Portrait id={u.defId} emoji={u.emoji} className="a-portrait" />
                  <span className="a-name">{u.name}</span>
                  {isTraitorUid(u.uid) && <span className="a-traitor">🗡️ Traître</span>}
                  <StatusBadges unit={u} />
                  {u.abilities.length > 0 && (
                    <span className="a-abilities">{u.abilities.map((k) => ABILITIES[k].emoji).join('')}</span>
                  )}
                </div>
              </div>
            );
          })}
          {strike && <StrikeLine strike={strike} />}
          {fx.map((f) => (
            <div key={f.key} className={`a-fx ${f.kind} t${f.tier}`} style={cellStyle(f.pos)}>
              <span>{f.text}</span>
            </div>
          ))}
        </div>
      </div>
      {banner && (
        <div className={`arena-banner ${banner.kind}`}>
          <span>
            {banner.text}
            {banner.sub && <small className="arena-banner-sub">{banner.sub}</small>}
          </span>
        </div>
      )}
      {hover && renderTooltip && (
        <FloatingBox rect={hover.rect} className="tooltip" side>
          {renderTooltip(units.find((u) => u.uid === hover.unit.uid) ?? hover.unit)}
        </FloatingBox>
      )}
    </div>
  );
}

/** Trait bref de l'attaquant (ou du soigneur) vers sa cible, en coordonnées de cases. */
function StrikeLine({ strike }: { strike: Strike }) {
  const c = (p: Pos) => ({ x: p.col + 0.5, y: p.row + 0.5 });
  const a = c(strike.from);
  const b = c(strike.to);
  return (
    <svg className={`a-strike ${strike.kind}`} viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="none">
      <line key={strike.key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function StatusBadges({ unit }: { unit: Unit }) {
  const badges = [
    unit.burn && '🔥',
    unit.blinded && '🌫️',
    unit.stunned && '💫',
    unit.rage > 0 && `😤${unit.rage}`,
  ].filter(Boolean);
  if (badges.length === 0) return null;
  return <span className="a-status">{badges.join(' ')}</span>;
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** Amplitude des secousses par palier (px). */
const SHAKE_UNIT = [0, 2, 3, 5, 8];
const SHAKE_BOARD = [0, 0, 0, 2, 5];

/**
 * Secousse du perso touché et, pour les gros coups, du plateau.
 * Passe par la propriété `translate` (et non `transform`) pour ne pas écraser la perspective.
 */
function useImpactShake(
  impact: Impact | null,
  boardRef: RefObject<HTMLDivElement>,
  unitRefs: MutableRefObject<Map<string, HTMLDivElement>>,
) {
  useEffect(() => {
    if (!impact || reducedMotion()) return;
    const shake = (el: Element | null | undefined, px: number, ms: number, flash: boolean) => {
      if (!el || px === 0 || !('animate' in el)) return;
      (el as HTMLElement).animate(
        [
          { translate: '0 0', filter: 'brightness(1)' },
          { translate: `${-px}px 0`, filter: flash ? 'brightness(1.9)' : 'brightness(1)' },
          { translate: `${px}px 0` },
          { translate: `${-px / 2}px 0` },
          { translate: '0 0', filter: 'brightness(1)' },
        ],
        { duration: ms, easing: 'ease-out' },
      );
    };
    if (impact.kind === 'hit') {
      shake(unitRefs.current.get(impact.uid)?.querySelector('.a-unit-inner'), SHAKE_UNIT[impact.tier], 160 + impact.tier * 40, true);
    }
    if (impact.kind === 'hit' || impact.kind === 'ko') {
      shake(boardRef.current, SHAKE_BOARD[impact.tier], 260, false);
    }
    if (impact.kind === 'buff' || impact.kind === 'heal') {
      unitRefs.current.get(impact.uid)?.querySelector('.a-unit-inner')?.animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }],
        { duration: 300 },
      );
    }
  }, [impact?.key]);
}
