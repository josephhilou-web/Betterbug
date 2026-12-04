/* Better HQ ארגוני: ליבת האב-טיפוס. מצב, שעון, מפה, סוכנים, תרחיש, ניווט. */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const RLM = String.fromCharCode(0x200F);
const ARR = ' ' + RLM + '←' + RLM + ' ';
const T = s => { const [h, m, x] = s.split(':').map(Number); return h * 3600 + m * 60 + (x || 0); };
const pad = n => String(n).padStart(2, '0');
const fmt = (t, sec = true) => { t = Math.max(0, Math.floor(t)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60; return sec ? `${pad(h)}:${pad(m)}:${pad(x)}` : `${pad(h)}:${pad(m)}`; };
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const nf = new Intl.NumberFormat('he-IL');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ST_LABEL = { ok: 'תקין', warn: 'אזהרה', serious: 'חמור', crit: 'קריטי', recover: 'מתאושש' };
const ST_ICON = { ok: '', warn: '!', serious: '!', crit: '✕', recover: '↺' };
const RISK = { low: ['נמוך', 'good'], med: ['בינוני', 'warn'], high: ['גבוה', 'crit'] };
const ME = { name: 'דנה לוי', short: 'ד. לוי', role: 'איש פיקוח · משמרת בוקר' };

/* ---------- state ---------- */
const S = {
  t: T('08:05:20'), speed: 1, phase: 'routine', layer: 'traffic',
  feed: [], notifs: [], unread: 0, approvals: [], audit: [], inc: null, live: null,
  dlq: 0, dlqRate: 0, failed: 0, failRate: 0, samples: [], changes: CHANGES.slice(), past: PAST.slice(), now: {}, logs: {}
};
const AUDIT0 = [
  { at: 'לפני יומיים 10:42', rb: 'mq.dlq.redrive', by: 'ד. לוי', mode: 'באישור', target: 'ACC.UPDATE.REQ · 3,120 הודעות', res: 'הצליח', inc: 'INC-2274' },
  { at: 'לפני יומיים 10:31', rb: 'ocp.deployment.restart', by: 'אוטומטי', mode: 'אוטומטי', target: 'acct-sync', res: 'הצליח', inc: 'INC-2274' },
  { at: 'לפני יומיים 10:29', rb: 'acctsync.retry.pause', by: 'אוטומטי', mode: 'אוטומטי', target: 'acct-sync', res: 'הצליח', inc: 'INC-2274' },
  { at: 'לפני 5 ימים', rb: 'ocp.deployment.restart', by: 'אוטומטי', mode: 'אוטומטי', target: 'customer-profile', res: 'הצליח', inc: '' },
  { at: 'לפני 9 ימים', rb: 'ocp.scale', by: 'ש. מזרחי', mode: 'באישור', target: 'payments, פי 2', res: 'הצליח', inc: '' },
  { at: 'לפני 12 ימים', rb: 'apic.api.rollback', by: 'ד. לוי', mode: 'באישור', target: 'customer-api 3.1.0', res: 'הצליח', inc: '' },
  { at: 'לפני 22 ימים', rb: 'f5.pool.disable', by: 'א. שרעבי + ע. נבון', mode: 'שני מאשרים', target: 'pool web-443 · node 3', res: 'הצליח', inc: 'INC-2231' }
];
S.audit = AUDIT0.slice();
const BASE = Object.fromEntries(ENT.map(e => [e.id, { ver: e.ver }]));
ENT.forEach(e => { e.status = 'ok'; e.changed = false; });
AGENTS.forEach(a => { S.now[a.id] = 'מתחיל סבב'; S.logs[a.id] = []; });

const subs = {};
const on = (ev, fn) => (subs[ev] = subs[ev] || []).push(fn);
function emit(ev, d) {
  (subs[ev] || []).forEach(fn => { try { fn(d); } catch (e) { console.error(e); } });
  if (CUR.view && CUR.view.on) { try { CUR.view.on(ev, d); } catch (e) { console.error(e); } }
}

function feed(agent, text, opt = {}) {
  const it = { t: S.t, agent, text, kind: opt.kind || '', link: opt.link || '' };
  S.feed.unshift(it); if (S.feed.length > 90) S.feed.pop();
  emit('feed', it);
}
function alog(agent, kind, text) {
  const L = S.logs[agent]; L.push({ t: S.t, kind, text }); if (L.length > 160) L.shift();
  emit('alog', { agent });
}
function notify(kind, title, text, link) {
  S.notifs.unshift({ t: S.t, kind, title, text, link }); S.unread++;
  toast(kind, title, text, link); shellBadges();
}
function setStatus(id, st) { E_[id].status = st; MAPS.forEach(m => m.sync()); emit('status', id); }
function syncMaps() { MAPS.forEach(m => m.sync()); }

/* ---------- geometry ---------- */
const NW = 124, NH = 46, VBW = 1330, VBH = 708;
const sideOf = (l, end) => {
  const a = E_[l.a], b = E_[l.b];
  if (a.lane === b.lane) return Math.abs(a.x - b.x) <= 160 ? (end === 'a' ? (b.x > a.x ? 'R' : 'L') : (b.x > a.x ? 'L' : 'R')) : 'B';
  const down = b.lane > a.lane; return end === 'a' ? (down ? 'B' : 'T') : (down ? 'T' : 'B');
};
(function ports() {
  const g = {};
  LINKS.forEach(l => ['a', 'b'].forEach(end => { const n = E_[l[end]], o = E_[l[end === 'a' ? 'b' : 'a']]; const s = sideOf(l, end); (g[n.id + ':' + s] = g[n.id + ':' + s] || []).push({ l, end, ox: o.x, oy: o.y, s }); }));
  Object.values(g).forEach(list => { list.sort((p, q) => p.ox - q.ox || p.oy - q.oy); const n = list.length, step = n > 1 ? Math.min(22, (NW - 32) / (n - 1)) : 0; list.forEach((p, i) => { p.l['off_' + p.end] = (i - (n - 1) / 2) * step; p.l['side_' + p.end] = p.s; }); });
})();
const portPt = (n, side, off) => side === 'T' ? [n.x + off, n.y - NH / 2] : side === 'B' ? [n.x + off, n.y + NH / 2] : side === 'L' ? [n.x - NW / 2, n.y] : [n.x + NW / 2, n.y];
LINKS.forEach(l => {
  const a = E_[l.a], b = E_[l.b];
  const [x1, y1] = portPt(a, l.side_a, l.off_a), [x2, y2] = portPt(b, l.side_b, l.off_b);
  if (l.side_a === 'L' || l.side_a === 'R') l.d = `M${x1},${y1} L${x2},${y2}`;
  else if (l.side_a === 'B' && l.side_b === 'B') { const dip = Math.min(58, 22 + Math.abs(x2 - x1) * .07); l.d = `M${x1},${y1} C${x1},${y1 + dip} ${x2},${y2 + dip} ${x2},${y2}`; }
  else { const my = (y1 + y2) / 2; l.d = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`; }
});
const L_ = Object.fromEntries(LINKS.map(l => [l.id, l]));
const linksOf = id => LINKS.filter(l => l.a === id || l.b === id);

/* ---------- map ---------- */
const MAPS = new Set();
const COV_TXT = ['○○○ אין מפתח', '●○○ מוסק', '●●○ חלקי', '●●● מלא'];
function createMap(opt = {}) {
  const m = { opt, nodes: {}, links: {}, layer: 'traffic' };
  const mini = !!opt.mini;
  const s = svgEl('svg', { class: 'map' + (mini ? ' mini' : ''), viewBox: opt.viewBox || (mini ? '0 0 1200 708' : `0 0 ${VBW} ${VBH}`), 'data-layer': 'traffic', role: 'group', 'aria-label': 'מפת רכיבים וקשרים' });
  m.svg = s;
  const G = {}; ['bands', 'groups', 'edges', 'flow', 'hit', 'nodes', 'extra', 'agents', 'tip'].forEach(k => { G[k] = svgEl('g', {}, s); });
  m.G = G;
  LANES.forEach((l, i) => {
    if (i % 2 === 0) svgEl('rect', { class: 'band', x: 0, y: l.y - 58, width: VBW, height: 116 }, G.bands);
    if (!mini) {
      const t = svgEl('text', { class: 'lanelab', x: VBW - 16, y: l.y - 4, 'text-anchor': 'start', direction: 'rtl' }, G.bands); t.textContent = l.name;
      const n = svgEl('text', { class: 'lanenum', x: VBW - 16, y: l.y - 22, 'text-anchor': 'start', direction: 'rtl' }, G.bands); n.textContent = String(i + 1);
      const u = svgEl('text', { class: 'lanesub', x: VBW - 16, y: l.y + 14, 'text-anchor': 'start', direction: 'rtl' }, G.bands); u.textContent = l.sub;
    }
  });
  [[3, 1, 4, 'OpenShift · cluster prd-a'], [3, 5, 7, 'IIS · Windows farm']].forEach(([lane, c1, c2, label]) => {
    const y = LANES[lane].y, x1 = col(c1) - NW / 2 - 10, x2 = col(c2) + NW / 2 + 10;
    svgEl('rect', { class: 'grp', x: x1, y: y - 44, width: x2 - x1, height: 88, rx: 12 }, G.groups);
    svgEl('text', { class: 'grp-lab', x: x1 + 10, y: y - 31, direction: 'ltr' }, G.groups).textContent = label;
  });
  { const x1 = col(6) - NW / 2 - 10, x2 = col(6) + NW / 2 + 10, y1 = LANES[4].y - 44, y2 = LANES[5].y + 52;
    svgEl('rect', { class: 'grp', x: x1, y: y1, width: x2 - x1, height: y2 - y1, rx: 12 }, G.groups);
    svgEl('text', { class: 'grp-lab', x: x1 + 8, y: y2 - 6, direction: 'ltr' }, G.groups).textContent = 'Mainframe z/OS'; }

  LINKS.forEach(l => {
    const stale = l.cmdb === 'only' ? ' stale' : '';
    const el = svgEl('path', { class: ['edge', l.cmdb === false ? 'gap' : '', stale, l.key ? 'key' : 'inf'].join(' '), d: l.d }, G.edges);
    let fl = null;
    if (!mini) { fl = svgEl('path', { class: 'flow' + stale, d: l.d }, G.flow); fl.style.animationDuration = (1.1 + 2400 / (l.rpm + 600)).toFixed(2) + 's'; }
    const hit = svgEl('path', { class: 'edge-hit' + stale, d: l.d }, G.hit);
    if (opt.onLink) hit.addEventListener('click', ev => { ev.stopPropagation(); opt.onLink(l.id); });
    hit.addEventListener('mouseenter', () => showTip(l));
    hit.addEventListener('mouseleave', hideTip);
    m.links[l.id] = { el, fl, hit };
  });
  ENT.forEach(e => {
    const g = svgEl('g', { class: 'node st-ok' + (e.ghost ? ' ghost' : '') + (e.cmdb[0] !== 'registered' ? ' cmdb-' + e.cmdb[0] : ''), transform: `translate(${e.x},${e.y})`, tabindex: opt.onNode ? 0 : -1, role: 'button', 'aria-label': `${e.name}, ${e.sub}` }, G.nodes);
    svgEl('rect', { class: 'pulse', x: -NW / 2, y: -NH / 2, width: NW, height: NH, rx: 9, style: 'transform-box:fill-box;transform-origin:center' }, g);
    svgEl('rect', { class: 'card', x: -NW / 2, y: -NH / 2, width: NW, height: NH, rx: 8 }, g);
    svgEl('text', { class: 'nm', y: -3 }, g).textContent = e.name;
    const sb = svgEl('text', { class: 'sb', y: 14 }, g); sb.textContent = e.sub;
    const chip = svgEl('g', { class: 'stchip', transform: `translate(${NW / 2 - 4},${-NH / 2 + 4})` }, g);
    svgEl('circle', { r: 8 }, chip); const chipT = svgEl('text', {}, chip);
    const chg = svgEl('g', { class: 'chg', transform: `translate(${-NW / 2 + 6},${-NH / 2 + 2})` }, g);
    svgEl('path', { d: 'M0,-6 L6,0 L0,6 L-6,0 Z' }, chg);
    if (opt.onNode) {
      g.addEventListener('click', ev => { ev.stopPropagation(); opt.onNode(e.id); });
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); opt.onNode(e.id); } });
    }
    m.nodes[e.id] = { g, sb, chipT };
  });
  const dlq = svgEl('text', { class: 'dlq', x: E_.mq.x, y: E_.mq.y + NH / 2 + 15 }, G.extra);
  const tip = svgEl('g', { class: 'etip', style: 'display:none' }, G.tip);
  const tipR = svgEl('rect', { rx: 6, height: 24 }, tip); const tipT = svgEl('text', { y: 12 }, tip);
  function showTip(l) {
    const p = m.links[l.id].el.getPointAtLength(m.links[l.id].el.getTotalLength() / 2);
    tipT.textContent = `${l.proto} · ביטחון ${l.conf}%` + (l.cmdb === false ? ' · לא רשום ב-CMDB' : l.cmdb === 'only' ? ' · רק ב-CMDB' : '');
    const w = tipT.getComputedTextLength() + 18;
    tipR.setAttribute('width', w); tipR.setAttribute('x', -w / 2);
    tip.setAttribute('transform', `translate(${Math.min(1200 - w / 2, Math.max(w / 2 + 4, p.x))},${p.y - 30})`);
    tip.style.display = '';
  }
  function hideTip() { tip.style.display = 'none'; }
  if (opt.onBlank) s.addEventListener('click', opt.onBlank);

  m.sync = () => {
    const bad = st => st !== 'ok' && st !== 'recover';
    ENT.forEach(e => {
      const n = m.nodes[e.id];
      n.g.classList.remove('st-ok', 'st-warn', 'st-serious', 'st-crit', 'st-recover'); n.g.classList.add('st-' + e.status);
      n.chipT.textContent = ST_ICON[e.status];
      n.g.classList.toggle('changed', !!e.changed);
      n.g.setAttribute('aria-label', `${e.name}, ${e.sub}, מצב: ${ST_LABEL[e.status]}`);
    });
    LINKS.forEach(l => {
      const k = m.links[l.id], A = E_[l.a].status, B = E_[l.b].status;
      const hot = bad(A) && bad(B), heal = !hot && (A === 'recover' || B === 'recover') && A !== 'ok' && B !== 'ok';
      k.el.classList.toggle('hot', hot); k.el.classList.toggle('heal', heal);
      if (k.fl) k.fl.classList.toggle('hot', hot);
    });
    dlq.textContent = S.dlq >= 1 ? `DLQ ${nf.format(Math.round(S.dlq))}` : '';
  };
  m.setLayer = layer => {
    m.layer = layer; s.setAttribute('data-layer', layer);
    ENT.forEach(e => { m.nodes[e.id].sb.textContent = layer === 'cov' ? COV_TXT[e.cov] : layer === 'cmdb' ? (e.cmdb[0] === 'registered' ? e.cmdb[1] : e.cmdb[0] === 'partial' ? 'רשומה חלקית' : 'לא רשום') : e.sub; });
  };
  m.highlight = ids => {
    s.classList.toggle('hl', !!ids);
    ENT.forEach(e => m.nodes[e.id].g.classList.toggle('hl', !!ids && ids.includes(e.id)));
    LINKS.forEach(l => { const on = !!ids && ids.includes(l.a) && ids.includes(l.b); m.links[l.id].el.classList.toggle('hl', on); if (m.links[l.id].fl) m.links[l.id].fl.classList.toggle('hl', on); });
  };
  m.select = (kind, id) => {
    ENT.forEach(e => m.nodes[e.id].g.classList.toggle('sel', kind === 'node' && e.id === id));
    LINKS.forEach(l => m.links[l.id].el.classList.toggle('sel', kind === 'link' && l.id === id));
  };
  m.sync(); m.setLayer(opt.layer || 'traffic');
  MAPS.add(m);
  return m;
}

/* ---------- agents (on the control-room map) ---------- */
const NET = {};
LINKS.filter(l => l.cmdb !== 'only').forEach(l => { (NET[l.a] = NET[l.a] || []).push({ to: l.b, l, fwd: true }); (NET[l.b] = NET[l.b] || []).push({ to: l.a, l, fwd: false }); });
function route(from, to) {
  if (from === to) return [];
  const prev = { [from]: null }, q = [from];
  while (q.length) { const u = q.shift(); if (u === to) break; (NET[u] || []).forEach(s => { if (!(s.to in prev)) { prev[s.to] = { u, s }; q.push(s.to); } }); }
  if (!(to in prev)) return [];
  const path = []; let v = to; while (prev[v]) { path.unshift(prev[v].s); v = prev[v].u; } return path;
}
const TOOLS = {
  carto: l => [`elastic.esql("FROM metrics-apm.service_destination* | WHERE service.name == \\"${l.a}\\" | STATS calls = SUM(span.destination.service.response_time.count) BY span.destination.service.resource")`, `instana.topology(service="${l.b}")`],
  watch: e => [`baseline.check(entity="${e.id}", window="15m", metric="error_rate,p95")`],
  hist: e => [`change.search(entity="${e.id}", since="-6h")`],
  audit: e => [`cmdb.diff(entity="${e.id}")`],
  inv: e => [`signature.compare(entity="${e.id}", against="incidents:90d")`],
  oper: e => [`metrics.read("ibmmq.queue.depth", queue="*.DLQ")`],
  chief: e => [`incident.list(status="open")`]
};
const ROUTINE = {
  carto: () => { const l = pick(LINKS.filter(l => l.cmdb !== 'only' && l.rpm > 100)); return { to: pick([l.a, l.b]), say: `מאמת ${E_[l.a].name}${ARR}${E_[l.b].name}`, feed: `אימת את הקשר ${E_[l.a].name}${ARR}${E_[l.b].name}: ${l.ev.length} ראיות, ביטחון ${l.conf}%`, p: .5, tools: TOOLS.carto(l), res: `${l.ev.length} evidence · confidence ${l.conf}%` }; },
  watch: () => { const e = pick(ENT.filter(e => !e.ghost && e.p95)); return { to: e.id, say: `baseline תקין · p95 ${e.p95}ms`, feed: `${e.name}: baseline תקין, p95 ${e.p95}ms, שגיאות ${e.err}%`, p: .25, tools: TOOLS.watch(e), res: `ok · p95=${e.p95}ms err=${e.err}%` }; },
  audit: () => pick([
    { to: 'iisweb', say: 'פער CMDB: IIS-WEB01' + ARR + 'IIS-BR02', feed: 'עדכן פער: IIS-WEB01 פונה ל-IIS-BR02 ולא רשום ב-CMDB', kind: 'gap', p: .4, tools: TOOLS.audit(E_.iisweb), res: '1 unregistered relation' },
    { to: 'sqlbr', say: 'בודק את 10.42.7.19', feed: 'עדיין אין בעלים ל-10.42.7.19. תזכורת נשלחה לצוות DBA', kind: 'gap', p: .4, tools: TOOLS.audit(E_.sqlbr), res: 'unknown host' },
    { to: 'rawapi', say: 'רשום ולא נצפה 30 יום', feed: 'APIs ישירים אל WebSphere: רשום ב-CMDB, לא נצפה 30 יום', kind: 'gap', p: .4, tools: TOOLS.audit(E_.rawapi), res: 'registered, not observed 30d' }]),
  hist: () => pick([
    { to: 'payments', say: 'שייך release #312', feed: 'שייך את release #312 ב-Azure DevOps ל-payments', p: .4, tools: TOOLS.hist(E_.payments), res: '1 release' },
    { to: 'cics', say: 'Endevor: P-44127', feed: 'שייך את חבילת Endevor P-44127 לתוכנית ACCTINQ ב-CICS', p: .4, tools: TOOLS.hist(E_.cics), res: '1 package' },
    { to: 'f5', say: 'CHG0081234 · iRule', feed: 'קישר את CHG0081234 לשינוי ה-iRule ב-F5', p: .4, tools: TOOLS.hist(E_.f5), res: '1 change' },
    { to: 'profile', say: 'flag new-kyc-banner', feed: 'תיעד הפעלת feature flag ב-customer-profile', p: .3, tools: TOOLS.hist(E_.profile), res: '1 flag' }]),
  inv: () => { const id = pick(['apic', 'account', 'mq', 'cics']); return { to: id, say: 'אין תקלות פתוחות', feed: 'השווה חתימות שגיאה מול 90 יום של תקלות עבר', p: .1, tools: TOOLS.inv(E_[id]), res: '0 matches' }; },
  oper: () => ({ to: 'mq', say: 'DLQ: 0 הודעות', feed: 'בדק תורים: 0 הודעות ב-DLQ, אין פעולות ממתינות', p: .2, tools: TOOLS.oper(E_.mq), res: 'depth=0' }),
  chief: () => { const id = pick(['apic', 'f5', 'cics', 'account']); return { to: id, say: 'סיכום שגרה: הכל תקין', feed: 'סיכום שגרה נשלח לערוץ התפעול: אין חריגות', p: .15, tools: TOOLS.chief(E_[id]), res: '0 open' }; }
};
let lastRoutineFeed = 0;
const AGS = AGENTS.map((a, i) => ({ ...a, slot: (i - 3) * 16, node: pick(ENT.filter(e => !e.ghost)).id, x: 0, y: 0, cur: null, prog: 0, segs: [], tasks: [], until: performance.now() + rnd(300, 2500), task: null, busy: false, bubUntil: 0 }));
const AGS_ = Object.fromEntries(AGS.map(a => [a.id, a]));
function assign(id, task, front) { const a = AGS_[id]; if (front) { a.tasks.unshift(task); a.until = 0; } else a.tasks.push(task); }

function attachAgents(m) {
  const G = m.G.agents;
  AGS.forEach(a => {
    const n = E_[a.node]; a.x = n.x + a.slot; a.y = n.y - NH / 2 - 4;
    a.g = svgEl('g', { class: 'agent' }, G);
    svgEl('circle', { class: 'ring', r: 13 }, a.g); svgEl('circle', { class: 'ag', r: 9.5 }, a.g);
    svgEl('text', {}, a.g).textContent = a.ini;
    a.bub = svgEl('g', { class: 'bub', style: 'opacity:0' }, m.G.tip);
    a.bubR = svgEl('rect', { rx: 6, height: 22 }, a.bub); a.bubT = svgEl('text', { y: 11 }, a.bub);
  });
  function arrive(a, now) {
    const n = E_[a.node]; a.x = n.x + a.slot; a.y = n.y - NH / 2 - 4;
    const t = a.task; if (!t) return;
    a.until = now + (t.dur || rnd(2600, 5200));
    if (t.say) { a.bubT.textContent = t.say; a.bubUntil = now + Math.min(4200, a.until - now); a.bubW = 0; }
    S.now[a.id] = t.say || S.now[a.id];
    if (t.tools) { t.tools.forEach(x => alog(a.id, 'tool', x)); if (t.res) alog(a.id, 'ok', t.res); }
    if (t.feed && (t.force || (S.phase === 'routine' && Math.random() < (t.p ?? 1) && now - lastRoutineFeed > 2600))) { if (!t.force) lastRoutineFeed = now; feed(a.id, t.feed, { kind: t.kind, link: t.link }); alog(a.id, 'he', t.feed); }
    if (t.fn) t.fn();
    emit('agent', a.id);
  }
  m.frame = (now, dt) => {
    const vis = m.svg.isConnected;
    AGS.forEach(a => {
      if (a.cur && !vis) { a.node = a.task.to; a.cur = null; a.segs = []; arrive(a, now); }
      if (a.cur) {
        const p = m.links[a.cur.l.id].el, len = a.cur.len;
        a.prog += dt * (S.speed > 2 ? 230 : 150) / Math.max(len, 1);
        const k = Math.min(1, a.prog), pt = p.getPointAtLength((a.cur.fwd ? k : 1 - k) * len);
        a.x = pt.x; a.y = pt.y;
        if (k >= 1) { a.node = a.cur.to; a.cur = a.segs.shift() || null; if (a.cur) { a.cur.len = m.links[a.cur.l.id].el.getTotalLength(); a.prog = 0; } else arrive(a, now); }
      } else if (now > a.until) {
        a.task = a.tasks.shift() || (S.phase === 'incident' && ['inv', 'chief', 'oper', 'hist', 'watch'].includes(a.id) ? { to: a.node, dur: 1500 } : ROUTINE[a.id]());
        a.busy = !!a.task.busy; a.g.classList.toggle('busy', a.busy); a.g.classList.toggle('flag', !!a.task.flag);
        a.segs = vis ? route(a.node, a.task.to).map(s => ({ ...s })) : [];
        if (a.segs.length) { a.cur = a.segs.shift(); a.cur.len = m.links[a.cur.l.id].el.getTotalLength(); a.prog = 0; S.now[a.id] = 'בדרך אל ' + E_[a.task.to].name; emit('agent', a.id); }
        else { a.node = a.task.to; arrive(a, now); }
      }
      if (!vis) return;
      a.g.setAttribute('transform', `translate(${a.x.toFixed(1)},${a.y.toFixed(1)})`);
      const show = now < a.bubUntil;
      a.bub.style.opacity = show ? 1 : 0;
      if (show) {
        if (!a.bubW) { a.bubW = a.bubT.getComputedTextLength() + 16; a.bubR.setAttribute('width', a.bubW); a.bubR.setAttribute('x', -a.bubW / 2); }
        const bx = Math.min(1200 - a.bubW / 2, Math.max(a.bubW / 2 + 2, a.x));
        a.bub.setAttribute('transform', `translate(${bx.toFixed(1)},${(a.y - 38).toFixed(1)})`);
      }
    });
  };
}

/* ---------- clock & scenario ---------- */
let CTRL = null; // the control-room map, created once and kept
function controlMap() {
  if (!CTRL) { CTRL = createMap({ onNode: id => openEntityDrawer(id), onLink: id => openLinkDrawer(id), onBlank: () => { closeDrawer(); } }); attachAgents(CTRL); }
  return CTRL;
}
let lastReal = performance.now(), lastSec = Math.floor(S.t);
function loop(now) {
  const dt = Math.min(.25, (now - lastReal) / 1000); lastReal = now;
  S.t += dt * S.speed;
  const sec = Math.floor(S.t);
  if (sec !== lastSec) {
    const steps = Math.min(sec - lastSec, 60);
    for (let i = 0; i < steps; i++) simSecond();
    lastSec = sec; emit('tick');
  }
  MAPS.forEach(m => m.frame && m.frame(now, dt));
  requestAnimationFrame(loop);
}
function simSecond() {
  if (!S.live) return;
  S.dlq = Math.max(0, S.dlq + S.dlqRate);
  S.failed += S.failRate;
  if (S.inc && S.inc.status === 'open') S.inc.failed = Math.round(S.failed);
  const L = S.live;
  while (L.idx < SCN.length && S.t >= SCN[L.idx][0]) { const f = SCN[L.idx][1]; L.idx++; f(); }
  L.q = L.q.filter(x => { if (S.t >= x.at) { x.fn(); return false; } return true; });
  if (Math.floor(S.t) % 5 === 0) {
    const v = (id, k) => Math.round(({ ok: 2, recover: 40, warn: 130, serious: 290, crit: 412 }[E_[id].status]) * k * rnd(.9, 1.1));
    S.samples.push({ t: Math.floor(S.t), apic: v('apic', 1), account: v('account', .62), dlq: Math.round(S.dlq) });
    if (S.samples.length > 400) S.samples.shift();
  }
  if (Math.floor(S.t) % 2 === 0) syncMaps();
}
const later = (secs, fn) => S.live && S.live.q.push({ at: S.t + secs, fn });
function tl(kind, src, text) { if (!S.inc) return; S.inc.timeline.push({ t: S.t, kind, src, text }); emit('inc'); }
function stage(n) { if (!S.inc) return; S.inc.stage = n; S.inc.stageAt[n] = S.t; emit('inc'); }

const SCN = [
  [T('08:12:04'), () => {
    const c = { ...SCENARIO_CHANGE, at: '08:12', live: true };
    S.changes.unshift(c); E_.apic.changed = true; E_.apic.ver = 'retail-accounts 2.3.1'; syncMaps();
    tl('change', 'GitLab · pipeline #7310', 'retail-accounts 2.3.1 פורסם לייצור. accountId הוגדר כמספר במקום מחרוזת');
    assign('hist', { to: 'apic', say: 'פריסה חדשה: retail-accounts 2.3.1', feed: 'פריסה חדשה ב-API Connect: retail-accounts 2.3.1 (r.amar, אישר n.peretz)', kind: 'acc', link: 'changes', force: 1, tools: ['gitlab.mr(project="integration/apic-products", iid=482)'], res: 'MR !482 · 1 file · +1 −1' }, true);
    emit('changes');
  }],
  [T('08:14:31'), () => {
    setStatus('apic', 'warn'); S.failRate = 38; stage(0);
    tl('error', 'apic-analytics-*', 'שגיאה ראשונה: Map policy · cannot convert "0012-4471-09" to integer (HTTP 500) ב-accounts-v2');
    assign('watch', { to: 'apic', say: 'חתימת שגיאה חדשה', feed: 'חתימת שגיאה חדשה ב-API Connect: cannot convert to integer', kind: 'crit', force: 1, busy: 1, tools: ['elastic.esql("FROM apic-analytics-* | WHERE status_code >= 500 | STATS n = COUNT(*) BY api_name, BUCKET(@timestamp, 1 minute)")'], res: 'accounts-v2: 0 → 412/min' }, true);
  }],
  [T('08:14:50'), () => { setStatus('account', 'warn'); tl('impact', 'Elastic APM · account-details', 'חשבונות עם אפס מוביל מחזירים 404: המזהה מגיע בלי האפס'); }],
  [T('08:15:10'), () => { setStatus('apic', 'serious'); setStatus('account', 'serious'); S.failRate = 64; tl('impact', 'Elastic APM · account-details', 'account-details מקבל +100 (לא נמצא) מ-DB2 ODS על מזהים שאיבדו את האפס'); }],
  [T('08:15:40'), () => { setStatus('acctsync', 'warn'); setStatus('mq', 'warn'); S.dlqRate = 9; tl('impact', 'logs-ibmmq.errorlog-*', 'עדכוני חשבון נכשלים ב-acct-sync ועוברים ל-DLQ'); }],
  [T('08:16:05'), () => { setStatus('apic', 'crit'); setStatus('mq', 'serious'); feed('watch', `עומק ה-DLQ ב-QM_PRD1 עולה: ${nf.format(Math.round(S.dlq))} הודעות`, { kind: 'crit' }); }],
  [T('08:16:20'), () => {
    S.inc.status = 'open'; S.inc.opened = S.t; stage(1); S.phase = 'incident';
    tl('detect', 'מנהל-על', 'נפתחה INC-2291 בחומרה 2. החוקר בונה ציר זמן');
    notify('crit', 'נפתחה INC-2291', 'שגיאות בשירותי חשבונות. 4 רכיבים מושפעים', 'incident-inc-2291');
    assign('chief', { to: 'apic', say: 'פתחתי את INC-2291', feed: 'פתח את INC-2291: שגיאות בשירותי חשבונות', kind: 'crit', link: 'incident-inc-2291', force: 1, busy: 1, tools: ['incident.open(sev=2, entities=["apic","account","acctsync","mq"])'], res: 'INC-2291' }, true);
    assign('inv', { to: 'apic', say: 'בונה ציר זמן', busy: 1, flag: 1, tools: ['graph.blast_radius(entity="apic", depth=3)'], res: '4 affected of 9 downstream' }, true);
    assign('inv', { to: 'account', say: 'בודק 404 ב-account-details', busy: 1, flag: 1 });
    assign('hist', { to: 'apic', say: 'שינויים ב-30 הדקות האחרונות', busy: 1, tools: ['change.search(entities=["apic","account","acctsync","mq"], since="-30m")'], res: '1 change: retail-accounts 2.3.1' });
    shellBanner(); shellBadges();
  }],
  [T('08:16:40'), () => { assign('inv', { to: 'imperva', say: 'Imperva: נשלל', busy: 1, flag: 1 }); S.inc.ruled.push({ id: 'imperva', why: 'כמות החסימות רגילה ואין שינוי בחוקים' }); tl('ruled', 'חוקר', 'נשלל: Imperva. כמות החסימות רגילה ואין שינוי בחוקים'); }],
  [T('08:16:47'), () => { S.inc.ruled.push({ id: 'profile', why: 'customer-api תקין, למרות שעובר באותו API Connect' }); tl('ruled', 'חוקר', 'נשלל: customer-profile. customer-api תקין באותו API Connect'); }],
  [T('08:16:54'), () => { S.inc.ruled.push({ id: 'db2ods', why: 'DB2 תקין. השאילתות מגיעות עם מזהה שגוי' }); tl('ruled', 'חוקר', 'נשלל: DB2 ODS. ה-DB תקין, השאילתות מגיעות עם מזהה שגוי'); }],
  [T('08:17:01'), () => { S.inc.ruled.push({ id: 'snifit', why: 'אין שינוי ואין שגיאות בסניפית' }); tl('ruled', 'חוקר', 'נשלל: סניפית פלוס. אין שינוי ואין שגיאות'); }],
  [T('08:17:10'), () => {
    const inc = S.inc; inc.ttr = S.t - inc.t0; stage(2);
    inc.root = { ent: 'apic', conf: 91, f: { temporal: .95, change: .92, signature: .88, blast: .86 } };
    tl('root', 'חוקר', `שורש: retail-accounts 2.3.1 ב-API Connect. ביטחון 91%, ${mmss(inc.ttr)} דקות מהשגיאה הראשונה`);
    feed('inv', 'נמצא שורש: retail-accounts 2.3.1 ב-API Connect (ביטחון 91%)', { kind: 'acc', link: 'incident-inc-2291' });
    toast('acc', 'נמצא שורש בביטחון 91%', 'retail-accounts 2.3.1 ב-API Connect', 'incident-inc-2291');
    assign('oper', { to: 'acctsync', say: 'משהה retry (אוטומטי)', busy: 1, flag: 1 }, true);
    shellBanner();
  }],
  [T('08:17:15'), () => {
    S.audit.unshift({ at: 'היום ' + fmt(S.t, false), rb: 'acctsync.retry.pause', by: 'אוטומטי', mode: 'אוטומטי', target: 'acct-sync', res: 'הצליח', inc: 'INC-2291' });
    RB_['acctsync.retry.pause'].ok++;
    S.dlqRate = 2.4;
    tl('action', 'אופרטור · אוטומטי', 'הושהה retry ב-acct-sync. פעולה בסיכון נמוך שנלמדה (14 הצלחות), כדי לא להעמיס את ה-DLQ');
    feed('oper', 'הריץ אוטומטית: השהיית retry ב-acct-sync (סיכון נמוך, נלמד)', { kind: 'good' });
    emit('audit');
  }],
  [T('08:17:20'), () => {
    propose('apic.api.rollback', 'retail-accounts 2.3.1' + ARR + '2.3.0', 'מחזיר את המוצר לגרסה שעבדה עד 08:12. ההשפעה: כל הצרכנים של accounts-v2.', ['apic product supersede retail-accounts:2.3.1 --to 2.3.0 --catalog prod', 'expected: 1 product updated, 0 subscriptions changed', 'synthetic: GET /accounts/0012-4471-09 → 200 (2.3.0)']);
    stage(3); S.speed = 3; shellSpeed();
    assign('oper', { to: 'apic', say: 'ממתין לאישור rollback', busy: 1, flag: 1, dur: 60000 }, true);
  }],
  [T('08:21:00'), () => {
    S.inc.human = T('08:21:00') - S.inc.t0;
    if (!S.live.done.rollback) { tl('alert', 'Instana', 'ההתראה הראשונה לבני אדם: Instana · שיעור שגיאות ב-accounts-v2'); feed('watch', 'Instana שלח את ההתראה הראשונה לבני אדם', { kind: 'crit' }); }
  }]
];

function propose(rbId, target, why, dry, inc = 'INC-2291') {
  const ap = { id: 'ap' + Date.now(), rb: rbId, target, why, dry, at: S.t, inc };
  S.approvals.push(ap);
  tl('action', 'אופרטור', `הוצע: ${RB_[rbId].name} (${target}). ממתין לאישור איש פיקוח`);
  notify('acc', 'ממתין לאישורך', RB_[rbId].name + ': ' + target, 'actions');
  emit('approvals'); shellBadges(); shellBanner();
}

function startScenario() {
  resetAll(true);
  S.live = { idx: 0, q: [], done: {} };
  S.t = T('08:11:50'); lastSec = Math.floor(S.t); S.speed = 26; S.phase = 'incident';
  S.inc = { id: 'INC-2291', title: 'שגיאות בשירותי חשבונות', sev: 2, status: 'pending', opened: null, t0: T('08:14:31'), root: null, ttr: null, human: T('08:21:00') - T('08:14:31'), timeline: [], ruled: [], blast: ['apic', 'account', 'acctsync', 'mq'], stage: -1, stageAt: {}, failed: 0, live: true };
  later(T('08:14:20') - S.t, () => { S.speed = 9; shellSpeed(); });
  shellScn(); shellSpeed(); emit('reset');
  toast('acc', 'התרחיש התחיל', 'בוקר רגיל, 08:11. השעון מואץ. עקבו אחרי המפה', '');
}
function resetAll(silent) {
  S.live = null; S.inc = null; S.approvals = []; S.running = null; S.fixAt = null; S.drainAt = null; S.dlq = 0; S.dlqRate = 0; S.failed = 0; S.failRate = 0; S.samples = []; S.speed = 1; S.phase = 'routine';
  S.changes = CHANGES.slice(); S.past = PAST.slice(); S.audit = AUDIT0.slice(); RB_['acctsync.retry.pause'].ok = 14; RB_['apic.api.rollback'].ok = 6; RB_['mq.dlq.redrive'].ok = 9; RB_['apic.plan.ratelimit'].ok = 7; RB_['vm.migrate'].ok = 5;
  ENT.forEach(e => { e.status = 'ok'; e.changed = false; e.ver = BASE[e.id].ver; });
  AGS.forEach(a => { a.tasks = []; a.busy = false; a.until = 0; if (a.g) { a.g.classList.remove('busy', 'flag'); } });
  syncMaps(); shellBanner(); shellBadges(); shellScn(); shellSpeed();
  if (!silent) { S.t = T('08:05:20'); lastSec = Math.floor(S.t); emit('reset'); toast('good', 'אופס', 'חזרה לשגרה', ''); }
}

/* approvals */
function approve(apId) {
  const ap = S.approvals.find(a => a.id === apId); if (!ap) return;
  const rb = RB_[ap.rb];
  openModal(`<div class="mh"><h3>אישור: ${esc(rb.name)}</h3><p>${esc(ap.target)} · סיכון ${RISK[rb.risk][0]} · ${esc(ap.inc)}</p></div>
    <div class="mb"><p style="margin:0">${esc(ap.why)}</p>
    <div><h4 class="small" style="margin:0 0 6px;color:var(--ink2)">dry-run</h4><pre class="code">${ap.dry.map(esc).join('\n')}</pre></div>
    <ol class="steps">${rb.steps.map(s => `<li><i></i>${esc(s)}</li>`).join('')}</ol>
    <label class="check"><input type="checkbox" id="ap-ok"> <span>בדקתי את ה-dry-run. הפעולה תירשם ב-audit בשמי (${esc(ME.name)})</span></label></div>
    <div class="mf"><button class="btn" data-x>ביטול</button><button class="btn pri" id="ap-go" disabled>אישור והרצה</button></div>`, box => {
    const cb = $('#ap-ok', box), go = $('#ap-go', box);
    cb.addEventListener('change', () => { go.disabled = !cb.checked; });
    go.addEventListener('click', () => { closeModal(); execute(ap); });
  });
}
function reject(apId) {
  const ap = S.approvals.find(a => a.id === apId); if (!ap) return;
  openModal(`<div class="mh"><h3>דחיית הפעולה</h3><p>${esc(RB_[ap.rb].name)}</p></div>
    <div class="mb"><label class="small muted" for="rj">למה? הסוכנים לומדים מזה</label><textarea class="ta" id="rj">נבדוק קודם מול צוות האינטגרציה</textarea></div>
    <div class="mf"><button class="btn" data-x>ביטול</button><button class="btn danger" id="rj-go">דחייה</button></div>`, box => {
    $('#rj-go', box).addEventListener('click', () => {
      const why = $('#rj', box).value.trim() || 'ללא סיבה';
      S.approvals = S.approvals.filter(a => a !== ap);
      S.audit.unshift({ at: 'היום ' + fmt(S.t, false), rb: ap.rb, by: ME.short, mode: 'נדחה', target: ap.target, res: 'נדחה: ' + why, inc: ap.inc });
      tl('action', ME.short, `הפעולה נדחתה: ${why}`);
      closeModal(); toast('acc', 'הפעולה נדחתה', 'החוקר ימשיך לבדוק ויציע שוב אם השגיאות נמשכות', '');
      emit('approvals'); emit('audit'); shellBadges();
      later(40, () => { if (S.inc && S.inc.status === 'open' && !S.approvals.length && !S.live.done[ap.rb === 'apic.api.rollback' ? 'rollback' : 'redrive']) { feed('chief', 'השגיאות נמשכות. מציע שוב את הפעולה', { kind: 'acc' }); propose(ap.rb, ap.target, ap.why, ap.dry); } });
    });
  });
}
function execute(ap) {
  const rb = RB_[ap.rb];
  S.approvals = S.approvals.filter(a => a !== ap);
  const run = { ap, rb, step: 0, startedAt: S.t };
  S.running = run; emit('approvals'); shellBadges();
  toast('acc', 'מריץ: ' + rb.name, ap.target, '');
  tl('action', ME.short, `אושר: ${rb.name}. ה-executor מריץ`);
  const next = () => {
    run.step++; emit('run');
    if (run.step < rb.steps.length) { if (ap.rb === 'mq.dlq.redrive' && run.step === 1) drain(); setTimeout(next, REDUCE ? 200 : 1100); }
    else finish(run);
  };
  setTimeout(next, REDUCE ? 200 : 1100);
}
function drain() {
  const from = S.dlq, t0 = performance.now(), dur = REDUCE ? 100 : 2600;
  S.dlqRate = 0;
  const f = now => { const k = Math.min(1, (now - t0) / dur); S.dlq = from * (1 - k); syncMaps(); emit('dlq'); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
const RB_DONE = {}; // what a runbook does to the simulation once it finishes, for scenarios defined outside this file
function finish(run) {
  const { ap, rb } = run; S.running = null;
  rb.ok++;
  if (ap.rb === 'apic.api.rollback') {
    S.live.done.rollback = true;
    S.audit.unshift({ at: 'היום ' + fmt(S.t, false), rb: ap.rb, by: ME.short, mode: 'באישור', target: ap.target, res: 'הצליח', inc: 'INC-2291' });
    setStatus('apic', 'recover'); setStatus('account', 'recover'); S.failRate = 0; E_.apic.ver = 'retail-accounts 2.3.0'; S.fixAt = S.t; S.speed = 6; shellSpeed();
    tl('action', 'אופרטור', 'בוצע: Supersede ל-2.3.0. השגיאות ב-accounts-v2 יורדות');
    feed('oper', 'בוצע rollback ל-retail-accounts 2.3.0. השגיאות יורדות', { kind: 'good' });
    stage(4);
    later(14, () => {
      setStatus('apic', 'ok'); setStatus('account', 'ok'); E_.apic.changed = false; syncMaps();
      propose('mq.dlq.redrive', `ACC.UPDATE.REQ · ${nf.format(Math.round(S.dlq))} הודעות`, 'השורש טופל. נשארו ב-DLQ עדכוני חשבון שנכשלו. מחזירים אותם לתור אחרי גיבוי, בקצב מבוקר.', [`dmpmqmsg -m QM_PRD1 -i ACC.UPDATE.REQ.DLQ -f dlq-backup-0819.bin`, `expected: ${nf.format(Math.round(S.dlq))} messages backed up`, 'redrive → ACC.UPDATE.REQ @ 200 msg/s · resume acct-sync retry']);
      assign('oper', { to: 'mq', say: 'ממתין לאישור redrive', busy: 1, flag: 1, dur: 60000 }, true);
    });
  } else if (ap.rb === 'mq.dlq.redrive') {
    S.live.done.redrive = true; S.drainAt = S.t;
    const n = ap.target.match(/[\d,]+(?= הודעות)/); S.dlq = 0; syncMaps();
    S.audit.unshift({ at: 'היום ' + fmt(S.t, false), rb: ap.rb, by: ME.short, mode: 'באישור', target: ap.target, res: 'הצליח', inc: 'INC-2291' });
    setStatus('mq', 'recover'); setStatus('acctsync', 'recover');
    tl('action', 'אופרטור', `בוצע: ${n ? n[0] : ''} הודעות הוחזרו לתור. גיבוי נשמר ב-dlq-backup-0819.bin. retry חודש`);
    feed('oper', 'ה-DLQ רוקן אחרי גיבוי. acct-sync חזר לעבוד', { kind: 'good' });
    later(10, () => { setStatus('mq', 'ok'); setStatus('acctsync', 'ok'); closeIncident(); });
  }
  else if (RB_DONE[ap.rb]) {
    S.audit.unshift({ at: 'היום ' + fmt(S.t, false), rb: ap.rb, by: ME.short, mode: 'באישור', target: ap.target, res: 'הצליח', inc: ap.inc });
    RB_DONE[ap.rb](ap);
  }
  emit('audit'); emit('approvals'); shellBadges(); shellBanner();
  AGS_.oper.until = 0; AGS_.oper.tasks = [];
}
function closeIncident() {
  const inc = S.inc; inc.status = 'resolved'; inc.mttr = S.t - inc.t0; inc.closedAt = S.t; stage(5);
  tl('close', 'מנהל-על', 'התקלה נסגרה. הרשם וההיסטוריון פתחו טיוטת post-mortem');
  S.phase = 'resolved'; S.speed = 1; shellSpeed(); shellScn(); shellBanner();
  S.past.unshift({ id: inc.id, title: inc.title, day: 'היום', sev: 2, root: 'apic', rootTxt: 'retail-accounts 2.3.1: accountId הוגדר כמספר', ttr: inc.ttr, human: inc.human, mttr: Math.round(inc.mttr / 60), comps: 4, actions: ['acctsync.retry.pause', 'apic.api.rollback', 'mq.dlq.redrive'], failed: inc.failed, chg: 'GitLab · integration/apic-products · MR !482', live: true });
  notify('good', 'INC-2291 נסגרה', `${mmss(inc.mttr)} דקות מהשגיאה הראשונה. טיוטת post-mortem מוכנה`, 'incident-inc-2291');
  feed('chief', `INC-2291 נסגרה אחרי ${mmss(inc.mttr)} דקות. טיוטת post-mortem מוכנה לסקירה`, { kind: 'good', link: 'incident-inc-2291' });
  emit('inc'); emit('incidents');
}

/* ---------- shell ---------- */
const CUR = { v: null, param: null, view: null };
const VIEWS = {};
function parseHash() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'control';
  const i = h.indexOf('-');
  return i < 0 ? { v: h, param: null } : { v: h.slice(0, i), param: h.slice(i + 1) };
}
function go(hash) { if (location.hash.slice(1) === hash) renderView(); else location.hash = hash; }
function renderView() {
  const { v, param } = parseHash();
  const view = VIEWS[v] || VIEWS.control;
  if (CUR.view && CUR.view.leave) CUR.view.leave();
  MAPS.forEach(m => { if (m !== CTRL) MAPS.delete(m); });
  CUR.v = VIEWS[v] ? v : 'control'; CUR.param = param; CUR.view = view;
  const main = $('#view');
  let title = '', crumb = '';
  try {
    const head = view.head ? view.head(param) : { title: view.title, crumb: '' };
    title = head.title; crumb = head.crumb || '';
    main.innerHTML = view.render(param);
    if (view.mount) view.mount(main, param);
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="card"><div class="empty"><b>המסך לא נטען</b>${esc(e.message)}</div></div>`;
  }
  $('#ttl-h').textContent = title; $('#ttl-c').innerHTML = crumb;
  document.title = title ? title + ' · Better HQ' : 'Better HQ';
  const navKey = { incident: 'incidents', entity: 'entities' }[CUR.v] || CUR.v;
  $$('.nav a').forEach(a => { if (a.dataset.v === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  main.classList.remove('view'); void main.offsetWidth; main.classList.add('view');
  closeDrawer(); $('#side').classList.remove('open');
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', renderView);

function shellBadges() {
  const open = S.inc && S.inc.status === 'open' ? 1 : 0;
  $('#b-inc').textContent = open ? '1' : ''; $('#b-inc').className = 'bdg' + (open ? ' hot' : '');
  $('#b-act').textContent = S.approvals.length ? String(S.approvals.length) : ''; $('#b-act').className = 'bdg' + (S.approvals.length ? ' acc' : '');
  $('#bell-n').textContent = S.unread ? String(S.unread) : '';
}
function shellClock() { $('#clock-t').textContent = fmt(S.t); }
function shellSpeed() { $('#clock-s').textContent = S.speed > 1 ? '×' + S.speed : ''; }
function shellScn() {
  const b = $('#btn-scn');
  b.classList.toggle('run', S.phase === 'incident');
  $('span', b).textContent = S.phase === 'incident' ? 'איפוס התרחיש' : S.phase === 'resolved' ? 'הפעלה מחדש' : 'הפעלת תרחיש תקלה';
  $('svg', b).innerHTML = S.phase === 'incident' ? '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>' : '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/>';
}
function shellBanner() {
  const b = $('#banner'), inc = S.inc;
  if (!inc || inc.status === 'pending') { b.hidden = true; return; }
  b.hidden = false; b.classList.toggle('ok', inc.status === 'resolved');
  const wait = S.approvals.length ? ` · <b>ממתין לאישורך</b>: ${esc(RB_[S.approvals[0].rb].name)}` : S.running ? ' · מריץ פעולה מאושרת' : '';
  $('#banner-t').innerHTML = inc.status === 'resolved'
    ? `<b>INC-2291 נסגרה</b> · ${mmss(inc.mttr)} דקות מהשגיאה הראשונה · טיוטת post-mortem מוכנה`
    : `<b>INC-2291 פעילה</b> · שגיאות בשירותי חשבונות` + (inc.root ? ` · שורש: API Connect retail-accounts 2.3.1 (91%)` : ' · החוקר בונה ציר זמן') + wait;
  $('#banner .ic').textContent = inc.status === 'resolved' ? '✓' : '!';
  if (inc.status === 'resolved') setTimeout(() => { if (S.inc && S.inc.status === 'resolved') b.hidden = true; }, 12000);
}

/* toasts */
function toast(kind, title, text, link) {
  const el = document.createElement('div'); el.className = 'toast ' + (kind || '');
  el.innerHTML = `<i>${kind === 'crit' ? '!' : kind === 'acc' ? 'i' : '✓'}</i><div><b></b><span></span>${link ? '<a role="link" tabindex="0">פתיחה</a>' : ''}</div>`;
  $('b', el).textContent = title; $('span', el).textContent = text || '';
  if (link) $('a', el).addEventListener('click', () => { go(link); el.remove(); });
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 6500);
}

/* drawer */
function openDrawer(html, onMount) {
  const d = $('#drawer'); d.innerHTML = html; d.classList.add('on'); d.setAttribute('aria-hidden', 'false'); $('#scrim').classList.add('on');
  $$('[data-close]', d).forEach(b => b.addEventListener('click', closeDrawer));
  if (onMount) onMount(d);
}
function closeDrawer() { $('#drawer').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); $('#scrim').classList.remove('on'); if (CTRL) CTRL.select(null); }
const X_ICON = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function spark(vals, w = 200, h = 40, cls = '') {
  const max = Math.max(...vals, 1), min = Math.min(...vals, 0);
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - 2 - (v - min) / (max - min || 1) * (h - 6)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="${cls}" style="width:100%;height:${h}px;display:block"><path d="M${pts.join(' L')}" fill="none" stroke="var(--acc)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}
function series(e, n = 60) {
  let s = 0; for (const c of e.id) s = (s * 31 + c.charCodeAt(0)) % 2147483647; s = s || 7;
  const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const lvl = { ok: 1, recover: 1.6, warn: 6, serious: 18, crit: 40 }[e.status];
  return Array.from({ length: n }, (_, i) => { const base = e.err * (0.8 + r() * .4); const tail = i > n - 8 ? lvl * (1 - (n - 1 - i) / 9) : 1; return +(base * Math.max(1, tail * (e.status === 'ok' ? 1 : 1))).toFixed(2) + (i > n - 8 && e.status !== 'ok' ? lvl * .6 * (i - (n - 8)) / 8 : 0); });
}
function openEntityDrawer(id) {
  const e = E_[id]; if (CTRL) CTRL.select('node', id);
  const lk = linksOf(id);
  const chg = S.changes.filter(c => c.ent === id).slice(0, 3);
  openDrawer(`<div class="dh"><div><h3>${esc(e.name)}</h3><p>${esc(e.sub)} · ${esc(TEAMS[e.team])}</p></div><button class="ib" data-close aria-label="סגירה">${X_ICON}</button></div>
    <div class="db">
      <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="st ${e.status}"><i></i>${ST_LABEL[e.status]}</span>${e.changed ? '<span class="chip acc">שינוי אחרון</span>' : ''}<span class="chip">${esc(e.crit)}</span><span class="chip">${e.cmdb[0] === 'registered' ? esc(e.cmdb[1]) : e.cmdb[0] === 'partial' ? 'CMDB חלקי' : 'לא רשום ב-CMDB'}</span></div>
      <div><h4>שגיאות, 60 דקות</h4>${spark(series(e))}</div>
      <dl class="kv"><dt>בקשות לדקה</dt><dd class="num">${nf.format(e.rpm)}</dd><dt>p95</dt><dd class="num">${e.p95 ? e.p95 + 'ms' : '—'}</dd><dt>גרסה</dt><dd><span class="mono">${esc(e.ver)}</span></dd><dt>כיסוי correlation</dt><dd>${COV_TXT[e.cov]}</dd></dl>
      <div><h4>קשרים (${lk.length})</h4><ul class="mini-list" style="margin:0 -20px">${lk.map(l => `<li><div class="grow"><b>${esc(E_[l.a].name)}${ARR}${esc(E_[l.b].name)}</b><span>${esc(l.proto)}${l.det ? ' · ' + esc(l.det) : ''}</span></div><span class="chip ${l.cmdb === false ? 'gap' : ''}">${l.conf}%</span></li>`).join('')}</ul></div>
      ${chg.length ? `<div><h4>שינויים אחרונים</h4>${chg.map(c => `<p class="small" style="margin:0 0 6px"><b>${esc(c.at)}</b> · ${esc(c.title)} · <span class="muted">${esc(c.who)}</span></p>`).join('')}</div>` : ''}
      ${e.notes.length ? `<div><h4>הערות הסוכנים</h4>${e.notes.map(([a, t]) => `<div class="note"><span class="av">${AG_[a].ini}</span><span>${esc(t)}</span></div>`).join('')}</div>` : ''}
    </div>
    <div class="df"><a class="btn pri" href="#entity-${id}">לעמוד הרכיב</a><button class="btn" data-close>סגירה</button></div>`);
}
function openLinkDrawer(id) {
  const l = L_[id]; if (CTRL) CTRL.select('link', id);
  openDrawer(`<div class="dh"><div><h3>${esc(E_[l.a].name)}${ARR}${esc(E_[l.b].name)}</h3><p>${esc(l.proto)}${l.det ? ' · ' + esc(l.det) : ''}</p></div><button class="ib" data-close aria-label="סגירה">${X_ICON}</button></div>
    <div class="db">
      <div style="display:flex;gap:16px;align-items:center"><div class="conf" style="--p:${l.conf}">${confRing(l.conf)}</div><div><b style="font-size:16px">ביטחון ${l.conf}%</b><p class="small muted" style="margin:2px 0 0">1 − Π(1 − w) על ${l.ev.length} ראיות</p></div></div>
      <div><h4>ראיות</h4>${l.ev.map(k => `<div class="evrow"><span>${esc(EVID[k][0])}</span><div class="bar"><i style="width:${EVID[k][1] * 100}%"></i></div><b>${EVID[k][1]}</b></div>`).join('')}</div>
      <dl class="kv"><dt>CMDB</dt><dd>${l.cmdb === true ? 'רשום' : l.cmdb === false ? '<span class="chip gap">נצפה, לא רשום</span>' : '<span class="chip">רשום, לא נצפה 30 יום</span>'}</dd><dt>קצב</dt><dd class="num">${l.rpm ? nf.format(l.rpm) + ' לדקה' : '—'}</dd><dt>מפתח קורלציה</dt><dd>${l.key ? 'כן' : 'לא. מוסק'}</dd></dl>
    </div>
    <div class="df"><a class="btn" href="#entity-${l.a}">${esc(E_[l.a].name)}</a><a class="btn" href="#entity-${l.b}">${esc(E_[l.b].name)}</a></div>`);
}
function confRing(p, size = 84) {
  const r = 36, c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 84 84" width="${size}" height="${size}"><circle class="bg" cx="42" cy="42" r="${r}"/><circle class="fg" cx="42" cy="42" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(1)}"/></svg><b>${p}%</b>`;
}

/* modal */
function openModal(html, onMount) {
  const m = $('#modal'), box = $('#mbox'); box.innerHTML = html; m.classList.add('on');
  $$('[data-x]', box).forEach(b => b.addEventListener('click', closeModal));
  if (onMount) onMount(box);
  const f = box.querySelector('input,textarea,button.pri'); if (f) setTimeout(() => f.focus(), 30);
}
function closeModal() { $('#modal').classList.remove('on'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* notifications */
function openNotifs() {
  S.unread = 0; shellBadges();
  openDrawer(`<div class="dh"><div><h3>התראות</h3><p>${S.notifs.length ? S.notifs.length + ' התראות במשמרת' : 'אין התראות'}</p></div><button class="ib" data-close aria-label="סגירה">${X_ICON}</button></div>
    <div class="db" style="padding:0;gap:0"><ul class="mini-list">${S.notifs.length ? S.notifs.map(n => `<li><span class="st ${n.kind === 'crit' ? 'crit' : n.kind === 'good' ? 'ok' : 'recover'}"><i></i></span><div class="grow"><b>${esc(n.title)}</b><span>${esc(n.text)} · ${fmt(n.t, false)}</span></div>${n.link ? `<a class="btn sm" href="#${n.link}">פתיחה</a>` : ''}</li>`).join('') : '<li class="muted">הכל שקט. הפעילו את התרחיש כדי לראות איך נראית תקלה.</li>'}</ul></div>`);
}

/* palette */
const PAL = { items: [], sel: 0 };
function palItems(q) {
  q = q.trim().toLowerCase();
  const m = s => !q || s.toLowerCase().includes(q);
  const out = [];
  const ask = ASK.filter(a => m(a.q)); if (ask.length) out.push({ h: 'שאלות לסוכנים' }, ...ask.map(a => ({ ico: 'מ', t: a.q, k: 'שאלה', ask: a })));
  const nav = [['pulse', 'דופק הארגון · כל הארגון חי, עם מוזיקה'], ['control', 'חדר בקרה'], ['incidents', 'תקלות'], ['actions', 'פעולות ואישורים'], ['entities', 'מפה ורכיבים'], ['changes', 'שינויים'], ['coverage', 'פערים וכיסוי'], ['agents', 'סוכנים'], ['sources', 'מקורות נתונים']].filter(([, t]) => m(t));
  if (nav.length) out.push({ h: 'ניווט' }, ...nav.map(([h, t]) => ({ ico: '↵', t, k: 'מסך', go: h })));
  const ents = ENT.filter(e => m(e.name) || m(e.sub) || m(e.id)).slice(0, q ? 8 : 4); if (ents.length) out.push({ h: 'רכיבים' }, ...ents.map(e => ({ ico: '▢', t: e.name + ' · ' + e.sub, k: TEAMS[e.team], go: 'entity-' + e.id })));
  const inc = [...(S.inc && S.inc.status !== 'pending' ? [{ id: S.inc.id, title: S.inc.title }] : []), ...S.past].filter(i => m(i.id) || m(i.title)).slice(0, q ? 6 : 3);
  if (inc.length) out.push({ h: 'תקלות' }, ...inc.map(i => ({ ico: '!', t: i.id + ' · ' + i.title, k: '', go: 'incident-' + i.id.toLowerCase() })));
  const rbs = RUNBOOKS.filter(r => q && (m(r.name) || m(r.id))); if (rbs.length) out.push({ h: 'Runbooks' }, ...rbs.map(r => ({ ico: '▶', t: r.name, k: r.id, go: 'actions' })));
  const ch = S.changes.filter(c => q && (m(c.title) || m(c.repo) || m(c.who))).slice(0, 5); if (ch.length) out.push({ h: 'שינויים' }, ...ch.map(c => ({ ico: '◆', t: c.title, k: c.who, go: 'changes' })));
  return out;
}
function openPalette() {
  $('#pal').classList.add('on'); const inp = $('#pal-in'); inp.value = ''; palRender(); setTimeout(() => inp.focus(), 20);
}
function closePalette() { $('#pal').classList.remove('on'); }
function palRender() {
  const items = palItems($('#pal-in').value); PAL.items = items.filter(i => !i.h); PAL.sel = Math.min(PAL.sel, Math.max(0, PAL.items.length - 1));
  let k = -1;
  $('#pal-res').innerHTML = items.length ? items.map(i => i.h ? `<h6>${esc(i.h)}</h6>` : (k++, `<button type="button" role="option" data-i="${k}" aria-selected="${k === PAL.sel}"><span class="ico">${esc(i.ico)}</span><span>${esc(i.t)}</span><span class="k">${esc(i.k)}</span></button>`)).join('') : '<div class="empty"><b>לא נמצא</b>נסו שם רכיב, מספר תקלה או שאלה</div>';
  $$('#pal-res button').forEach(b => b.addEventListener('click', () => palPick(+b.dataset.i)));
}
function palPick(i) {
  const it = PAL.items[i]; if (!it) return;
  if (it.go) { closePalette(); go(it.go); return; }
  if (it.ask) {
    const a = it.ask;
    $('#pal-res').innerHTML = `<div class="answer"><div class="who"><span class="av">מ</span>מנהל-על</div><div id="pal-a" class="typing"></div><div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm pri" id="pal-map">הצגה על המפה</button><button class="btn sm" id="pal-go">פתיחת המסך</button><button class="btn sm ghost" id="pal-back">שאלה אחרת</button></div></div>`;
    const el = $('#pal-a'); let n = 0;
    const type = () => { n += 3; el.textContent = a.a.slice(0, n); if (n < a.a.length) setTimeout(type, REDUCE ? 0 : 14); else el.classList.remove('typing'); };
    type();
    $('#pal-map').addEventListener('click', () => { closePalette(); go('control'); setTimeout(() => { CTRL.highlight(a.hl); setTimeout(() => CTRL.highlight(null), 9000); }, 80); });
    $('#pal-go').addEventListener('click', () => { closePalette(); go(a.go); });
    $('#pal-back').addEventListener('click', () => { $('#pal-in').value = ''; palRender(); $('#pal-in').focus(); });
    feed('chief', 'ענה לשאלה: ' + a.q, { kind: 'acc' });
  }
}
$('#pal-in').addEventListener('input', () => { PAL.sel = 0; palRender(); });
$('#pal-in').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); PAL.sel = (PAL.sel + (e.key === 'ArrowDown' ? 1 : -1) + PAL.items.length) % Math.max(1, PAL.items.length); $$('#pal-res button').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.i === PAL.sel))); const s = $(`#pal-res button[data-i="${PAL.sel}"]`); if (s) s.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter') { e.preventDefault(); palPick(PAL.sel); }
});
$('#pal').addEventListener('click', e => { if (e.target.id === 'pal') closePalette(); });

/* tour */
const TOUR = [
  { v: 'control', sel: '#map-card', title: 'חדר הבקרה', text: 'כל שרשרת המערכות במסך אחד, מבחוץ פנימה: ערוצים למעלה, נתונים למטה. כל קשר נבנה מראיות בלוגים, ב-APM וב-Instana, לא מה-CMDB.' },
  { v: 'control', sel: '#roster', title: 'שבעה סוכנים, כל אחד עם תפקיד', text: 'העיגולים עם האותיות על המפה הם הסוכנים. כאן רואים מה כל אחד עושה עכשיו. לחיצה פותחת את הקונסולה שלו.' },
  { v: 'control', sel: '#layers', title: 'שכבות', text: 'אותה מפה, שלוש שאלות: מה תקול עכשיו, מה לא תואם ל-CMDB, ואיפה אין לנו מפתח קורלציה בין המערכות.' },
  { v: 'control', sel: '#btn-scn', title: 'תרחיש התקלה', text: 'כאן מפעילים את תקלת ה-API Connect: פריסה ששינתה מחרוזת למספר. השעון מואץ, והתקלה עוברת דרך כל המסכים. כדאי להפעיל אחרי הסיור.' },
  { v: 'incidents', sel: '#dumb', title: 'הערך במספר אחד', text: 'לכל תקלה: מתי הסוכנים מצאו את השורש (כחול), ומתי הגיעה ההתראה הראשונה לבני אדם (אפור). הפער הוא הזמן שנחסך.' },
  { v: 'changes', sel: '#chg-list', title: 'מה השתנה ומי שינה', text: 'פריסות, קונפיג ושינויי מיינפריים מכל המערכות, בציר אחד. לכל שינוי ציון סיכון, ומי כתב ומי אישר.' },
  { v: 'actions', sel: '#rb-grid', title: 'פעולות באישור', text: 'כל פעולה מוגדרת מראש עם dry-run ורמת סיכון. רק פעולות בסיכון נמוך שהצליחו 10 פעמים רצות לבד. ריקון תור חסום.' },
  { v: 'coverage', sel: '#gaps', title: 'פערים וכיסוי', text: 'מה נצפה ולא רשום, מה רשום ולא נצפה, ואיזה host לא מזוהה. כל שורה עם ראיה ובעלים.' },
  { v: 'sources', sel: '#src-grid', title: 'מקורות, בקריאה בלבד', text: 'כל חיבור עם הרשאת קריאה משלו ותקציב שאילתות. Endevor ו-MQ ממתינים להרשאה, וזה מסומן.' },
  { v: 'pulse', sel: '#pulse', title: 'ולסיום: דופק הארגון', text: 'כל 4,812 הרכיבים של הבנק במבט אחד, חיים, והמוזיקה נוצרת מהתעבורה. יש כאן שלושה תרחישים: תקלה בפריסה, גל עומס שמתחיל ב-API Connect ומחמם שרתים פיזיים, ורכיב חדש שמתגלה בלוגים. המתג תשתית · VMs מסדר את אותן נקודות לפי השרתים שהן רצות עליהם.' }
];
let TI = -1;
function startTour() { TI = 0; $('#tour').classList.add('on'); tourShow(); }
function endTour() { TI = -1; $('#tour').classList.remove('on'); }
function tourShow() {
  const st = TOUR[TI]; if (!st) return endTour();
  const place = () => {
    const el = $(st.sel); const hole = $('#tour .hole'), tc = $('#tour .tc');
    if (!el) { hole.style.cssText = 'top:50%;left:50%;width:0;height:0'; }
    else {
      el.scrollIntoView({ block: 'center', behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
      const r = el.getBoundingClientRect(), vh = innerHeight, vw = innerWidth;
      const top = Math.max(8, r.top - 6), h = Math.min(vh - 16 - top, r.height + 12);
      Object.assign(hole.style, { top: top + 'px', left: Math.max(8, r.left - 6) + 'px', width: Math.min(vw - 16, r.width + 12) + 'px', height: h + 'px' });
      tc.innerHTML = `<small>${TI + 1} מתוך ${TOUR.length}</small><h3>${esc(st.title)}</h3><p>${esc(st.text)}</p><div class="row"><div class="dots">${TOUR.map((_, i) => `<i class="${i === TI ? 'on' : ''}"></i>`).join('')}</div>${TI ? '<button class="btn sm" id="t-prev">הקודם</button>' : '<button class="btn sm ghost" id="t-x">דילוג</button>'}<button class="btn sm pri" id="t-next">${TI === TOUR.length - 1 ? 'סיום' : 'הבא'}</button></div>`;
      const cw = Math.min(360, vw - 32), chh = tc.offsetHeight || 190;
      let ty = r.bottom + 14, tx = Math.min(vw - cw - 16, Math.max(16, r.left + r.width / 2 - cw / 2));
      if (ty + chh > vh - 8) ty = r.top - chh - 14;
      if (ty < 8) { ty = Math.max(8, Math.min(vh - chh - 16, top + h - chh - 16)); tx = Math.max(16, Math.min(vw - cw - 16, r.left + 16)); }
      tc.style.top = ty + 'px'; tc.style.left = tx + 'px';
      $('#t-next', tc).onclick = () => { TI++; tourShow(); };
      const p = $('#t-prev', tc); if (p) p.onclick = () => { TI--; tourShow(); };
      const x = $('#t-x', tc); if (x) x.onclick = endTour;
      $('#t-next', tc).focus();
    }
  };
  if (CUR.v !== st.v) { go(st.v); setTimeout(place, 380); } else place();
}

/* global keys & buttons */
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
  if (e.key === 'Escape') { if ($('#tour').classList.contains('on')) endTour(); else if ($('#pal').classList.contains('on')) closePalette(); else if ($('#modal').classList.contains('on')) closeModal(); else closeDrawer(); }
  if (TI >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { TI += e.key === 'ArrowLeft' ? 1 : -1; if (TI < 0) TI = 0; tourShow(); }
});
$('#scrim').addEventListener('click', closeDrawer);
$('#btn-search').addEventListener('click', openPalette);
$('#btn-bell').addEventListener('click', openNotifs);
$('#btn-tour').addEventListener('click', startTour);
$('#btn-menu').addEventListener('click', () => $('#side').classList.toggle('open'));
$('#btn-scn').addEventListener('click', () => { if (S.phase === 'incident') resetAll(); else { startScenario(); if (CUR.v !== 'control' && CUR.v !== 'pulse') go('control'); } });
$('#banner-go').addEventListener('click', () => go('incident-inc-2291'));
window.addEventListener('resize', () => { if (TI >= 0) tourShow(); });

on('tick', shellClock);
on('approvals', shellBanner);
