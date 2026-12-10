import { useEffect, useState } from 'react';
import { BattleBench } from './ui/battle/BattleBench';
import { Game } from './ui/Game';

/** #banc → prototype du combat en temps réel ; sinon le jeu. */
export function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return <main className="app">{hash === '#banc' ? <BattleBench /> : <Game />}</main>;
}
