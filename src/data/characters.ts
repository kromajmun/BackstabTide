import type { AbilityKind } from '../engine/abilities';
import type { CharacterDef, Stats } from '../engine/types';

const s = (pv: number, atk: number, def: number, vit: number, portee: number): Stats => ({
  pv, atk, def, vit, portee,
});

/** Recrue rare venue de Grand Line. */
const gl = (signature: AbilityKind, art: string) => ({ signature, art, rare: true, grandLine: true });

/** Stats et traîtrise de départ, à équilibrer. */
const list: CharacterDef[] = [
  // Mugiwara
  { id: 'zoro', name: 'Zoro', emoji: '🗡️', traits: ['mugiwara', 'chasseur-de-primes', 'epeiste'],
    stats: s(650, 68, 28, 6, 1), traitriseBase: 5, rivals: ['helmeppo'], signature: 'tranchant', art: 'Roronoa_Zoro' },
  { id: 'nami', name: 'Nami', emoji: '🍊', traits: ['mugiwara', 'pirate', 'support'],
    stats: s(380, 36, 15, 7, 2), traitriseBase: 12, rivals: ['arlong'], signature: 'foudre', art: 'Nami' },
  { id: 'usopp', name: 'Usopp', emoji: '🎯', traits: ['mugiwara', 'pirate', 'tireur'],
    stats: s(400, 44, 15, 9, 4), traitriseBase: 8, rivals: ['kuro'], signature: 'aveuglement', art: 'Usopp' },
  { id: 'sanji', name: 'Sanji', emoji: '🦵', traits: ['mugiwara', 'baratie', 'bagarreur'],
    stats: s(620, 60, 28, 8, 1), traitriseBase: 5, rivals: ['don-krieg'], signature: 'rafale', art: 'Sanji' },

  // Marine
  { id: 'coby', name: 'Coby', emoji: '🎖️', traits: ['marine', 'bagarreur'],
    stats: s(560, 46, 30, 5, 1), traitriseBase: 10, rivals: ['alvida'], signature: 'increvable', art: 'Koby' },
  { id: 'helmeppo', name: 'Helmeppo', emoji: '🔪', traits: ['marine', 'epeiste'],
    stats: s(380, 36, 15, 6, 1), traitriseBase: 15, signature: 'opportuniste', art: 'Helmeppo' },
  { id: 'morgan', name: 'Morgan', emoji: '🪓', traits: ['marine', 'bagarreur'],
    stats: s(750, 52, 32, 4, 1), traitriseBase: 35, rivals: ['coby'], signature: 'galvanise', art: 'Morgan' },
  { id: 'fullbody', name: 'Fullbody', emoji: '🍷', traits: ['marine', 'bagarreur'],
    stats: s(480, 42, 25, 5, 1), traitriseBase: 20, rivals: ['sanji'], signature: 'rage', art: 'Fullbody' },
  { id: 'smoker', name: 'Smoker', emoji: '💨', traits: ['marine', 'logia'],
    stats: s(1600, 95, 40, 6, 2), traitriseBase: 25, rare: true, signature: 'etourdissement', art: 'Smoker' },
  { id: 'tashigi', name: 'Tashigi', emoji: '⚔️', traits: ['marine', 'epeiste'],
    stats: s(650, 65, 25, 7, 1), traitriseBase: 15, signature: 'rafale', art: 'Tashigi' },

  // Équipage de Baggy
  { id: 'baggy', name: 'Baggy', emoji: '🤡', traits: ['baggy-pirates', 'pirate', 'paramecia'],
    stats: s(550, 46, 20, 6, 2), traitriseBase: 35, signature: 'bara-bara', art: 'Buggy' },
  { id: 'cabaji', name: 'Cabaji', emoji: '🚲', traits: ['baggy-pirates', 'pirate', 'epeiste'],
    stats: s(480, 48, 18, 7, 1), traitriseBase: 20, rivals: ['zoro'], signature: 'brulure', art: 'Cabaji' },
  { id: 'mohji', name: 'Mohji', emoji: '🦁', traits: ['baggy-pirates', 'pirate', 'bagarreur'],
    stats: s(450, 40, 20, 6, 1), traitriseBase: 20, signature: 'galvanise', art: 'Mohji' },
  { id: 'alvida', name: 'Alvida', emoji: '💄', traits: ['baggy-pirates', 'pirate', 'paramecia', 'bagarreur'],
    stats: s(520, 45, 30, 5, 1), traitriseBase: 25, rivals: ['coby'], signature: 'vorace', art: 'Alvida' },

  // Chats Noirs
  { id: 'kuro', name: 'Kuro', emoji: '🐈‍⬛', traits: ['black-cat', 'pirate', 'epeiste'],
    stats: s(650, 70, 20, 11, 1), traitriseBase: 35, rivals: ['usopp'], signature: 'opportuniste', art: 'Kuro' },
  { id: 'jango', name: 'Jango', emoji: '🌀', traits: ['black-cat', 'pirate', 'support'],
    stats: s(400, 36, 15, 6, 3), traitriseBase: 20, signature: 'etourdissement', art: 'Jango' },
  { id: 'buchi', name: 'Buchi', emoji: '🐱', traits: ['black-cat', 'pirate', 'bagarreur'],
    stats: s(520, 45, 25, 5, 1), traitriseBase: 15, signature: 'rage', art: 'Buchi' },

  // Baratie et Flotte de Krieg
  { id: 'zeff', name: 'Zeff', emoji: '🍳', traits: ['baratie', 'bagarreur', 'support'],
    stats: s(600, 45, 30, 4, 1), traitriseBase: 10, rivals: ['don-krieg'], signature: 'riposte', art: 'Zeff' },
  { id: 'don-krieg', name: 'Don Krieg', emoji: '🛡️', traits: ['krieg-pirates', 'pirate', 'tireur'],
    stats: s(820, 58, 40, 4, 3), traitriseBase: 35, rivals: ['sanji', 'zeff'], signature: 'rempart', art: 'Krieg' },
  { id: 'gin', name: 'Gin', emoji: '🔩', traits: ['krieg-pirates', 'pirate', 'bagarreur'],
    stats: s(560, 58, 25, 8, 1), traitriseBase: 15, signature: 'increvable', art: 'Gin' },
  { id: 'pearl', name: 'Pearl', emoji: '🔥', traits: ['krieg-pirates', 'pirate', 'bagarreur'],
    stats: s(700, 40, 45, 3, 1), traitriseBase: 20, signature: 'brulure', art: 'Pearl' },
  { id: 'mihawk', name: 'Mihawk', emoji: '🦅', traits: ['shichibukai', 'epeiste', 'haki'],
    stats: s(900, 90, 35, 8, 1), traitriseBase: 30, rare: true, signature: 'tranchant', art: 'Dracule_Mihawk' },

  // Arlong Park
  { id: 'arlong', name: 'Arlong', emoji: '🦈', traits: ['arlong-pirates', 'homme-poisson', 'pirate', 'bagarreur'],
    stats: s(850, 66, 38, 5, 2), traitriseBase: 40, rivals: ['nami', 'nojiko'], signature: 'rage', art: 'Arlong' },
  { id: 'hatchan', name: 'Hatchan', emoji: '🐙', traits: ['arlong-pirates', 'homme-poisson', 'epeiste'],
    stats: s(650, 52, 28, 4, 1), traitriseBase: 15, signature: 'rafale', art: 'Hatchan' },
  { id: 'kuroobi', name: 'Kuroobi', emoji: '🥋', traits: ['arlong-pirates', 'homme-poisson', 'bagarreur'],
    stats: s(620, 56, 32, 6, 1), traitriseBase: 25, signature: 'riposte', art: 'Kuroobi' },
  { id: 'chew', name: 'Chew', emoji: '💦', traits: ['arlong-pirates', 'homme-poisson', 'tireur'],
    stats: s(430, 50, 15, 7, 4), traitriseBase: 25, signature: 'opportuniste', art: 'Chew' },
  { id: 'nojiko', name: 'Nojiko', emoji: '🌾', traits: ['support'],
    stats: s(380, 30, 15, 6, 2), traitriseBase: 5, signature: 'galvanise', art: 'Nojiko' },

  // Chasseurs de primes d'East Blue (starters du capitaine chasseur, mode Flotte)
  { id: 'johnny', name: 'Johnny', emoji: '🕶️', traits: ['chasseur-de-primes', 'epeiste'],
    stats: s(460, 46, 18, 7, 1), traitriseBase: 8, signature: 'opportuniste', art: 'Johnny' },
  { id: 'yosaku', name: 'Yosaku', emoji: '🎴', traits: ['chasseur-de-primes', 'epeiste'],
    stats: s(500, 42, 22, 6, 1), traitriseBase: 8, signature: 'rafale', art: 'Yosaku' },

  // Révolutionnaires, au niveau d'East Blue (starters du capitaine révolutionnaire, mode Flotte)
  { id: 'hack', name: 'Hack', emoji: '🥊', traits: ['revolutionnaire', 'homme-poisson', 'bagarreur'],
    stats: s(600, 50, 30, 6, 1), traitriseBase: 10, signature: 'riposte', art: 'Hack' },
  { id: 'belo-betty', name: 'Belo Betty', emoji: '🚩', traits: ['revolutionnaire', 'paramecia', 'support'],
    stats: s(400, 34, 15, 7, 2), traitriseBase: 10, signature: 'galvanise', art: 'Belo_Betty' },
  { id: 'lindbergh', name: 'Lindbergh', emoji: '🔧', traits: ['revolutionnaire', 'tireur'],
    stats: s(420, 46, 15, 8, 4), traitriseBase: 10, signature: 'etourdissement', art: 'Lindbergh' },

  // Grand Line : recrues rares de passage, plus fortes
  { id: 'ace', name: 'Ace', emoji: '🔥', traits: ['barbe-blanche', 'pirate', 'logia'],
    stats: s(800, 78, 28, 8, 2), traitriseBase: 15, rivals: ['smoker'], ...gl('brulure', 'Ace') },
  { id: 'marco', name: 'Marco', emoji: '💙', traits: ['barbe-blanche', 'pirate', 'zoan', 'support'],
    stats: s(780, 55, 30, 7, 2), traitriseBase: 15, ...gl('vorace', 'Marco') },
  { id: 'brook', name: 'Brook', emoji: '💀', traits: ['mugiwara', 'pirate', 'epeiste'],
    stats: s(600, 64, 20, 9, 1), traitriseBase: 8, ...gl('increvable', 'Brook') },
  { id: 'robin', name: 'Robin', emoji: '🌸', traits: ['mugiwara', 'pirate', 'paramecia'],
    stats: s(560, 62, 20, 7, 3), traitriseBase: 15, rivals: ['crocodile'], ...gl('etourdissement', 'Nico_Robin') },
  { id: 'chopper', name: 'Chopper', emoji: '🦌', traits: ['mugiwara', 'pirate', 'zoan', 'support'],
    stats: s(560, 50, 25, 6, 1), traitriseBase: 5, ...gl('rempart', 'Tony_Tony_Chopper') },
  { id: 'franky', name: 'Franky', emoji: '🤖', traits: ['mugiwara', 'pirate', 'tireur'],
    stats: s(780, 62, 40, 5, 3), traitriseBase: 10, ...gl('brulure', 'Franky') },
  { id: 'jinbe', name: 'Jinbe', emoji: '🐋', traits: ['homme-poisson', 'shichibukai', 'pirate', 'bagarreur'],
    stats: s(950, 68, 40, 5, 1), traitriseBase: 10, rivals: ['arlong'], ...gl('riposte', 'Jinbe') },
  { id: 'crocodile', name: 'Crocodile', emoji: '🐊', traits: ['shichibukai', 'pirate', 'logia'],
    stats: s(850, 72, 30, 6, 2), traitriseBase: 45, rivals: ['robin'], ...gl('aveuglement', 'Crocodile') },
  { id: 'hancock', name: 'Boa Hancock', emoji: '💘', traits: ['shichibukai', 'pirate', 'paramecia'],
    stats: s(780, 74, 28, 7, 2), traitriseBase: 40, ...gl('etourdissement', 'Boa_Hancock') },
  { id: 'kuma', name: 'Kuma', emoji: '🐻', traits: ['shichibukai', 'revolutionnaire', 'paramecia'],
    stats: s(1000, 60, 45, 4, 1), traitriseBase: 20, ...gl('riposte', 'Bartholomew_Kuma') },
  { id: 'law', name: 'Law', emoji: '🩺', traits: ['pirate', 'paramecia', 'epeiste'],
    stats: s(700, 72, 25, 8, 2), traitriseBase: 30, ...gl('opportuniste', 'Trafalgar_D._Water_Law') },
  { id: 'sabo', name: 'Sabo', emoji: '🎩', traits: ['revolutionnaire', 'logia', 'bagarreur'],
    stats: s(800, 74, 30, 8, 1), traitriseBase: 10, ...gl('brulure', 'Sabo') },
  { id: 'koala', name: 'Koala', emoji: '🌊', traits: ['revolutionnaire', 'bagarreur'],
    stats: s(620, 55, 30, 8, 1), traitriseBase: 10, ...gl('rafale', 'Koala') },
  { id: 'kuzan', name: 'Kuzan', emoji: '🧊', traits: ['marine', 'logia'],
    stats: s(950, 76, 35, 5, 2), traitriseBase: 30, ...gl('tranchant', 'Kuzan') },
  { id: 'garp', name: 'Garp', emoji: '🍩', traits: ['marine', 'haki', 'bagarreur'],
    stats: s(1000, 80, 40, 5, 1), traitriseBase: 25, ...gl('rafale', 'Monkey_D._Garp') },
  { id: 'enel', name: 'Ener', emoji: '⚡', traits: ['logia'],
    stats: s(800, 80, 25, 7, 3), traitriseBase: 45, ...gl('foudre', 'Enel') },

  // Sbires (jamais recrutables)
  { id: 'soldat-marine', name: 'Soldat', emoji: '🔫', traits: ['marine', 'tireur'],
    stats: s(250, 24, 10, 3, 3), traitriseBase: 0, recruitable: false },
  { id: 'sbire-baggy', name: 'Sbire de Baggy', emoji: '🎪', traits: ['pirate', 'bagarreur'],
    stats: s(280, 26, 12, 4, 1), traitriseBase: 0, recruitable: false },
  { id: 'sbire-krieg', name: 'Sbire de Krieg', emoji: '💣', traits: ['pirate', 'tireur'],
    stats: s(300, 28, 15, 4, 3), traitriseBase: 0, recruitable: false },
  { id: 'sbire-arlong', name: 'Homme-poisson', emoji: '🐟', traits: ['homme-poisson', 'bagarreur'],
    stats: s(380, 32, 18, 4, 1), traitriseBase: 0, recruitable: false },
];

export const CHARACTERS: Record<string, CharacterDef> = Object.fromEntries(
  list.map((c) => [c.id, c]),
);

export const RECRUITABLE_IDS = list.filter((c) => c.recruitable !== false).map((c) => c.id);

/** URL d'une illustration d'après son nom de fichier, ou null. */
export const artFileUrl = (art?: string): string | null =>
  art ? `https://oparchive.com/images/characters/${art}.webp` : null;

/** URL de l'illustration d'un perso, ou null. */
export const artUrl = (id: string): string | null => artFileUrl(CHARACTERS[id]?.art);
