import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { FAMILY_LABEL, TRAITS } from '../data/traits';

const WIDTH = 260;
/** Marge minimale entre une infobulle et le bord de l'écran. */
const MARGIN = 8;
const GAP = 6;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Position d'une boîte w×h près de l'ancre, toujours entièrement dans la fenêtre.
 * `side` : à droite, sinon à gauche ; par défaut : au-dessus, sinon en dessous.
 */
function placeBox(a: DOMRect, w: number, h: number, side: boolean) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left: number;
  let top: number;
  const fitsRight = a.right + GAP + w <= vw - MARGIN;
  const fitsLeft = a.left - GAP - w >= MARGIN;
  if (side && (fitsRight || fitsLeft)) {
    left = fitsRight ? a.right + GAP : a.left - GAP - w;
    top = a.top;
  } else {
    left = a.left + a.width / 2 - w / 2;
    const fitsAbove = a.top - GAP - h >= MARGIN;
    top = fitsAbove ? a.top - GAP - h : a.bottom + GAP;
  }
  return {
    left: clamp(left, MARGIN, vw - w - MARGIN),
    top: clamp(top, MARGIN, vh - h - MARGIN),
  };
}

/**
 * Boîte flottante en position fixe : mesurée après rendu puis placée
 * pour ne jamais sortir de l'écran. Rendue dans <body> : un ancêtre avec du
 * containment (container-type) ou un transform fausserait sa position fixe.
 */
export function FloatingBox({
  rect,
  className,
  side = false,
  children,
}: {
  rect: DOMRect;
  className: string;
  side?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Sans dépendances : on replace à chaque rendu (le contenu peut changer de taille).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const { left, top } = placeBox(rect, width, height, side);
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.visibility = 'visible';
  });
  return createPortal(
    <div ref={ref} className={className} style={{ left: 0, top: 0, width: WIDTH, visibility: 'hidden' }}>
      {children}
    </div>,
    document.body,
  );
}

/** Une infobulle imbriquée prévient sa parente pour que celle-ci se masque. */
const ParentTip = createContext<((childActive: boolean) => void) | null>(null);

/**
 * Infobulle au survol. Rendue dans <body> en position fixe (voir FloatingBox),
 * pour ne jamais être coupée par un conteneur qui défile.
 * `sheet` : le contenu a son propre cadre (fiche perso), affiché sur le côté.
 */
export function Tip({
  content,
  children,
  className,
  as: Tag = 'span',
  sheet = false,
  ...rest
}: {
  content: ReactNode;
  children: ReactNode;
  className?: string;
  as?: 'span' | 'div' | 'li';
  sheet?: boolean;
} & Omit<HTMLAttributes<HTMLElement>, 'content' | 'children' | 'className'>) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [childActive, setChildActive] = useState(false);
  const notifyParent = useContext(ParentTip);
  const hide = () => {
    setRect(null);
    notifyParent?.(false);
  };
  return (
    <Tag
      {...rest}
      className={[Tag === 'span' ? 'tip-anchor' : '', className ?? ''].join(' ')}
      onMouseEnter={(e: MouseEvent<HTMLElement>) => {
        setRect(e.currentTarget.getBoundingClientRect());
        notifyParent?.(true);
        rest.onMouseEnter?.(e);
      }}
      onMouseLeave={(e: MouseEvent<HTMLElement>) => {
        hide();
        rest.onMouseLeave?.(e);
      }}
      onDragStart={(e: DragEvent<HTMLElement>) => {
        hide();
        rest.onDragStart?.(e);
      }}
    >
      <ParentTip.Provider value={setChildActive}>{children}</ParentTip.Provider>
      {rect &&
        !childActive &&
        content && (
          <FloatingBox rect={rect} className={sheet ? 'tooltip' : 'tip-box'} side={sheet}>
            {content}
          </FloatingBox>
        )}
    </Tag>
  );
}

/** Contenu d'infobulle pour un trait : famille, effet, paliers. */
export function TraitInfo({ id }: { id: string }) {
  const t = TRAITS[id];
  if (!t) return <span>{id}</span>;
  return (
    <div className="tip-content">
      <div className="tip-title">
        <b>{t.label}</b> <span className="muted">· {FAMILY_LABEL[t.family]}</span>
      </div>
      <div>{t.desc}</div>
      {t.tiers && (
        <ul>
          {t.tiers.map((tier) => (
            <li key={tier.count}>
              <b>{tier.count}</b> : {tier.desc}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
