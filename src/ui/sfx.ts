/**
 * Sons synthétisés à la volée (WebAudio) : aucun fichier, rien à charger.
 * Le contexte audio n'est créé qu'au premier son, donc après un clic.
 * Toute erreur est avalée : le jeu reste jouable sans audio.
 */
import type { Impact, Tier } from './replay';

const MUTE_KEY = 'idlepiece-muted';
let ctx: AudioContext | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Préférence non sauvegardée : tant pis.
  }
}

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Une note enveloppée : attaque immédiate, chute exponentielle. */
function tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0, slideTo?: number) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Bruit filtré : impacts et souffles. */
function noise(dur: number, vol: number, filterFreq: number, type: BiquadFilterType = 'lowpass', delay = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = a.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

export function hit(tier: Tier) {
  const vol = [0, 0.12, 0.17, 0.24, 0.32][tier];
  noise(0.06 + tier * 0.03, vol, 900 + tier * 500);
  tone(150 - tier * 18, 0.08 + tier * 0.04, vol * 0.9, 'triangle', 0, 50);
}

export const ko = () => {
  noise(0.3, 0.3, 600);
  tone(320, 0.45, 0.18, 'sawtooth', 0.02, 70);
};

export const heal = () => {
  tone(660, 0.14, 0.07);
  tone(880, 0.18, 0.07, 'sine', 0.07);
};

export const miss = () => noise(0.14, 0.09, 2500, 'highpass');

export const buff = () => {
  tone(523, 0.12, 0.07, 'triangle');
  tone(784, 0.18, 0.07, 'triangle', 0.06);
};

export const status = () => tone(440, 0.16, 0.06, 'square', 0, 300);

export const victory = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 0.09, 'triangle', i * 0.11));

export const defeat = () => [392, 330, 262].forEach((f, i) => tone(f, 0.35, 0.09, 'triangle', i * 0.16));

/**
 * Son d'une étape de combat. En lecture rapide, seuls les temps forts sonnent,
 * pour ne pas saturer.
 */
export function playImpact(impact: Impact | null, fast: boolean) {
  if (!impact || muted) return;
  if (fast && impact.tier < 3) return;
  switch (impact.kind) {
    case 'hit':
      return hit(impact.tier);
    case 'ko':
      return ko();
    case 'heal':
      return heal();
    case 'miss':
      return miss();
    case 'buff':
      return buff();
    case 'status':
      return status();
  }
}
