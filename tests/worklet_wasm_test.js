// The whole worklet, before and after the port: tests/reference/lich_worklet_js.js (the DSP in JavaScript) against preview_src/lich_worklet.js (sequencer and messages
// in JavaScript, the DSP in src/lich_dsp.cpp compiled to WebAssembly). The same script of messages goes to both, with the sequencer running (kick, hats, arpeggio,
// acid pattern, pad, polylog, bass, song, clips, keys); the audio and the messages posted to the page are compared block by block.
// The tables are sent before the first block: the engine builds a table over a few blocks, so a table that arrives while it sounds differs for a while (see dsp_equivalence_test.js).
// usage: node tests/worklet_wasm_test.js <lich_dsp.wasm>      build: em++ -O2 -std=c++17 src/lich_dsp.cpp -o lich_dsp.wasm -s STANDALONE_WASM=1 --no-entry -s INITIAL_MEMORY=48MB -s ALLOW_MEMORY_GROWTH=1
const fs = require('fs');
const SR = 48000, N = 1024, NL = 19, BLOCK = 128;
const wasm = fs.readFileSync(process.argv[2]);
const hr = () => Number(process.hrtime.bigint()) / 1e6;

function load(file) {
  const posted = [];
  const Base = class { constructor() { this.port = { onmessage: null, postMessage: m => posted.push(m) }; } };
  const make = new Function('sampleRate', 'registerProcessor', 'AudioWorkletProcessor', fs.readFileSync(file, 'utf8') + '\nreturn LichProcessor;');
  return { P: make(SR, () => {}, Base), posted };
}
const ref = load('tests/reference/lich_worklet_js.js'), neu = load('preview_src/lich_worklet.js');
const A = new ref.P(), B = new neu.P({ processorOptions: { wasm } });

const wave = (ph) => { const a = new Float32Array(N); for (let i = 0; i < N; i++) for (let k = 1; k <= 24; k++) a[i] += Math.sin(k * 2 * Math.PI * i / N + ph * k) / (k + 0.3 * (ph % 3)); return a; };
const lev = (ph) => { const a = new Float32Array(NL * N); for (let l = 0; l < NL; l++) a.set(wave(ph + l * 0.01), l * N); return a; };
const table = (s, ph, extra) => Object.assign({ type: 'slotTable', slot: s, L: wave(ph), R: wave(ph + 1), fL: lev(ph), fR: lev(ph + 1), sL: lev(ph + 2), sR: lev(ph + 3), eL: lev(ph + 4), eR: lev(ph + 5) }, extra || {});

const layers = (o) => Object.assign({ type: 'layers', padOn: false, padChordMode: 0, padMetric: 0, padVol: 0.5, padVoices: 8, polyOn: false, polyMode: 0, polyOct: 2, polyPat: 3, polyDiv: 2, polyDec: 0.9995, polyVol: 0.3, echoAmt: 0.3, cutoff: 9000,
  reso: 0.15, echoes: [[300, 0.35, 900], [450, 0.3, 700], [200, 0.25, 1200], [350, 0.3, 800], [150, 0.2, 600], [500, 0.15, 1500]], padMode: 0, bassOn: true, bassVol: 0.8, padGate: true, egAmt: 0.5, egDec: 0.2, kbTargets: 1 }, o || {});
const seq = (o) => Object.assign({ type: 'seq', playing: true, holdOn: false, kickOn: true, kickVol: 0.8, hatsOn: true, hatsVol: 0.15, hatClosedDec: 0.026, hatOpenDec: 0.2, hatTone: 0.89, hatGroove: 0, arpOn: false, arpMode: 1, arpOct: 2, arpDiv: 4, loopOn: false, loopPat: 5, bpm: 128 }, o || {});
const keys = [];
for (let b = 0; b < 8; b++) keys.push([b * 2, (b * 4) % 16, 57 + (b % 4) * 3, 3, 1]);
const script = {
  0: [...[0, 1, 2, 3, 4, 61].map(s => table(s, s * 1.3)), table(7, 9, { from: 1 }),
    { type: 'envelopes', atk: { kick: 0, hats: 0, poly: 0.02, bass: 0, pad: 0.1 }, sus: { kick: 0.4, pad: 1, acid: 0.8, poly: 0.3, bass: 0.5, hats: 0 }, rel: { kick: 0.05, poly: 0.2, bass: 0.1, hats: 0.03 }, dec: { acid: 0.2, pad: 0.4 }, phiOn: true,
      phi: { kick: [0.95, 0.3, 3.0, 1.0, 0.2], hats: [0.9, 0.4, 2.0, 1.1, 0.1], poly: [0.97, 0.2, 5.0, 0.9, 0.3], pad: [0.99, 0.1, 4.0, 1.2, 0.0], acid: [0.96, 0.25, 6.0, 1.0, 0.5], bass: [0.94, 0.35, 2.5, 1.0, 0.1] }, reso: {}, padRel: 0.3, bassDec: 0.12 },
    { type: 'kickParams', kSub: 50, kPunch: 150, kDecay: 7, kDrive: 2.2, kAttack: 0.5, kHarm: 48 }, { type: 'env', attack: 0.02, release: 0.2, gain: 0.4 },
    { type: 'mix', g: [1, 0.9, 1, 0.8, 1, 0.9, 1, 1] }, { type: 'matrix', amount: 0.6, grid: Float32Array.from({ length: 48 }, (_, i) => Math.sin(i * 1.7) * 0.4) },
    { type: 'scale', mode: 1 }, layers({ padOn: true, polyOn: true, vcf: [[9000, 1.2, 0.3], [7000, 0.8, 0.2], [5000, 1.5, 0.25], [8000, 1.0, 0.3], [3000, 0.7, 0.2], [12000, 0, 0.25]] })],
  10: [seq({ loopOn: true })],
  60: [{ type: 'noteOn', midi: 57, vel: 100 }, { type: 'noteOn', midi: 60, vel: 90 }],
  400: [seq({ loopOn: true, arpOn: true, hatGroove: 2 }), { type: 'noteOn', midi: 64, vel: 120 }],
  800: [{ type: 'noteOff', midi: 60 }, layers({ padOn: true, polyOn: true, polyMode: 1, padChordMode: 2, padMetric: 3, padMode: 1, kbTargets: 63 })],
  1200: [{ type: 'song', on: true, bars: 8, harm: [0, 5, 7, 3, 0, 5, 7, 10], pat: [2, 4, 6, 8, 2, 4, 6, 8], layers: [31, 31, 15, 31, 7, 31, 31, 63], filt: [3, 2, 1, 3, 3, 2, 1, 3], keys }],
  1800: [seq({ loopOn: false, arpOn: true, arpMode: 0, hatGroove: 1, bpm: 140 }), { type: 'noteOff', midi: 57 }],
  2200: [{ type: 'clip', t: 3, s: 0, clip: { auto: true, bars: 1, slot: 7, notes: [[0, 60, 2, 100, 1], [4, 63, 2, 100, 1], [8, 67, 4, 110, 1]] } }, { type: 'launch', list: [[3, 0, 1]] }],
  2600: [{ type: 'noteOn', midi: 55, vel: 100 }, layers({ padOn: true, polyOn: false, kbTargets: 2, padMode: 2, cutoff: 3000 })],
  3000: [seq({ playing: false })],
  3200: [{ type: 'noteOff', midi: 55 }, { type: 'noteOff', midi: 64 }, seq({ playing: true, holdOn: true, kickOn: false, hatsGroove: 3, hatGroove: 3, bpm: 150 })],
  3800: [{ type: 'scale', mode: 2 }, { type: 'scope', on: true }]
};
const blocks = +process.env.BLOCKS || 4500;
const L1 = new Float32Array(BLOCK), R1 = new Float32Array(BLOCK), L2 = new Float32Array(BLOCK), R2 = new Float32Array(BLOCK);
let firstAny = -1, tA = 0, tB = 0, worst = 0, same = 0, first = -1, peak = 0, total = 0;
for (let b = 0; b < blocks; b++) {
  for (const m of script[b] || []) { if (process.env.SKIP && process.env.SKIP.split(',').includes(m.type)) continue; if (m.type === 'layers' && process.env.MOD) for (const kv of process.env.MOD.split(',')) { const [k, v] = kv.split('='); if (v === 'del') delete m[k]; else m[k] = v === 'false' ? false : v === 'true' ? true : v === 'empty' ? [] : Number(v); } A.port.onmessage({ data: m }); B.port.onmessage({ data: m }); }
  if (b === +process.env.DBG) { const log = []; for (const k of Object.keys(B.eng)) if (k.startsWith('_eng_') && !['_eng_set', '_eng_run', '_eng_flags', '_eng_out_ptr', '_eng_block_begin', '_eng_pad_target_ptr', '_eng_peaks_ptr'].includes(k)) { const f = B.eng[k]; B.eng[k] = (...x) => { log.push(k + '(' + x.map(v => +v.toFixed ? +v.toFixed(3) : v).join(', ') + ')'); return f(...x); }; }
    B.__log = log; console.log('reference voices before:', JSON.stringify(A.voices.map(v => ({ m: +v.midi.toFixed(2), a: v.auto, g: v.gate, s: v.slot, sl: +(v.slideTo || 0).toFixed(1) })))); }
  let t = hr(); A.process([], [[L1, R1]]); tA += hr() - t;
  t = hr(); B.process([], [[L2, R2]]); tB += hr() - t;
  if (b === +process.env.DBG) console.log('thin worklet calls:', B.__log.join(' | ')), console.log('reference voices after:', JSON.stringify(A.voices.map(v => ({ m: +v.midi.toFixed(2), a: v.auto, g: v.gate, s: v.slot, sl: +(v.slideTo || 0).toFixed(1) }))));
  for (let i = 0; i < BLOCK; i++) {
    const d = Math.max(Math.abs(L1[i] - L2[i]), Math.abs(R1[i] - R2[i])); total++; peak = Math.max(peak, Math.abs(L1[i]), Math.abs(R1[i]));
    if (L1[i] === L2[i] && R1[i] === R2[i]) same++; if (d > 0 && firstAny < 0) { firstAny = b; console.log('first sample that differs: block %d sample %d, difference %s, step %d, kick %s', b, i, d.toExponential(2), A.lastStep, A.kickOn); } if (d > worst) worst = d; if (d > 1e-6 && first < 0) first = b;
  }
}
const strip = m => m.type === 'meters' || m.type === 'scope' ? null : JSON.stringify(m);
const pa = ref.posted.map(strip).filter(Boolean), pb = neu.posted.map(strip).filter(Boolean);
let msgDiff = pa.length === pb.length ? pa.findIndex((s, i) => s !== pb[i]) : -2;
const ma = ref.posted.filter(m => m.type === 'meters'), mb = neu.posted.filter(m => m.type === 'meters');
let mWorst = 0; for (let i = 0; i < Math.min(ma.length, mb.length); i++) for (const k of ['v', 'hz']) for (let j = 0; j < ma[i][k].length; j++) mWorst = Math.max(mWorst, Math.abs(ma[i][k][j] - mb[i][k][j]));
const sa = ref.posted.filter(m => m.type === 'scope').length, sb = neu.posted.filter(m => m.type === 'scope').length;
const counts = {}; for (const m of ref.posted) counts[m.type] = (counts[m.type] || 0) + 1;
console.log('%d blocks (%d s), peak %s', blocks, (blocks * BLOCK / SR).toFixed(1), peak.toFixed(3));
console.log('audio: largest difference %s (%s dB of the peak), samples bit-identical %d of %d%s', worst.toExponential(2), (20 * Math.log10(worst / peak + 1e-30)).toFixed(1), same, total, first >= 0 ? ', first difference above 1e-6 at block ' + first : '');
console.log('messages to the page: %d (reference) and %d (port), first different at index %d (-1 none, -2 different count); meters %d and %d, largest difference %s; scope %d and %d', pa.length, pb.length, msgDiff, ma.length, mb.length, mWorst.toExponential(1), sa, sb);
console.log('message types (reference):', JSON.stringify(counts));
console.log('time per block: reference %s ms, port %s ms (budget %s ms)', (tA / blocks).toFixed(3), (tB / blocks).toFixed(3), (BLOCK / SR * 1000).toFixed(3));
process.exit(worst / peak < 1e-4 && msgDiff === -1 && sa === sb && ma.length === mb.length ? 0 : 1);
