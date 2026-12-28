const LICH_SIMPLE = ['playing', 'kickOn', 'hatsOn', 'padOn', 'polyOn', 'bassOn', 'attack', 'release', 'gain', 'kickVol', 'padVol', 'polyVol', 'bassVol', 'hatsVol', 'echoAmt', 'cutoff', 'reso', 'hatTone', 'kSub', 'kPunch', 'kDecay', 'kDrive', 'kAttack', 'kHarm', 'matrixAmt', 'bpm', 'stepPos', 'lastStep', 'padStep', 'padMode', 'padGateOn', 'padKbHeld', 'padVoices', 'egAmt', 'egDec', 'padRel', 'bassDecK', 'phone', 'snareVol'];
function mkSt() { return { c: 0, p: 0, f: 1.0, gs: 1.0, gt: 1.0, midi: 0, freq: 0.0, phase: 0.0, env: 0.0, gate: false, auto: false, eg: 0.0, acc: 0, slideTo: 0.0 }; }
class LichProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.wasmInit(options && options.processorOptions);
    this.N = 1024;
    this.currL = [0,1,2,3,4].map(() => new Float32Array(this.N));
    this.currR = [0,1,2,3,4].map(() => new Float32Array(this.N));
    this.bassSlot = 2;
    // session: 7 tracks (kick, hats, bass, acid, pad, poly, keys) by 8 scenes; clip i = track * 8 + scene. Every clip is a ring of 256 note events (step, note, length, velocity, targets), allocated once; any number of clips plays at the same time
    this.clips = Array.from({ length: 56 }, () => ({ on: false, auto: false, bars: 1, snd: -1, n: 0, head: 0, step: new Int16Array(256), note: new Uint8Array(256), dur: new Uint16Array(256), vel: new Uint8Array(256), tg: new Uint8Array(256), skip: new Int32Array(256) }));
    this.cOn = new Uint8Array(56); this.cQ = new Int8Array(56).fill(-1); this.cStart = new Int32Array(56); this.armT = -1; this.armS = -1; this.focus = new Int8Array(7).fill(-1);
    this.offN = 0; this.offT = new Int8Array(64); this.offNote = new Uint8Array(64); this.offLeft = new Int32Array(64); this.offTg = new Uint8Array(64); this.offSlot = new Int8Array(64);
    this.padSlot = 1; this.polySlot = 3; this.kickSlot = 0; this.hatGain = 2.0; this.hatSlotNow = 61;
    this.hStep = new Int16Array(128).fill(-1); this.hOn = new Float64Array(128); this.clipPad = 0; this.clipAbs = -1; this.hatKb = false;

    this.voices = []; this.heldNotes = []; this.latchNotes = [];
    this.attack = 0.025; this.release = 0.18; this.gain = 0.42;

    this.playing = true; this.holdOn = false;
    this.kickOn = false; this.kickVol = 0.75; this.smKickVol = 0.75; this.smPadVol = 0.52; this.smPolyVol = 0.18; this.smGain = 0.26; this.smEcho = 0.28; this.smHatsVol = 0.12; this.smHatTone = 0.89; this.smKSub = 47.0; this.smKPunch = 140.0; this.smKDecay = 7.8; this.smKDrive = 2.1; this.smKAttack = 0.45; this.smMatrixAmt = 0.55; this.synHpL = 0.0; this.synHpR = 0.0; this.cutoff = 14000.0; this.smCutoff = 14000.0; this.reso = 0.15; this.smReso = 0.15; this.lpL1=0;this.lpL2=0;this.lpL3=0;this.lpL4=0; this.lpR1=0;this.lpR2=0;this.lpR3=0;this.lpR4=0;
    this.kSub = 47.0; this.kPunch = 140.0; this.kDecay = 7.8; this.kDrive = 2.1; this.kAttack = 0.45;
    this.kickPhase = 0.0; this.kickSubPhase = 0.0; this.kickTime = 1.0; this.kickLp = 0.0;

    this.hatsOn = false; this.hatsVol = 0.12; this.hatGroove = 0;
    this.hatClosedDec = 0.026; this.hatOpenDec = 0.22; this.hatTone = 0.89;
    this.hatEnv = 0.0; this.hatCurDec = 0.026; this.atk = { kick: 0, hats: 0, poly: 0, bass: 0, pad: 0 }; this.padRel = 0; this.hatRise = 1.0; this.polyRise = 1.0;
    // sustain level and release time of the instruments; a hit without a note off has a gate of one sixteenth, or lasts while a key is held
    this.sus = { kick: 0, pad: 1, acid: 1, poly: 0, bass: 0, hats: 0 }; this.rel = { kick: 0.05, poly: 0.06, bass: 0.03, hats: 0.03 }; this.dec = { acid: 0.18, pad: 0.18 };
    this.gateN = { kick: 0, poly: 0, hats: 0 }; this.hold = { kick: 0, poly: 0, hats: 0 }; this.padSus = 1.0; this.resoOf = {}; this.kin = {};
    this.phiOn = false; this.phi = {}; this.age = { kick: { n: 0 }, hats: { n: 0 }, poly: { n: 0 }, pad: { n: 0 } };
    this.hatPhases = new Float32Array(6);
    this.hatFreqs = [3284.8, 4870.4, 5913.6, 8363.2, 8640.0, 12800.0];
    this.hatSeed = 1234567;
    this.hatHp1In = 0.0; this.hatHp1Out = 0.0;
    this.hatHp2In = 0.0; this.hatHp2Out = 0.0;

    this.padOn = false; this.padChordMode = 0; this.padMetric = 0; this.padStep = 0; this.padVol = 0.28;
    this.padVoices = 8.0; this.smPadVoices = 8.0; this.padLpL = 0.0; this.padLpR = 0.0; this.padBpL = 0.0; this.padBpR = 0.0; this.padLerchPh = 0.0; this.choirRatios = Float32Array.from({length:256}, () => 1.0); this.choirWeights = Float32Array.from({length:256}, (_,v) => Math.pow(1+0.18*v, -0.55)); this.padCurFreqs = Float32Array.from({length:256}, () => 130.81); this.padPhases = Float32Array.from({length:256}, (_,i) => (i*0.618034)%1); this.padDetune = Float32Array.from({length:256}, (_,i) => (i*0.381966)%1); this.barCount = 0;

    this.polyOn = false; this.polyMode = 0; this.polyOct = 2; this.polyDiv = 2; this.polyPat = 0;
    
    const scales = new Array(
      new Array(0,2,3,5,7,9,10,12),
      new Array(0,2,3,7,8,12,14,15),
      new Array(0,1,4,5,7,8,10,12),
      new Array(0,5,7,10,12,17,19,22),
      new Array(0,2,4,6,7,9,11,12),
      new Array(0,1,5,7,10,12,13,17),
      new Array(0,3,7,11,12,15,19,23),
      new Array(0,4,6,7,11,12,16,18),
      new Array(0,3,6,7,10,12,15,18),
      new Array(0,7,12,14,15,19,22,24)
    );
    const shapes = new Array(
      new Array(0,1,2,3,4,5,6,7),
      new Array(0,2,4,6,7,5,3,1),
      new Array(0,4,2,5,3,6,4,7),
      new Array(0,0,4,0,7,0,5,4),
      new Array(0,3,1,4,2,5,3,6),
      new Array(0,2,1,3,2,4,5,7),
      new Array(0,5,3,6,4,7,2,1),
      new Array(0,3,5,7,6,4,2,1),
      new Array(0,6,3,7,4,5,2,1),
      new Array(0,2,4,1,3,5,2,6)
    );
    // the harmony and the melodies come from the tables: the harmonics of a table are the terms of the Lerch series, c_k = (a+k)^-s r^k
    this.tabV = [0, 0, 0, 0, 0]; this.specV = [-1, -1, -1, -1]; this.specRe = [0, 1, 2, 3].map(() => new Float64Array(32)); this.specIm = [0, 1, 2, 3].map(() => new Float64Array(32)); this.specMag = [0, 1, 2, 3].map(() => new Float64Array(32)); this.specRank = [[], [], [], []];
    this.cosT = new Float64Array(1024); this.sinT = new Float64Array(1024);
    for (let i = 0; i < 1024; i++) { this.cosT[i] = Math.cos(2.0 * Math.PI * i / 1024.0); this.sinT[i] = Math.sin(2.0 * Math.PI * i / 1024.0); }
    this.kHarm = 64.0;
    this.padMode = 0; this.padOnG = 0.0; this.padVib = new Float64Array(32).fill(1.0); this.vibT = 0.0; this.padGlide = 0.0008;
    this.bassOn = false; this.bassVol = 0.9; this.smBassVol = 0.9; this.bassV = Array.from({ length: 6 }, () => ({ st: mkSt(), phase: 0.0, freq: 98.0, env: 0.0, envS: 0.0, slot: 4, eg: 1.0, kb: false })); this.bassDecK = Math.exp(-1.0 / (0.075 * sampleRate));
    this.padTones = [110.0, 132.0, 165.0]; this.kbTones = [220.0, 264.0, 330.0]; this.padTarget = new Float64Array(32).fill(110.0); this.padDecayK = 0.9999; this.patCache = [null, null, null, null]; this.padGateOn = true; this.padGateEnv = 1.0; this.padGateTarget = 1.0;
    // pitches: the 12 keys of the piano (twelve equal steps), the 12 points of the unit circle. The tonic of a bar is one of them; above it the scale is always the same type: harmonic minor, or natural minor with the switch
    // scale: 0 chromatic (all twelve points), 1 harmonic minor, 2 natural minor
    this.SCALES = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0, 2, 3, 5, 7, 8, 11], [0, 2, 3, 5, 7, 8, 10]]; this.scaleMode = 0;

    this.polyDec = 0.99965; this.polyIdx = 0; this.polyVol = 0.24;
    this.polyPhase = 0.0; this.polyEnv = 0.0; this.polyFreq = 587.33;

    this.arpOn = false; this.arpMode = 1; this.arpOct = 2; this.arpDiv = 4; this.arpIdx = 0;
    this.loopOn = false; this.loopPat = 0; this.loopIdx = 0;
    this.bpm = 140.0; this.stepPos = 0.0; this.lastStep = -1;
    // song: an arrangement of 4 to 128 bars. songLayers[bar] has the bits kick 1, hats 2, bass 4, acid 8, pad 16; songFilt[bar] is a cutoff level 0..3; songKeys maps bar * 16 + step to [midi, length in steps]
    // mixer: gains of 8 channels (0 kick, 1 hats, 2 bass, 3 acid, 4 pad, 5 polylog, 6 keys, 7 master) set by the page, smoothed here; pk are the peaks that the page shows
    this.mxT = new Float64Array(8).fill(1.0); this.mx = new Float64Array(8).fill(1.0); this.pk = new Float64Array(8); this.mtN = 0;
    // the last 2048 samples of every instrument, sent to the SOUND view of the lab while it is on screen
    this.scopeOn = false; this.scopeW = 0; this.scope = Array.from({ length: 7 }, () => new Float32Array(2048));
    this.songOn = false; this.songBars = 16; this.songLayers = new Uint8Array(128); this.songFilt = new Uint8Array(128); this.songHarm = new Int8Array(128).fill(-1); this.songPat = new Int8Array(128).fill(-1); this.songKeys = new Map(); this.songBar = 0; this.keyOffs = []; this.songCut = [900.0, 2200.0, 5500.0, 14000.0];
    this.echoAmt = 0.28;
    this.lfo1Phase = 0.0; this.lfo2Phase = 0.0; this.matrixAmt = 0.55; this.matrixGrid = new Float32Array(48);
    // Band-limited tables: the cutoff is the order K of the partial sum of the Lerch series (levels of K_l = floor(512 2^(-l/2)) harmonics, chosen per
    // note from fc / f0 and the Nyquist frequency); a change of level is a 6 ms crossfade between two levels, never a jump. The window of the truncation
    // (GIBBS, q) is linear: q in [0, 1] is (1 - q) Fejer + q sharp partial sum, q in (1, 2] is the sharp one plus (q - 1) 4 emphasis (a peak at K).
    this.NL = 19;
    this.egAmt = 0.0; this.egDec = 0.25; this.polyEg = 0.0; this.polyKb = false; this.kickKb = false; this.kickKbF = 0.0;
    this.padKbF = 220.0; this.padKbHeld = false; this.padKbG = 0.0; this.kbTargets = 1;
    // cutoff, EG amount and EG decay of every instrument (kick, pad, acid, polylog, bass, hats); null: the common ones
    this.vcf = null; this.vcfCut = new Float64Array(6).fill(14000.0); this.padEg = 1.0;
    // the echo of every instrument (kick, pad, acid, polylog, bass, hats): a delay line per side, time and feedback of its own; feedback 0 is off
    if (this.cutoff === undefined) this.cutoff = 14000.0;
    if (this.reso === undefined) this.reso = 1.0;
    this.padModLast = 0.0;
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'slotTable') {
        const s = m.slot | 0;
        if (s > 4 && s !== 61 && m.from !== undefined) { this.kin[s] = m.from; this.eng._eng_kin(s, m.from); }
        this.ensureSlot(s, m.from);
        if (s === 4) this.bassSlot = 4;
        this.currL[s].set(m.L); this.currR[s].set(m.R);
        { const E = this.eng, hp = this.heapF32(), q = i => E._eng_pending_ptr(s, i) >> 2;
          hp.set(m.L, q(0)); hp.set(m.R, q(1));
          if (m.fL) { hp.set(m.fL, q(2)); hp.set(m.fR, q(3)); hp.set(m.sL, q(4)); hp.set(m.sR, q(5)); hp.set(m.eL, q(6)); hp.set(m.eR, q(7)); }
          E._eng_table_enqueue(s, m.fL ? 1 : 0); }
        this.tabV[s]++;
      } else if (m.type === 'envelopes') {
        // attack and release of the instruments, seconds; 0 keeps the built-in curve. The gain follows z^n with z = exp(-1 / (tau fs))
        Object.assign(this.atk, m.atk); Object.assign(this.sus, m.sus); Object.assign(this.rel, m.rel); Object.assign(this.dec, m.dec); this.phiOn = !!m.phiOn; this.phi = m.phi || {}; this.pushPhi();
        if (JSON.stringify(this.resoOf) !== JSON.stringify(m.reso)) { this.resoOf = m.reso; this.pushReso(); } this.padRel = m.padRel; this.bassDecK = Math.exp(-1.0 / (Math.max(0.005, m.bassDec) * sampleRate));
      } else if (m.type === 'scale') {
        this.scaleMode = Math.max(0, Math.min(2, (m.mode | 0))); this.patCache = [null, null, null, null];
      } else if (m.type === 'mix') {
        if (m.g) for (let c = 0; c < 8 && c < m.g.length; c++) { this.mxT[c] = Math.max(0.0, m.g[c]); this.eng._eng_mix_target(c, this.mxT[c]); }
      } else if (m.type === 'song') {
        this.songOn = !!m.on; this.songBars = Math.max(4, Math.min(128, m.bars | 0));
        this.songLayers.fill(0); this.songFilt.fill(0); this.songHarm.fill(-1); this.songPat.fill(-1);
        if (m.harm) for (let i = 0; i < 128 && i < m.harm.length; i++) this.songHarm[i] = m.harm[i];
        if (m.pat) for (let i = 0; i < 128 && i < m.pat.length; i++) this.songPat[i] = m.pat[i];
        if (m.layers) for (let i = 0; i < 128 && i < m.layers.length; i++) this.songLayers[i] = m.layers[i];
        if (m.filt) for (let i = 0; i < 128 && i < m.filt.length; i++) this.songFilt[i] = m.filt[i];
        this.songKeys = new Map();
        for (const k of (m.keys || [])) { const key = k[0] * 16 + k[1]; if (!this.songKeys.has(key)) this.songKeys.set(key, []); this.songKeys.get(key).push([k[2], Math.max(1, k[3] | 0), k[4] | 0]); }
        if (this.songBar >= this.songBars) this.songBar = 0;
      } else if (m.type === 'clip') {
        const i = m.t * 8 + m.s;
        this.clipLoad(i, m.clip);
        if (this.cOn[i] || this.cQ[i] >= 0) { if (!m.clip) this.clipSet(i, false, 0); else if (this.cOn[i]) this.clipLayer(m.t); this.clipPost(); }
      } else if (m.type === 'scope') {
        this.scopeOn = !!m.on; this.scopeW = 0;
      } else if (m.type === 'focus') {
        this.focus.set(m.f);
      } else if (m.type === 'launch') {
        this.clipRestart();
        for (const [t, s, on] of m.list) { const i = t * 8 + s; this.cQ[i] = on ? 1 : 0; if (!this.playing) this.clipSet(i, on, 0); }
        this.clipPost();
      } else if (m.type === 'arm') {
        this.armT = m.t; this.armS = m.s; this.hStep.fill(-1);
        if (m.t >= 0 && !this.cOn[m.t * 8 + m.s]) { this.clipRestart(); this.cQ[m.t * 8 + m.s] = 1; }
        this.updPadHeld(); this.clipPost();
      } else if (m.type === 'noteOn') {
        if (this.holdOn && this.heldNotes.length === 0) this.latchNotes = [];
        if (!this.heldNotes.includes(m.midi)) { this.heldNotes.push(m.midi); this.heldNotes.sort((a,b)=>a-b); }
        if (!this.latchNotes.includes(m.midi)) { this.latchNotes.push(m.midi); this.latchNotes.sort((a,b)=>a-b); }
        if (!this.arpOn || this.armT >= 0) this.playNote(m.midi, false, 0, this.liveTargets(), m.vel);
        this.updPadHeld();
        this.recOn(m.midi, m.vel);
      } else if (m.type === 'noteOff') {
        this.recOff(m.midi);
        this.heldNotes = this.heldNotes.filter(n => n !== m.midi);
        this.updPadHeld();
        if (!this.holdOn) {
          this.latchNotes = this.latchNotes.filter(n => n !== m.midi);
          this.eng._eng_voices_release(1, m.midi, -1, 0);
        }
      } else if (m.type === 'env') {
        this.attack = Math.max(0.005, m.attack); this.release = Math.max(0.02, m.release); this.gain = m.gain;
      } else if (m.type === 'kickParams') {
        this.kSub = m.kSub; this.kPunch = m.kPunch; this.kDecay = m.kDecay; this.kDrive = m.kDrive; if (m.kAttack !== undefined) this.kAttack = m.kAttack; if (m.kHarm !== undefined) this.kHarm = m.kHarm;
      } else if (m.type === 'matrix') {
        if (m.grid) { this.matrixGrid.set(m.grid); this.heapF32().set(this.matrixGrid, this.eng._eng_matrix_ptr() >> 2); }
        if (m.amount !== undefined) this.matrixAmt = m.amount;
      } else if (m.type === 'choirRatios' && m.ratios) { this.choirRatios.set(m.ratios); if (m.weights) this.choirWeights.set(m.weights); } else if (m.type === 'layers') {
        if (m.padOn && !this.padOn) this.eng._eng_pad_reset(); this.padOn = m.padOn; this.padChordMode = m.padChordMode || 0; this.padMetric = m.padMetric || 0; this.padVol = m.padVol; if (m.padVoices !== undefined) this.padVoices = Math.min(32.0, Math.max(1.0, m.padVoices));
        this.polyOn = m.polyOn; this.polyMode = m.polyMode || 0; this.polyOct = m.polyOct || 2;
        if (m.polyPat !== undefined) this.polyPat = m.polyPat;
        this.polyDiv = (m.polyDiv !== undefined ? m.polyDiv : 2); this.polyDec = m.polyDec || 0.99965; this.eng._eng_poly_dec(this.polyDec); this.polyVol = m.polyVol;
        if (m.snareVol !== undefined) this.snareVol = m.snareVol; if (m.bassPat !== undefined) this.bassPat = m.bassPat | 0; if (m.bassMetric !== undefined) this.bassMetric = m.bassMetric | 0;
        this.echoAmt = m.echoAmt; if (m.cutoff !== undefined) this.cutoff = m.cutoff; if (m.reso !== undefined) this.reso = m.reso;
        if (m.echoes) m.echoes.forEach((e, i) => this.eng._eng_echo(i, Math.min(this.eng._eng_echo_max(), Math.max(1, e[0] * sampleRate / 1000)), Math.min(0.9, Math.max(0, e[1])), 1 - Math.exp(-2 * Math.PI * Math.max(20, e[2]) / sampleRate))); if (m.padMode !== undefined) this.padMode = m.padMode | 0; if (m.bassOn !== undefined) this.bassOn = !!m.bassOn; if (m.bassVol !== undefined) this.bassVol = m.bassVol; if (m.padGate !== undefined) { this.padGateOn = !!m.padGate; if (!this.padGateOn) this.eng._eng_pad_gate_target(1.0); } if (m.vcf) { this.vcf = m.vcf; m.vcf.forEach((v, i) => this.eng._eng_vcf(i, v[0], v[1], v[2])); } if (m.egAmt !== undefined) this.egAmt = m.egAmt; if (m.egDec !== undefined) this.egDec = m.egDec; if (m.kbTargets !== undefined) this.kbTargets = m.kbTargets | 0;
      } else if (m.type === 'phone') {
        this.phone = m.on ? 1 : 0;
      } else if (m.type === 'seq') {
        if (m.playing && !this.playing) { this.stepPos = 0.0; this.lastStep = -1; this.cStart.fill(0); }
        this.playing = m.playing;
        if (!this.playing) this.eng._eng_voices_release(0, 0, -1, 0);
        if (!this.playing) { this.songRelease(); this.clipRelease(-1); this.hStep.fill(-1); }
        if (!m.holdOn && this.holdOn) {
          this.latchNotes = [...this.heldNotes];
          this.releaseManualExcept(this.heldNotes);
        }
        this.holdOn = m.holdOn; this.updPadHeld(); this.kickOn = m.kickOn; this.kickVol = m.kickVol;
        this.hatsOn = !!m.hatsOn;
        if (m.hatsVol !== undefined) this.hatsVol = m.hatsVol;
        if (m.hatClosedDec !== undefined) this.hatClosedDec = m.hatClosedDec;
        if (m.hatOpenDec !== undefined) this.hatOpenDec = m.hatOpenDec;
        if (m.hatTone !== undefined) this.hatTone = m.hatTone;
        if (m.hatGroove !== undefined) this.hatGroove = m.hatGroove;
        this.arpOn = m.arpOn; this.arpMode = m.arpMode || 0; this.arpOct = m.arpOct || 2;
        if (m.arpDiv !== undefined) this.arpDiv = m.arpDiv;
        this.loopOn = m.loopOn; this.loopPat = m.loopPat || 0; this.bpm = m.bpm; this.snareOn = !!m.snareOn;
      }
      if (this.songOn && this.playing && m.type !== 'song') this.songApply(this.songBar);
      this.pushParams();
    };
  }

  // the layers and the filter of a bar of the song; the buttons of the page are overridden while the song is on
  songApply(bar) {
    const L = this.songLayers[bar];
    this.kickOn = !!(L & 1); this.hatsOn = !!(L & 2); this.bassOn = !!(L & 4); this.loopOn = !!(L & 8); this.padOn = !!(L & 16);
    this.cutoff = this.songCut[this.songFilt[bar] & 3];
    if (this.songPat[bar] >= 0) this.loopPat = this.songPat[bar];
  }
  // at every step: the bar is posted to the page; with the song on, the layers change at the first step of a bar and the notes of the keys track are played
  songStep(cs) {
    const bar = Math.floor(this.stepPos / 16.0) % this.songBars;
    if (cs === 0) { this.songBar = bar; if (this.songOn) this.songApply(bar); this.port.postMessage({ type: 'bar', bar }); }
    for (let i = this.keyOffs.length - 1; i >= 0; i--) {
      if (--this.keyOffs[i][1] <= 0) { const mi = this.keyOffs[i][0]; this.eng._eng_voices_release(1, mi, -1, this.heldNotes.includes(mi) ? 1 : 0); this.keyOffs.splice(i, 1); }
    }
    if (this.songOn) { const ev = this.songKeys.get(this.songBar * 16 + cs); if (ev) for (const e of ev) { this.playNote(e[0], false, 0, e[2]); this.keyOffs.push([e[0], e[1]]); } }
  }

  // c_k of a slot for k = 0..31 (the DFT of the table), and the harmonics 1..16 ranked by magnitude
  spec(s) {
    if (this.specV[s] === this.tabV[s]) return;
    this.specV[s] = this.tabV[s];
    const L = this.currL[s], R = this.currR[s], re = this.specRe[s], im = this.specIm[s], mg = this.specMag[s];
    for (let k = 0; k < 32; k++) {
      let a = 0.0, b = 0.0;
      for (let j = 0; j < 1024; j++) { const q = (k * j) & 1023, c = this.cosT[q], n = this.sinT[q]; a += L[j] * c + R[j] * n; b += R[j] * c - L[j] * n; }
      re[k] = a / 1024.0; im[k] = b / 1024.0; mg[k] = Math.hypot(re[k], im[k]);
    }
    const idx = []; for (let k = 1; k <= 16; k++) idx.push(k);
    idx.sort((x, y) => mg[y] - mg[x] || x - y);
    this.specRank[s] = idx;
  }
  fold(k) { return k / Math.pow(2.0, Math.floor(Math.log2(k))); }
  // the tonic (midi, in [lo, lo+12)): the lowest key held, else the pitch class given by the phase of c_1 of the pad table
  // the semitones above the tonic of the seven degrees of the scale
  scaleOffsets() { return this.SCALES[this.scaleMode]; }
  // the chords of the pad are built on seven degrees: with the chromatic palette they take the degrees of the harmonic minor
  chordOffsets() { return this.SCALES[this.scaleMode === 0 ? 1 : this.scaleMode]; }
  tonicMidi(lo) {
    const held = this.holdOn ? this.latchNotes : this.heldNotes;
    let pc;
    if (held.length > 0) pc = ((Math.round(held[0]) % 12) + 12) % 12;
    else if (this.songOn && this.songHarm[this.songBar] >= 0) pc = this.songHarm[this.songBar];   // the song sets the tonic of the bar (a key held on the keyboard wins)
    else { this.spec(1); pc = Math.min(11, Math.floor((Math.atan2(this.specIm[1][1], this.specRe[1][1]) + Math.PI) / (2.0 * Math.PI) * 12.0)); }
    return lo + (((pc - lo) % 12) + 12) % 12;
  }
  // 16 steps from 16 points of the circle of a table: the phase picks one of the points of the scale (all twelve, or the seven of the harmonic or natural minor) from the tonic of the bar, in twelve equal steps and the octave (sin of the phase), the modulus the rests and the accents, a small step of the phase makes a slide
  lerchPattern(slot, id, lo) {
    const tonic = this.tonicMidi(lo), key = this.tabV[slot] + '|' + id + '|' + tonic, c = this.patCache[slot];
    if (c && c.key === key) return c.notes;
    const L = this.currL[slot], R = this.currR[slot], stride = [1, 3, 5, 7, 9, 11, 13, 15][id & 7], off = Math.round(1024 * id / 65);
    const mag = [], arg = [];
    for (let n = 0; n < 16; n++) { const j = (off + stride * n * 64) & 1023; mag.push(Math.hypot(L[j], R[j])); arg.push(Math.atan2(R[j], L[j])); }
    const srt = mag.slice().sort((x, y) => x - y), lowM = srt[4], highM = srt[12];
    const notes = []; notes.acc = []; notes.sld = []; const sof = this.scaleOffsets();
    for (let n = 0; n < 16; n++) {
      if (mag[n] < lowM) { notes.push(null); notes.acc.push(false); notes.sld.push(false); continue; }
      const deg = Math.min(sof.length - 1, Math.floor((arg[n] + Math.PI) / (2.0 * Math.PI) * sof.length));
      notes.push(tonic + sof[deg] + (Math.sin(arg[n]) > 0.8 ? 12.0 : 0.0));
      notes.acc.push(mag[n] >= highM);
      notes.sld.push(n > 0 && notes[n - 1] !== null && notes[n - 1] !== notes[n] && Math.abs(arg[n] - arg[n - 1]) < 0.7);
    }
    this.patCache[slot] = { key, notes };
    return notes;
  }
  // the rhythm of the pad: 16 gates, open where the modulus of the table at that point of the circle is above its median
  padGatePattern() {
    const L = this.currL[1], R = this.currR[1], mag = [];
    for (let n = 0; n < 16; n++) { const j = n * 64; mag.push(Math.hypot(L[j], R[j])); }
    const med = mag.slice().sort((x, y) => x - y)[8];
    return mag.map(m => m >= med);
  }
  updPadHeld() { this.padKbHeld = this.clipPad > 0 || ((this.liveTargets() & 2) !== 0 && (this.holdOn ? this.latchNotes.length : this.heldNotes.length) > 0); }
  // one note to the instruments chosen for the keys (1 lead, 2 pad, 4 poly, 8 kick, 16 bass, 32 hats): the keyboard and the arpeggiator share them
  // the table of an instrument: the one of a sounding clip with its own sound (auto patterns), or the one of the instrument
  layerSlot(t, dflt) {
    for (let i = t * 8; i < t * 8 + 8; i++) if (this.cOn[i] && this.clips[i].auto && this.clips[i].snd >= 0) return this.clips[i].snd;
    return dflt;
  }
  // slot: the table of the clip that plays the note; without it a live note takes the sound of the last clicked clip of the instrument, an auto note the one of its layer
  slotFor(slot, auto, t, dflt) { return slot >= 0 ? slot : (auto ? this.layerSlot(t, dflt) : (this.focus[t] >= 0 ? this.focus[t] : dflt)); }
  playNote(midi, auto, acc, targets, vel, slot) {
    const g = (vel || 100) / 100, t = targets || this.kbTargets, freq = 440.0 * Math.pow(2.0, (midi - 69) / 12.0);
    if (t & 1) { this.eng._eng_voice_on(midi, auto ? 1 : 0, (acc || vel >= 112) ? 1 : 0, this.slotFor(slot, auto, 3, 2), (t & 64) ? 1 : 0); }
    if (t & 2) {
      this.eng._eng_pad_note(this.slotFor(slot, auto, 4, 1), freq); this.kbTones = [freq, freq * 1.2, freq * 1.5]; this.padKbHeld = true;
    }
    if (t & 4) { this.polyFreq = freq; this.eng._eng_poly_hit(this.slotFor(slot, auto, 5, 3), freq, g, 1); }
    if (t & 8) this.eng._eng_kick_hit(this.slotFor(slot, auto, 0, 0), Math.min(170.0, Math.max(32.0, freq * 0.25)), 1);
    if (t & 16) this.eng._eng_bass_note(this.slotFor(slot, auto, 2, this.bassSlot), freq, g);
    if (t & 32) { if (Math.round(midi) === 38) this.eng._eng_snare_hit(g); else this.eng._eng_hat_hit(0.95 * g, Math.max(0.010, this.hatClosedDec), this.slotFor(slot, auto, 1, 61), 1); }
  }
  // ---- session clips ----
  // the instrument of a track; KEYS keeps the choice made on the keyboard
  trackTargets(t, own) { return t === 6 ? (own || this.kbTargets) : [8, 32, 16, 65, 2, 4][t]; }
  liveTargets() { return this.armT >= 0 ? this.trackTargets(this.armT, 0) : this.kbTargets; }
  // with nothing sounding, a launch starts at once instead of waiting for the next bar
  clipRestart() {
    if (this.playing && this.cOn.every(v => !v) && this.cQ.every(v => v < 0) && !(this.kickOn || this.hatsOn || this.bassOn || this.loopOn || this.padOn || this.polyOn)) { this.stepPos = 0.0; this.lastStep = -1; }
  }
  // the layer of a track is on while one of its sounding clips has the auto pattern
  clipLayer(t) {
    if (t > 5) return;
    let on = false;
    for (let i = t * 8; i < t * 8 + 8; i++) if (this.cOn[i] && this.clips[i].auto) on = true;
    this[['kickOn', 'hatsOn', 'bassOn', 'loopOn', 'padOn', 'polyOn'][t]] = on;
    this.port.postMessage({ type: 'clipLayer', t, on });
  }
  // the index of a new event: the same step and note are written over, a full ring loses its oldest event
  clipPut(c, step, note, dur, vel, tg) {
    let i = 0;
    while (i < c.n && !(c.step[i] === step && c.note[i] === note)) i++;
    if (i === c.n) { if (c.n < 256) c.n++; else { i = c.head; c.head = (c.head + 1) & 255; } }
    c.step[i] = step; c.note[i] = note; c.dur[i] = dur; c.vel[i] = vel; c.tg[i] = tg; c.skip[i] = -1;
    return i;
  }
  clipLoad(i, k) {
    const c = this.clips[i];
    c.on = !!k; c.n = 0; c.head = 0; c.snd = -1;
    if (!k) return;
    c.auto = !!k.auto; c.bars = k.bars; c.snd = k.slot === undefined ? -1 : k.slot;
    for (const e of k.notes) this.clipPut(c, e[0], e[1], e[2], e[3], e[4]);
  }
  clipSend(i) {
    const c = this.clips[i], notes = [];
    for (let j = 0; j < c.n; j++) { const q = (c.head + j) % c.n; notes.push([c.step[q], c.note[q], c.dur[q], c.vel[q], c.tg[q]]); }
    this.port.postMessage({ type: 'clipNotes', t: i >> 3, s: i & 7, notes });
  }
  clipSet(i, on, abs) {
    const was = this.cOn[i], now = on && this.clips[i].on ? 1 : 0;
    this.cQ[i] = -1;
    if (!was && !now) return;
    if (was && now) return;
    this.clipRelease(i); this.cOn[i] = now; this.cStart[i] = abs; this.clipLayer(i >> 3);
  }
  // release the sounding event o and close the hole with the last one
  clipOff(o) {
    const tg = this.offTg[o], midi = this.offNote[o], sl = this.offSlot[o], l = --this.offN;
    if ((tg & 1) && !this.heldNotes.includes(midi)) this.eng._eng_voices_release(1, midi, sl, 0);
    this.offT[o] = this.offT[l]; this.offNote[o] = this.offNote[l]; this.offLeft[o] = this.offLeft[l]; this.offTg[o] = this.offTg[l]; this.offSlot[o] = this.offSlot[l];
    if (tg & 2) { this.clipPad--; this.updPadHeld(); }
  }
  clipRelease(i) {
    for (let o = this.offN - 1; o >= 0; o--) if (i < 0 || this.offT[o] === i) this.clipOff(o);
  }
  clipPost() {
    const pos = new Array(56).fill(0);
    for (let i = 0; i < 56; i++) if (this.cOn[i]) pos[i] = Math.max(0, this.clipAbs - this.cStart[i]) % (this.clips[i].bars * 16);
    this.port.postMessage({ type: 'clipPos', on: Array.from(this.cOn), queued: Array.from(this.cQ), pos });
  }
  clipStep(abs) {
    this.clipAbs = abs;
    if (abs % 16 === 0) for (let i = 0; i < 56; i++) if (this.cQ[i] >= 0) this.clipSet(i, this.cQ[i] === 1, abs);
    for (let o = this.offN - 1; o >= 0; o--) if (--this.offLeft[o] <= 0) this.clipOff(o);
    for (let i = 0; i < 56; i++) {
      if (!this.cOn[i]) continue;
      const c = this.clips[i], t = i >> 3, p = (abs - this.cStart[i]) % (c.bars * 16);
      for (let j = 0; j < c.n; j++) {
        if (c.step[j] !== p || c.skip[j] === abs) continue;
        const tg = this.trackTargets(t, c.tg[j]), dflt = t === 2 ? this.bassSlot : [0, 61, 4, 2, 1, 3, -1][t], sl = c.snd >= 0 ? c.snd : dflt;
        if (this.offN === 64) this.clipOff(0);
        const o = this.offN++;
        this.offT[o] = i; this.offNote[o] = c.note[j]; this.offLeft[o] = c.dur[j]; this.offTg[o] = tg; this.offSlot[o] = sl;
        if (tg & 2) this.clipPad++;
        this.playNote(c.note[j], false, 0, tg, c.vel[j], sl);
      }
    }
    this.clipPost();
  }
  // recording: the note goes to the nearest sixteenth of the armed clip while it plays, its length is set at the release
  recOn(midi, vel) {
    const t = this.armT, i = t * 8 + this.armS;
    if (t < 0 || !this.playing || !this.cOn[i]) return;
    const c = this.clips[i], L = c.bars * 16, q = Math.round(this.stepPos - this.cStart[i]), step = ((q % L) + L) % L;
    // a held note of the same pitch ends where the new one starts
    for (let j = 0; j < c.n; j++) if (c.note[j] === midi && c.step[j] < step && c.step[j] + c.dur[j] > step) c.dur[j] = step - c.step[j];
    const e = this.clipPut(c, step, midi, 1, vel || 100, t === 6 ? this.kbTargets : 0);
    if (q + this.cStart[i] > this.clipAbs) c.skip[e] = q + this.cStart[i];
    this.hStep[midi] = step; this.hOn[midi] = this.stepPos;
    this.clipSend(i);
  }
  recOff(midi) {
    const step = this.hStep[midi];
    if (step < 0 || this.armT < 0) return;
    this.hStep[midi] = -1;
    const i = this.armT * 8 + this.armS, c = this.clips[i];
    for (let j = 0; j < c.n; j++) if (c.step[j] === step && c.note[j] === midi) c.dur[j] = Math.max(1, Math.min(c.bars * 16, Math.round(this.stepPos - this.hOn[midi])));
    this.clipSend(i);
  }
  onClockStep(step) {
    if (step === 0) this.barCount++;
    this.padStep++;
    if (this.bassOn && this.bassPat > 0) {
      // a melody of the bass from the table of the bass: 16 notes over a cycle of the chosen metric (a cycle shorter than 16 steps against the bar is a polyrhythm)
      const cyc = [32, 16, 12, 10, 14, 11, 13, 3, 5, 7, 64, 8][this.bassMetric % 12] || 16, pat = this.lerchPattern(4, this.bassPat % 65, 31), pos = this.padStep % cyc % 16, nb = pat[pos];
      if (nb !== null) this.eng._eng_bass_hit(0, this.layerSlot(2, this.bassSlot), 440.0 * Math.pow(2.0, (nb - 69) / 12.0), pat.acc[pos] ? 1.0 : 0.58, 0);
    } else if (this.bassOn && (step === 3 || step === 11 || step === 14)) this.eng._eng_bass_hit(0, this.layerSlot(2, this.bassSlot), 440.0 * Math.pow(2.0, (this.tonicMidi(43) - 69.0) / 12.0), step === 3 ? 0.58 : 1.0, 0);
    if (!(this.padGateOn && this.padMode === 0)) this.eng._eng_pad_gate_target(1.0);
    else if (this.padGatePattern()[step & 15] && !(this.kickOn && this.playing && step % 4 === 0)) this.eng._eng_pad_gate_target(1.0);

    const metDivs = new Array(8, 4, 3, 2, 1);
    const arpStepDiv = metDivs[this.arpDiv % 5] || 1;

    if (step % arpStepDiv === 0) {
      if (!this.loopOn) this.eng._eng_voices_release(0, 0, -1, 0);
      if (this.loopOn) {
        const octShift = (Math.max(1, Math.round(this.arpOct)) - 2) * 12;
        const pat = this.lerchPattern(2, this.loopPat % 65, 36), ii = (this.loopIdx++) & 15, nb = pat[ii];
        let slid = false;
        if (nb !== null && pat.sld[ii]) slid = !!this.eng._eng_voice_slide(440.0 * Math.pow(2.0, (nb + octShift - 69) / 12.0), pat.acc[ii] ? 1 : 0);
        if (!slid) {
          this.eng._eng_voices_release(0, 0, -1, 0);
          if (nb !== null) this.playNote(nb + octShift, true, pat.acc[ii], 1);   // the ACID SEQ always plays the acid
        }
      } else if (this.arpOn) {
        const src = this.holdOn ? this.latchNotes : this.heldNotes;
        if (src.length > 0) {
          const pool = [];
          for (let o = 0; o < this.arpOct; o++) for (const n of src) pool.push(n + o * 12);
          const L = pool.length, k = this.arpIdx++;
          let pick = 0;
          if (this.arpMode === 0) {
            const cyc = L > 1 ? (2 * L - 2) : 1, pos = k % cyc;
            pick = pos < L ? pos : (cyc - pos);
          } else if (this.arpMode === 1) {
            const tIdx = (k * 73) & 1023;
            pick = Math.floor(((Math.atan2(this.currR[2][tIdx], this.currL[2][tIdx]) + Math.PI) / (2.0 * Math.PI)) * L) % L;
          } else if (this.arpMode === 2) {
            const primes = new Array(2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37);
            pick = (k + primes[k % primes.length]) % L;
          } else {
            pick = ((k % 2 === 0) ? (k >> 1) : (L - 1 - ((k >> 1) % L))) % L;
          }
          this.playNote(pool[pick], true);
        }
      }
    }

    const stepDiv = metDivs[this.polyDiv % 5] || 2;
    if (this.polyOn && (step % stepDiv === 0)) {
      const base = this.lerchPattern(3, this.polyPat % 65, 57);
      const k = this.polyIdx++;
      let note = null;
      if (this.polyMode === 0) {
        const nb = base[k & 15];
        if (nb !== null) note = nb + ((k >> 4) % Math.max(1, this.polyOct)) * 12;
      } else {
        const uniq = Array.from(new Set(base.filter(x => x !== null))).sort((x, y) => x - y), pool = [];
        for (let o = 0; o < this.polyOct; o++) for (const n of uniq) pool.push(n + o * 12);
        const L = pool.length;
        let pick = 0;
        if (this.polyMode === 1) {
          const tIdx = (k * 89) & 1023;
          pick = Math.floor(((Math.atan2(this.currR[3][tIdx], this.currL[3][tIdx]) + Math.PI) / (2.0 * Math.PI)) * L) % L;
        } else if (this.polyMode === 2) {
          const primes = new Array(2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37);
          pick = (k + primes[k % primes.length]) % L;
        } else {
          pick = ((k % 2 === 0) ? (k >> 1) : (L - 1 - ((k >> 1) % L))) % L;
        }
        note = pool[pick];
      }
      if (note !== null) {
        this.polyFreq = 440.0 * Math.pow(2.0, (note - 69) / 12.0);
        this.eng._eng_poly_hit(this.layerSlot(5, 3), this.polyFreq, 1.0, 0);
      }
    }
  }

  // the engine: lich_dsp.wasm (C++ compiled to WebAssembly, the source is not public). Everything that is sound lives there; this file keeps the sequencer, the clips, the song and the messages.
  wasmInit(o) {
    const ex = new WebAssembly.Instance(new WebAssembly.Module(o.wasm), { env: { emscripten_notify_memory_growth() {} } }).exports;
    const E = {};
    for (const k in ex) E['_' + k] = ex[k];
    this.eng = E; this.mem = ex.memory;
    if (ex._initialize) ex._initialize();
    E._eng_init(sampleRate);
    this.pid = {};
    for (let i = 0, n = E._eng_param_count(); i < n; i++) { let p = E._eng_param_name(i), s = ''; const b = new Uint8Array(this.mem.buffer); while (b[p]) s += String.fromCharCode(b[p++]); this.pid[s] = i; }
    this.settled = false; this.padSwellV = 1.0; this.phone = 0; this.bassPat = 0; this.bassMetric = 1; this.snareOn = false; this.snareVol = 0.5;
  }
  heapF32() { return new Float32Array(this.mem.buffer); }
  heapF64() { return new Float64Array(this.mem.buffer); }
  // the parameters of the engine that the sequencer and the messages own; pushed at the start of a block, after a message and after the actions of a step
  pushParams() {
    const E = this.eng, id = this.pid, set = (n, v) => E._eng_set(id[n], v);
    for (const n of LICH_SIMPLE) set(n, +this[n]);
    set('heldCount', this.heldNotes.length); set('padSwell', this.padSwellV); set('padDecayK', this.padDecayK); set('vcfOn', this.vcf ? 1 : 0); set('phiOn', +this.phiOn); set('scopeOn', +this.scopeOn);
    for (const k of ['kick', 'hats', 'poly', 'bass', 'pad']) set('atk' + k[0].toUpperCase() + k.slice(1), this.atk[k]);
    for (const k of ['kick', 'pad', 'acid', 'poly', 'bass', 'hats']) set('sus' + k[0].toUpperCase() + k.slice(1), this.sus[k]);
    for (const k of ['kick', 'poly', 'bass', 'hats']) set('rel' + k[0].toUpperCase() + k.slice(1), this.rel[k]);
    for (const k of ['acid', 'pad']) set('dec' + k[0].toUpperCase() + k.slice(1), this.dec[k]);
  }
  pushReso() {
    for (let k = 0; k < 62; k++) { const q = this.resoOf && this.resoOf[k]; this.eng._eng_reso_of(k, q === undefined ? 0 : q, q === undefined ? 0 : 1); }
    this.eng._eng_blend_all();
  }
  pushPhi() {
    ['kick', 'hats', 'poly', 'pad', 'acid', 'bass'].forEach((k, i) => { const p = this.phi[k]; if (p) this.eng._eng_phi(i, 1, p[0], p[1], p[2], p[3], p[4]); else this.eng._eng_phi(i, 0, 0, 0, 0, 0, 0); });
  }
  // a slot beyond the four of the instruments (bass 4, one per clip with its own sound 5..60, hats 61): allocated at its first table, starting from the table it takes over from
  ensureSlot(s, from) {
    if (this.currL[s]) return;
    const f = from === undefined || !this.currL[from] ? (s === 4 ? 2 : 0) : from;
    this.currL[s] = Float32Array.from(this.currL[f]); this.currR[s] = Float32Array.from(this.currR[f]); this.tabV[s] = 0;
    this.eng._eng_slot_prepare(s, from === undefined ? -1 : from);
  }
  releaseManualExcept(list) {
    for (let q = 0; q < 128; q++) if (!list.includes(q)) this.eng._eng_voices_release(1, q, -1, 0);
  }
  songRelease() {
    for (const o of this.keyOffs) this.eng._eng_voices_release(1, o[0], -1, this.heldNotes.includes(o[0]) ? 1 : 0);
    this.keyOffs = [];
  }
  // the frequency each track is playing, for the MUSIC 3D panel: kick, hats (mean of the six), bass, acid, pad, poly, keys
  pitches() { const p = this.eng._eng_pitches() >> 3; return Array.from(this.heapF64().subarray(p, p + 7)); }
  // what the sequencer does at the start of a step (the order is the one of the engine before the port)
  stepActions(curStep) {
    this.songStep(curStep);
    this.clipStep(this.stepPos | 0);
    if (this.kickOn && (curStep % 4 === 0)) this.eng._eng_kick_hit(this.layerSlot(0, 0), 0, -1);
    if (this.snareOn && (curStep === 4 || curStep === 12)) this.eng._eng_snare_hit(1.0);
    if (this.hatsOn) {
      const g = this.hatGroove & 3, isOpen = (curStep % 4 === 2);
      let trig = false, vel = 0.0;
      if (g === 0) { trig = true; vel = isOpen ? 0.95 : ((curStep % 2 === 0) ? 0.36 : 0.22); }
      else if (g === 1) { trig = isOpen; vel = 0.95; }
      else if (g === 2) { const pat = new Array(0, 0.3, 0.95, 0.25, 0, 0.35, 0.95, 0, 0.25, 0.3, 0.95, 0.35, 0, 0.4, 0.95, 0.25); vel = pat[curStep]; trig = vel > 0.01; }
      else { trig = (curStep % 2 === 0); vel = isOpen ? 0.95 : 0.32; }
      if (trig) this.eng._eng_hat_hit(vel, isOpen ? Math.max(0.05, this.hatOpenDec) : Math.max(0.010, this.hatClosedDec), this.layerSlot(1, 61), -1);
    }
    this.onClockStep(curStep);
    this.port.postMessage({ type: 'step', step: curStep });
  }
  // once per block: the notes of the pad (from the tables and the bar), written to the engine
  padPlan() {
    const metSteps = new Array(32, 16, 12, 10, 14, 11, 13, 3, 5, 7, 64, 8);
    const mLen = metSteps[this.padMetric % 12] || 16;
    const cycleIdx = Math.floor(this.padStep / mLen);
    const phaseInMet = (this.padStep % mLen) / mLen;
    this.padSwellV = 0.35 + 0.65 * Math.sin(Math.PI * phaseInMet);

    let cPick = cycleIdx & 7;
    if (this.padChordMode === 1) cPick = 7 - (cycleIdx & 7);
    else if (this.padChordMode === 2 || this.padMetric === 11) {
      const re = this.currL[1][(cycleIdx * 137) & 1023], im = this.currR[1][(cycleIdx * 137) & 1023];
      cPick = Math.floor(((Math.atan2(im, re) + Math.PI) / (2.0 * Math.PI)) * 7.99) & 7;
    } else if (this.padChordMode === 3) {
      const primes = new Array(2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53);
      cPick = primes[cycleIdx & 15] & 7;
    }
    this.spec(1);
    const rk = this.specRank[1];
    const tonicHz = 440.0 * Math.pow(2.0, (this.tonicMidi(45) - 69.0) / 12.0), dg = rk.length ? (rk[cPick] - 1) % 7 : 0;
    const offs = this.chordOffsets();
    for (let i = 0; i < 3; i++) { const di = dg + 2 * i; this.padTones[i] = tonicHz * Math.pow(2.0, (offs[di % 7] + (di >= 7 ? 12 : 0)) / 12.0); }
    const tn = (this.padKbHeld || !this.padOn) ? this.kbTones : this.padTones;
    for (let v = 0; v < 32; v++) {
      const cr = this.choirRatios[v], lg = Math.log2(cr > 0.0 ? cr : 1.0), ro = Math.round(lg);
      this.padTarget[v] = tn[v % 3] * Math.pow(2.0, Math.max(-1, Math.min(1, ro)) + 0.04 * (lg - ro));
    }
    this.padDecayK = Math.exp(-1.0 / (0.42 * sampleRate * 60.0 / (Math.max(40.0, this.bpm) * 4.0)));
    this.heapF64().set(this.padTarget, this.eng._eng_pad_target_ptr() >> 3);
  }
  post(fl) {
    const E = this.eng;
    if (fl & 1) { const p = E._eng_peaks_ptr() >> 3; this.port.postMessage({ type: 'meters', v: Array.from(this.heapF64().subarray(p, p + 8)), hz: this.pitches() }); }
    if (fl & 2) { const h = this.heapF32(); this.port.postMessage({ type: 'scope', hz: sampleRate, x: [0, 1, 2, 3, 4, 5, 6].map(i => { const q = E._eng_scope_ptr(i) >> 2; return h.slice(q, q + 2048); }) }); }
  }
  // the audio: the engine runs in segments that end where a step of the sequencer begins, so that every hit starts at its own sample
  process(inputs, outputs) {
    const outL = outputs[0][0], outR = outputs[0][1], len = outL.length, E = this.eng;
    if (!this.settled) { E._eng_settle(); this.settled = true; }
    this.padPlan();
    this.pushParams();
    E._eng_block_begin(len);
    const stepInc = (this.bpm / 60.0) * 4.0 / sampleRate, po0 = E._eng_out_ptr(0) >> 2, po1 = E._eng_out_ptr(1) >> 2;
    let n = 0;
    while (n < len) {
      if (this.playing) {
        const curStep = (this.stepPos | 0) & 15;
        if (curStep !== this.lastStep) { this.lastStep = curStep; this.stepActions(curStep); this.pushParams(); }
      }
      let m = len - n;
      if (this.playing) { let p = this.stepPos + stepInc; m = 1; while (n + m < len && (((p | 0) & 15) === this.lastStep)) { p += stepInc; m++; } this.stepPos = p; }
      E._eng_run(m);
      const h = this.heapF32();
      outL.set(h.subarray(po0, po0 + m), n); outR.set(h.subarray(po1, po1 + m), n);
      n += m;
      const fl = E._eng_flags();
      if (fl) this.post(fl);
    }
    return true;
  }
}
// the values that the engine smooths (cutoff, volumes, ...) can be set from here too, as the tests do: p.smCutoff = x
['smKickVol', 'smPadVol', 'smPolyVol', 'smBassVol', 'smGain', 'smEcho', 'smCutoff', 'smReso', 'smHatsVol', 'smHatTone', 'smKSub', 'smKPunch', 'smKDecay', 'smKDrive', 'smKAttack', 'smMatrixAmt']
  .forEach((n, i) => Object.defineProperty(LichProcessor.prototype, n, { set(v) { this.eng._eng_sm_set(i, v); }, configurable: true }));
registerProcessor('lich-processor', LichProcessor);
