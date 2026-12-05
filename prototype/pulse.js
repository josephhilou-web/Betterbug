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
  STARS.forEach((s, j) => { s.j = j; s.ux = s.x; s.uy = s.y; });
  SECT.forEach(s => { s.n0 = s.n; });
  const I1 = new Int8Array(N).fill(-1), W1 = new Float32Array(N), I2 = new Int8Array(N).fill(-1), W2 = new Float32Array(N);
  for (let i = 0; i < N; i++) STARS.forEach((s, j) => {
    const d2 = (NX[i] - s.x) ** 2 + (NY[i] - s.y) ** 2; if (d2 > .04) return;
    const w = Math.exp(-d2 / .0045);
    if (w > W1[i]) { I2[i] = I1[i]; W2[i] = W1[i]; I1[i] = j; W1[i] = w; } else if (w > W2[i]) { I2[i] = j; W2[i] = w; }
  });
  const cellPick = (s, k) => { const [a0, a1] = CELL[s][k]; return a0 + Math.floor(Math.random() * (a1 - a0)); };
  const sectPick = () => { let r = Math.random() * TW; for (const s of SECT) { r -= s.w; if (r <= 0) return s.i; } return 0; };
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const ease = e => e * e * (3 - 2 * e);

  /* ---------- infrastructure: every component runs on a VM, every VM on a physical server ---------- */
  const HOSTS = [];
  CLUSTERS.forEach(c => { c.nodes = 0; for (let k = 1; k <= c.n; k++) HOSTS.push({ id: c.id === 'ext' ? 'ext' + k : c.id === 'mf' ? c.pre + k : c.pre + pad(k), c, n: 0, vms: 0 }); });
  const H_ = Object.fromEntries(HOSTS.map((h, i) => [h.id, i]));
  HOSTS.forEach((h, i) => {
    h.i = i; h.short = h.c.id === 'ext' ? 'פיזי' : h.c.id === 'mf' ? 'PRD' + h.id.slice(-1) : h.id.replace('esx-', '');
    h.base = h.c.id === 'ext' ? null : h.c.id === 'mf' ? 62 + rng() * 8 : 22 + rng() * 26;
    h.cpu = h.base; h.ready = 1.5;
  });
  HOSTS[H_['esx-a03']].base = 38; HOSTS[H_['esx-a04']].base = 34;
  const range = (pre, a, b) => Array.from({ length: b - a + 1 }, (_, j) => pre + pad(a + j));
  const HD = range('esx-d', 1, 4), HA = range('esx-a', 1, 6), HB = range('esx-b', 1, 8), HC = range('esx-c', 1, 4), HMF = ['LPAR-PRD1', 'LPAR-PRD2'];
  const pickH = ids => H_[ids[Math.floor(rng() * ids.length)]];
  function hostFor(s, k) {
    const sid = SECT[s].id;
    if (k === 0) return sid === 'branch' ? H_.ext1 : pickH(HD);
    if (k === 1) return rng() < .5 ? H_.ext1 : pickH(HD);
    if (k === 2) return pickH(rng() < .45 ? ['esx-a03', 'esx-a04'] : HA);
    if (k === 3) return sid === 'branch' ? pickH(rng() < .55 ? ['esx-a03'] : ['esx-a05', 'esx-a06']) : sid === 'ops' ? pickH(HA) : pickH(HB);
    if (k === 4) return sid === 'acct' || sid === 'cap' ? pickH(rng() < .7 ? HMF : ['esx-a01', 'esx-a02']) : pickH(rng() < .4 ? ['esx-a01', 'esx-a02'] : HB);
    return sid === 'acct' || sid === 'cap' ? pickH(HMF) : pickH(HC);
  }
  const NHOST = new Uint8Array(N), NSTG = new Float32Array(N);
  for (let i = 0; i < N; i++) { NHOST[i] = hostFor(NSEC[i], NRING[i]); HOSTS[NHOST[i]].n++; HOSTS[NHOST[i]].c.nodes++; NSTG[i] = rng(); }
  const NHOST0 = NHOST.slice(); HOSTS.forEach(h => { h.n0 = h.n; });
  /* infrastructure layout: clusters around the circle, each physical server a wedge, each VM a small clump inside it */
  const CORD = ['ext', 'dmz', 'a', 'b', 'mf', 'db'].map(id => CLUSTERS.find(c => c.id === id)).filter(Boolean);
  const IGAP = .26, CPAD = .05, HPAD = .014, CW = CORD.map(c => Math.max(2, c.n)), CWT = CW.reduce((a, b) => a + b, 0);
  { let a = -Math.PI / 2 + IGAP / 2; CORD.forEach((c, ci) => { const span = (TAU - IGAP) * CW[ci] / CWT; c.a0 = a + CPAD / 2; c.a1 = a + span - CPAD / 2; c.am = (c.a0 + c.a1) / 2; const hs = HOSTS.filter(h => h.c === c), hw = (c.a1 - c.a0) / hs.length; hs.forEach((h, j) => { h.a0 = c.a0 + j * hw + HPAD / 2; h.a1 = c.a0 + (j + 1) * hw - HPAD / 2; h.am = (h.a0 + h.a1) / 2; }); a += span; }); }
  const IX = new Float32Array(N), IY = new Float32Array(N);
  HOSTS.forEach(h => {
    h.vms = Math.max(4, Math.round(h.n / (h.c.phys ? 14 : 8)));
    h.vc = Array.from({ length: h.vms }, () => ({ a: h.a0 + .012 + rng() * Math.max(.001, h.a1 - h.a0 - .024), r: .34 + rng() * .6 }));
  });
  for (let i = 0; i < N; i++) {
    const h = HOSTS[NHOST[i]], v = h.vc[Math.floor(rng() * h.vms)];
    const r = clamp(v.r + gauss() * .014, .3, .985), a = clamp(v.a + gauss() * .012 / r, h.a0 + .004, h.a1 - .004);
    IX[i] = Math.cos(a) * r; IY[i] = Math.sin(a) * r;
  }
  const IX0 = IX.slice(), IY0 = IY.slice();
  const hostOfStar = id => (RUN[id] && RUN[id].hosts.length ? H_[RUN[id].hosts[0]] : H_.ext1);
  const INF_POS = { apic: ['esx-a03', -.3, .44], iisbr: ['esx-a03', .28, .68], was: ['esx-a04', 0, .4] };
  { const by = {}; STARS.forEach(s => { s.h = hostOfStar(s.id); (by[s.h] = by[s.h] || []).push(s); }); Object.values(by).forEach(list => list.forEach((s, j) => { const h = HOSTS[s.h], r = .38 + .32 * (j + .5) / list.length, a = h.am + (j % 2 ? .25 : -.25) * (h.a1 - h.a0) * (list.length > 1 ? 1 : 0); s.ix = Math.cos(a) * r; s.iy = Math.sin(a) * r; }));
    Object.entries(INF_POS).forEach(([id, [hid, f, r]]) => { const h = HOSTS[H_[hid]], a = h.am + f * (h.a1 - h.a0); STAR_[id].ix = Math.cos(a) * r; STAR_[id].iy = Math.sin(a) * r; }); }
  const known = {}; Object.entries(RUN).forEach(([id, r]) => (r.hosts || []).forEach(hid => { const n = r.vms ? Math.max(1, Math.round(r.vms.length / r.hosts.length)) : 0; (known[hid] = known[hid] || []).push([id, n]); }));
  const UX = Float32Array.from(NX), UY = Float32Array.from(NY);
  const esxHosts = HOSTS.filter(h => !h.c.phys);
  const hottest = () => esxHosts.reduce((m, h) => h.cpu > m.cpu ? h : m, esxHosts[0]);
  const hotLevel = () => clamp((hottest().cpu - 62) / 34);
  /* live traffic, shared by the stats tile and the music: requests per second and its ratio to a normal morning */
  const RPS0 = 11800;
  const liveRps = () => RPS0 + 900 * Math.sin(performance.now() / 7000) + Math.random() * 180 + (INF.L - 1) * 2350;
  const trafficK = () => clamp((RPS0 + (INF.L - 1) * 2350) / RPS0, .6, 2.4);
  const errLevel = () => clamp(S.failRate / 64);
  const hostLevel = h => h.cpu == null ? 0 : h.cpu >= 90 ? 2 : h.cpu >= 78 ? 1 : 0;

  /* the infrastructure simulation: CPU follows the load that enters through API Connect */
  const INF = {
    L: 1, Lt: 1, lv: '',
    extra(h) { const x = this.L - 1; return h.id === 'esx-a03' ? x * 17 : h.id === 'esx-a04' ? x * 14.5 : ['esx-b01', 'esx-b03', 'esx-b06'].includes(h.id) ? x * 4.5 : h.id === 'esx-a05' ? x * 2 : 0; },
    step() {
      this.L += (this.Lt - this.L) * .16;
      HOSTS.forEach(h => { if (h.base == null) return; const tgt = Math.min(98.5, h.base + this.extra(h)) + (Math.random() - .5) * 2.4; h.cpu += (tgt - h.cpu) * .22; h.ready = Math.max(1 + Math.random(), (h.cpu - 74) * .9); });
      const lv = HOSTS.map(hostLevel).join('');
      if (lv !== this.lv) { this.lv = lv; recolor(); }
    }
  };
  setInterval(() => INF.step(), 500);
  window.INFRA_LIVE = { HOSTS, host: id => HOSTS[H_[id]], known };

  /* colour of every component: errors spread from known components to their neighbours; strain comes from the server they run on */
  const SEV = { ok: 0, warn: .5, serious: .8, crit: 1, recover: -1 };
  const NC = new Uint8Array(N);
  let badCount = 0, threads = [];
  function recolor() {
    const sv = STARS.map(s => SEV[E_[s.id].status]), hl = HOSTS.map(hostLevel), infra = PV.modeT === 'infra'; badCount = 0;
    const groups = {};
    for (let i = 0; i < N; i++) {
      let h = 0, g = 0;
      if (I1[i] >= 0) { const v = sv[I1[i]] * W1[i]; if (v > h) h = v; if (-v > g) g = -v; }
      if (I2[i] >= 0) { const v = sv[I2[i]] * W2[i]; if (v > h) h = v; if (-v > g) g = -v; }
      const s = h > .45 ? 2 : h > .18 ? 1 : g > .2 ? 3 : 0, x = hl[NHOST[i]];
      NC[i] = s === 2 ? 2 : infra && x === 2 ? 2 : x ? 1 : s;
      if (NC[i] === 1 || NC[i] === 2) badCount++;
      if (x) { const key = NSEC[i] * 6 + NRING[i]; (groups[key] = groups[key] || []).push(i); }
    }
    threads = Object.entries(groups).filter(([, a]) => a.length >= 5).map(([k, a]) => ({ s: Math.floor(k / 6), k: k % 6, nodes: a }));
  }

  /* ---------- music ----------
     A quiet instrument panel, not background music: no pads, no drones, very little reverb, nothing that rings for long.
       traffic   → short, soft wooden ticks; more traffic, more ticks, and a faster heartbeat
       errors    → a low knock from the side of the organisation where they happen, more errors, more knocks
       CPU load  → a faint warm hum, only once a server runs hot
       the state → a soft repeating figure while something is wrong, and two short notes whenever the state changes */
  const MOODS = {
    calm: { name: 'רגוע', bpm: 62, filt: 1100, p: .22, a: .75, wave: '146,166,210', chords: [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 57, 64]], scale: [57, 59, 62, 64, 66, 69, 71, 74, 76, 78] },
    strain: { name: 'עומס', bpm: 66, filt: 1000, p: .22, a: .7, wave: '255,160,90', chords: [[50, 55, 57, 64], [48, 55, 57, 62], [46, 53, 57, 62], [45, 52, 55, 62]], scale: [57, 60, 62, 64, 67, 69, 72, 74, 76] },
    tense: { name: 'מתוח', bpm: 66, filt: 950, p: .22, a: .65, wave: '242,176,74', chords: [[50, 57, 60, 65], [46, 53, 57, 62], [43, 50, 53, 58], [45, 52, 57, 61]], scale: [57, 60, 62, 65, 67, 69, 72, 74, 77] },
    alarm: { name: 'אזעקה', bpm: 72, filt: 900, p: .22, a: .6, wave: '255,107,107', chords: [[50, 57, 60, 65], [46, 53, 58, 62], [43, 50, 55, 58], [45, 52, 57, 61]], scale: [57, 60, 62, 65, 67, 69, 72, 74, 77] },
    resolve: { name: 'החלמה', bpm: 64, filt: 1500, p: .26, a: .8, wave: '79,217,154', chords: [[50, 57, 62, 66, 69], [43, 50, 59, 62, 66], [45, 52, 57, 61, 64], [50, 57, 61, 64, 69]], scale: [57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81] }
  };
  const OST = { alarm: [62, 65, 69, 65], tense: [62, 69, 65, 69], strain: [50, 57, 50, 55] };
  const moodNow = () => { const st = ENT.map(e => e.status); return st.includes('crit') ? 'alarm' : S.inc && S.inc.status === 'open' ? 'tense' : hottest().cpu >= 80 ? 'strain' : st.includes('recover') ? 'resolve' : 'calm'; };
  const MRANK = { calm: 0, resolve: 0, strain: 1, tense: 2, alarm: 3 };
  /* the heartbeat speeds up with traffic and with a hot server: up to about +16 BPM on a heavy wave */
  const bpmNow = m => Math.round(MOODS[m].bpm + (trafficK() - 1) * 11 + hotLevel() * 4);
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  const panOf = s => Math.cos(SECT[s].am) * .6;

  const AUD = {
    ctx: null, on: false, voices: [], dr: null, hm: null, wd: null, nb: null,
    init() {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
      const c = this.ctx = new C();
      this.master = c.createGain(); this.master.gain.value = 0;
      /* warm top end and gentle levelling, so nothing ever pokes out */
      const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 4600; tone.Q.value = .2;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .35;
      this.master.connect(tone); tone.connect(comp); comp.connect(c.destination);
      /* a soft hall: noise impulse with a short pre-delay and a long, dark tail */
      const len = Math.floor(c.sampleRate * 4), ir = c.createBuffer(2, len, c.sampleRate), pre = Math.floor(c.sampleRate * .016);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = pre; i < len; i++) { lp = lp * .62 + (Math.random() * 2 - 1) * .38; d[i] = lp * Math.pow(1 - i / len, 3.2); } }
      const verb = c.createConvolver(); verb.buffer = ir; const vg = c.createGain(); vg.gain.value = .14; verb.connect(vg); vg.connect(this.master);
      this.wet = c.createGain(); this.wet.gain.value = 1; this.wet.connect(verb);
      this.dry = c.createGain(); this.dry.gain.value = 1; this.dry.connect(this.master);
      this.bus = c.createGain(); this.bus.connect(this.dry); this.bus.connect(this.wet);
      /* a quiet, dark echo for the melody */
      this.echo = c.createGain(); const elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 1800;
      const d1 = c.createDelay(2), d2 = c.createDelay(2), fb = c.createGain(), eg = c.createGain(); d1.delayTime.value = .42; d2.delayTime.value = .42; fb.gain.value = .08; eg.gain.value = .06;
      this.echo.connect(elp); elp.connect(d1); d1.connect(d2); d2.connect(fb); fb.connect(d1);
      if (c.createStereoPanner) { const pl = c.createStereoPanner(), pr = c.createStereoPanner(); pl.pan.value = -.5; pr.pan.value = .5; d1.connect(pl); d2.connect(pr); pl.connect(eg); pr.connect(eg); } else { d1.connect(eg); d2.connect(eg); }
      eg.connect(this.dry); eg.connect(this.wet);
      /* the pad breathes with a slow filter sweep; in an alarm it gets a slight, slow swell */
      this.padF = c.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 900; this.padF.Q.value = .4;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .06; lg.gain.value = 180; lfo.connect(lg); lg.connect(this.padF.frequency); lfo.start();
      this.padAmp = c.createGain(); this.padAmp.gain.value = 1;
      this.tremO = c.createOscillator(); this.tremG = c.createGain(); this.tremO.frequency.value = 1; this.tremG.gain.value = 0; this.tremO.connect(this.tremG); this.tremG.connect(this.padAmp.gain); this.tremO.start();
      const pg = c.createGain(); pg.gain.value = 0; this.padF.connect(this.padAmp); this.padAmp.connect(pg); pg.connect(this.bus);
      return true;
    },
    out(node, pan, send) {
      let n = node;
      if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n.connect(p); n = p; }
      n.connect(this.bus); if (send) { const g = this.ctx.createGain(); g.gain.value = send; n.connect(g); g.connect(this.echo); }
    },
    async start() {
      if (!this.ctx && !this.init()) return false;
      try { await this.ctx.resume(); } catch (e) { return false; }
      this.on = true; const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(this.master.gain.value, t); this.master.gain.linearRampToValueAtTime(.8, t + 1.2);
      COND.rebase(); this.setMood(COND.mood, t + .05, COND.ci); this.levels(t);
      return true;
    },
    stop() {
      if (!this.ctx) return; const t = this.ctx.currentTime; this.on = false;
      this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(this.master.gain.value, t); this.master.gain.linearRampToValueAtTime(0, t + .8);
      setTimeout(() => {
        if (this.on) return;
        const kill = o => { try { o.stop(); } catch (e) { } };
        this.voices.forEach(v => v.o.forEach(kill)); this.voices = [];
        [this.dr, this.hm].forEach(l => l && l.o.forEach(kill)); this.dr = this.hm = null;
        if (this.wd) { kill(this.wd.s); this.wd = null; }
        this.ctx.suspend(); COND.rebase();
      }, 900);
    },
    setMood(m, t, ci = 0, from) { const M = MOODS[m]; if (from && from !== m) this.cue(MRANK[m] > MRANK[from] ? -1 : 1, t); this.padF.frequency.setTargetAtTime(M.filt, t, 1.6); this.tremO.frequency.setValueAtTime(bpmNow(m) / 60, t); this.tremG.gain.setTargetAtTime(m === 'alarm' ? .08 : 0, t, 1.2); },
    levels(t) {
      const m = COND.mood;
      this.hum(hotLevel(), t);
    },
    /* the main voice: a round, glassy sine with a faint octave, nothing metallic */
    glass(m, t, g = .03, dur = 1, pan = 0, send = .06) {
      const c = this.ctx, f = midi(m), v = c.createGain();
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .025); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
      [[1, 1, 'sine'], [2, .07, 'sine']].forEach(([r, a, ty], j) => {
        const o = c.createOscillator(), og = c.createGain(); o.type = ty; o.frequency.value = f * r;
        og.gain.setValueAtTime(a, t); if (j) og.gain.exponentialRampToValueAtTime(.0001, t + dur * .4);
        o.connect(og); og.connect(v); o.start(t); o.stop(t + dur + .05);
      });
      this.out(v, pan, send);
    },
    /* lub-dub: a low sine for the body, its octave so small speakers can play it, and a very short soft tap for the attack */
    heart(t, s = 1) {
      [0, .19].forEach((d, i) => {
        const c = this.ctx, at = t + d, k = s * (i ? .5 : 1), g = c.createGain();
        g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.13 * k, at + .015); g.gain.exponentialRampToValueAtTime(.0001, at + .34);
        [[1, 1], [2, .55]].forEach(([r, a]) => { const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(96 * r, at); o.frequency.exponentialRampToValueAtTime(54 * r, at + .2); og.gain.value = a; o.connect(og); og.connect(g); o.start(at); o.stop(at + .38); });
        const tp = c.createOscillator(), tg = c.createGain(); tp.type = 'triangle'; tp.frequency.value = 330; tg.gain.setValueAtTime(.0001, at); tg.gain.exponentialRampToValueAtTime(.016 * k, at + .004); tg.gain.exponentialRampToValueAtTime(.0001, at + .06); tp.connect(tg); tg.connect(this.dry); tp.start(at); tp.stop(at + .08);
        g.connect(this.dry);
      });
    },
    pad(notes, t) {
      this.voices.forEach(v => { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 1.5); v.o.forEach(o => o.stop(t + 8)); });
      this.voices = notes.map((m, j) => {
        const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.034, t + 2.6); g.connect(this.padF);
        const spec = [['triangle', 0, -4], ['sine', 0, 5]]; if (!j) spec.push(['sine', -12, 0]);
        const o = spec.map(([ty, oct, det]) => { const o = c.createOscillator(); o.type = ty; o.frequency.value = midi(m + oct); o.detune.value = det; o.connect(g); o.start(t); return o; });
        return { g, o };
      });
    },
    /* a low, round drone under an open incident */
    drone(on, t) {
      const c = this.ctx;
      if (on && !this.dr) {
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
        const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03, t + 4); f.connect(g); g.connect(this.bus);
        const o = [[38, 0, 'triangle'], [50, 6, 'sine'], [57, 0, 'sine']].map(([m, det, ty]) => { const o = c.createOscillator(); o.type = ty; o.frequency.value = midi(m); o.detune.value = det; o.connect(f); o.start(t); return o; });
        this.dr = { g, o };
      } else if (!on && this.dr) { const d = this.dr; this.dr = null; d.g.gain.setTargetAtTime(0, t, 1.2); d.o.forEach(o => o.stop(t + 6)); }
    },
    noise() { if (this.nb) return this.nb; const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return this.nb = b; },
    /* a faint, dark wind that rises with the errors; only in an alarm */
    wind(level, t) {
      const c = this.ctx;
      if (level > .03 && !this.wd) { const s = c.createBufferSource(); s.buffer = this.noise(); s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = 300; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.bus); s.start(t); this.wd = { s, f, g }; }
      if (!this.wd) return;
      if (level <= .03) { const w = this.wd; this.wd = null; w.g.gain.setTargetAtTime(0, t, 1.2); w.s.stop(t + 6); return; }
      this.wd.f.frequency.setTargetAtTime(260 + level * 380, t, 2); this.wd.g.gain.setTargetAtTime(level * .022, t, 1.8);
    },
    /* busy servers: a low, warm hum of two slowly beating sines that grows with CPU */
    hum(level, t) {
      const c = this.ctx;
      if (level > .22 && !this.hm) {
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = c.createGain(); g.gain.value = 0; f.connect(g); g.connect(this.bus);
        const o = [[50, 0], [50, 7], [57, -4]].map(([m, det]) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = midi(m); o.detune.value = det; o.connect(f); o.start(t); return o; });
        this.hm = { f, g, o };
      }
      if (!this.hm) return;
      if (level <= .22) { const h = this.hm; this.hm = null; h.g.gain.setTargetAtTime(0, t, 1.2); h.o.forEach(o => o.stop(t + 6)); return; }
      this.hm.g.gain.setTargetAtTime(.006 + level * .03, t, 1.6);
    },
    /* a gentle bell once every few bars in an alarm, so the state is noticeable without being loud */
    sonar(t, pan) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(659.3, t); o.frequency.exponentialRampToValueAtTime(622.3, t + 2.4); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.04, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + 2.8); o.connect(g); o.start(t); o.stop(t + 2.9); this.out(g, pan, .45); },
    /* an error: a soft, low wooden note, heard from the side of the organisation where it happens */
    drop(m, t, pan, g = .1) {
      const c = this.ctx, f = midi(m), v = c.createGain();
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .006); v.gain.exponentialRampToValueAtTime(.0001, t + .5);
      [[1, 1, 'sine'], [2.01, .3, 'triangle'], [3.93, .07, 'sine']].forEach(([r, a, ty]) => { const o = c.createOscillator(), og = c.createGain(); o.type = ty; o.frequency.setValueAtTime(f * r * 1.03, t); o.frequency.exponentialRampToValueAtTime(f * r, t + .06); og.gain.value = a; o.connect(og); og.connect(v); o.start(t); o.stop(t + .6); });
      this.out(v, pan, .18);
    },
    pluck(m, t, g = .012, pan = 0) {
      const c = this.ctx, f = midi(m), car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), v = c.createGain(), lp = c.createBiquadFilter();
      car.type = 'sine'; car.frequency.value = f; mod.type = 'sine'; mod.frequency.value = f * 2; mg.gain.setValueAtTime(f * 1.1, t); mg.gain.exponentialRampToValueAtTime(1, t + .2); mod.connect(mg); mg.connect(car.frequency);
      lp.type = 'lowpass'; lp.frequency.value = 1500; v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .01); v.gain.exponentialRampToValueAtTime(.0001, t + .6);
      car.connect(lp); lp.connect(v); car.start(t); mod.start(t); car.stop(t + .65); mod.stop(t + .65); this.out(v, pan, .2);
    },
    /* traffic: a short, soft wooden tick that is gone in a third of a second */
    tick(m, t, g = .035, pan = 0) {
      const c = this.ctx, f = midi(m), v = c.createGain();
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .006); v.gain.exponentialRampToValueAtTime(.0001, t + .3);
      [[1, 1], [3.98, .05]].forEach(([r, a], j) => { const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.value = f * r; og.gain.setValueAtTime(a, t); if (j) og.gain.exponentialRampToValueAtTime(.0001, t + .05); o.connect(og); og.connect(v); o.start(t); o.stop(t + .34); });
      this.out(v, pan, .03);
    },
    /* the state changed: two soft notes, falling when things get worse, rising when they get better */
    cue(dir, t) { const a = dir < 0 ? [74, 69] : [69, 76]; this.glass(a[0], t, .045, .9, -.15, .08); this.glass(a[1], t + .2, .042, 1.1, .15, .08); },
    sparkle(t) { [62, 66, 69, 71, 74, 76, 78, 81].forEach((m, j) => this.glass(m, t + j * .09, .03, 1, -.5 + j * .14, .08)); },
    evidence(t, pan) { this.glass(76, t, .036, .8, pan, .06); this.glass(81, t + .14, .028, .7, pan, .06); },
    merged(t) { [62, 66, 69, 73, 76, 81].forEach((m, j) => this.glass(m, t + j * .12, .038, 1.2, -.4 + j * .16, .35)); },
    fanfare(t) { const st = 60 / MOODS.resolve.bpm / 4; [62, 66, 69, 74, 78].forEach((m, j) => this.glass(m, t + j * st, .04, 1.2, -.3 + j * .15, .35)); },
    chime(kind, t) {
      if (kind === 'acc') this.evidence(t, .15);
      else if (kind === 'good') { this.glass(69, t, .04, 1); this.glass(74, t + .18, .036, 1); this.glass(78, t + .36, .032, 1.2); }
      else if (kind === 'crit') { this.drop(57, t, .3, .1); }
    }
  };

  /* the conductor keeps time on a 16th-note grid, even with the sound off, so the picture breathes with the music */
  const COND = {
    i: 0, ci: 0, nextChord: 32, mood: 'calm', bpm: 62, nextT: 0, iv: null, mi: 4,
    clock() { return AUD.on && AUD.ctx ? AUD.ctx.currentTime : performance.now() / 1000; },
    rebase() { this.nextT = this.clock() + .08; },
    run(on) { if (on && !this.iv) { this.rebase(); this.iv = setInterval(() => this.tick(), 30); } else if (!on && this.iv) { clearInterval(this.iv); this.iv = null; } },
    tick() { const now = this.clock(); let guard = 0; while (this.nextT < now + .12 && guard++ < 16) { this.step(this.nextT); this.nextT += 60 / this.bpm / 4; } if (this.nextT < now - 1) this.rebase(); },
    vis(type, t, d) { setTimeout(() => PV.event(type, d), Math.max(0, (t - this.clock()) * 1000)); },
    step(t) {
      const i = this.i++, A = AUD.on;
      if (i % 4 === 0) {
        const m = moodNow();
        const b = bpmNow(m); if (b !== this.bpm) { this.bpm = b; if (A) AUD.tremO.frequency.setTargetAtTime(b / 60, t, .5); this.vis('mood', t, m); }
        if (m !== this.mood) { const from = this.mood; this.mood = m; this.ci = 0; this.nextChord = i + 32; if (A) AUD.setMood(m, t, 0, from); this.vis('mood', t, m); }
        else if (i >= this.nextChord) { this.nextChord = i + 32; this.ci = (this.ci + 1) % 4; }
        if (A) { AUD.heart(t, 1 + (trafficK() - 1) * .25 + (this.mood === 'alarm' ? .1 : 0)); AUD.levels(t); }
        this.vis('beat', t);
      }
      const mood = this.mood, M = MOODS[mood];
      /* traffic: every request that reaches the core lights up; some of them also play a note, from the side they come from */
      if (Math.random() < Math.min(.85, M.p * Math.pow(trafficK(), 1.15) * (i % 4 === 0 ? 1.3 : i % 2 === 0 ? 1 : .6))) {
        const s = sectPick(), k = 3 + Math.floor(Math.random() * 3), sc = M.scale;
        this.mi = clamp(this.mi + pick([-2, -1, -1, 0, 1, 1, 2, -3, 3]), 0, sc.length - 1);
        if (A && Math.random() < M.a * .8) AUD.tick(sc[this.mi], t, .032 + Math.random() * .018, panOf(s));
        this.vis('note', t, { s, k, bad: false });
      }
      if (mood === 'alarm') {
        if (i % 4 === 0 && A) AUD.pluck(OST.alarm[(i >> 2) % 4], t, .026, (i >> 2) % 2 ? .2 : -.2);
      } else if (mood === 'tense') {
        if (i % 8 === 4 && A) AUD.pluck(OST.tense[(i >> 3) % 4], t, .022, 0);
      } else if (mood === 'strain') {
        if (i % 4 === 0 && A) AUD.pluck(OST.strain[(i >> 2) % 4], t, i % 16 === 0 ? .034 : .024, panOf(1) * .4);
        if (i % 4 === 2 && Math.random() < hotLevel() * .5) this.vis('strain', t);
      }
      /* errors, in any state: the more errors per second, the more knocks, from the side where they happen */
      const e = errLevel();
      if (e > 0 && i % 2 === 0 && Math.random() < .12 + e * .4) {
        if (A && (i % 4 === 2 || e > .7)) AUD.drop(pick([57, 59, 62]), t, panOf(1), .07 + e * .05);
        this.vis('note', t, { s: 1, k: 2 + Math.floor(Math.random() * 2), bad: true });
      }
    }
  };
  COND.mood = moodNow(); COND.bpm = bpmNow(COND.mood);
  new MutationObserver(() => themeSync()).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme'] });
  { const mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', () => themeSync()); }
  on('feed', it => { if (AUD.on && ['acc', 'good', 'crit'].includes(it.kind)) AUD.chime(it.kind, COND.nextT); });
  let fanfare = false;
  on('inc', () => {
    if (S.inc && S.inc.status === 'resolved' && !fanfare) { fanfare = true; if (AUD.on) AUD.fanfare(COND.nextT); }
    if (S.inc && S.inc.status !== 'resolved') fanfare = false;
  });

  /* ---------- scenarios that live in the pulse: a load wave and a discovery ---------- */
  const GAPS0 = GAPS.slice();
  const PS = { kind: null, q: [], boot: false, root: null, merge: null };
  let DISC = null, total = N;
  const psAt = (ts, fn) => { PS.q.push({ at: T(ts), fn }); PS.q.sort((a, b) => a.at - b.at); };
  const psIn = (secs, fn) => { PS.q.push({ at: S.t + secs, fn }); PS.q.sort((a, b) => a.at - b.at); };
  on('tick', () => { while (PS.q.length && S.t >= PS.q[0].at) PS.q.shift().fn(); });
  on('reset', () => { if (!PS.boot) psClear(); });
  function psClear() {
    PS.kind = null; PS.q = []; PS.root = null; PS.merge = null; PS.alt = false; INF.Lt = 1;
    if (PV.mig || NHOST.some((v, i) => v !== NHOST0[i])) { NHOST.set(NHOST0); IX.set(IX0); IY.set(IY0); HOSTS.forEach(h => { h.n = h.n0; }); PV.mig = null; PV.lastMt = -1; recolor(); }
    if (DISC || total !== N) { DISC = null; total = N; SECT.forEach(s => { s.n = s.n0; }); if (PV.on) PV.buildStatic(); }
    GAPS.splice(0, GAPS.length, ...GAPS0);
    if (PV.autoSet) { PV.autoSet = false; setMode('svc'); }
    PV.ui();
  }
  function psBegin(kind, t0, speed, title, text) {
    resetAll(true); psClear(); PS.kind = kind;
    S.t = T(t0); lastSec = Math.floor(S.t); S.speed = speed; S.phase = 'incident';
    PS.boot = true; shellScn(); shellSpeed(); emit('reset'); PS.boot = false;
    toast('acc', title, text, ''); PV.ui();
  }
  function psFinish(title, text, quiet) {
    PS.kind = null; PS.root = null; S.phase = 'routine'; S.speed = 1; lastRoutineFeed = performance.now() + 9000; shellSpeed(); shellScn();
    if (PV.autoSet) { PV.autoSet = false; setMode('svc'); }
    toast('good', title, text, ''); if (AUD.on && !quiet) AUD.fanfare(COND.nextT + .3);
    PV.ui();
  }

  function startLoad() {
    psBegin('load', '08:30:00', 8, 'התרחיש התחיל: גל עומס', '08:30. שותף Open Banking מתחיל למשוך יתרות בלולאה. עקבו אחרי השרתים');
    psAt('08:30:12', () => {
      INF.Lt = 2.4;
      feed('watch', 'התעבורה ל-API Connect עולה: 2,100 ← 5,200 בקשות לשנייה', { kind: 'acc' });
      assign('watch', { to: 'apic', say: 'קפיצה בתעבורה', busy: 1, tools: ['elastic.esql("FROM apic-analytics-* | STATS n = COUNT(*) BY client_id | SORT n DESC | LIMIT 5")'], res: 'fintech-x: 71% מהבקשות' }, true);
    });
    psAt('08:30:40', () => { INF.Lt = 4.6; setStatus('apic', 'warn'); feed('watch', '92% מהקפיצה מגיע מצרכן אחד: fintech-x, שותף Open Banking. 9,400 בקשות לשנייה', { kind: 'acc' }); });
    psAt('08:31:10', () => {
      const h = HOSTS[H_['esx-a03']];
      feed('watch', `esx-a03: CPU ${Math.round(Math.max(90, h.cpu))}%, CPU Ready ${Math.round(Math.max(15, h.ready))}%. ברגיל 40% ו-2%`, { kind: 'crit' });
      assign('watch', { to: 'apic', say: 'esx-a03 חם', busy: 1, tools: ['vcenter.perf(host="esx-a03", metrics=["cpu.usage","cpu.ready"], interval="20s")'], res: 'cpu.usage 94% · cpu.ready 18%' }, true);
    });
    psAt('08:31:30', () => {
      setStatus('iisbr', 'warn');
      feed('watch', 'IIS-BR02, אפליקציות הסניפים, איטי: p95 עלה מ-110ms ל-2.4 שניות. אין שגיאות בלוגים', { kind: 'crit' });
      notify('crit', 'הסניפים איטיים', 'IIS-BR02: p95 של 2.4 שניות, בלי שגיאות', 'pulse');
      assign('watch', { to: 'iisbr', say: 'p95 פי 20, בלי שגיאות', busy: 1, flag: 1 }, true);
    });
    psAt('08:31:48', () => {
      setStatus('was', 'warn');
      feed('inv', 'IIS-BR02 אמנם קורא ל-API Connect, אבל לפי ה-traces רק 40ms מתוך 2.4 שניות הם המתנה לו. הזמן הולך בתוך IIS-BR02 עצמו. בודק את שכבת התשתית', { kind: 'acc' });
      assign('inv', { to: 'iisbr', say: 'הזמן הולך בתוך IIS-BR02', busy: 1, flag: 1, tools: ['apm.breakdown(service="IIS-BR02", window="5m")'], res: 'self 2.31s · apic span 0.04s' }, true);
    });
    psAt('08:32:05', () => assign('carto', { to: 'apic', say: 'vCenter: מי רץ איפה', busy: 1, tools: ['vcenter.inventory(host="esx-a03")'], res: '31 VMs: apigw-p01, apigw-p02, brapp-vm-01, brapp-vm-02, …' }, true));
    psAt('08:32:22', () => {
      PS.root = { host: H_['esx-a03'] };
      feed('inv', 'נמצא הקשר: esx-a03 מריץ גם שני gateways של API Connect וגם את שני ה-VMs של IIS-BR02. ה-VMs של הסניפים מחכים ל-CPU (CPU Ready 21%), ולכן הם איטיים בלי שגיאות. WebSphere נפגע באותה דרך ב-esx-a04', { kind: 'acc' });
      toast('acc', 'הקשר נמצא בשכבת התשתית', 'esx-a03 משותף ל-API Connect ול-IIS-BR02', '');
      if (PV.modeT !== 'infra') { setMode('infra'); PV.autoSet = true; }
    });
    psAt('08:32:34', () => feed('hist', 'אין פריסות בשעה האחרונה. אתמול ב-17:40 הופעל צרכן חדש, fintech-x, בלי מגבלת קצב ב-plan', { kind: 'acc' }));
    psAt('08:32:44', () => {
      propose('apic.plan.ratelimit', 'fintech-x · 9,400' + ARR + '1,500 בקשות לשנייה', 'מגביל רק את הצרכן שמייצר את העומס. שאר הצרכנים והסניפים לא מושפעים, וההגבלה חוזרת אוטומטית אחרי 4 שעות.', ['apic plan update partner-gold --client fintech-x --rate-limit 1500/s --catalog prod', 'expected: 1 plan updated, 1 subscription affected', 'esx-a03 cpu.usage expected: 96% → ~55%'], 'גל עומס · 08:31');
      assign('oper', { to: 'apic', say: 'ממתין לאישור הגבלת קצב', busy: 1, flag: 1, dur: 60000 }, true);
      S.speed = 3; shellSpeed();
    });
  }
  RB_DONE['apic.plan.ratelimit'] = () => {
    INF.Lt = 1.25; setStatus('apic', 'recover'); S.speed = 6; shellSpeed();
    feed('oper', 'הגבלת הקצב פעילה: fintech-x מוגבל ל-1,500 בקשות לשנייה', { kind: 'good' });
    psIn(14, () => { setStatus('iisbr', 'recover'); setStatus('was', 'recover'); feed('watch', `esx-a03 מתקרר: CPU ${Math.round(HOSTS[H_['esx-a03']].cpu)}%. IIS-BR02 חזר ל-p95 של 130ms`, { kind: 'good' }); });
    psIn(30, () => {
      ['apic', 'iisbr', 'was'].forEach(id => setStatus(id, 'ok')); INF.Lt = 1;
      feed('audit', 'המלצה: כלל anti-affinity ב-DRS שמפריד בין ה-gateways של API Connect לבין IIS-BR02. נפתחה משימה לצוות התשתיות', { kind: 'acc' });
      psFinish('גל העומס נגמר', 'הסניפים חזרו לעבוד כרגיל. ההמלצה להפרדה ב-DRS נשמרה');
    });
  };

  /* if the supervisor rejects the rate limit, the investigator offers the other way out: move the branch VMs off the shared server */
  on('audit', () => {
    const a = S.audit[0];
    if (PS.kind !== 'load' || !a || a.mode !== 'נדחה' || a.rb !== 'apic.plan.ratelimit' || PS.alt) return;
    PS.alt = true;
    psIn(12, () => {
      if (PS.kind !== 'load') return;
      feed('inv', 'esx-a03 עדיין חונק את הסניפים. חלופה: להעביר את שני ה-VMs של IIS-BR02 לשרת esx-a06, שיש בו מקום', { kind: 'acc' });
      propose('vm.migrate', 'brapp-vm-01, brapp-vm-02' + ARR + 'esx-a06', 'לא נוגע ב-fintech-x. מוציא את אפליקציות הסניפים מהשרת העמוס, בלי השבתה (vMotion). ה-gateways נשארים עמוסים עד שהשותף יוריד קצב.', ['vmotion brapp-vm-01 brapp-vm-02 --to esx-a06 --priority high', 'esx-a06 headroom: cpu 31%, mem 44%', 'expected: IIS-BR02 cpu.ready 21% → <3%'], 'גל עומס · 08:31');
    });
  });
  RB_DONE['vm.migrate'] = () => {
    const h = HOSTS[H_['esx-a03']], to = HOSTS[H_['esx-a06']], ids = [];
    for (let i = 0; i < N; i++) if (NHOST[i] === h.i && NSEC[i] === 7 && NRING[i] === 3) { NHOST[i] = to.i; ids.push(i); }
    h.n -= ids.length; to.n += ids.length;
    PV.mig = { t: PV.time, ids, fx: ids.map(i => IX[i]), fy: ids.map(i => IY[i]), tx: ids.map(() => { const a = to.a0 + .01 + rng() * (to.a1 - to.a0 - .02), r = .4 + rng() * .5; return [Math.cos(a) * r, Math.sin(a) * r]; }) };
    INF.Lt = 3.2; setStatus('iisbr', 'recover'); S.speed = 6; shellSpeed(); recolor();
    feed('oper', 'שני ה-VMs של IIS-BR02 עברו ל-esx-a06. הסניפים חזרו ל-p95 של 140ms', { kind: 'good' });
    psIn(18, () => { setStatus('was', 'recover'); feed('watch', 'fintech-x הוריד קצב אחרי פנייה מצוות Open Banking. esx-a03 מתקרר', { kind: 'good' }); INF.Lt = 1.2; });
    psIn(32, () => {
      ['apic', 'iisbr', 'was'].forEach(id => setStatus(id, 'ok')); INF.Lt = 1;
      feed('audit', 'המלצה: מגבלת קצב ברירת מחדל לכל צרכן חדש ב-API Connect, וכלל anti-affinity ב-DRS', { kind: 'acc' });
      psFinish('גל העומס נגמר', 'הסניפים הועברו לשרת אחר והשותף הוריד קצב');
    });
  };

  function startDisc() {
    psBegin('disc', '09:10:00', 6, 'התרחיש התחיל: גילוי רכיב', '09:10. הקרטוגרף סורק את הלוגים של הרבע שעה האחרונה');
    const A = STAR_.apic, cr = SECT[4], ta = cr.a0 + .55 * (cr.a1 - cr.a0), h = HOSTS[H_['esx-b07']];
    psAt('09:10:12', () => {
      DISC = { name: 'cardlimit-svc', phase: 'seen', born: PV.time, x: A.x * .78 + .05, y: A.y * .78 + .08, tx: Math.cos(ta) * RING[3].rm, ty: Math.sin(ta) * RING[3].rm, ix: Math.cos(h.am) * .62, iy: Math.sin(h.am) * .62, fly: null, glow: 0,
        edges: [{ to: 'apic', rev: true, ev: [], conf: 0, shown: 0 }, { to: 'db2ods', ev: [], conf: 0, shown: 0 }, { to: 'mq', ev: [], conf: 0, shown: 0 }] };
      DISC.ux = DISC.x; DISC.uy = DISC.y;
      GAPS.unshift({ kind: 'observed', from: null, to: null, what: 'cardlimit-svc נצפה ב-APM ולא תואם לשום רכיב במפה', ev: 'Elastic APM', seen: 'היום', owner: '?' });
      feed('carto', 'שם שירות חדש ב-APM: cardlimit-svc. לא תואם לשום רכיב במפה', { kind: 'acc' });
      assign('carto', { to: 'apic', say: 'רכיב חדש: cardlimit-svc', busy: 1, tools: ['elastic.esql("FROM traces-apm* | STATS n = COUNT(*) BY service.name | WHERE NOT KNOWN(service.name)")'], res: '1 new: cardlimit-svc' }, true);
      if (AUD.on) AUD.sparkle(COND.nextT);
    });
    const ev = (ts, ei, key, text) => psAt(ts, () => { const e = DISC.edges[ei]; e.ev.push(key); e.conf = 1 - e.ev.reduce((p, k) => p * (1 - EVID[k][1]), 1); e.flash = { t: PV.time, txt: EVID[key][0] + ' · ' + EVID[key][1] }; feed('carto', text, { kind: '' }); if (AUD.on) AUD.evidence(COND.nextT, 0); PV.ui(); });
    ev('09:10:30', 0, 'ip', 'ראיה ראשונה: API Connect שולח בקשות לכתובת של cardlimit-svc. כתובות IP, משקל 0.6');
    ev('09:10:48', 1, 'db', 'cardlimit-svc מחזיק חיבורים פעילים ל-DB2 ODS. משקל 0.8');
    ev('09:11:06', 0, 'apic', 'API Connect analytics: backend חדש, cards-prd.svc/limits, מאחורי credit-cards-v1. הקשר מאושר: 96%');
    ev('09:11:20', 1, 'apm', 'APM מאשר את הקשר ל-DB2 ODS: 98%');
    ev('09:11:32', 2, 'mq', 'לוגי האפליקציה מראים כתיבה לתור CRD.LIMIT.UPD ב-MQ: 80%');
    psAt('09:11:46', () => {
      DISC.phase = 'fly'; DISC.fly = { t: PV.time, x: DISC.x, y: DISC.y };
      feed('carto', 'שיוך: תחום אשראי והלוואות, שכבת השירותים. לפי ה-namespace cards-prd, השכנים ותבנית הקריאות', { kind: 'acc' });
      assign('carto', { to: 'db2ods', say: 'שיוך לתחום ולשכבה', busy: 1 }, true);
    });
    psAt('09:12:04', () => {
      PS.merge = { pending: true };
      feed('audit', 'הצעת איחוד: cardlimit-svc ב-APM, card-limits ב-OpenShift ו-CRD_LIM_PRD ב-CMDB הם אותו רכיב. ממתין לאישור', { kind: 'acc' });
      notify('acc', 'הצעת איחוד רכיבים', 'cardlimit-svc = CRD_LIM_PRD', 'pulse');
      assign('audit', { to: 'db2ods', say: 'ממתין לאישור איחוד', busy: 1, flag: 1, dur: 60000 }, true);
      S.speed = 2; shellSpeed(); PV.ui();
    });
  }
  function mergeDecide(yes) {
    if (!PS.merge || !DISC) return;
    PS.merge = null; DISC.glow = PV.time;
    const i = GAPS.findIndex(g => g.what.startsWith('cardlimit-svc')); if (i >= 0) GAPS.splice(i, 1);
    if (yes) {
      DISC.phase = 'merged'; DISC.name = 'card-limits';
      feed('audit', 'אוחד: card-limits נוסף למפה עם 3 קשרים. בעלים: צוות כרטיסים. הרשומה ב-CMDB, שלא נצפתה 90 יום, מחוברת עכשיו לנתונים', { kind: 'good' });
      if (AUD.on) AUD.merged(COND.nextT);
      psFinish('רכיב חדש במפה', 'card-limits · אשראי והלוואות · 3 קשרים · צוות כרטיסים', true);
    } else {
      DISC.phase = 'separate';
      feed('audit', 'נשמר כרכיב נפרד. נפתחה משימה לבדוק את CRD_LIM_PRD מול צוות כרטיסים', { kind: 'acc' });
      psFinish('נשמר כרכיב נפרד', 'הרשם פתח משימה לבדוק את רשומת ה-CMDB');
    }
    AGS_.audit.until = 0; AGS_.audit.tasks = [];
  }
  function discLand() { if (!DISC || DISC.landed) return; DISC.landed = true; SECT[4].n++; total++; if (PV.on) PV.buildStatic(); PV.ui(); }

  /* ---------- the picture ----------
     Drawn with the night colours. In day mode every colour is swapped for its day twin as it is set on the canvas,
     glows are painted instead of added, and the sprites come from a darker set. */
  let DAY = false;
  const DMAP = { '146,166,210': '59,90,150', '176,190,222': '78,98,140', '255,255,255': '34,44,66', '230,238,246': '40,50,70', '232,240,248': '30,38,56',
    '255,107,107': '214,59,59', '79,217,154': '30,150,95', '242,176,74': '196,124,18', '255,160,90': '205,105,40', '160,140,240': '106,76,192',
    '9,11,18': '240,243,247', '4,8,13': '240,243,247', '180,187,202': '72,82,102' };
  const DHEX = { '#e6edf5': '#1f2736', '#ffffff': '#1a2233', '#ff8a8a': '#c43a3a', '#ffb27a': '#b8621f', '#4fd99a': '#1d8a57', '#f2c27a': '#9a6400',
    '#92a6d2': '#3b5a96', '#d2dbee': '#2c4474', '#121826': '#ffffff' };
  const dayCol = v => typeof v !== 'string' || !DAY ? v : DHEX[v.toLowerCase()] || v.replace(/\d+,\s*\d+,\s*\d+/, m => DMAP[m.replace(/\s/g, '')] || m);
  function dayWrap(x) {
    if (x.__day) return x; x.__day = 1;
    const P = CanvasRenderingContext2D.prototype, d = n => Object.getOwnPropertyDescriptor(P, n);
    const ss = d('strokeStyle'), fs = d('fillStyle'), go = d('globalCompositeOperation');
    Object.defineProperty(x, 'strokeStyle', { get() { return ss.get.call(this); }, set(v) { ss.set.call(this, dayCol(v)); } });
    Object.defineProperty(x, 'fillStyle', { get() { return fs.get.call(this); }, set(v) { fs.set.call(this, dayCol(v)); } });
    Object.defineProperty(x, 'globalCompositeOperation', { get() { return go.get.call(this); }, set(v) { go.set.call(this, DAY && v === 'lighter' ? 'source-over' : v); } });
    return x;
  }
  const mkSpr = (c, day) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (day) { g.addColorStop(0, `rgba(${c},.95)`); g.addColorStop(.2, `rgba(${c},.7)`); g.addColorStop(.42, `rgba(${c},.1)`); g.addColorStop(1, `rgba(${c},0)`); }
    else { g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(.18, `rgba(${c},.85)`); g.addColorStop(.42, `rgba(${c},.22)`); g.addColorStop(1, `rgba(${c},0)`); }
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return cv;
  };
  const SPRN = {}, SPRD = {};
  [['base', '176,190,222'], ['white', '255,255,255'], ['red', '255,107,107'], ['amber', '242,176,74'], ['green', '79,217,154'], ['acc', '146,166,210'], ['orange', '255,160,90']].forEach(([k, c]) => { SPRN[k] = mkSpr(c); SPRD[k] = mkSpr(DMAP[c] || c, true); });
  const SPR = Object.assign({}, SPRN);
  const NSPR = [SPR.base, SPR.amber, SPR.red, SPR.green];
  const STSPR = { ok: SPR.white, warn: SPR.amber, serious: SPR.amber, crit: SPR.red, recover: SPR.green };
  const isDay = () => { const cs = getComputedStyle(document.documentElement).colorScheme.trim(); return cs === 'light' || (cs !== 'dark' && !matchMedia('(prefers-color-scheme: dark)').matches); };
  function themeSync() {
    const d = isDay(); if (d === DAY) return; DAY = d;
    Object.assign(SPR, DAY ? SPRD : SPRN); NSPR.splice(0, 4, SPR.base, SPR.amber, SPR.red, SPR.green);
    Object.assign(STSPR, { ok: SPR.white, warn: SPR.amber, serious: SPR.amber, crit: SPR.red, recover: SPR.green });
    PV.flashes = []; PV.parts = []; if (PV.on) PV.buildStatic();
  }
  const FONT = '"IBM Plex Sans Hebrew",system-ui,sans-serif';
  const agentHot = g => g.busy || !['ok', 'recover'].includes(E_[g.node].status);
  const heatRGB = cpu => cpu >= 90 ? '255,107,107' : cpu >= 78 ? '255,160,90' : cpu >= 60 ? '242,176,74' : '146,166,210';

  function setMode(m) {
    PV.modeT = m; PV.autoSet = false; recolor();
    if (!PV.on) PV.mt = m === 'infra' ? 1 : 0;
    $$('#pulse .pv-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    PV.legendUI();
  }

  const PV = {
    on: false, raf: 0, w: 0, h: 0, dpr: 1, R: 1, cx: 0, cy: 0, px: new Float32Array(N), py: new Float32Array(N),
    parts: [], flashes: [], waves: [], comets: {}, time: 0, last: 0, beat: 0, hover: null, spawnAcc: 0, linkAcc: {},
    modeT: 'svc', mt: 0, lastMt: -1, autoSet: false,
    /* zoom and pan: the base layout fits the canvas, the view scales it around a moving centre */
    z: 1, zt: 1, ox: 0, oy: 0, oxt: 0, oyt: 0, vkey: '', bR: 0, bcx: 0, bcy: 0,
    view(force) {
      const key = this.z.toFixed(4) + ',' + this.ox.toFixed(1) + ',' + this.oy.toFixed(1);
      if (!force && key === this.vkey) return false;
      this.vkey = key; this.R = this.bR * this.z; this.cx = this.bcx + this.ox; this.cy = this.bcy + this.oy; this.lastMt = -1; return true;
    },
    clampPan() { if (this.zt <= 1) { this.oxt = this.oyt = 0; return; } const m = this.bR * this.zt; this.oxt = clamp(this.oxt, -m, m); this.oyt = clamp(this.oyt, -m, m); },
    /* zoom keeping the point under (mx, my) where it is */
    zoomTo(z, mx = this.bcx, my = this.bcy) {
      z = clamp(z, 1, 8); if (!this.bR) { this.zt = 1; this.oxt = this.oyt = 0; return; }
      const u = (mx - this.bcx - this.oxt) / (this.bR * this.zt), v = (my - this.bcy - this.oyt) / (this.bR * this.zt);
      this.zt = z; this.oxt = mx - this.bcx - u * this.bR * z; this.oyt = my - this.bcy - v * this.bR * z;
      this.clampPan(); this.zoomUI();
    },
    focusOn(u, v, z) { this.zt = clamp(z, 1, 8); this.oxt = -u * this.bR * this.zt; this.oyt = -v * this.bR * this.zt; this.clampPan(); this.zoomUI(); },
    /* where the trouble is right now: the shared server, the failing components, a server running hot, or a new component */
    problem() {
      const infra = this.modeT === 'infra';
      if (infra && PS.root) { const h = HOSTS[PS.root.host]; return { u: Math.cos(h.am) * .64, v: Math.sin(h.am) * .64, z: 2.6 }; }
      const bad = STARS.filter(st => !['ok', 'recover'].includes(E_[st.id].status));
      if (bad.length) {
        let u = 0, v = 0; bad.forEach(st => { u += st.ux; v += st.uy; }); u /= bad.length; v /= bad.length;
        const spread = Math.max(...bad.map(st => Math.hypot(st.ux - u, st.uy - v)));
        return { u, v, z: clamp(.45 / Math.max(.1, spread), 1.8, 4) };
      }
      if (infra) { const H = hottest(); if (H.cpu >= 85) return { u: Math.cos(H.am) * .64, v: Math.sin(H.am) * .64, z: 2.6 }; }
      if (DISC && !DISC.landed) return { u: DISC.ux, v: DISC.uy, z: 2.4 };
      return null;
    },
    focusProblem() { const f = this.problem(); if (f) this.focusOn(f.u, f.v, f.z); },
    zoomUI() {
      const sec = $('#pulse'); if (!sec) return;
      sec.classList.toggle('zoomed', this.zt > 1.01);
      const r = $('#pv-z0'); if (r) r.disabled = this.zt <= 1.01;
      const lab = $('#pv-zl'); if (lab) lab.textContent = this.zt > 1.01 ? '×' + this.zt.toFixed(1) : '';
      const f = $('#pv-focus'); if (f) f.hidden = !this.problem();
    },
    event(type, d) {
      if (!this.on) return;
      if (type === 'beat') { this.beat = 1; if (!REDUCE) this.waves.push({ t: this.time, c: MOODS[COND.mood].wave }); }
      else if (type === 'note') {
        const i = cellPick(d.s, d.k); const bad = d.bad || NC[i] === 2;
        this.flashes.push({ i, t: this.time, spr: bad ? SPR.red : SPR.white });
        if (!REDUCE) this.parts.push({ ty: 0, a: i, b: cellPick(d.s, Math.random() < .6 ? 0 : 1), t: 0, dur: 1.5 + Math.random() * .6, spr: bad ? SPR.red : SPR.acc, sz: 5 });
      } else if (type === 'strain') {
        const th = threads.length ? pick(threads) : null; if (!th) return;
        const i = pick(th.nodes); this.flashes.push({ i, t: this.time, spr: SPR.orange });
      } else if (type === 'mood') this.moodUI();
    },
    moodUI() { const m = $('#pv-mood'); if (m) { const M = MOODS[COND.mood]; m.innerHTML = `<i style="background:rgb(${M.wave})"></i>${M.name} <span dir="ltr">${COND.bpm} BPM</span>`; } },
    resize() {
      const cv = this.cv; if (!cv) return; const r = cv.getBoundingClientRect(); if (!r.width) return;
      this.w = r.width; this.h = r.height; this.dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(this.w * this.dpr); cv.height = Math.round(this.h * this.dpr);
      const side = this.side && getComputedStyle(this.side).position === 'absolute' ? this.side.offsetWidth + 40 : 0;
      this.small = this.w < 640;
      const R0 = this.bR;
      if (side) { const aw = this.w - side; this.bcx = aw / 2; this.bcy = this.h / 2 - 12; this.bR = Math.max(90, Math.min(aw / 2 - 40, this.h / 2 - 66)); }
      else { this.bcx = this.w / 2; this.bcy = this.h / 2; this.bR = Math.max(80, Math.min(this.w, this.h) / 2 - (this.small ? 30 : 40)); }
      if (R0) { const k = this.bR / R0; this.ox *= k; this.oy *= k; this.oxt *= k; this.oyt *= k; }
      this.view(true); this.positions();
      this.buildStatic();
    },
    X(u) { return this.cx + u * this.R; }, Y(v) { return this.cy + v * this.R; },
    /* where everything is right now, between the services layout and the infrastructure layout */
    positions() {
      const m = this.mt; if (m === this.lastMt) return; this.lastMt = m;
      const { cx, cy, R, px, py } = this;
      for (let i = 0; i < N; i++) { let e = m * 1.35 - NSTG[i] * .35; e = ease(clamp(e)); UX[i] = NX[i] + (IX[i] - NX[i]) * e; UY[i] = NY[i] + (IY[i] - NY[i]) * e; px[i] = cx + UX[i] * R; py[i] = cy + UY[i] * R; }
      const e = ease(m); STARS.forEach(s => { s.ux = s.x + (s.ix - s.x) * e; s.uy = s.y + (s.iy - s.y) * e; });
    },
    /* a label rendered flat by the browser (so Hebrew, Latin and digits keep their order), then bent along the rim strip by strip */
    arcLabel(x, name, count, am, r) {
      const dpr = this.dpr, fs = this.small ? 10.5 : 12.5, h = Math.ceil(fs * 1.6);
      const t = this.lab = this.lab || document.createElement('canvas'), c = dayWrap(t.getContext('2d'));
      const f1 = `600 ${fs}px ${FONT}`, f2 = `500 ${fs - 1}px "IBM Plex Mono",monospace`;
      c.font = f1; const w1 = c.measureText(name).width; c.font = f2; const w2 = c.measureText(count).width;
      const w = Math.ceil(w1 + 7 + w2 + 2);
      t.width = w * dpr; t.height = h * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textBaseline = 'middle'; c.direction = 'rtl'; c.textAlign = 'right';
      c.font = f1; c.fillStyle = 'rgba(232,240,248,.94)'; c.fillText(name, w - 1, h / 2 + .5);
      c.font = f2; c.fillStyle = 'rgba(146,166,210,.85)'; c.fillText(count, w - 1 - w1 - 7, h / 2 + .5);
      const upper = Math.sin(am) < .12, span = w / r, step = 1.5;
      for (let sx = 0; sx < w; sx += step) {
        const u = (sx + step / 2) / w - .5, an = upper ? am + u * span : am - u * span;
        x.save(); x.translate(this.cx + Math.cos(an) * r, this.cy + Math.sin(an) * r); x.rotate(upper ? an + Math.PI / 2 : an - Math.PI / 2);
        x.drawImage(t, sx * dpr, 0, step * dpr, h * dpr, -step / 2 - .25, -h / 2, step + .5, h); x.restore();
      }
    },
    layer(c) {
      const W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const x = dayWrap(c.getContext('2d')); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const { cx, cy } = this, bg = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(this.w, this.h) * .7);
      if (DAY) { bg.addColorStop(0, '#fbfcfd'); bg.addColorStop(.55, '#f1f3f7'); bg.addColorStop(1, '#e8ebf0'); }
      else { bg.addColorStop(0, '#171d2b'); bg.addColorStop(.55, '#0f131c'); bg.addColorStop(1, '#090b11'); }
      x.fillStyle = bg; x.fillRect(0, 0, this.w, this.h); return x;
    },
    buildStatic() {
      if (!this.w) return;
      const { cx, cy, R } = this, lr = R * 1.03 + (this.small ? 12 : 15);
      const sep = (x, an, r0, r1) => { x.beginPath(); x.moveTo(cx + Math.cos(an) * r0 * R, cy + Math.sin(an) * r0 * R); x.lineTo(cx + Math.cos(an) * r1 * R, cy + Math.sin(an) * r1 * R); x.stroke(); };
      /* services: business domains around, technology layers inward */
      let x = this.layer(this.st = this.st || document.createElement('canvas'));
      RING.forEach((r, k) => { x.beginPath(); x.arc(cx, cy, r.r1 * R, 0, TAU); x.arc(cx, cy, r.r0 * R, 0, TAU, true); x.fillStyle = k % 2 ? 'rgba(146,166,210,.018)' : 'rgba(146,166,210,.04)'; x.fill(); });
      x.strokeStyle = 'rgba(146,166,210,.07)'; x.lineWidth = 1;
      RING.forEach(r => { x.beginPath(); x.arc(cx, cy, r.rm * R, 0, TAU); x.stroke(); });
      x.strokeStyle = 'rgba(255,255,255,.05)';
      SECT.forEach(s => sep(x, s.a0 - PAD / 2, .1, 1.03)); sep(x, SECT[SECT.length - 1].a1 + PAD / 2, .1, 1.03);
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.font = `500 ${this.small ? 9.5 : 11}px ${FONT}`;
      RING.forEach(r => { const y = cy - r.rm * R; x.lineWidth = 4; x.strokeStyle = 'rgba(9,11,18,.92)'; x.strokeText(r.name, cx, y); x.fillStyle = 'rgba(180,187,202,.7)'; x.fillText(r.name, cx, y); });
      SECT.forEach(s => this.arcLabel(x, s.name, nf.format(s.n), s.am, lr));
      /* infrastructure: clusters around, each physical server a wedge, each VM a clump of components */
      x = this.layer(this.si = this.si || document.createElement('canvas'));
      x.strokeStyle = 'rgba(146,166,210,.08)'; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, .28 * R, 0, TAU); x.stroke();
      HOSTS.forEach(h => { x.beginPath(); x.arc(cx, cy, .99 * R, h.a0, h.a1); x.arc(cx, cy, .29 * R, h.a1, h.a0, true); x.closePath(); x.fillStyle = h.c.phys ? 'rgba(160,140,240,.03)' : 'rgba(146,166,210,.028)'; x.fill(); });
      x.strokeStyle = 'rgba(255,255,255,.07)'; CORD.forEach(c => { sep(x, c.a0 - CPAD / 2, .2, 1.03); }); sep(x, CORD[CORD.length - 1].a1 + CPAD / 2, .2, 1.03);
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.font = `500 ${this.small ? 9.5 : 11}px ${FONT}`; x.lineWidth = 4; x.strokeStyle = 'rgba(9,11,18,.92)'; x.fillStyle = 'rgba(180,187,202,.7)';
      [['כל נקודה רכיב', .78], ['מקובצים לפי VM', .62], ['ולפי שרת פיזי', .46]].forEach(([t, r]) => { x.strokeText(t, cx, cy - r * R); x.fillText(t, cx, cy - r * R); });
      CORD.forEach(c => this.arcLabel(x, this.small ? c.name.split(' · ')[0] : c.name, nf.format(c.nodes), c.am, lr));
    },
    ends(p) {
      if (p.ty === 0) return [UX[p.a], UY[p.a], UX[p.b], UY[p.b]];
      if (p.ty === 1) { const A = STARS[p.a], B = STARS[p.b]; return [A.ux, A.uy, B.ux, B.uy]; }
      const B = STAR_[p.b]; return p.rev ? [B.ux, B.uy, DISC.ux, DISC.uy] : [DISC.ux, DISC.uy, B.ux, B.uy];
    },
    curve(e, t) { const qx = (e[0] + e[2]) * .31, qy = (e[1] + e[3]) * .31, u = 1 - t; return [u * u * e[0] + 2 * u * t * qx + t * t * e[2], u * u * e[1] + 2 * u * t * qy + t * t * e[3]]; },
    spawn(dt) {
      if (REDUCE) return;
      const rate = (this.small ? 9 : 18) * (COND.mood === 'alarm' ? 1.35 : 1);
      this.spawnAcc += rate * dt;
      while (this.spawnAcc >= 1 && this.parts.length < 480) {
        this.spawnAcc--;
        const s = sectPick(), i = cellPick(s, Math.random() < .7 ? 0 : 1), j = cellPick(s, 3 + Math.floor(Math.random() * 3));
        this.parts.push({ ty: 0, a: i, b: j, t: 0, dur: 1.4 + Math.random() * 1.1, spr: NC[j] === 2 ? SPR.red : SPR.base, sz: 3.6, end: j });
      }
      const load = INF.L;
      LINKS.forEach(l => {
        if (l.cmdb === 'only') return;
        const hot = (l.a === 'apic' || l.b === 'apic') && load > 1.3, k = hot ? load * 1.6 : 1;
        this.linkAcc[l.id] = (this.linkAcc[l.id] || 0) + Math.min(5, (l.rpm / 4200 + .08) * k) * dt;
        while (this.linkAcc[l.id] >= 1) {
          this.linkAcc[l.id]--;
          const ea = E_[l.a].status, eb = E_[l.b].status, bad = st => st !== 'ok' && st !== 'recover';
          const spr = bad(ea) && bad(eb) ? SPR.red : hot && load > 2.2 ? SPR.orange : (ea === 'recover' || eb === 'recover') ? SPR.green : SPR.acc;
          this.parts.push({ ty: 1, a: STAR_[l.a].j, b: STAR_[l.b].j, t: 0, dur: 1.6 + Math.random() * .5, spr, sz: 5.5 });
        }
      });
      if (DISC) DISC.edges.forEach((e, n) => {
        if (e.conf < .7) return; const key = 'd' + n; this.linkAcc[key] = (this.linkAcc[key] || 0) + .9 * dt;
        if (this.linkAcc[key] >= 1) { this.linkAcc[key]--; this.parts.push({ ty: 2, b: e.to, rev: e.rev, t: 0, dur: 1.5, spr: DISC.phase === 'merged' ? SPR.acc : SPR.white, sz: 5 }); }
      });
    },
    frame(now) {
      if (!this.on) return;
      this.raf = requestAnimationFrame(t => this.frame(t));
      const dt = Math.min(.05, (now - this.last) / 1000 || .016); this.last = now;
      if (REDUCE && this.time > 0 && now - (this.lastDraw || 0) < 250) return;
      this.lastDraw = now; this.time += dt;
      { const f = REDUCE ? 1 : 1 - Math.exp(-dt * 7);
        this.z += (this.zt - this.z) * f; this.ox += (this.oxt - this.ox) * f; this.oy += (this.oyt - this.oy) * f;
        if (Math.abs(this.zt - this.z) < .002) this.z = this.zt; if (Math.abs(this.oxt - this.ox) < .3) this.ox = this.oxt; if (Math.abs(this.oyt - this.oy) < .3) this.oy = this.oyt;
        if (this.view()) this.buildStatic(); }
      const x = this.ctx, { w, dpr, R, cx, cy } = this, T_ = this.time;
      if (!w) return;
      /* morph between the two views */
      const tgt = this.modeT === 'infra' ? 1 : 0;
      if (this.mt !== tgt) { const st = REDUCE ? 1 : dt / 1.7; this.mt = tgt > this.mt ? Math.min(tgt, this.mt + st) : Math.max(tgt, this.mt - st); }
      if (this.mig) {
        const M = this.mig, q = ease(clamp((T_ - M.t) / 2));
        M.ids.forEach((i, j) => { IX[i] = M.fx[j] + (M.tx[j][0] - M.fx[j]) * q; IY[i] = M.fy[j] + (M.tx[j][1] - M.fy[j]) * q; });
        this.lastMt = -1; if (q >= 1) this.mig = null;
      }
      this.positions();
      const mt = this.mt, sv = 1 - ease(mt), iv = ease(mt);
      if (DISC) {
        if (DISC.fly) { const q = clamp((T_ - DISC.fly.t) / 2.2), e = ease(q), u = 1 - e, f = DISC.fly; DISC.x = u * u * f.x + 2 * u * e * (f.x + DISC.tx) * .18 + e * e * DISC.tx; DISC.y = u * u * f.y + 2 * u * e * (f.y + DISC.ty) * .18 + e * e * DISC.ty; if (q >= 1) { DISC.fly = null; discLand(); } }
        DISC.ux = DISC.x + (DISC.ix - DISC.x) * iv; DISC.uy = DISC.y + (DISC.iy - DISC.y) * iv;
      }
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      x.drawImage(this.st, 0, 0, w, this.h);
      if (iv > 0) { x.globalAlpha = iv; x.drawImage(this.si, 0, 0, w, this.h); x.globalAlpha = 1; }
      this.beat = Math.max(0, this.beat - dt * 2.4);
      x.lineCap = 'round';
      /* services: the rim of each domain shows its health */
      if (sv > .01) SECT.forEach(s => {
        const sts = STARS.filter(st => st.s === s.i).map(st => E_[st.id].status);
        const bad = sts.some(v => v === 'crit' || v === 'serious' || v === 'warn'), rec = sts.includes('recover');
        x.beginPath(); x.arc(cx, cy, R * 1.03, s.a0, s.a1); x.globalAlpha = sv;
        x.strokeStyle = bad ? `rgba(255,107,107,${.55 + .35 * Math.sin(T_ * 5)})` : rec ? 'rgba(79,217,154,.8)' : 'rgba(146,166,210,.28)';
        x.lineWidth = bad || rec ? 3 : 2; x.stroke(); x.globalAlpha = 1;
      });
      /* infrastructure: every physical server glows with its CPU */
      if (iv > .01) HOSTS.forEach(h => {
        if (h.cpu == null || h.c.phys) { x.beginPath(); x.arc(cx, cy, R * 1.03, h.a0, h.a1); x.globalAlpha = iv; x.strokeStyle = 'rgba(160,140,240,.35)'; x.lineWidth = 2; x.stroke(); x.globalAlpha = 1; return; }
        const c = heatRGB(h.cpu), k = clamp((h.cpu - 45) / 50), pulse = h.cpu >= 90 ? .6 + .4 * Math.sin(T_ * 5) : 1;
        x.globalAlpha = iv;
        x.beginPath(); x.arc(cx, cy, .99 * R, h.a0, h.a1); x.arc(cx, cy, .29 * R, h.a1, h.a0, true); x.closePath(); x.fillStyle = `rgba(${c},${(.02 + k * .16) * pulse})`; x.fill();
        x.beginPath(); x.arc(cx, cy, R * 1.03, h.a0, h.a1); x.strokeStyle = `rgba(${c},${.35 + k * .6})`; x.lineWidth = 2 + k * 3; x.stroke();
        x.globalAlpha = 1;
      });
      /* heartbeat waves */
      this.waves = this.waves.filter(wv => T_ - wv.t < 3.4);
      this.waves.forEach(wv => { const k = (T_ - wv.t) / 3.4; x.beginPath(); x.arc(cx, cy, R * (.08 + k * 1.0), 0, TAU); x.strokeStyle = `rgba(${wv.c},${(1 - k) * .22})`; x.lineWidth = 1.5; x.stroke(); });
      /* constellation lines between the known components */
      if (sv > .01) {
        x.lineWidth = 1; x.globalAlpha = sv;
        LINKS.forEach(l => {
          if (l.cmdb === 'only') return; const A = STAR_[l.a], B = STAR_[l.b], bad = st => st !== 'ok' && st !== 'recover';
          const hotL = bad(E_[l.a].status) && bad(E_[l.b].status);
          x.beginPath(); x.moveTo(this.X(A.ux), this.Y(A.uy)); x.quadraticCurveTo(this.X((A.ux + B.ux) * .31), this.Y((A.uy + B.uy) * .31), this.X(B.ux), this.Y(B.uy));
          x.strokeStyle = hotL ? `rgba(255,107,107,${.35 + .2 * Math.sin(T_ * 6)})` : l.cmdb === false ? 'rgba(160,140,240,.22)' : 'rgba(146,166,210,.09)'; x.stroke();
        });
        x.globalAlpha = 1;
      }
      /* the wave through shared servers: threads from API Connect to everything that shares its hosts */
      if (threads.length && sv > .01 && INF.L > 1.3) {
        const A = STAR_.apic, ax = this.X(A.ux), ay = this.Y(A.uy); let lab = null;
        x.setLineDash([3, 5]); x.lineDashOffset = -T_ * 14; x.lineWidth = 1.1;
        threads.forEach(th => {
          let sx = 0, sy = 0; th.nodes.forEach(i => { sx += UX[i]; sy += UY[i]; }); sx /= th.nodes.length; sy /= th.nodes.length;
          if ((sx - A.ux) ** 2 + (sy - A.uy) ** 2 < .012) return;
          const bx = this.X(sx), by = this.Y(sy), qx = this.X((A.ux + sx) * .35), qy = this.Y((A.uy + sy) * .35);
          x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(qx, qy, bx, by); x.strokeStyle = `rgba(255,160,90,${(.32 + .14 * Math.sin(T_ * 3 + th.s)) * sv})`; x.stroke();
          if (th.k === 3 && (!lab || th.nodes.length > lab.n)) { const d = Math.hypot(sx, sy) || 1; lab = { n: th.nodes.length, x: bx + sx / d * 34, y: by + sy / d * 34 }; }
        });
        x.setLineDash([]);
        if (lab) { x.globalAlpha = sv; this.label('אותו שרת פיזי · esx-a03', lab.x, lab.y, '#ffb27a'); x.globalAlpha = 1; }
      }
      /* the organisation: 4,812 components breathing */
      x.globalCompositeOperation = 'lighter';
      const breath = .86 + .14 * this.beat, k = R / 340, px = this.px, py = this.py;
      for (let i = 0; i < N; i++) {
        const c = NC[i];
        let al = (.32 + .22 * Math.sin(T_ * NF[i] + NP[i])) * breath, s = NS[i] * k * 2.6;
        if (c === 2) { al = .55 + .4 * Math.sin(T_ * 7 + NP[i]); s *= 1.5; } else if (c === 1) { al += .15; s *= 1.2; } else if (c === 3) { al += .2; s *= 1.25; }
        x.globalAlpha = al; x.drawImage(NSPR[c], px[i] - s, py[i] - s, s * 2, s * 2);
      }
      /* notes: a request reaches the core and the component lights up */
      this.flashes = this.flashes.filter(f => T_ - f.t < 1.1);
      this.flashes.forEach(f => {
        const q = (T_ - f.t) / 1.1, s = (6 + 14 * (1 - q)) * Math.max(.7, k);
        x.globalAlpha = 1 - q; x.drawImage(f.spr, px[f.i] - s, py[f.i] - s, s * 2, s * 2);
        x.globalCompositeOperation = 'source-over'; x.beginPath(); x.arc(px[f.i], py[f.i], 4 + q * 22, 0, TAU); x.strokeStyle = f.spr === SPR.red ? `rgba(255,107,107,${(1 - q) * .6})` : f.spr === SPR.orange ? `rgba(255,160,90,${(1 - q) * .5})` : `rgba(255,255,255,${(1 - q) * .45})`; x.lineWidth = 1; x.stroke(); x.globalCompositeOperation = 'lighter';
      });
      /* requests in flight */
      this.spawn(dt);
      this.parts = this.parts.filter(p => p.t < 1 && (p.ty !== 2 || DISC));
      this.parts.forEach(p => {
        p.t += dt / p.dur; const t = Math.min(1, p.t), e = t * t * (3 - 2 * t), en = this.ends(p);
        for (let j = 3; j >= 0; j--) {
          const [u, v] = this.curve(en, Math.max(0, e - j * .035)), s = p.sz * (1 - j * .2) * Math.max(.75, k);
          x.globalAlpha = (j ? .22 : .9) * (t > .85 ? (1 - t) / .15 : 1); x.drawImage(p.spr, this.X(u) - s, this.Y(v) - s, s * 2, s * 2);
        }
        if (p.t >= 1 && p.end != null && Math.random() < .25) this.flashes.push({ i: p.end, t: T_, spr: p.spr === SPR.red ? SPR.red : SPR.base });
      });
      /* the heart */
      const hs = R * (.11 + .035 * this.beat), md = COND.mood;
      x.globalAlpha = .55 + .35 * this.beat; x.drawImage(md === 'alarm' ? SPR.red : md === 'tense' ? SPR.amber : md === 'strain' ? SPR.orange : md === 'resolve' ? SPR.green : SPR.acc, cx - hs, cy - hs, hs * 2, hs * 2);
      /* known components are stars */
      STARS.forEach(st => {
        const e = E_[st.id], sx = this.X(st.ux), sy = this.Y(st.uy), bad = e.status !== 'ok' && e.status !== 'recover';
        const s = (bad ? 16 + 5 * Math.sin(T_ * 6) : 11) * Math.max(.75, k);
        x.globalAlpha = e.ghost ? .45 : .95; x.drawImage(STSPR[e.status], sx - s, sy - s, s * 2, s * 2);
        if (bad && !REDUCE) { x.globalCompositeOperation = 'source-over'; for (let r = 0; r < 2; r++) { const q = ((T_ * .8 + r * .5) % 1); x.beginPath(); x.arc(sx, sy, 8 + q * 40 * Math.max(.7, k), 0, TAU); x.strokeStyle = `rgba(${e.status === 'warn' ? '242,176,74' : '255,107,107'},${(1 - q) * .5})`; x.lineWidth = 1.2; x.stroke(); } x.globalCompositeOperation = 'lighter'; }
      });
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      if (DISC) this.drawDisc(x, T_, k);
      /* DLQ swelling at MQ */
      if (S.dlq >= 1) {
        const m = STAR_.mq, rr = Math.min(48, 8 + Math.sqrt(S.dlq) * 1.1) * Math.max(.75, k);
        x.beginPath(); x.arc(this.X(m.ux), this.Y(m.uy), rr, 0, TAU); x.fillStyle = 'rgba(242,176,74,.12)'; x.fill(); x.strokeStyle = 'rgba(242,176,74,.7)'; x.setLineDash([3, 3]); x.lineWidth = 1.2; x.stroke(); x.setLineDash([]);
      }
      /* the root, once the investigator finds it */
      if (S.inc && S.inc.root && S.inc.status === 'open') {
        const r = STAR_.apic, sx = this.X(r.ux), sy = this.Y(r.uy), rr = 24 * Math.max(.8, k);
        x.save(); x.translate(sx, sy); x.rotate(T_ * .8); x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.strokeStyle = 'rgba(146,166,210,.95)'; x.setLineDash([6, 5]); x.lineWidth = 1.6; x.stroke(); x.restore(); x.setLineDash([]);
        this.label('שורש · 91%', sx, sy - rr - 10, '#92a6d2', true);
      }
      /* infrastructure labels: server names, CPU, and the shared server that explains the wave */
      if (iv > .3) {
        x.globalAlpha = clamp((iv - .3) / .7);
        HOSTS.forEach(h => {
          const r = .9 * R, lx = cx + Math.cos(h.am) * r, ly = cy + Math.sin(h.am) * r, hot = !h.c.phys && h.cpu != null && h.cpu >= 70;
          this.label(h.short, lx, ly - (hot ? 6 : 0), hot ? '#e6edf5' : 'rgba(180,187,202,.85)', true, 'center', 10);
          if (hot) this.label(Math.round(h.cpu) + '%', lx, ly + 7, h.cpu >= 90 ? '#ff8a8a' : '#ffb27a', true, 'center', 10);
        });
        if (PS.root) {
          const h = HOSTS[PS.root.host], r0 = .29 * R, r1 = .99 * R;
          x.save(); x.setLineDash([6, 5]); x.lineDashOffset = -T_ * 20; x.strokeStyle = 'rgba(146,166,210,.95)'; x.lineWidth = 1.6;
          x.beginPath(); x.arc(cx, cy, r1 + 3, h.a0 - .01, h.a1 + .01); x.arc(cx, cy, r0 - 3, h.a1 + .01, h.a0 - .01, true); x.closePath(); x.stroke(); x.restore();
          const lx = cx + Math.cos(h.am) * .2 * R, ly = cy + Math.sin(h.am) * .2 * R;
          this.label('שורש: שרת משותף', lx, ly, '#92a6d2');
        }
        x.globalAlpha = 1;
      }
      /* labels: what is wrong, what changed, what you point at */
      STARS.forEach(st => {
        const e = E_[st.id], show = e.status !== 'ok' || e.changed || this.z >= 1.7 || (this.hover && this.hover.id === st.id);
        if (!show) return;
        const sx = this.X(st.ux), sy = this.Y(st.uy), d = Math.hypot(st.ux, st.uy) || 1, ux = st.ux / d, uy = st.uy / d;
        if (e.changed) { x.save(); x.translate(sx - ux * 16, sy - uy * 16); x.rotate(Math.PI / 4); x.fillStyle = '#92a6d2'; x.fillRect(-4, -4, 8, 8); x.restore(); }
        const txt = st.id === 'mq' && S.dlq >= 1 ? `${e.name} · DLQ ${nf.format(Math.round(S.dlq))}` : st.id === 'apic' && INF.L > 2 && PS.kind === 'load' ? `${e.name} · fintech-x` : e.name;
        this.label(txt, sx + ux * 22, sy + uy * 22 + 1, e.status === 'ok' ? '#e6edf5' : e.status === 'recover' ? '#4fd99a' : e.status === 'crit' ? '#ff8a8a' : '#f2c27a', false, ux > .35 ? 'left' : ux < -.35 ? 'right' : 'center');
      });
      /* agents travel as comets with a trail */
      AGENTS.forEach((ag, n) => {
        const g = AGS_[ag.id], st = STAR_[g.node] || STARS[0];
        const c = this.comets[ag.id] = this.comets[ag.id] || { x: st.ux, y: st.uy, tr: [] };
        const orb = T_ * .7 + n * TAU / AGENTS.length, orr = (18 + (n % 3) * 7) / R, ox = st.ux + Math.cos(orb) * orr, oy = st.uy + Math.sin(orb) * orr, f = 1 - Math.exp(-dt * 2.2);
        c.x += (ox - c.x) * f; c.y += (oy - c.y) * f;
        const hx = this.X(c.x), hy = this.Y(c.y), hot = agentHot(g);
        c.tr.push([hx, hy]); if (c.tr.length > 26) c.tr.shift();
        if (!REDUCE) for (let j = 1; j < c.tr.length; j++) { x.beginPath(); x.moveTo(c.tr[j - 1][0], c.tr[j - 1][1]); x.lineTo(c.tr[j][0], c.tr[j][1]); x.strokeStyle = `rgba(${hot ? '146,166,210' : '230,238,246'},${j / c.tr.length * .5})`; x.lineWidth = j / c.tr.length * 2.4; x.stroke(); }
        x.globalCompositeOperation = 'lighter'; x.globalAlpha = .8; x.drawImage(hot ? SPR.acc : SPR.white, hx - 13, hy - 13, 26, 26); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
        x.beginPath(); x.arc(hx, hy, 7.5, 0, TAU); x.fillStyle = hot ? '#92a6d2' : '#e6edf5'; x.fill();
        x.fillStyle = '#121826'; x.font = `600 9.5px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText(ag.ini, hx, hy + .5);
      });
    },
    /* the newly discovered component: its edges firm up as evidence arrives, then it flies to its place */
    drawDisc(x, T_, k) {
      const D = DISC, dx = this.X(D.ux), dy = this.Y(D.uy);
      D.edges.forEach(e => {
        if (!e.ev.length) return;
        e.shown += (e.conf - e.shown) * .06;
        const B = STAR_[e.to], bx = this.X(B.ux), by = this.Y(B.uy), solid = e.shown >= .7, qx = this.X((D.ux + B.ux) * .31), qy = this.Y((D.uy + B.uy) * .31);
        x.beginPath(); x.moveTo(dx, dy); x.quadraticCurveTo(qx, qy, bx, by);
        if (!solid) { x.setLineDash([4, 5]); x.lineDashOffset = -T_ * 12; }
        x.strokeStyle = solid ? (D.phase === 'merged' ? 'rgba(146,166,210,.55)' : 'rgba(255,255,255,.55)') : 'rgba(255,255,255,.35)'; x.lineWidth = .8 + e.shown * 1.8; x.stroke(); x.setLineDash([]);
        const mx = .25 * dx + .5 * qx + .25 * bx, my = .25 * dy + .5 * qy + .25 * by;
        if (D.phase !== 'merged') this.label(Math.round(e.shown * 100) + '%', mx, my, solid ? '#e6edf5' : 'rgba(230,238,246,.7)', true, 'center', 10.5);
        if (e.flash && T_ - e.flash.t < 3) { x.globalAlpha = 1 - (T_ - e.flash.t) / 3; this.label(e.flash.txt, mx, my - 14 - (T_ - e.flash.t) * 6, '#d2dbee', false, 'center', 10.5); x.globalAlpha = 1; }
      });
      const age = T_ - D.born, grow = clamp(age / .8), merged = D.phase === 'merged', s = (14 + 3 * Math.sin(T_ * 4)) * Math.max(.8, k) * grow;
      x.globalCompositeOperation = 'lighter'; x.globalAlpha = .95; x.drawImage(merged && T_ - D.glow < 4 ? SPR.green : SPR.white, dx - s, dy - s, s * 2, s * 2);
      if (age < 2.5 && !REDUCE) { const q = age / 2.5; x.globalAlpha = 1 - q; const s2 = (20 + q * 90) * Math.max(.8, k); x.drawImage(SPR.acc, dx - s2, dy - s2, s2 * 2, s2 * 2); }
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      if (!merged && D.phase !== 'separate') { x.save(); x.translate(dx, dy); x.rotate(-T_ * .9); x.beginPath(); x.arc(0, 0, 15 * Math.max(.8, k), 0, TAU); x.setLineDash([3, 4]); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.2; x.stroke(); x.restore(); x.setLineDash([]); }
      const d = Math.hypot(D.ux, D.uy) || 1, ux = D.ux / d, uy = D.uy / d, name = D.phase === 'seen' || D.phase === 'fly' ? D.name + ' · חדש' : D.name;
      this.label(name, dx + ux * 24, dy + uy * 24 + 1, merged ? '#4fd99a' : '#ffffff', false, ux > .35 ? 'left' : ux < -.35 ? 'right' : 'center');
    },
    label(t, x0, y0, col, mono, align, size) {
      const x = this.ctx; x.font = `${mono ? '600' : '500'} ${size || (this.small ? 10.5 : 12)}px ${mono ? '"IBM Plex Mono",monospace' : FONT}`; x.textAlign = align || 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
      x.lineWidth = 3.5; x.strokeStyle = 'rgba(4,8,13,.9)'; x.lineJoin = 'round'; x.strokeText(t, x0, y0); x.fillStyle = col; x.fillText(t, x0, y0);
    },
    pick(ev) {
      const r = this.cv.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
      let best = null, bd = 18 * 18;
      STARS.forEach(st => { const d = (this.X(st.ux) - mx) ** 2 + (this.Y(st.uy) - my) ** 2; if (d < bd) { bd = d; best = st; } });
      if (best) return { star: best };
      if (DISC && (this.X(DISC.ux) - mx) ** 2 + (this.Y(DISC.uy) - my) ** 2 < 400) return { disc: true };
      const u = (mx - this.cx) / this.R, v = (my - this.cy) / this.R, rr = Math.hypot(u, v), an = Math.atan2(v, u);
      if (rr < .1 || rr > 1.06) return null;
      const inArc = (a0, a1) => { let q = an; while (q < a0) q += TAU; while (q > a1 + TAU) q -= TAU; return q >= a0 && q <= a1; };
      if (this.modeT === 'infra') { const h = HOSTS.find(h => inArc(h.a0 - HPAD / 2, h.a1 + HPAD / 2)); return h && rr > .26 ? { host: h } : null; }
      const s = SECT.find(s => inArc(s.a0 - PAD, s.a1 + PAD));
      const kk = RING.findIndex(r => rr >= r.r0 - .03 && rr <= r.r1 + .03);
      return s && kk >= 0 ? { s, k: kk } : null;
    },
    tip(h, e) {
      if (h.star) { const en = E_[h.star.id], run = RUN[h.star.id], hs = run && run.hosts ? run.hosts.map(id => INFRA_LIVE.host(id)).filter(Boolean) : []; tipShow(`<div class="h">${esc(en.sub)}</div><b>${esc(en.name)}</b><div class="r"><span>מצב</span><span class="st ${en.status}"><i></i>${ST_LABEL[en.status]}</span></div><div class="r"><span>תחום</span><span>${esc(SECT[h.star.s].name)}</span></div>${hs.length ? `<div class="r"><span>רץ על</span><span class="mono">${hs.map(x => x.id + (x.cpu != null ? ' · ' + Math.round(x.cpu) + '%' : '')).join(', ')}</span></div>` : run && run.phys ? `<div class="r"><span>רץ על</span><span>${esc(run.phys)}</span></div>` : ''}<div class="small muted" style="margin-top:4px">לחיצה פותחת את עמוד הרכיב</div>`, e); return; }
      if (h.disc) { const D = DISC; tipShow(`<div class="h">${D.phase === 'merged' ? 'אוחד ונוסף למפה' : D.phase === 'separate' ? 'נשמר כרכיב נפרד' : 'התגלה עכשיו בלוגים'}</div><b>${esc(D.name)}</b>${D.edges.filter(x => x.ev.length).map(x => `<div class="r"><span>${esc(E_[x.to].name)}</span><b>${Math.round(x.conf * 100)}%</b></div>`).join('')}<div class="small muted" style="margin-top:4px">ביטחון = 1 − Π(1 − w)</div>`, e); return; }
      if (h.host) { const H = h.host, kn = (known[H.id] || []).map(([id, n]) => esc(E_[id].name) + (n ? ` (${n} VMs)` : '')).join(', '); tipShow(`<div class="h">${esc(H.c.name)}</div><b class="mono">${esc(H.id === 'ext1' ? 'פיזי וענן' : H.id)}</b>${H.cpu != null ? `<div class="r"><span>CPU</span><b style="color:${H.cpu >= 90 ? 'var(--crit)' : 'inherit'}">${Math.round(H.cpu)}%</b></div>${H.c.phys ? '' : `<div class="r"><span>CPU Ready</span><b>${Math.round(H.ready)}%</b></div>`}` : '<div class="small muted">בלי VMs ובלי נתוני CPU מ-vCenter</div>'}<div class="r"><span>${H.c.phys ? 'קבוצות' : 'VMs'}</span><b>${H.vms}</b></div><div class="r"><span>רכיבים</span><b>${nf.format(H.n)}</b></div>${kn ? `<div class="small" style="margin-top:4px">מריץ: ${kn}</div>` : ''}`, e); return; }
      const [a0, a1] = CELL[h.s.i][h.k], n = a1 - a0; let bad = 0; for (let i = a0; i < a1; i++) if (NC[i] === 1 || NC[i] === 2) bad++;
      tipShow(`<b>${esc(h.s.name)}</b><div class="r"><span>שכבה</span><span>${esc(RING[h.k].name)}</span></div><div class="r"><span>רכיבים</span><b>${nf.format(n)}</b></div><div class="r"><span>מושפעים</span><b style="color:${bad ? 'var(--crit)' : 'inherit'}">${nf.format(bad)}</b></div>`, e);
    },
    stats() {
      const rps = liveRps();
      const errs = Math.round(S.failRate * (1 + Math.random() * .2));
      const set = (id, v, bad) => { const el = $(id); if (el) { el.textContent = v; el.classList.toggle('bad', !!bad); } };
      set('#pv-rps', nf.format(Math.round(rps))); this.moodUI();
      set('#pv-err', nf.format(errs), errs > 0);
      set('#pv-health', ((N - badCount) / N * 100).toFixed(1) + '%', badCount > 0);
      const hot = AGENTS.filter(a => agentHot(AGS_[a.id])).length;
      set('#pv-ag', hot ? `${hot} בתקלה` : '7 בסבב');
      const H = hottest(), c = $('#pv-cpu');
      if (c) { c.innerHTML = `<span class="mono">${H.id}</span> ${Math.round(H.cpu)}%`; c.classList.toggle('bad', H.cpu >= 90); const bar = $('#pv-cpu-bar i'); if (bar) { bar.style.width = Math.round(H.cpu) + '%'; bar.style.background = `rgb(${heatRGB(H.cpu)})`; } }
      const t = $('#pv-total'); if (t) t.textContent = nf.format(total);
    },
    caption() {
      const it = S.feed[0], el = $('#pv-cap'); if (!el) return;
      el.innerHTML = it ? `<b>${esc(AG_[it.agent].name)}</b> ${esc(it.text)}` : 'הסוכנים מתחילים סבב';
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
    },
    ui() { if (!this.on) return; const sec = $('#pulse'); if (sec) sec.classList.toggle('busy', S.phase === 'incident' && innerWidth > 820); this.scnsUI(); this.askUI(); this.stats(); },
    scnsUI() {
      const el = $('#pv-scns'); if (!el) return;
      if (S.phase === 'incident') {
        const name = PS.kind === 'load' ? 'גל עומס' : PS.kind === 'disc' ? 'גילוי רכיב' : 'תקלה בפריסה';
        el.innerHTML = `<div class="pv-run"><i></i><span><b>${name}</b> · התרחיש רץ</span><button class="pv-btn sm" id="pv-reset">איפוס</button></div>`;
        $('#pv-reset', el).onclick = () => resetAll();
      } else {
        el.innerHTML = `<div class="pv-k">תרחישים</div>${SCNS.map(s => `<button class="pv-scn" data-s="${s.id}"><i class="${s.c}">${s.ico}</i><span><b>${s.t}</b><small>${s.d}</small></span></button>`).join('')}`;
        $$('[data-s]', el).forEach(b => b.onclick = () => { const id = b.dataset.s; if (id === 'incident') startScenario(); else if (id === 'load') startLoad(); else startDisc(); this.ui(); });
      }
    },
    askUI() {
      const el = $('#pv-ask'); if (!el) return;
      const ap = S.approvals[0], run = S.running;
      if (PS.merge && PS.merge.pending) {
        el.hidden = false; el.dataset.k = 'merge';
        el.innerHTML = `<div class="pv-k"><i class="acc"></i>הרשם מציע לאחד שלושה שמות</div><ul class="pv-names"><li><span class="mono">cardlimit-svc</span><small>Elastic APM</small></li><li><span class="mono">card-limits</span><small>OpenShift · cards-prd</small></li><li><span class="mono">CRD_LIM_PRD</span><small>CMDB · רשום, לא נצפה 90 יום</small></li></ul><p>אותו namespace ואותו צוות בעלים, אותו port, ושם דומה. ביטחון 92%</p><div class="pv-row"><button class="pv-btn go" id="pv-merge">איחוד</button><button class="pv-btn sm" id="pv-sep">להשאיר נפרד</button></div>`;
        $('#pv-merge', el).onclick = () => mergeDecide(true); $('#pv-sep', el).onclick = () => mergeDecide(false);
      } else if (ap) {
        el.hidden = false; el.dataset.k = 'ap';
        el.innerHTML = `<div class="pv-k"><i class="warn"></i>ממתין לאישורך</div><b>${esc(RB_[ap.rb].name)}</b><p>${esc(ap.target)} · סיכון ${RISK[RB_[ap.rb].risk][0]}</p><div class="pv-row"><button class="pv-btn go" data-approve="${ap.id}">בדיקה ואישור</button><button class="pv-btn sm" data-reject="${ap.id}">דחייה</button></div>`;
        bindActs(el);
      } else if (run) {
        el.hidden = false; el.dataset.k = 'run';
        el.innerHTML = `<div class="pv-k"><i class="run"></i>מריץ פעולה מאושרת</div><b>${esc(run.rb.name)}</b><p>שלב ${Math.min(run.step + 1, run.rb.steps.length)} מתוך ${run.rb.steps.length}: ${esc(run.rb.steps[Math.min(run.step, run.rb.steps.length - 1)])}</p>`;
      } else { el.hidden = true; el.innerHTML = ''; }
    },
    legendUI() {
      const el = $('#pv-legend'); if (!el) return;
      el.innerHTML = this.modeT === 'infra'
        ? `<span><i><b class="dot"></b></i>רכיב</span><span><i><b class="clump"><b></b><b></b><b></b></b></i>VM</span><span><i><b class="wedge"></b></i>שרת פיזי (ESX)</span><span><i><b class="heat"></b></i>CPU: רגיל, עמוס, חונק</span><span><i><b class="wedge phys"></b></i>מיינפריים, פיזי וענן</span><span><i><b class="com">ק</b></i>סוכן</span>`
        : `<span><i><b class="dot"></b></i>רכיב</span><span><i><b class="dot big"></b></i>רכיב מוכר</span><span><i><b class="mov"></b></i>בקשה</span><span><i><b class="com">ק</b></i>סוכן</span><span><i class="tri"><b class="dot red"></b><b class="dot orange"></b><b class="dot green"></b></i>תקלה, עומס, החלמה</span><span><i><b class="wav"></b></i>דופק</span>`;
    }
  };
  const SCNS = [
    { id: 'incident', t: 'תקלה בפריסה', d: 'שינוי ב-API Connect שובר את החשבונות', ico: '!', c: 'crit' },
    { id: 'load', t: 'גל עומס', d: 'שותף מציף את API Connect, והשרתים מתחממים', ico: '≈', c: 'warn' },
    { id: 'disc', t: 'גילוי רכיב', d: 'שירות חדש מופיע בלוגים ומתחבר למפה', ico: '+', c: 'acc' }
  ];
  recolor();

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
      toast('acc', 'הצליל פועל', 'תעבורה: נקישות רכות, ויותר תעבורה מאיצה את הדופק. שגיאות: נקישה נמוכה מהצד שבו הן קורות. שרת עמוס: זמזום חלש. שינוי מצב: שני תווים קצרים', '');
    }
    soundUI();
  }
  window.toggleSound = toggleSound;
  const sb = $('#btn-sound'); if (sb) { sb.addEventListener('click', toggleSound); soundUI(); }

  /* ---------- the view ---------- */
  VIEWS.pulse = {
    head: () => ({ title: 'דופק הארגון', crumb: 'Better HQ · כל הארגון' }),
    render: () => `<section class="pulse" id="pulse">
      <canvas id="pv-c" role="img" aria-label="כל רכיבי הארגון כמפה חיה: תחומים עסקיים ושכבות טכנולוגיות, או שרתים פיזיים ו-VMs. בקשות נעות ביניהם וסוכנים בעבודה"></canvas>
      <div class="pv-hud pv-view"><div class="pv-seg" role="group" aria-label="תצוגה"><button data-m="svc" aria-pressed="${PV.modeT === 'svc'}">שירותים</button><button data-m="infra" aria-pressed="${PV.modeT === 'infra'}">תשתית · VMs</button></div><button class="pv-btn ic" id="pv-wall" aria-label="מסך קיר" title="מסך קיר"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
        <span class="pv-zoom" role="group" aria-label="זום"><button class="pv-btn ic" id="pv-zin" aria-label="התקרבות" title="התקרבות (+, גלגלת או צביטה)"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button><button class="pv-btn ic" id="pv-zout" aria-label="התרחקות" title="התרחקות (-)"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button><button class="pv-btn ic" id="pv-z0" aria-label="כל הארגון" title="חזרה לכל הארגון (0)" disabled><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/></svg></button><b class="mono" id="pv-zl"></b></span>
        <button class="pv-btn sm fx" id="pv-focus" hidden title="התמקדות בבעיה (F)"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/></svg><span>לבעיה</span></button></div>
      <div class="pv-hud pv-side">
        <div class="pv-title"><h2>דופק הארגון</h2><p>כל <b id="pv-total">${nf.format(total)}</b> הרכיבים של הבנק, חיים. כל אור הוא בקשה, והבקשות שמגיעות לליבה מנגנות תווים.</p></div>
        <div class="pv-ctl"><button class="pv-btn pri ${AUD.on ? 'on' : ''}" id="pv-sound"><b class="eq"><i></i><i></i><i></i><i></i></b><span>${AUD.on ? 'השתקה' : 'הפעלת המוזיקה'}</span></button></div>
        <div class="pv-scns" id="pv-scns"></div>
        <div class="pv-ask" id="pv-ask" hidden aria-live="polite"></div>
        <div class="pv-cap"><span class="pv-k"><i></i>עכשיו</span><p id="pv-cap" aria-live="polite"></p></div>
        <div class="pv-stats"><div class="pv-stat"><span>בקשות לשנייה</span><b id="pv-rps">—</b></div><div class="pv-stat"><span>שגיאות לשנייה</span><b id="pv-err">0</b></div><div class="pv-stat"><span>רכיבים בריאים</span><b id="pv-health">100%</b></div><div class="pv-stat"><span>סוכנים</span><b id="pv-ag">7 בסבב</b></div><div class="pv-stat"><span>השרת הכי עמוס</span><b id="pv-cpu"></b><i class="bar" id="pv-cpu-bar"><i></i></i></div><div class="pv-stat"><span>המוזיקה</span><b id="pv-mood"></b></div></div>
      </div>
      <div class="pv-hud pv-legend" id="pv-legend" aria-label="מקרא"></div>
    </section>`,
    mount(el) {
      PV.cv = $('#pv-c', el); PV.side = $('.pv-side', el); PV.ctx = dayWrap(PV.cv.getContext('2d')); themeSync(); PV.on = true; PV.last = performance.now();
      PV.mt = PV.modeT === 'infra' ? 1 : 0; PV.lastMt = -1;
      PV.ro = new ResizeObserver(() => PV.resize()); PV.ro.observe(PV.cv); PV.resize();
      PV.parts = []; PV.flashes = []; PV.waves = [];
      recolor(); PV.caption(); PV.moodUI(); PV.legendUI(); PV.ui();
      PV.si2 = setInterval(() => { PV.stats(); PV.zoomUI(); }, 600);
      COND.run(true);
      PV.raf = requestAnimationFrame(t => PV.frame(t));
      $('#pv-sound', el).addEventListener('click', toggleSound);
      $$('.pv-seg button', el).forEach(b => b.addEventListener('click', () => setMode(b.dataset.m)));
      const wall = $('#pv-wall', el), sec = $('#pulse', el);
      PV.wall = on => { sec.classList.toggle('wall', on); document.body.classList.toggle('wall-on', on); wall.setAttribute('aria-label', on ? 'יציאה ממסך קיר' : 'מסך קיר'); wall.title = on ? 'יציאה ממסך קיר (Esc)' : 'מסך קיר'; setTimeout(() => PV.resize(), 30); };
      wall.addEventListener('click', () => PV.wall(!sec.classList.contains('wall')));
      PV.key = e => {
        if (e.key === 'Escape' && sec.classList.contains('wall')) PV.wall(false);
        if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName) || document.querySelector('.pal.open, .modal.open')) return;
        if (e.key === '+' || e.key === '=') PV.zoomTo(PV.zt * 1.6); else if (e.key === '-') PV.zoomTo(PV.zt / 1.6); else if (e.key === '0') PV.zoomTo(1);
        else if (e.key === 'f' || e.key === 'F' || e.key === 'כ') PV.focusProblem();
      };
      $('#pv-zin', el).addEventListener('click', () => PV.zoomTo(PV.zt * 1.6));
      $('#pv-zout', el).addEventListener('click', () => PV.zoomTo(PV.zt / 1.6));
      $('#pv-z0', el).addEventListener('click', () => PV.zoomTo(1));
      $('#pv-focus', el).addEventListener('click', () => PV.focusProblem());
      { const cv = PV.cv, pts = new Map(); let pinch = null, moved = 0;
        const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        cv.addEventListener('wheel', e => { e.preventDefault(); const [mx, my] = pos(e); PV.zoomTo(PV.zt * Math.exp(-clamp(e.deltaY, -120, 120) * .0022), mx, my); }, { passive: false });
        cv.addEventListener('dblclick', e => { const [mx, my] = pos(e); PV.zoomTo(PV.zt * 2, mx, my); });
        cv.addEventListener('pointerdown', e => {
          pts.set(e.pointerId, pos(e)); moved = 0;
          if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: PV.zt }; }
          if (PV.zt > 1.01 || pts.size === 2) { try { cv.setPointerCapture(e.pointerId); } catch (er) { } }
        });
        cv.addEventListener('pointermove', e => {
          if (!pts.has(e.pointerId)) return; const p = pos(e), q = pts.get(e.pointerId); pts.set(e.pointerId, p);
          if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; PV.zoomTo(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); moved = 99; return; }
          if (PV.zt > 1.01) { const dx = p[0] - q[0], dy = p[1] - q[1]; moved += Math.abs(dx) + Math.abs(dy); PV.oxt += dx; PV.oyt += dy; PV.clampPan(); PV.ox = PV.oxt; PV.oy = PV.oyt; }
        });
        const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
        cv.addEventListener('click', e => { if (moved > 6) e.stopImmediatePropagation(); }, true);
      }
      document.addEventListener('keydown', PV.key);
      PV.cv.addEventListener('pointermove', e => {
        const h = PV.pick(e); PV.hover = h && h.star ? h.star : null; PV.cv.classList.toggle('pt', !!PV.hover);
        if (!h) return tipHide(); PV.tip(h, e);
      });
      PV.cv.addEventListener('pointerleave', () => { PV.hover = null; tipHide(); });
      PV.cv.addEventListener('click', e => { const h = PV.pick(e); if (h && h.star) go('entity-' + h.star.id); });
    },
    on(ev) {
      if (ev === 'status' || ev === 'reset') recolor();
      if (ev === 'reset') PV.zoomTo(1);
      if (ev === 'feed' || ev === 'reset') PV.caption();
      if (['reset', 'inc', 'approvals', 'run'].includes(ev)) PV.ui();
    },
    leave() {
      PV.on = false; cancelAnimationFrame(PV.raf); clearInterval(PV.si2); if (PV.ro) PV.ro.disconnect();
      document.removeEventListener('keydown', PV.key); document.body.classList.remove('wall-on'); tipHide();
      COND.run(AUD.on);
    }
  };
})();
