// Emberfall Duels — synthesized WebAudio sound. No audio files.
let ctx = null, muted = false, musicOn = false, musicTimer = null, musicStep = 0;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }
export const isMusicOn = () => musicOn;
// Ambient loop: a slow tavern arpeggio over Am–F–C–G, all oscillator synth.
const CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
export function toggleMusic() {
  musicOn = !musicOn;
  if (musicOn) {
    const tick = () => {
      if (!musicOn) return;
      const chord = CHORDS[Math.floor(musicStep / 4) % 4];
      tone(chord[musicStep % 3] * 2, 0.9, 'triangle', 0.028);
      if (musicStep % 4 === 0) tone(chord[0], 2.2, 'sine', 0.035);
      musicStep++;
    };
    tick();
    musicTimer = setInterval(tick, 620);
  } else if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  return musicOn;
}
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slideTo) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  play: () => { tone(520, 0.12, 'triangle', 0.1, 780); },
  summon: () => { tone(330, 0.16, 'triangle', 0.12, 495); tone(660, 0.1, 'sine', 0.06); },
  hit: () => tone(160, 0.14, 'sawtooth', 0.1, 70),
  heroHit: () => { tone(110, 0.22, 'sawtooth', 0.14, 55); tone(220, 0.12, 'square', 0.05, 110); },
  draw: () => tone(880, 0.06, 'sine', 0.05, 1170),
  select: () => tone(740, 0.05, 'sine', 0.05),
  error: () => tone(180, 0.15, 'square', 0.07, 140),
  turn: () => { tone(440, 0.1, 'triangle', 0.08); setTimeout(() => tone(587, 0.12, 'triangle', 0.08), 90); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.12), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.11), i * 160)),
  reward: () => [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'sine', 0.1), i * 110)),
  resonance: () => [659, 880, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.09), i * 70)),
  shield: () => { tone(392, 0.25, 'sine', 0.09, 587); tone(784, 0.18, 'triangle', 0.05); },
  pierce: () => tone(1400, 0.16, 'sawtooth', 0.07, 300),
  thorns: () => tone(950, 0.09, 'square', 0.05, 620),
};
