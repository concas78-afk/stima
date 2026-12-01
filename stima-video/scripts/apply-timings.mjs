// Ricalcola i tempi delle scene dalle durate dei file vocali e aggiorna index.html
import fs from 'node:fs';
import path from 'node:path';

function wavDuration(file) {
  const b = fs.readFileSync(file);
  let pos = 12, byteRate = 44100 * 2, dataSize = 0;
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4);
    const size = b.readUInt32LE(pos + 4);
    if (id === 'fmt ') byteRate = b.readUInt32LE(pos + 16);
    if (id === 'data') { dataSize = size; break; }
    pos += 8 + size + (size % 2);
  }
  return dataSize / byteRate;
}

const durs = [];
for (let i = 1; i <= 8; i++) durs.push(wavDuration(path.resolve(`assets/vo${i}.wav`)));

const LEAD = 0.55;      // prima che parta la voce nell'intro
const GAP = 0.35;       // pausa dopo la fine di ogni voce
const OUTRO_TAIL = 1.5; // coda finale sulla card di chiusura

const scenes = [];
let t = 0;
for (let i = 0; i < 8; i++) {
  let dur = durs[i] + GAP;
  if (i === 0) dur = durs[i] + LEAD + 0.2;
  if (i === 7) dur = durs[i] + OUTRO_TAIL;
  scenes.push({ start: +t.toFixed(2), dur: +dur.toFixed(2), voiceStart: +(t + (i === 0 ? LEAD : 0.15)).toFixed(2) });
  t += dur;
}
const total = +t.toFixed(2);
const signAt = +(scenes[2].start + 3.25).toFixed(2);

let html = fs.readFileSync('index.html', 'utf8');

// root
html = html.replace(/(data-composition-id="main"[^>]*data-duration=")[^"]+/, `$1${total}`);
// barra avanzamento
html = html.replace(/\{ width: '100%', duration: [0-9.]+/, `{ width: '100%', duration: ${total}`);

// scene
scenes.forEach((s, i) => {
  const re = new RegExp(`(<section id="scene${i + 1}" class="scene clip" data-start=")[^"]+(" data-duration=")[^"]+`);
  html = html.replace(re, `$1${s.start}$2${s.dur}`);
});

// audio
html = html.replace(/(id="music" class="clip" data-start="0" data-duration=")[^"]+/, `$1${total}`);
scenes.forEach((s, i) => {
  const re = new RegExp(`(id="vo${i + 1}" class="clip" data-start=")[^"]+(" data-duration=")[^"]+`);
  html = html.replace(re, `$1${s.voiceStart}$2${durs[i].toFixed(2)}`);
});

// array GSAP
const arr = scenes.map((s, i) => `        { id: 'scene${i + 1}', start: ${s.start}, dur: ${s.dur} }`).join(',\n');
html = html.replace(/const scenes = \[[\s\S]*?\];/, `const scenes = [\n${arr}\n      ];`);

// crossfade firma
html = html.replace(/tl\.set\('#shot-sign', \{ opacity: 0 \}, 0\);/, `tl.set('#shot-sign', { opacity: 0 }, 0);`);
html = html.replace(/(tl\.to\('#shot-quotes', \{ opacity: 0, duration: 0\.55, ease: 'power1\.inOut' \}, )[0-9.]+/, `$1${signAt}`);
html = html.replace(/(tl\.fromTo\(\s*'#shot-sign',[\s\S]*?\},\s*)[0-9.]+(\s*\);)/, `$1${+(signAt + 0.1).toFixed(2)}$2`);

fs.writeFileSync('index.html', html);

console.log('Durate voci:', durs.map(d => d.toFixed(2)).join(', '));
console.log('Scene:', scenes.map(s => `${s.start}+${s.dur}`).join(' | '));
console.log('Totale:', total, 'crossfade:', signAt);
