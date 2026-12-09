import { useEffect, useState } from 'react';
import { CombatViewer } from './ui/CombatViewer';
import { Game } from './ui/Game';

/** #banc → banc de test du combat ; sinon le jeu. */
export function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return <main className="app">{hash === '#banc' ? <CombatViewer /> : <Game />}</main>;
}
