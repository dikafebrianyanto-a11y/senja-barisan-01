// Tiny WebAudio synth: no audio files, everything is oscillators.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime;
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain || 0.08, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.05),
  move: () => tone(300, 0.12, 'sine', 0.05, 420),
  swing: () => tone(900, 0.14, 'sawtooth', 0.035, 220),
  hit: () => { tone(160, 0.16, 'square', 0.07, 70); },
  miss: () => tone(1200, 0.1, 'sine', 0.04, 1800),
  crit: () => { tone(1400, 0.2, 'square', 0.06, 500); tone(220, 0.25, 'square', 0.08, 60); },
  heal: () => { tone(523, 0.18, 'sine', 0.06); setTimeout(() => tone(784, 0.22, 'sine', 0.06), 90); },
  fire: () => tone(180, 0.35, 'sawtooth', 0.06, 60),
  coin: () => { tone(988, 0.08, 'square', 0.04); setTimeout(() => tone(1319, 0.14, 'square', 0.04), 70); },
  levelup: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.07), i * 110)),
  win: () => [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 150)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.08), i * 170)),
  turn: () => tone(440, 0.09, 'triangle', 0.05, 554),
};
