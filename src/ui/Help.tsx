import { useState } from 'react';
import { RISK_TUNING } from '../game/treachery';
import { SCORE } from '../game/run';

const SEEN_KEY = 'backstab-help-seen';

/** L'aide n'a encore jamais été fermée sur ce navigateur. */
export function helpNeverSeen(): boolean {
  try {
    return !localStorage.getItem(SEEN_KEY);
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Stockage indisponible : l'aide se rouvrira, sans gravité.
  }
}

/** « Comment jouer » : la boucle de jeu, la loyauté et où trouver les détails. */
export function HelpModal({ onClose }: { onClose: () => void }) {
  const close = () => {
    markSeen();
    onClose();
  };
  return (
    <div className="overlay" onClick={close}>
      <div className="modal wide help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="choice-head">
          <h2>❓ Comment jouer</h2>
          <button className="small" onClick={close}>
            Fermer
          </button>
        </div>

        <p>
          Tu crées ton capitaine, tu recrutes un équipage et tu traverses les îles d’East Blue. Les combats se jouent
          tout seuls : ton rôle, c’est de choisir <b>qui</b> recruter et <b>où</b> le placer.
        </p>

        <h3>Le déroulé d’une île</h3>
        <ol>
          <li>
            <b>Recruter</b> : choisis une recrue parmi celles proposées.
          </li>
          <li>
            <b>Placer</b> : glisse tes persos sur tes 3 rangées, ou clique sur un perso puis sur une case. La réserve,
            sous le plateau, garde ceux qui ne combattent pas.
          </li>
          <li>
            <b>Combattre</b> : quelques combats de mobs, un boon à choisir, puis le boss. Une défaite n’est pas la fin :
            tu retentes avec un autre placement ({SCORE.defeat} points, moral en baisse).
          </li>
          <li>
            <b>Le soir</b>, après le boss : chaque membre fait un jet de loyauté. Certains peuvent partir… ou te trahir.
          </li>
        </ol>

        <h3>La loyauté</h3>
        <ul className="help-glossary">
          <li>
            <b>🚪 Risque de départ (%)</b> : la chance qu’un membre quitte l’équipage au jet du soir. Au plus un départ
            par île.
          </li>
          <li>
            <b>🗡️ Risque de trahison (%)</b> : la part la plus grave du risque de départ. Il rejoint le boss de l’île
            suivante et tu devras l’affronter.
          </li>
          <li>
            <b>Intention de trahir</b> : la rancœur propre à chaque membre, en points de %. Le risque de départ, c’est
            son intention plus l’ambiance à bord (ennemis jurés, tensions Marine / Pirates, liens d’équipage…).
          </li>
          <li>
            <b>Réserve</b> : les réservistes boudent, +{RISK_TUNING.sulkPerWin} d’intention à chaque victoire. Ceux qui
            combattent un boss et gagnent se soudent, −{RISK_TUNING.bondPerWin}.
          </li>
          <li>
            <b>😟 Moral</b> : chaque défaite ajoute +{SCORE.moralPerDefeat} % au risque de tous, pour le prochain jet
            seulement.
          </li>
        </ul>
        <p className="muted small">
          Plus ton équipage est puissant et hétéroclite, plus il est instable. Le risque de chacun est affiché à côté
          de son nom.
        </p>

        <h3>Où trouver les détails</h3>
        <p>
          <b>Survole tout</b> : persos, traits, capacités, pourcentages, synergies, îles de la route. Presque chaque
          élément a sa fiche ou son explication au survol.
        </p>
        <p className="muted small">
          Raccourcis : Entrée pour l’action principale · en combat, Espace lecture / pause, ← → étape par étape, Maj
          maintenue pour accélérer.
        </p>

        <button className="fight-btn" onClick={close}>
          Compris
        </button>
      </div>
    </div>
  );
}

/** Bouton « ❓ Aide » qui ouvre la fenêtre Comment jouer. */
export function HelpButton({ label = '❓ Aide' }: { label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="small" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && <HelpModal onClose={() => setOpen(false)} />}
    </>
  );
}
