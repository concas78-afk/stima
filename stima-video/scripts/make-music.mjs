// Genera una base musicale ambient/house soft di 64s in WAV (44.1kHz mono 16-bit)
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const DUR = 64;
const N = SR * DUR;
const buf = new Float32Array(N);

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz
const midi = { A2: 45, C3: 48, E3: 52, G3: 55, F2: 41, A3: 57, B3: 59, D3: 50, B2: 47 };

// Progressione: Am7 | Fmaj7 | Cmaj7 | G6 (4s ciascuna)
const chords = [
  [midi.A2, midi.C3, midi.E3, midi.G3],
  [midi.F2, midi.A3, midi.C3, midi.E3],
  [midi.C3, midi.E3, midi.G3, midi.B3],
  [midi.G3, midi.B2, midi.D3, midi.E3]
];
const chordDur = 4;

const addPad = (freq, t0, dur, amp) => {
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(dur * SR);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= N) continue;
    const t = i / SR;
    const env = Math.min(1, t / 1.6) * Math.min(1, (dur - t) / 1.8);
    const vib = 1 + 0.0015 * Math.sin(2 * Math.PI * 0.18 * t);
    const v = Math.sin(2 * Math.PI * freq * vib * t)
      + 0.45 * Math.sin(2 * Math.PI * freq * 2 * t)
      + 0.18 * Math.sin(2 * Math.PI * freq * 3 * t);
    buf[idx] += v * amp * Math.max(0, env);
  }
};

const addPluck = (freq, t0, amp) => {
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(0.9 * SR);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= N) continue;
    const t = i / SR;
    const env = Math.exp(-4.5 * t);
    buf[idx] += (Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(2 * Math.PI * freq * 2 * t)) * amp * env;
  }
};

const addKick = (t0, amp) => {
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(0.35 * SR);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= N) continue;
    const t = i / SR;
    const f = 95 * Math.exp(-9 * t) + 42;
    buf[idx] += Math.sin(2 * Math.PI * f * t) * amp * Math.exp(-7 * t);
  }
};

const addHat = (t0, amp) => {
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(0.06 * SR);
  let seed = 12345 + Math.floor(t0 * 1000);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= N) continue;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const noise = (seed / 0x7fffffff) * 2 - 1;
    const t = i / SR;
    buf[idx] += noise * amp * Math.exp(-60 * t);
  }
};

const barLen = chordDur;
const totalBars = Math.floor(DUR / barLen);

for (let bar = 0; bar < totalBars; bar++) {
  const t0 = bar * barLen;
  const ch = chords[bar % chords.length];

  // pad
  ch.forEach((note, i) => {
    addPad(NOTE(note), t0, barLen + 0.8, i === 0 ? 0.075 : 0.055);
  });

  // arpeggio morbido in ottava alta
  const arp = [ch[0] + 12, ch[2] + 12, ch[1] + 12, ch[3] + 12];
  for (let k = 0; k < 8; k++) {
    const tt = t0 + k * (barLen / 8);
    addPluck(NOTE(arp[k % arp.length]), tt, k % 2 === 0 ? 0.05 : 0.032);
  }

  // ritmo leggero dal secondo blocco
  if (bar >= 2) {
    for (let b = 0; b < 4; b++) {
      addKick(t0 + b, b === 0 || b === 2 ? 0.16 : 0.09);
      addHat(t0 + b + 0.5, 0.018);
    }
  }
}

// fade in/out e normalizzazione
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(buf[i]));
const target = 0.55;
const norm = peak > 0 ? target / peak : 1;
const fade = 2.5 * SR;

const out = Buffer.alloc(44 + N * 2);
out.write('RIFF', 0);
out.writeUInt32LE(36 + N * 2, 4);
out.write('WAVE', 8);
out.write('fmt ', 12);
out.writeUInt32LE(16, 16);
out.writeUInt16LE(1, 20);
out.writeUInt16LE(1, 22);
out.writeUInt32LE(SR, 24);
out.writeUInt32LE(SR * 2, 28);
out.writeUInt16LE(2, 32);
out.writeUInt16LE(16, 34);
out.write('data', 36);
out.writeUInt32LE(N * 2, 40);

for (let i = 0; i < N; i++) {
  let v = buf[i] * norm;
  if (i < fade) v *= i / fade;
  if (i > N - fade) v *= (N - i) / fade;
  const s = Math.max(-1, Math.min(1, v));
  out.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
}

const dest = path.resolve('assets/music.wav');
fs.writeFileSync(dest, out);
console.log('music.wav', (out.length / 1e6).toFixed(1), 'MB', DUR + 's');
