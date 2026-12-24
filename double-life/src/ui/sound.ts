// Every sound is made on the phone with a few oscillators and filtered noise. No audio files.
import { current } from './store.ts';

let ac: AudioContext | null = null;
let master: GainNode, room: ConvolverNode, wet: GainNode, noise: AudioBuffer;

function ctx(): AudioContext | null {
  if (ac) { if (ac.state === 'suspended' && !document.hidden) void ac.resume(); return ac; }
  try {
    ac = new AudioContext();
    master = ac.createGain(); master.gain.value = 0.55;
    const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, Math.floor(ac.sampleRate * 1.8), ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    room = ac.createConvolver(); room.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.3; room.connect(wet).connect(master);
  } catch { ac = null; }
  return ac;
}
/** the first touch unlocks sound */
export function wake() { if (current().settings.sound || current().settings.music || current().settings.heart) ctx(); }
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) void ac.suspend(); else void ac.resume(); });

type Shape = OscillatorType;
function tone(at: number, f: number, dur: number, vol: number, shape: Shape = 'sine', to = f, attack = 0.005, out: AudioNode = master) {
  const a = ac!, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = shape; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); if (out === master) g.connect(room); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(at: number, dur: number, vol: number, f: number, q = 1, kind: BiquadFilterType = 'bandpass', to = f, attack = 0.004) {
  const a = ac!, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at;
  s.buffer = noise; s.loop = true; b.type = kind; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g); g.connect(master); g.connect(room); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

const FX: Record<string, () => void> = {
  tick: () => { hiss(0, 0.03, 0.12, 3200, 2); tone(0, 520, 0.05, 0.05, 'triangle', 340); },
  message: () => { tone(0, 880, 0.12, 0.10, 'sine', 990); tone(0.07, 1320, 0.16, 0.07); },
  sent: () => { tone(0, 620, 0.09, 0.07, 'sine', 940); },
  buzz: () => { for (const t of [0, 0.26]) { tone(t, 148, 0.2, 0.16, 'square', 146, 0.01); hiss(t, 0.2, 0.05, 300, 1); } },
  page: () => { hiss(0, 0.32, 0.10, 900, 0.7, 'bandpass', 3400, 0.09); tone(0.05, 110, 1.6, 0.10, 'sine', 82, 0.2); },
  clue: () => { tone(0, 659, 0.5, 0.07); tone(0.09, 988, 0.6, 0.06); tone(0.2, 1318, 0.9, 0.05); },
  ending: () => { [196, 246.9, 293.7, 392, 587.3].forEach((f, i) => tone(i * 0.14, f, 2.4, 0.09, 'triangle', f, 0.03)); },
  hang: () => { tone(0, 480, 0.18, 0.08); tone(0.24, 480, 0.18, 0.08); },
  ring: () => { for (const t of [0, 0.4, 1.2, 1.6]) { tone(t, 440, 0.3, 0.08); tone(t, 554, 0.3, 0.07); } },
  door: () => { hiss(0, 0.5, 0.05, 700, 6, 'bandpass', 420, 0.12); hiss(0.5, 0.12, 0.35, 160, 1, 'lowpass'); tone(0.5, 82, 0.2, 0.3, 'sine', 52); },
  glass: () => { [2100, 3170, 4380, 5230].forEach((f, i) => tone(i * 0.012, f, 0.7 - i * 0.1, 0.06)); },
  camera: () => { hiss(0, 0.04, 0.4, 2600, 1.2); hiss(0.09, 0.05, 0.3, 1500, 1.2); },
  rain: () => { hiss(0, 4.5, 0.10, 2400, 0.4, 'bandpass', 2000, 1.2); for (let i = 0; i < 26; i++) hiss(Math.random() * 4, 0.02, 0.10, 2500 + Math.random() * 3500, 6); },
  steps: () => { for (let i = 0; i < 5; i++) { hiss(i * 0.46, 0.06, 0.24, 1700, 2.4); tone(i * 0.46, 130, 0.07, 0.14, 'sine', 80); } },
  lock: () => { hiss(0, 0.03, 0.4, 3000, 4); tone(0.02, 900, 0.04, 0.08, 'square', 500); hiss(0.14, 0.05, 0.4, 1400, 3); },
  lift: () => { tone(0, 1174, 0.9, 0.10); tone(0.24, 880, 1.2, 0.10); hiss(0.6, 1.1, 0.06, 240, 1, 'lowpass', 180, 0.3); },
  crowd: () => { hiss(0, 3.2, 0.10, 520, 0.8, 'bandpass', 640, 0.8); hiss(0.3, 2.8, 0.06, 1200, 1.4, 'bandpass', 900, 0.9); },
  thunder: () => { hiss(0, 3.4, 0.7, 180, 0.6, 'lowpass', 50, 0.06); tone(0, 60, 2.6, 0.25, 'sine', 28, 0.04); },
  engine: () => { tone(0, 58, 2.4, 0.14, 'sawtooth', 96, 0.2); hiss(0, 2.4, 0.10, 200, 0.8, 'lowpass', 420, 0.3); },
  splash: () => { hiss(0, 0.9, 0.4, 900, 0.6, 'bandpass', 2600, 0.02); hiss(0.2, 1.3, 0.12, 3000, 0.7, 'bandpass', 1200, 0.2); },
  applause: () => { for (let i = 0; i < 90; i++) hiss(Math.random() * 2.6, 0.03, 0.12 * Math.random() + 0.03, 1200 + Math.random() * 1600, 1.6); },
  click: () => { hiss(0, 0.025, 0.35, 2800, 3); },
  knock: () => { for (const t of [0, 0.2, 0.4]) { tone(t, 190, 0.09, 0.4, 'sine', 110); hiss(t, 0.04, 0.2, 700, 2); } },
  paper: () => { for (let i = 0; i < 4; i++) hiss(i * 0.09, 0.12, 0.10, 3600 - i * 300, 0.9, 'bandpass', 5200, 0.03); },
  train: () => { for (let i = 0; i < 4; i++) { hiss(i * 0.62, 0.08, 0.26, 420, 1.4); hiss(i * 0.62 + 0.16, 0.08, 0.22, 360, 1.4); } hiss(0, 2.6, 0.08, 220, 0.6, 'lowpass', 220, 0.4); },
  chip: () => { for (const t of [0, 0.07, 0.15]) { tone(t, 2300, 0.05, 0.07, 'triangle', 1900); hiss(t, 0.02, 0.18, 5200, 3); } },
};
export function play(name: string) { if (!current().settings.sound || !ctx()) return; FX[name]?.(); }

let ringing = 0;
export function startRing() { stopRing(); play('ring'); ringing = window.setInterval(() => play('ring'), 3200); }
export function stopRing() { clearInterval(ringing); ringing = 0; }

let beating = 0;
export function heart(on: boolean) {
  clearInterval(beating); beating = 0;
  if (!on || !current().settings.heart) return;
  const lub = () => {
    if (document.hidden || !ctx()) return;
    tone(0, 58, 0.16, 0.55, 'sine', 40, 0.012); tone(0.19, 48, 0.2, 0.4, 'sine', 34, 0.012);
  };
  lub(); beating = window.setInterval(lub, 880);
}

// a slow pad under the scene: two or three quiet voices that change with the place
let pad: { stop: () => void } | null = null, padKey = '';
const CHORDS = [[110, 164.8, 220, 261.6], [98, 146.8, 196, 233.1], [103.8, 155.6, 207.7, 261.6], [92.5, 138.6, 185, 220], [116.5, 174.6, 233.1, 277.2], [87.3, 130.8, 174.6, 207.7]];
export function mood(place: string) {
  if (!place || !current().settings.music) { pad?.stop(); pad = null; padKey = ''; return; }
  if (place === padKey) return;
  const a = ctx(); if (!a) return;
  pad?.stop(); padKey = place;
  let h = 0; for (const c of place) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const chord = CHORDS[h % CHORDS.length], g = a.createGain(), f = a.createBiquadFilter(), lfo = a.createOscillator(), depth = a.createGain(), t = a.currentTime;
  f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.8; lfo.frequency.value = 0.05 + (h % 7) * 0.008; depth.gain.value = 190; lfo.connect(depth).connect(f.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 4); f.connect(g).connect(master); g.connect(room);
  const os = chord.flatMap((n, i) => [-4, 5].map(c => { const o = a.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = n; o.detune.value = c + (h % 3); o.connect(f); o.start(); return o; }));
  lfo.start();
  pad = { stop: () => { const e = a.currentTime; g.gain.cancelScheduledValues(e); g.gain.setValueAtTime(g.gain.value, e); g.gain.linearRampToValueAtTime(0.0001, e + 1.6); [...os, lfo].forEach(o => o.stop(e + 1.8)); } };
}
