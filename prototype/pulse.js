/* דופק הארגון: כל הארגון כאורגניזם חי. כל נקודה רכיב, כל אור נע בקשה, והמוזיקה נוצרת מהתעבורה ומהמצב. */
'use strict';
(function () {
  /* ---------- deterministic layout ---------- */
  let seed = 20261204;
  const rng = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => { let u = 0; while (!u) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * rng()); };
  const TAU = Math.PI * 2;

  const SECT = [
    { id: 'digital', name: 'דיגיטל וערוצים', w: 1.15 },
    { id: 'acct', name: 'חשבונות ועו״ש', w: 1.25 },
    { id: 'pay', name: 'תשלומים', w: 1.0 },
    { id: 'cust', name: 'לקוח ו-KYC', w: .9 },
    { id: 'credit', name: 'אשראי והלוואות', w: 1.0 },
    { id: 'cap', name: 'שוק ההון', w: .8 },
    { id: 'ops', name: 'תפעול פנימי', w: .8 },
    { id: 'branch', name: 'סניפים', w: 1.05 }
  ];
  const RING = [
    { name: 'ערוצים', r0: .89, r1: 1, base: 60 },
    { name: 'כניסה', r0: .765, r1: .85, base: 20 },
    { name: 'אינטגרציה', r0: .615, r1: .725, base: 70 },
    { name: 'שירותים', r0: .445, r1: .575, base: 200 },
    { name: 'ליבה ותורים', r0: .29, r1: .405, base: 140 },
    { name: 'נתונים', r0: .13, r1: .25, base: 110 }
  ];
  RING.forEach(r => r.rm = (r.r0 + r.r1) / 2);
  const GAP = .26, PAD = .035, TW = SECT.reduce((s, x) => s + x.w, 0);
  let a = -Math.PI / 2 + GAP / 2;
  SECT.forEach((s, i) => { const span = (TAU - GAP) * s.w / TW; s.a0 = a + PAD / 2; s.a1 = a + span - PAD / 2; s.am = (s.a0 + s.a1) / 2; s.i = i; s.n = 0; a += span; });

  const TOTAL = 4812;
  const cells = [];
  let tot = 0;
  SECT.forEach(s => RING.forEach((r, k) => { const n = Math.round(r.base * s.w * TOTAL / (600 * TW)); cells.push({ s: s.i, k, n }); tot += n; }));
  cells.find(c => c.s === 1 && c.k === 3).n += TOTAL - tot;
  const N = TOTAL;
  const NX = new Float32Array(N), NY = new Float32Array(N), NS = new Float32Array(N), NP = new Float32Array(N), NF = new Float32Array(N);
  const NSEC = new Uint8Array(N), NRING = new Uint8Array(N);
  const CELL = SECT.map(() => RING.map(() => [0, 0]));
  let idx = 0;
  cells.forEach(c => {
    const s = SECT[c.s], r = RING[c.k], nc = Math.max(2, Math.round(c.n / 24));
    const cs = Array.from({ length: nc }, () => ({ a: s.a0 + .02 + rng() * (s.a1 - s.a0 - .04), r: r.r0 + .012 + rng() * (r.r1 - r.r0 - .024) }));
    CELL[c.s][c.k] = [idx, idx + c.n]; s.n += c.n;
    for (let j = 0; j < c.n; j++) {
      const cl = cs[Math.floor(rng() * nc)];
      let rr = cl.r + gauss() * .015, aa = cl.a + gauss() * .019 / Math.max(.2, rr);
      rr = Math.min(r.r1, Math.max(r.r0, rr)); aa = Math.min(s.a1, Math.max(s.a0, aa));
      NX[idx] = Math.cos(aa) * rr; NY[idx] = Math.sin(aa) * rr;
      NS[idx] = .8 + Math.pow(rng(), 3) * 2.4; NP[idx] = rng() * TAU; NF[idx] = .5 + rng() * 1.5;
      NSEC[idx] = c.s; NRING[idx] = c.k; idx++;
    }
  });

  /* the 21 known components become stars at their place in the organisation */
  const PSTAR = { web: ['digital', 0, .3], mobile: ['digital', 0, .7], branch: ['branch', 0, .5], imperva: ['digital', 1, .35], f5: ['digital', 1, .72], rawapi: ['digital', 2, .55], apic: ['acct', 2, .2], was: ['cap', 2, .5], profile: ['cust', 3, .5], account: ['acct', 3, .42], payments: ['pay', 3, .5], acctsync: ['acct', 3, .78], iisweb: ['digital', 3, .45], iisbr: ['branch', 3, .5], mq: ['acct', 4, .62], cics: ['acct', 4, .22], snifit: ['branch', 4, .5], db2ods: ['cust', 5, .45], db2zos: ['acct', 5, .5], sqlbr: ['branch', 5, .35], ghost: ['branch', 5, .8] };
  const STARS = Object.entries(PSTAR).map(([id, [sid, k, f]]) => { const s = SECT.find(x => x.id === sid), an = s.a0 + f * (s.a1 - s.a0); return { id, x: Math.cos(an) * RING[k].rm, y: Math.sin(an) * RING[k].rm, s: s.i, k }; });
  const STAR_ = Object.fromEntries(STARS.map((s, i) => [s.id, s]));
  const I1 = new Int8Array(N).fill(-1), W1 = new Float32Array(N), I2 = new Int8Array(N).fill(-1), W2 = new Float32Array(N);
  for (let i = 0; i < N; i++) STARS.forEach((s, j) => {
    const d2 = (NX[i] - s.x) ** 2 + (NY[i] - s.y) ** 2; if (d2 > .04) return;
    const w = Math.exp(-d2 / .0045);
    if (w > W1[i]) { I2[i] = I1[i]; W2[i] = W1[i]; I1[i] = j; W1[i] = w; } else if (w > W2[i]) { I2[i] = j; W2[i] = w; }
  });
  const SEV = { ok: 0, warn: .5, serious: .8, crit: 1, recover: -1 };
  const NC = new Uint8Array(N);
  let badCount = 0;
  function recolor() {
    const sv = STARS.map(s => SEV[E_[s.id].status]); badCount = 0;
    for (let i = 0; i < N; i++) {
      let h = 0, g = 0;
      if (I1[i] >= 0) { const v = sv[I1[i]] * W1[i]; if (v > h) h = v; if (-v > g) g = -v; }
      if (I2[i] >= 0) { const v = sv[I2[i]] * W2[i]; if (v > h) h = v; if (-v > g) g = -v; }
      NC[i] = h > .45 ? 2 : h > .18 ? 1 : g > .2 ? 3 : 0; if (NC[i] === 1 || NC[i] === 2) badCount++;
    }
  }
  recolor();
  const cellPick = (s, k) => { const [a0, a1] = CELL[s][k]; return a0 + Math.floor(Math.random() * (a1 - a0)); };
  const sectPick = () => { let r = Math.random() * TW; for (const s of SECT) { r -= s.w; if (r <= 0) return s.i; } return 0; };

  /* ---------- music ---------- */
  const MOODS = {
    calm: { name: 'רגוע', bpm: 62, filt: 1150, p: .3, wave: '124,192,232', chords: [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 57, 64]], scale: [57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83] },
    tense: { name: 'מתוח', bpm: 68, filt: 720, p: .36, wave: '242,176,74', chords: [[50, 57, 60, 65], [46, 53, 57, 62], [43, 50, 53, 58], [45, 52, 55, 61]], scale: [57, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84] },
    alarm: { name: 'אזעקה', bpm: 74, filt: 540, p: .42, wave: '255,107,107', chords: [[50, 57, 60, 65], [46, 53, 57, 62], [43, 50, 53, 58], [45, 52, 55, 61]], scale: [57, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84] },
    resolve: { name: 'החלמה', bpm: 64, filt: 1700, p: .38, wave: '79,217,154', chords: [[50, 57, 62, 66], [43, 50, 59, 62], [45, 52, 57, 61], [50, 57, 61, 64]], scale: [57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83] }
  };
  const moodNow = () => { const st = ENT.map(e => e.status); return st.includes('crit') ? 'alarm' : S.inc && S.inc.status === 'open' ? 'tense' : st.includes('recover') ? 'resolve' : 'calm'; };
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);

  const AUD = {
    ctx: null, on: false, voices: [], dr: null,
    init() {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
      const c = this.ctx = new C();
      this.master = c.createGain(); this.master.gain.value = 0;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
      this.master.connect(comp); comp.connect(c.destination);
      const n = c.sampleRate * 3.4, ir = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
      const verb = c.createConvolver(); verb.buffer = ir;
      const vg = c.createGain(); vg.gain.value = .55; verb.connect(vg); vg.connect(this.master);
      this.dry = c.createGain(); this.dry.gain.value = .75; this.dry.connect(this.master);
      this.bus = c.createGain(); this.bus.connect(this.dry); this.bus.connect(verb);
      this.padF = c.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 1100; this.padF.Q.value = .6;
      const pg = c.createGain(); pg.gain.value = .2; this.padF.connect(pg); pg.connect(this.bus);
      return true;
    },
    async start() {
      if (!this.ctx && !this.init()) return false;
      try { await this.ctx.resume(); } catch (e) { return false; }
      this.on = true; const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(this.master.gain.value, t); this.master.gain.linearRampToValueAtTime(.6, t + 1.6);
      COND.rebase(); const M = MOODS[COND.mood]; this.pad(M.chords[COND.ci], t + .05); this.filter(M.filt, t); this.drone(COND.mood === 'tense' || COND.mood === 'alarm', t);
      return true;
    },
    stop() {
      if (!this.ctx) return; const t = this.ctx.currentTime; this.on = false;
      this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(this.master.gain.value, t); this.master.gain.linearRampToValueAtTime(0, t + .7);
      setTimeout(() => { if (!this.on) { this.voices.forEach(v => v.o.forEach(o => { try { o.stop(); } catch (e) { } })); this.voices = []; if (this.dr) { this.dr.o.forEach(o => { try { o.stop(); } catch (e) { } }); this.dr = null; } this.ctx.suspend(); COND.rebase(); } }, 800);
    },
    bell(m, t, g = .08, dur = 2.4) {
      const c = this.ctx, f = midi(m), o1 = c.createOscillator(), o2 = c.createOscillator(), g1 = c.createGain(), g2 = c.createGain();
      o1.type = 'sine'; o1.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.756;
      g1.gain.setValueAtTime(.0001, t); g1.gain.exponentialRampToValueAtTime(g, t + .008); g1.gain.exponentialRampToValueAtTime(.0001, t + dur);
      g2.gain.setValueAtTime(.0001, t); g2.gain.exponentialRampToValueAtTime(g * .3, t + .005); g2.gain.exponentialRampToValueAtTime(.0001, t + dur * .3);
      o1.connect(g1); o2.connect(g2); g1.connect(this.bus); g2.connect(this.bus);
      o1.start(t); o2.start(t); o1.stop(t + dur + .05); o2.stop(t + dur + .05);
    },
    heart(t, s = 1) {
      [0, .17].forEach((d, i) => {
        const c = this.ctx, o = c.createOscillator(), g = c.createGain(), at = t + d;
        o.type = 'sine'; o.frequency.setValueAtTime(94, at); o.frequency.exponentialRampToValueAtTime(40, at + .16);
        g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.3 * s * (i ? .55 : 1), at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + .3);
        o.connect(g); g.connect(this.dry); o.start(at); o.stop(at + .34);
      });
    },
    pad(notes, t) {
      this.voices.forEach(v => { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .9); v.o.forEach(o => o.stop(t + 5)); });
      this.voices = notes.map(m => {
        const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + 2.6); g.connect(this.padF);
        const o = [0, 7, -6].map((det, i) => { const o = c.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = midi(m); o.detune.value = det; o.connect(g); o.start(t); return o; });
        return { g, o };
      });
    },
    filter(f, t) { this.padF.frequency.setTargetAtTime(f, t, 1.2); },
    drone(on, t) {
      const c = this.ctx;
      if (on && !this.dr) {
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
        const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + 3); f.connect(g); g.connect(this.bus);
        const o = [[38, 0, 'sawtooth'], [38, 13, 'sawtooth'], [51, 0, 'sine']].map(([m, det, ty]) => { const o = c.createOscillator(); o.type = ty; o.frequency.value = midi(m); o.detune.value = det; o.connect(f); o.start(t); return o; });
        this.dr = { g, o };
      } else if (!on && this.dr) { const d = this.dr; this.dr = null; d.g.gain.setTargetAtTime(0, t, .8); d.o.forEach(o => o.stop(t + 4)); }
    },
    chime(kind, t) {
      if (kind === 'acc') { this.bell(81, t, .07); this.bell(88, t + .2, .06); }
      else if (kind === 'good') { this.bell(74, t, .07); this.bell(78, t + .16, .06); this.bell(81, t + .32, .06); }
      else if (kind === 'crit') { this.bell(50, t, .1, 3); this.bell(51, t + .03, .06, 3); }
    }
  };

  /* the conductor keeps time on a 16th-note grid, even with the sound off, so the picture breathes with the music */
  const COND = {
    i: 0, ci: 0, nextChord: 32, mood: moodNow(), nextT: 0, iv: null, beatAt: 0,
    clock() { return AUD.on && AUD.ctx ? AUD.ctx.currentTime : performance.now() / 1000; },
    rebase() { this.nextT = this.clock() + .08; },
    run(on) { if (on && !this.iv) { this.rebase(); this.iv = setInterval(() => this.tick(), 30); } else if (!on && this.iv) { clearInterval(this.iv); this.iv = null; } },
    tick() { const now = this.clock(); let guard = 0; while (this.nextT < now + .12 && guard++ < 16) { this.step(this.nextT); this.nextT += 60 / MOODS[this.mood].bpm / 4; } if (this.nextT < now - 1) this.rebase(); },
    vis(type, t, d) { setTimeout(() => PV.event(type, d), Math.max(0, (t - this.clock()) * 1000)); },
    step(t) {
      const i = this.i++;
      if (i % 4 === 0) {
        const m = moodNow();
        if (m !== this.mood) { this.mood = m; this.ci = 0; this.nextChord = i + 32; const M = MOODS[m]; if (AUD.on) { AUD.pad(M.chords[0], t); AUD.filter(M.filt, t); AUD.drone(m === 'tense' || m === 'alarm', t); } this.vis('mood', t, m); }
        else if (i >= this.nextChord) { this.nextChord = i + 32; this.ci = (this.ci + 1) % 4; if (AUD.on) AUD.pad(MOODS[m].chords[this.ci], t); }
        if (AUD.on) AUD.heart(t, this.mood === 'alarm' ? 1.25 : 1);
        this.vis('beat', t);
      }
      const M = MOODS[this.mood];
      const p = M.p * (i % 4 === 0 ? 1.3 : i % 2 === 0 ? 1 : .65);
      if (Math.random() < p) {
        const s = sectPick(), k = 3 + Math.floor(Math.random() * 3), sc = M.scale;
        const m = sc[(s + (5 - k) * 3 + Math.floor(Math.random() * 3)) % sc.length];
        if (AUD.on) AUD.bell(m, t, .045 + Math.random() * .035);
        this.vis('note', t, { s, k, bad: false });
      }
      if (this.mood === 'alarm' && i % 4 === 2 && Math.random() < .55) {
        if (AUD.on) AUD.bell([50, 51, 53][Math.floor(Math.random() * 3)], t, .05, 1.4);
        this.vis('note', t, { s: 1, k: 2 + Math.floor(Math.random() * 2), bad: true });
      }
    }
  };
  on('feed', it => { if (AUD.on && it.kind && ['acc', 'good', 'crit'].includes(it.kind)) AUD.chime(it.kind, COND.nextT); });
  let fanfare = false;
  on('inc', () => {
    if (S.inc && S.inc.status === 'resolved' && !fanfare) { fanfare = true; if (AUD.on) { const t = COND.nextT, st = 60 / MOODS.resolve.bpm / 4; [62, 66, 69, 74, 78, 81].forEach((m, j) => AUD.bell(m, t + j * st, .07, 3)); } }
    if (S.inc && S.inc.status !== 'resolved') fanfare = false;
  });

  /* ---------- the picture ---------- */
  const SPR = {};
  [['base', '143,208,245'], ['white', '255,255,255'], ['red', '255,107,107'], ['amber', '242,176,74'], ['green', '79,217,154'], ['acc', '124,192,232']].forEach(([k, c]) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(.18, `rgba(${c},.85)`); g.addColorStop(.42, `rgba(${c},.22)`); g.addColorStop(1, `rgba(${c},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); SPR[k] = cv;
  });
  const NSPR = [SPR.base, SPR.amber, SPR.red, SPR.green];
  const STSPR = { ok: SPR.white, warn: SPR.amber, serious: SPR.amber, crit: SPR.red, recover: SPR.green };
  const FONT = '"IBM Plex Sans Hebrew",system-ui,sans-serif';
  const agentHot = g => g.busy || !['ok', 'recover'].includes(E_[g.node].status);

  const PV = {
    on: false, raf: 0, w: 0, h: 0, dpr: 1, R: 1, cx: 0, cy: 0, px: new Float32Array(N), py: new Float32Array(N),
    parts: [], flashes: [], waves: [], comets: {}, time: 0, last: 0, beat: 0, hover: null, stat: null, spawnAcc: 0, linkAcc: {},
    event(type, d) {
      if (!this.on) return;
      if (type === 'beat') { this.beat = 1; if (!REDUCE) this.waves.push({ t: this.time, c: MOODS[COND.mood].wave }); }
      else if (type === 'note') {
        const i = cellPick(d.s, d.k); const bad = d.bad || NC[i] === 2;
        this.flashes.push({ i, t: this.time, spr: bad ? SPR.red : SPR.white });
        if (!REDUCE) { const j = cellPick(d.s, Math.random() < .6 ? 0 : 1); this.parts.push({ x0: NX[i], y0: NY[i], x1: NX[j], y1: NY[j], t: 0, dur: 1.5 + Math.random() * .6, spr: bad ? SPR.red : SPR.acc, sz: 5 }); }
      } else if (type === 'mood') this.moodUI();
    },
    moodUI() { const m = $('#pv-mood'); if (m) { const M = MOODS[COND.mood]; m.innerHTML = `<i style="background:rgb(${M.wave})"></i>${M.name} <span dir="ltr">${M.bpm} BPM</span>`; } },
    resize() {
      const cv = this.cv; if (!cv) return; const r = cv.getBoundingClientRect(); if (!r.width) return;
      this.w = r.width; this.h = r.height; this.dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(this.w * this.dpr); cv.height = Math.round(this.h * this.dpr);
      const side = this.side && getComputedStyle(this.side).position === 'absolute' ? this.side.offsetWidth + 40 : 0;
      this.small = this.w < 640;
      if (side) { const aw = this.w - side; this.cx = aw / 2; this.cy = this.h / 2 - 18; this.R = Math.max(90, Math.min(aw / 2 - 40, this.h / 2 - 62)); }
      else { this.cx = this.w / 2; this.cy = this.h / 2; this.R = Math.max(80, Math.min(this.w, this.h) / 2 - (this.small ? 30 : 40)); }
      for (let i = 0; i < N; i++) { this.px[i] = this.cx + NX[i] * this.R; this.py[i] = this.cy + NY[i] * this.R; }
      this.buildStatic();
    },
    X(u) { return this.cx + u * this.R; }, Y(v) { return this.cy + v * this.R; },
    /* a label rendered flat by the browser (so Hebrew, Latin and digits keep their order), then bent along the rim strip by strip */
    arcLabel(x, name, count, am, r) {
      const dpr = this.dpr, fs = this.small ? 10.5 : 12.5, h = Math.ceil(fs * 1.6);
      const t = this.lab = this.lab || document.createElement('canvas'), c = t.getContext('2d');
      const f1 = `600 ${fs}px ${FONT}`, f2 = `500 ${fs - 1}px "IBM Plex Mono",monospace`;
      c.font = f1; const w1 = c.measureText(name).width; c.font = f2; const w2 = c.measureText(count).width;
      const w = Math.ceil(w1 + 7 + w2 + 2);
      t.width = w * dpr; t.height = h * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textBaseline = 'middle'; c.direction = 'rtl'; c.textAlign = 'right';
      c.font = f1; c.fillStyle = 'rgba(232,240,248,.94)'; c.fillText(name, w - 1, h / 2 + .5);
      c.font = f2; c.fillStyle = 'rgba(124,192,232,.85)'; c.fillText(count, w - 1 - w1 - 7, h / 2 + .5);
      const upper = Math.sin(am) < .12, span = w / r, step = 1.5;
      for (let sx = 0; sx < w; sx += step) {
        const u = (sx + step / 2) / w - .5, an = upper ? am + u * span : am - u * span;
        x.save(); x.translate(this.cx + Math.cos(an) * r, this.cy + Math.sin(an) * r); x.rotate(upper ? an + Math.PI / 2 : an - Math.PI / 2);
        x.drawImage(t, sx * dpr, 0, step * dpr, h * dpr, -step / 2 - .25, -h / 2, step + .5, h); x.restore();
      }
    },
    buildStatic() {
      const c = this.st = this.st || document.createElement('canvas'); c.width = this.w * this.dpr; c.height = this.h * this.dpr;
      const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const { cx, cy, R } = this;
      const bg = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(this.w, this.h) * .7); bg.addColorStop(0, '#0f1d30'); bg.addColorStop(.55, '#080f19'); bg.addColorStop(1, '#04070c');
      x.fillStyle = bg; x.fillRect(0, 0, this.w, this.h);
      RING.forEach((r, k) => {
        x.beginPath(); x.arc(cx, cy, r.r1 * R, 0, TAU); x.arc(cx, cy, r.r0 * R, 0, TAU, true);
        x.fillStyle = k % 2 ? 'rgba(124,192,232,.018)' : 'rgba(124,192,232,.04)'; x.fill();
      });
      x.strokeStyle = 'rgba(124,192,232,.07)'; x.lineWidth = 1;
      RING.forEach(r => { x.beginPath(); x.arc(cx, cy, r.rm * R, 0, TAU); x.stroke(); });
      x.strokeStyle = 'rgba(255,255,255,.05)';
      const sep = an => { x.beginPath(); x.moveTo(cx + Math.cos(an) * .1 * R, cy + Math.sin(an) * .1 * R); x.lineTo(cx + Math.cos(an) * 1.03 * R, cy + Math.sin(an) * 1.03 * R); x.stroke(); };
      SECT.forEach(s => sep(s.a0 - PAD / 2)); sep(SECT[SECT.length - 1].a1 + PAD / 2);
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.font = `500 ${this.small ? 9.5 : 11}px ${FONT}`;
      RING.forEach(r => { const y = cy - r.rm * R; x.lineWidth = 4; x.strokeStyle = 'rgba(5,9,15,.92)'; x.strokeText(r.name, cx, y); x.fillStyle = 'rgba(169,186,203,.7)'; x.fillText(r.name, cx, y); });
      const lr = R * 1.03 + (this.small ? 12 : 15);
      SECT.forEach(s => this.arcLabel(x, s.name, nf.format(s.n), s.am, lr));
    },
    curve(p, t) { const cx = (p.x0 + p.x1) * .5 * .62, cy = (p.y0 + p.y1) * .5 * .62, u = 1 - t; return [u * u * p.x0 + 2 * u * t * cx + t * t * p.x1, u * u * p.y0 + 2 * u * t * cy + t * t * p.y1]; },
    spawn(dt) {
      if (REDUCE) return;
      const mood = COND.mood, rate = (this.small ? 9 : 18) * (mood === 'alarm' ? 1.35 : 1);
      this.spawnAcc += rate * dt;
      while (this.spawnAcc >= 1 && this.parts.length < 460) {
        this.spawnAcc--;
        const s = sectPick(), i = cellPick(s, Math.random() < .7 ? 0 : 1), j = cellPick(s, 3 + Math.floor(Math.random() * 3));
        this.parts.push({ x0: NX[i], y0: NY[i], x1: NX[j], y1: NY[j], t: 0, dur: 1.4 + Math.random() * 1.1, spr: NC[j] === 2 ? SPR.red : SPR.base, sz: 3.6, end: j });
      }
      LINKS.forEach(l => {
        if (l.cmdb === 'only') return;
        const A = STAR_[l.a], B = STAR_[l.b]; this.linkAcc[l.id] = (this.linkAcc[l.id] || 0) + Math.min(2.4, l.rpm / 4200 + .08) * dt;
        if (this.linkAcc[l.id] >= 1) {
          this.linkAcc[l.id]--;
          const ea = E_[l.a].status, eb = E_[l.b].status, bad = st => st !== 'ok' && st !== 'recover';
          const spr = bad(ea) && bad(eb) ? SPR.red : (ea === 'recover' || eb === 'recover') ? SPR.green : SPR.acc;
          this.parts.push({ x0: A.x, y0: A.y, x1: B.x, y1: B.y, t: 0, dur: 1.6 + Math.random() * .5, spr, sz: 5.5, link: 1 });
        }
      });
    },
    frame(now) {
      if (!this.on) return;
      this.raf = requestAnimationFrame(t => this.frame(t));
      const dt = Math.min(.05, (now - this.last) / 1000 || .016); this.last = now;
      if (REDUCE && this.time > 0 && now - (this.lastDraw || 0) < 250) return;
      this.lastDraw = now; this.time += dt;
      const x = this.ctx, { w, h, dpr, R, cx, cy } = this, T = this.time;
      if (!w) return;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.drawImage(this.st, 0, 0, w, h);
      this.beat = Math.max(0, this.beat - dt * 2.4);
      const mood = MOODS[COND.mood];

      /* sector rim shows health */
      SECT.forEach(s => {
        const sts = STARS.filter(st => st.s === s.i).map(st => E_[st.id].status);
        const bad = sts.some(v => v === 'crit' || v === 'serious' || v === 'warn'), rec = sts.includes('recover');
        x.beginPath(); x.arc(cx, cy, R * 1.03, s.a0, s.a1);
        x.strokeStyle = bad ? `rgba(255,107,107,${.55 + .35 * Math.sin(T * 5)})` : rec ? 'rgba(79,217,154,.8)' : 'rgba(124,192,232,.28)';
        x.lineWidth = bad || rec ? 3 : 2; x.lineCap = 'round'; x.stroke();
      });
      /* heartbeat waves */
      this.waves = this.waves.filter(wv => T - wv.t < 3.4);
      this.waves.forEach(wv => { const k = (T - wv.t) / 3.4; x.beginPath(); x.arc(cx, cy, R * (.08 + k * 1.0), 0, TAU); x.strokeStyle = `rgba(${wv.c},${(1 - k) * .22})`; x.lineWidth = 1.5; x.stroke(); });

      /* constellation lines between known components */
      x.lineWidth = 1;
      LINKS.forEach(l => {
        if (l.cmdb === 'only') return; const A = STAR_[l.a], B = STAR_[l.b], ea = E_[l.a].status, eb = E_[l.b].status, bad = st => st !== 'ok' && st !== 'recover';
        const hot = bad(ea) && bad(eb);
        x.beginPath(); x.moveTo(this.X(A.x), this.Y(A.y)); x.quadraticCurveTo(this.X((A.x + B.x) * .31), this.Y((A.y + B.y) * .31), this.X(B.x), this.Y(B.y));
        x.strokeStyle = hot ? `rgba(255,107,107,${.35 + .2 * Math.sin(T * 6)})` : l.cmdb === false ? 'rgba(160,140,240,.22)' : 'rgba(124,192,232,.09)'; x.stroke();
      });

      /* the organisation: 4,812 components breathing */
      x.globalCompositeOperation = 'lighter';
      const breath = .86 + .14 * this.beat, k = R / 340, px = this.px, py = this.py;
      for (let i = 0; i < N; i++) {
        const c = NC[i], sp = NSPR[c];
        let al = (.32 + .22 * Math.sin(T * NF[i] + NP[i])) * breath;
        let s = NS[i] * k * 2.6;
        if (c === 2) { al = .55 + .4 * Math.sin(T * 7 + NP[i]); s *= 1.5; } else if (c === 1) { al += .15; s *= 1.2; } else if (c === 3) { al += .2; s *= 1.25; }
        x.globalAlpha = al; x.drawImage(sp, px[i] - s, py[i] - s, s * 2, s * 2);
      }
      /* notes: a request reaches the core and the component lights up */
      this.flashes = this.flashes.filter(f => T - f.t < 1.1);
      this.flashes.forEach(f => {
        const q = (T - f.t) / 1.1, s = (6 + 14 * (1 - q)) * Math.max(.7, k);
        x.globalAlpha = 1 - q; x.drawImage(f.spr, px[f.i] - s, py[f.i] - s, s * 2, s * 2);
        x.globalCompositeOperation = 'source-over'; x.beginPath(); x.arc(px[f.i], py[f.i], 4 + q * 22, 0, TAU); x.strokeStyle = f.spr === SPR.red ? `rgba(255,107,107,${(1 - q) * .6})` : `rgba(255,255,255,${(1 - q) * .45})`; x.lineWidth = 1; x.stroke(); x.globalCompositeOperation = 'lighter';
      });
      /* requests in flight */
      this.spawn(dt);
      this.parts = this.parts.filter(p => p.t < 1);
      this.parts.forEach(p => {
        p.t += dt / p.dur; const t = Math.min(1, p.t), e = t * t * (3 - 2 * t);
        for (let j = 3; j >= 0; j--) {
          const tt = Math.max(0, e - j * .035); const [u, v] = this.curve(p, tt), s = p.sz * (1 - j * .2) * Math.max(.75, k);
          x.globalAlpha = (j ? .22 : .9) * (t > .85 ? (1 - t) / .15 : 1); x.drawImage(p.spr, this.X(u) - s, this.Y(v) - s, s * 2, s * 2);
        }
        if (p.t >= 1 && p.end != null && Math.random() < .25) this.flashes.push({ i: p.end, t: T, spr: p.spr === SPR.red ? SPR.red : SPR.base });
      });
      /* the heart */
      const hs = R * (.11 + .035 * this.beat);
      x.globalAlpha = .55 + .35 * this.beat; x.drawImage(COND.mood === 'alarm' ? SPR.red : COND.mood === 'tense' ? SPR.amber : COND.mood === 'resolve' ? SPR.green : SPR.acc, cx - hs, cy - hs, hs * 2, hs * 2);
      /* stars */
      STARS.forEach(st => {
        const e = E_[st.id], sx = this.X(st.x), sy = this.Y(st.y), bad = e.status !== 'ok' && e.status !== 'recover';
        const s = (bad ? 16 + 5 * Math.sin(T * 6) : 11) * Math.max(.75, k);
        x.globalAlpha = e.ghost ? .45 : .95; x.drawImage(STSPR[e.status], sx - s, sy - s, s * 2, s * 2);
        if (bad && !REDUCE) { x.globalCompositeOperation = 'source-over'; for (let r = 0; r < 2; r++) { const q = ((T * .8 + r * .5) % 1); x.beginPath(); x.arc(sx, sy, 8 + q * 40 * Math.max(.7, k), 0, TAU); x.strokeStyle = `rgba(255,107,107,${(1 - q) * .5})`; x.lineWidth = 1.2; x.stroke(); } x.globalCompositeOperation = 'lighter'; }
      });
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      /* DLQ swelling at MQ */
      if (S.dlq >= 1) {
        const m = STAR_.mq, rr = Math.min(48, 8 + Math.sqrt(S.dlq) * 1.1) * Math.max(.75, k);
        x.beginPath(); x.arc(this.X(m.x), this.Y(m.y), rr, 0, TAU); x.fillStyle = 'rgba(242,176,74,.12)'; x.fill(); x.strokeStyle = 'rgba(242,176,74,.7)'; x.setLineDash([3, 3]); x.lineWidth = 1.2; x.stroke(); x.setLineDash([]);
      }
      /* the root, once the investigator finds it */
      if (S.inc && S.inc.root && S.inc.status === 'open') {
        const r = STAR_.apic, sx = this.X(r.x), sy = this.Y(r.y), rr = 24 * Math.max(.8, k);
        x.save(); x.translate(sx, sy); x.rotate(T * .8); x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.strokeStyle = 'rgba(124,192,232,.95)'; x.setLineDash([6, 5]); x.lineWidth = 1.6; x.stroke(); x.restore(); x.setLineDash([]);
        this.label('שורש · 91%', sx, sy - rr - 10, '#7cc0e8', true);
      }
      /* labels: what is wrong, what changed, what you point at */
      STARS.forEach(st => {
        const e = E_[st.id], show = e.status !== 'ok' || e.changed || (this.hover && this.hover.id === st.id);
        if (!show) return;
        const sx = this.X(st.x), sy = this.Y(st.y), d = Math.hypot(st.x, st.y) || 1, ux = st.x / d, uy = st.y / d;
        if (e.changed) { x.save(); x.translate(sx - ux * 16, sy - uy * 16); x.rotate(Math.PI / 4); x.fillStyle = '#7cc0e8'; x.fillRect(-4, -4, 8, 8); x.restore(); }
        const txt = st.id === 'mq' && S.dlq >= 1 ? `${e.name} · DLQ ${nf.format(Math.round(S.dlq))}` : e.name;
        this.label(txt, sx + ux * 22, sy + uy * 22 + 1, e.status === 'ok' ? '#e6edf5' : e.status === 'recover' ? '#4fd99a' : e.status === 'crit' ? '#ff8a8a' : '#f2c27a', false, ux > .35 ? 'left' : ux < -.35 ? 'right' : 'center');
      });
      /* agents travel as comets with a trail */
      AGENTS.forEach((ag, n) => {
        const g = AGS_[ag.id], st = STAR_[g.node] || STARS[0];
        const c = this.comets[ag.id] = this.comets[ag.id] || { x: st.x, y: st.y, tr: [] };
        const orb = T * .7 + n * TAU / AGENTS.length, orr = (18 + (n % 3) * 7) / R, ox = st.x + Math.cos(orb) * orr, oy = st.y + Math.sin(orb) * orr, f = 1 - Math.exp(-dt * 2.2);
        c.x += (ox - c.x) * f; c.y += (oy - c.y) * f;
        const hx = this.X(c.x), hy = this.Y(c.y);
        c.tr.push([hx, hy]); if (c.tr.length > 26) c.tr.shift();
        const hot = agentHot(g);
        if (!REDUCE) for (let j = 1; j < c.tr.length; j++) { x.beginPath(); x.moveTo(c.tr[j - 1][0], c.tr[j - 1][1]); x.lineTo(c.tr[j][0], c.tr[j][1]); x.strokeStyle = `rgba(${hot ? '124,192,232' : '230,238,246'},${j / c.tr.length * .5})`; x.lineWidth = j / c.tr.length * 2.4; x.stroke(); }
        x.globalCompositeOperation = 'lighter'; x.globalAlpha = .8; x.drawImage(hot ? SPR.acc : SPR.white, hx - 13, hy - 13, 26, 26); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
        x.beginPath(); x.arc(hx, hy, 7.5, 0, TAU); x.fillStyle = hot ? '#7cc0e8' : '#e6edf5'; x.fill();
        x.fillStyle = '#06121c'; x.font = `600 9.5px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText(ag.ini, hx, hy + .5);
      });
    },
    label(t, x0, y0, col, mono, align) {
      const x = this.ctx; x.font = `${mono ? '600' : '500'} ${this.small ? 10.5 : 12}px ${mono ? '"IBM Plex Mono",monospace' : FONT}`; x.textAlign = align || 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
      x.lineWidth = 3.5; x.strokeStyle = 'rgba(4,8,13,.9)'; x.lineJoin = 'round'; x.strokeText(t, x0, y0); x.fillStyle = col; x.fillText(t, x0, y0);
    },
    pick(ev) {
      const r = this.cv.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
      let best = null, bd = 18 * 18;
      STARS.forEach(st => { const d = (this.X(st.x) - mx) ** 2 + (this.Y(st.y) - my) ** 2; if (d < bd) { bd = d; best = st; } });
      if (best) return { star: best };
      const u = (mx - this.cx) / this.R, v = (my - this.cy) / this.R, rr = Math.hypot(u, v); let an = Math.atan2(v, u);
      if (rr < .1 || rr > 1.06) return null;
      const s = SECT.find(s => { let q = an; while (q < s.a0 - PAD) q += TAU; while (q > s.a1 + PAD) q -= TAU; return q >= s.a0 - PAD && q <= s.a1 + PAD; });
      const k = RING.findIndex(r => rr >= r.r0 - .03 && rr <= r.r1 + .03);
      return s && k >= 0 ? { s, k } : null;
    },
    stats() {
      const rps = 11800 + 900 * Math.sin(performance.now() / 7000) + Math.random() * 180;
      const errs = Math.round(S.failRate * (1 + Math.random() * .2));
      const set = (id, v, bad) => { const el = $(id); if (el) { el.textContent = v; el.classList.toggle('bad', !!bad); } };
      set('#pv-rps', nf.format(Math.round(rps)));
      set('#pv-err', nf.format(errs), errs > 0);
      set('#pv-health', ((N - badCount) / N * 100).toFixed(1) + '%', badCount > 0);
      const hot = AGENTS.filter(a => agentHot(AGS_[a.id])).length;
      set('#pv-ag', hot ? `${hot} בתקלה` : '7 בסבב');
    },
    caption() {
      const it = S.feed[0], el = $('#pv-cap'); if (!el) return;
      el.innerHTML = it ? `<b>${esc(AG_[it.agent].name)}</b> ${esc(it.text)}` : 'הסוכנים מתחילים סבב';
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
    }
  };

  /* ---------- sound buttons ---------- */
  const SPK_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>';
  const SPK_ON = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  function soundUI() {
    const b = $('#btn-sound'); if (b) { b.innerHTML = AUD.on ? SPK_ON : SPK_OFF; b.classList.toggle('on', AUD.on); b.setAttribute('aria-pressed', String(AUD.on)); b.setAttribute('aria-label', AUD.on ? 'השתקת המוזיקה' : 'הפעלת המוזיקה'); }
    const p = $('#pv-sound'); if (p) { p.classList.toggle('on', AUD.on); $('span', p).textContent = AUD.on ? 'השתקה' : 'הפעלת המוזיקה'; }
  }
  async function toggleSound() {
    if (AUD.on) { AUD.stop(); COND.run(PV.on); }
    else {
      const ok = await AUD.start();
      if (!ok) { toast('acc', 'אין צליל', 'הדפדפן לא מאפשר צליל בדף הזה', ''); return; }
      COND.run(true);
      toast('acc', 'המוזיקה פועלת', 'כל בקשה שמגיעה לליבה מנגנת תו. בתקלה ההרמוניה משתנה', '');
    }
    soundUI();
  }
  window.toggleSound = toggleSound;
  const sb = $('#btn-sound'); if (sb) { sb.addEventListener('click', toggleSound); soundUI(); }

  /* ---------- the view ---------- */
  const LEGEND = `<span><i><b class="dot"></b></i>רכיב</span><span><i><b class="dot big"></b></i>רכיב מוכר</span><span><i><b class="mov"></b></i>בקשה</span><span><i><b class="com">ק</b></i>סוכן</span><span><i><b class="dot red"></b></i>תקלה</span><span><i><b class="dot green"></b></i>מחלים</span><span><i><b class="wav"></b></i>דופק</span>`;
  VIEWS.pulse = {
    head: () => ({ title: 'דופק הארגון', crumb: 'Better HQ · כל הארגון' }),
    render: () => `<section class="pulse" id="pulse">
      <canvas id="pv-c" role="img" aria-label="כל רכיבי הארגון כמפה חיה: 8 תחומים עסקיים, 6 שכבות טכנולוגיות, בקשות שנעות ביניהם וסוכנים בעבודה"></canvas>
      <div class="pv-hud pv-side">
        <div class="pv-title"><h2>דופק הארגון</h2><p>כל 4,812 הרכיבים של הבנק, חיים. תחומים עסקיים מסביב, שכבות טכנולוגיות פנימה עד הנתונים בלב. כל אור הוא בקשה, וכל בקשה שמגיעה לליבה מנגנת תו.</p></div>
        <div class="pv-ctl"><button class="pv-btn pri ${AUD.on ? 'on' : ''}" id="pv-sound"><b class="eq"><i></i><i></i><i></i><i></i></b><span>${AUD.on ? 'השתקה' : 'הפעלת המוזיקה'}</span></button><button class="pv-btn" id="pv-scn"></button><button class="pv-btn" id="pv-wall"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>מסך קיר</span></button></div>
        <div class="pv-cap"><span class="pv-k"><i></i>עכשיו</span><p id="pv-cap" aria-live="polite"></p></div>
        <div class="pv-stats"><div class="pv-stat"><span>בקשות לשנייה</span><b id="pv-rps">—</b></div><div class="pv-stat"><span>שגיאות לשנייה</span><b id="pv-err">0</b></div><div class="pv-stat"><span>רכיבים בריאים</span><b id="pv-health">100%</b></div><div class="pv-stat"><span>סוכנים</span><b id="pv-ag">7 בסבב</b></div><div class="pv-stat wide"><span>המוזיקה</span><b id="pv-mood"></b></div></div>
      </div>
      <div class="pv-hud pv-legend" aria-label="מקרא">${LEGEND}</div>
    </section>`,
    mount(el) {
      PV.cv = $('#pv-c', el); PV.side = $('.pv-side', el); PV.ctx = PV.cv.getContext('2d'); PV.on = true; PV.last = performance.now();
      PV.ro = new ResizeObserver(() => PV.resize()); PV.ro.observe(PV.cv); PV.resize();
      PV.parts = []; PV.flashes = []; PV.waves = [];
      recolor(); PV.caption(); PV.moodUI(); PV.stats();
      PV.si = setInterval(() => PV.stats(), 600);
      COND.run(true);
      PV.raf = requestAnimationFrame(t => PV.frame(t));
      $('#pv-sound', el).addEventListener('click', toggleSound);
      const scn = $('#pv-scn', el), scnUI = () => { scn.innerHTML = S.phase === 'incident' ? '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/></svg><span>איפוס התרחיש</span>' : `<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/></svg><span>${S.phase === 'resolved' ? 'הפעלה מחדש' : 'הפעלת תרחיש תקלה'}</span>`; };
      scnUI(); PV.scnUI = scnUI;
      scn.addEventListener('click', () => { if (S.phase === 'incident') resetAll(); else startScenario(); scnUI(); });
      const wall = $('#pv-wall', el), sec = $('#pulse', el);
      PV.wall = on => { sec.classList.toggle('wall', on); document.body.classList.toggle('wall-on', on); $('span', wall).textContent = on ? 'יציאה ממסך קיר' : 'מסך קיר'; setTimeout(() => PV.resize(), 30); };
      wall.addEventListener('click', () => PV.wall(!sec.classList.contains('wall')));
      PV.key = e => { if (e.key === 'Escape' && sec.classList.contains('wall')) PV.wall(false); };
      document.addEventListener('keydown', PV.key);
      PV.cv.addEventListener('pointermove', e => {
        const h = PV.pick(e); PV.hover = h && h.star ? h.star : null; PV.cv.classList.toggle('pt', !!PV.hover);
        if (!h) return tipHide();
        if (h.star) { const en = E_[h.star.id]; tipShow(`<div class="h">${esc(en.sub)}</div><b>${esc(en.name)}</b><div class="r"><span>מצב</span><span class="st ${en.status}"><i></i>${ST_LABEL[en.status]}</span></div><div class="r"><span>תחום</span><span>${esc(SECT[h.star.s].name)}</span></div><div class="small muted" style="margin-top:4px">לחיצה פותחת את עמוד הרכיב</div>`, e); }
        else { const [a0, a1] = CELL[h.s.i][h.k], n = a1 - a0; let bad = 0; for (let i = a0; i < a1; i++) if (NC[i] === 1 || NC[i] === 2) bad++; tipShow(`<b>${esc(h.s.name)}</b><div class="r"><span>שכבה</span><span>${esc(RING[h.k].name)}</span></div><div class="r"><span>רכיבים</span><b>${nf.format(n)}</b></div><div class="r"><span>מושפעים</span><b style="color:${bad ? 'var(--crit)' : 'inherit'}">${nf.format(bad)}</b></div>`, e); }
      });
      PV.cv.addEventListener('pointerleave', () => { PV.hover = null; tipHide(); });
      PV.cv.addEventListener('click', e => { const h = PV.pick(e); if (h && h.star) go('entity-' + h.star.id); });
    },
    on(ev) {
      if (ev === 'status' || ev === 'reset') recolor();
      if (ev === 'feed' || ev === 'reset') PV.caption();
      if (ev === 'reset' || ev === 'inc') PV.scnUI && PV.scnUI();
    },
    leave() {
      PV.on = false; cancelAnimationFrame(PV.raf); clearInterval(PV.si); if (PV.ro) PV.ro.disconnect();
      document.removeEventListener('keydown', PV.key); document.body.classList.remove('wall-on'); tipHide();
      COND.run(AUD.on);
    }
  };
})();
