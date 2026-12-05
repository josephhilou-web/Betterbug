/* Better HQ ארגוני: המסכים. כל מסך: head, render, mount, on(event), leave. */
'use strict';

/* ---------- small helpers ---------- */
const stChip = st => `<span class="st ${st}"><i></i>${ST_LABEL[st]}</span>`;
const entLink = id => `<a class="lnk" href="#entity-${id}">${esc(E_[id].name)}</a>`;
const covDots = c => `<span class="covdots" aria-label="כיסוי ${c} מתוך 3">${'●'.repeat(c)}<em>${'●'.repeat(3 - c)}</em></span>`;
const riskCls = r => r >= 50 ? 'high' : r >= 30 ? 'mid' : '';
const KLAB = { crit: 'חריגה', good: 'בוצע', acc: 'חדש', gap: 'פער' };
const TAG = { change: 'שינוי', error: 'שגיאה', impact: 'השפעה', detect: 'זיהוי', ruled: 'נשלל', root: 'שורש', action: 'פעולה', alert: 'התראה', close: 'סגירה' };
const DAYS = ['היום', 'אתמול', 'לפני יומיים', 'לפני 3 ימים'];
const diffHtml = d => d.map(l => `<span class="${l.startsWith('-') ? 'del' : l.startsWith('+') ? 'add' : 'l'}">${esc(l)}</span>`).join('');
const avg = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const LOCK = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

const TIP = $('#tipbox');
function tipShow(html, ev) {
  TIP.innerHTML = html; TIP.classList.add('on');
  const w = TIP.offsetWidth, h = TIP.offsetHeight;
  let x = ev.clientX - w - 14; if (x < 8) x = ev.clientX + 14;
  let y = ev.clientY - h - 12; if (y < 8) y = ev.clientY + 16;
  TIP.style.left = Math.min(innerWidth - w - 8, x) + 'px'; TIP.style.top = y + 'px';
}
function tipHide() { TIP.classList.remove('on'); }

function bindActs(root) {
  $$('[data-approve]', root).forEach(b => b.addEventListener('click', () => approve(b.dataset.approve)));
  $$('[data-reject]', root).forEach(b => b.addEventListener('click', () => reject(b.dataset.reject)));
}
function actCard(ap) {
  const rb = RB_[ap.rb], [rl, rc] = RISK[rb.risk];
  return `<div class="act wait"><div class="hd"><b>${esc(rb.name)}</b><span class="chip ${rc}">סיכון ${rl}</span></div>
    <p style="color:var(--ink);font-weight:500">${esc(ap.target)}</p><p>${esc(ap.why)}</p>
    <details><summary>dry-run ותוכנית הביצוע</summary><pre class="code">${ap.dry.map(esc).join('\n')}</pre></details>
    <div class="row"><button class="btn pri sm" data-approve="${ap.id}">בדיקה ואישור</button><button class="btn sm" data-reject="${ap.id}">דחייה</button><span class="small muted" style="margin-inline-start:auto">${esc(ap.inc)} · הוצע ב-${fmt(ap.at, false)}</span></div></div>`;
}
function runCard(run) {
  return `<div class="act"><div class="hd"><b>מריץ: ${esc(run.rb.name)}</b><span class="chip acc">executor</span></div><ol class="steps">${run.rb.steps.map((s, i) => `<li class="${i < run.step ? 'ok' : i === run.step ? 'run' : ''}"><i></i>${esc(s)}</li>`).join('')}</ol></div>`;
}
const doneRow = a => `<div class="auto"><span class="st ok"><i></i></span><div><b>${a.by === 'אוטומטי' ? 'בוצע אוטומטית' : 'בוצע באישור ' + esc(a.by)}:</b> ${esc(RB_[a.rb].name)}<div class="small muted">${esc(a.target)} · ${esc(a.at)}</div></div></div>`;

/* ---------- control room ---------- */
function welcome() {
  if (store.get('bhq-welcome')) return '';
  return `<section class="welcome" id="welcome"><div class="wtxt"><b>זה אב-טיפוס חי של Better HQ ארגוני.</b> הנתונים בדויים, אבל הכל עובד: הסוכנים זזים על המפה, כל רכיב וכל קשר נפתחים בלחיצה, ו-<kbd>⌘K</kbd> מחפש ועונה על שאלות. כדי להבין מהר: סיור של דקה, ואז תרחיש התקלה.</div>
    <div class="wact"><button class="btn pri sm" id="w-tour">סיור מודרך</button><button class="btn sm" id="w-scn">הפעלת תרחיש תקלה</button><a class="btn sm" href="#pulse">דופק הארגון ♪</a><button class="ib" id="w-x" aria-label="סגירה">${X_ICON}</button></div></section>`;
}
function crKpis() {
  const bad = ENT.filter(e => e.status !== 'ok' && e.status !== 'recover').length;
  const open = S.inc && S.inc.status === 'open';
  const today = S.changes.filter(c => c.day === 0);
  const past = S.past.filter(p => p.ttr);
  return [
    `<div class="kpi ${bad ? 'hot' : ''}"><span>רכיבים תקינים</span><b>${ENT.length - bad}/${ENT.length}</b><small>${bad ? bad + ' עם חריגה' : '30 קשרים במעקב'}</small></div>`,
    `<div class="kpi ${open ? 'hot' : ''}"><span>תקלות פעילות</span><b>${open ? 1 : 0}</b><small>${open ? 'INC-2291 · חומרה 2' : 'האחרונה נסגרה ' + S.past[0].day}</small></div>`,
    `<div class="kpi win"><span>זמן ממוצע עד שורש</span><b>${mmss(avg(past.map(p => p.ttr)))}</b><small>התראה לבני אדם: ${mmss(avg(past.map(p => p.human)))}</small></div>`,
    `<div class="kpi ${S.approvals.length ? 'win' : ''}"><span>ממתין לאישורך</span><b>${S.approvals.length}</b><small>${S.approvals.length ? esc(RB_[S.approvals[0].rb].name) : 'אין פעולות ממתינות'}</small></div>`,
    `<div class="kpi"><span>שינויים בייצור היום</span><b>${today.length}</b><small>האחרון ב-${today[0].at} · ${esc(today[0].scm)}</small></div>`,
    `<div class="kpi"><span>פערי CMDB פתוחים</span><b>${GAPS.length}</b><small>3 חדשים השבוע</small></div>`
  ].join('');
}
function tickerHtml() {
  const it = S.feed[0]; if (!it) return '<span class="muted">הסוכנים מתחילים סבב</span>';
  return `<span class="av">${AG_[it.agent].ini}</span><span>${esc(AG_[it.agent].name)}: ${esc(it.text)}</span>`;
}
function feedLi(it) {
  return `<li><time>${fmt(it.t)}</time><span class="av" title="${esc(AG_[it.agent].name)}">${AG_[it.agent].ini}</span><div>${it.kind ? `<span class="k ${it.kind}">${KLAB[it.kind]}</span>` : ''}${esc(it.text)}${it.link ? ` <a href="#${it.link}">פתיחה</a>` : ''}</div></li>`;
}
function rosterLi(a) {
  const g = AGS_[a.id];
  return `<li data-a="${a.id}" class="${g.busy ? 'busy' : ''}"><span class="av">${a.ini}</span><div><b>${esc(a.name)}</b><span>${esc(S.now[a.id])}</span></div><span class="stt">${g.busy ? 'בתקלה' : 'בסבב'}</span></li>`;
}
const LEG = {
  traffic: `<span><i class="ln"></i>קשר שנצפה בלוגים או ב-APM</span><span class="st warn"><i></i>אזהרה</span><span class="st serious"><i></i>חמור</span><span class="st crit"><i></i>קריטי</span><span class="st recover"><i></i>מתאושש</span><span><span class="av" style="width:18px;height:18px;font-size:10px">ק</span>סוכן בעבודה</span><span><i class="dia"></i>שינוי אחרון</span>`,
  cmdb: `<span><i class="ln" style="border-color:var(--gap);border-top-style:dashed"></i>נצפה, לא רשום ב-CMDB</span><span><i class="ln" style="border-color:var(--ink3);border-top-style:dotted"></i>רשום ב-CMDB, לא נצפה 30 יום</span><span><i class="sw" style="border-color:var(--gap)"></i>רכיב עם רשומה חלקית או בלי רשומה</span>`,
  cov: `<span><i class="ln" style="border-color:var(--acc)"></i>יש מפתח קורלציה: trace, correlation id</span><span><i class="ln" style="border-top-style:dashed"></i>מוסק מכתובות IP ומזמן</span><span class="muted">בכל רכיב: ●●● מלא · ●○○ מוסק</span>`
};
function crSide() {
  const items = [];
  S.approvals.forEach(ap => items.push(`<li><span class="st recover"><i></i></span><div class="grow"><b>${esc(RB_[ap.rb].name)}</b><span>${esc(ap.target)}</span></div><button class="btn pri sm" data-approve="${ap.id}">אישור</button></li>`));
  if (S.inc && S.inc.status === 'open') items.push(`<li><span class="st crit"><i></i></span><div class="grow"><b>INC-2291 · שגיאות בשירותי חשבונות</b><span>${S.inc.root ? 'שורש: retail-accounts 2.3.1 (91%)' : 'החוקר בונה ציר זמן'}</span></div><a class="btn sm" href="#incident-inc-2291">פתיחה</a></li>`);
  if (!items.length) items.push(`<li><span class="st ok"><i></i></span><div class="grow"><b>אין משהו שממתין לך</b><span>הסוכנים ימשכו את תשומת הלב שלך כשיהיה צורך</span></div></li>`);
  const ch = S.changes.slice(0, 4).map(c => `<li><span class="scm">${esc(c.scm)}</span><div class="grow"><b>${esc(c.title)}</b><span>${DAYS[c.day]} ${c.at} · ${esc(c.who)}</span></div><span class="risk ${riskCls(c.risk)}" style="width:42px"><b style="font-size:14px">${c.risk}</b></span></li>`).join('');
  return `<div class="ch"><h2>דורש תשומת לב</h2></div><ul class="mini-list">${items.join('')}</ul>
    <div class="ch" style="border-top:1px solid var(--line)"><h2>שינויים אחרונים</h2><div class="end"><a class="btn ghost sm" href="#changes">כל השינויים</a></div></div><ul class="mini-list">${ch}</ul>`;
}
function centerMap(sc, x = 525, vbw = VBW) {
  requestAnimationFrame(() => {
    const sw = sc.scrollWidth, cw = sc.clientWidth; if (sw <= cw + 2) return;
    const cx = sw * x / vbw; sc.scrollLeft = -Math.max(0, Math.min(sw - cw, sw - (cx + cw / 2)));
  });
}
VIEWS.control = {
  head: () => ({ title: 'חדר בקרה', crumb: 'Better HQ · ייצור · בנק לדוגמה' }),
  render: () => `${welcome()}
    <div class="kpis" id="cr-kpis">${crKpis()}</div>
    <section class="card mapcard" id="map-card">
      <div class="ch"><h2>מפת המערכות</h2><div class="ticker" id="ticker" aria-live="polite">${tickerHtml()}</div>
        <div class="end"><a class="btn ghost sm pv-link" href="#pulse" title="כל 4,812 הרכיבים, חיים, עם מוזיקה"><svg viewBox="0 0 24 24"><path d="M2.5 12h4l2.5-6 4 12 2.5-6h6"/></svg><span>כל הארגון</span></a><div class="seg" id="layers" role="group" aria-label="שכבת מפה">${[['traffic', 'מצב'], ['cmdb', 'מול CMDB'], ['cov', 'כיסוי']].map(([k, t]) => `<button data-l="${k}" aria-pressed="${S.layer === k}">${t}</button>`).join('')}</div></div></div>
      <div class="mapscroll" id="mapscroll"></div>
      <div class="legend" id="legend">${LEG[S.layer]}</div>
    </section>
    <div class="cr-bottom">
      <section class="card" id="roster"><div class="ch"><h2>סוכנים</h2><span class="sub">7 פעילים</span><div class="end"><a class="btn ghost sm" href="#agents">לקונסולות</a></div></div><ul class="roster" id="roster-list">${AGENTS.map(rosterLi).join('')}</ul></section>
      <section class="card"><div class="ch"><h2>מה קורה עכשיו</h2><span class="sub">פיד הסוכנים</span></div><ul class="feed" id="feed">${S.feed.slice(0, 40).map(feedLi).join('')}</ul></section>
      <section class="card" id="cr-side">${crSide()}</section>
    </div>`,
  mount(el) {
    const m = controlMap(); const sc = $('#mapscroll', el); sc.appendChild(m.svg); m.setLayer(S.layer); centerMap(sc);
    $$('#layers button', el).forEach(b => b.addEventListener('click', () => {
      S.layer = b.dataset.l; m.setLayer(S.layer);
      $$('#layers button', el).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $('#legend', el).innerHTML = LEG[S.layer];
    }));
    $('#roster-list', el).addEventListener('click', e => { const li = e.target.closest('li[data-a]'); if (li) go('agents-' + li.dataset.a); });
    bindActs($('#cr-side', el));
    const w = $('#welcome', el);
    if (w) {
      $('#w-tour', w).onclick = () => startTour();
      $('#w-scn', w).onclick = () => $('#btn-scn').click();
      $('#w-x', w).onclick = () => { store.set('bhq-welcome', '1'); w.remove(); };
    }
  },
  on(ev, d) {
    if (ev === 'feed') {
      const f = $('#feed'); if (f) { f.insertAdjacentHTML('afterbegin', feedLi(d)); while (f.children.length > 40) f.lastChild.remove(); }
      $('#ticker').innerHTML = tickerHtml();
    } else if (ev === 'agent') {
      const li = $(`#roster-list li[data-a="${d}"]`); if (li) li.outerHTML = rosterLi(AG_[d]);
    } else if (['status', 'approvals', 'inc', 'changes', 'reset', 'audit'].includes(ev)) {
      $('#cr-kpis').innerHTML = crKpis(); $('#cr-side').innerHTML = crSide(); bindActs($('#cr-side'));
    }
  }
};

/* ---------- incidents list ---------- */
function incList() {
  const L = [];
  if (S.inc && S.inc.status === 'open') L.push({ id: 'INC-2291', title: S.inc.title, day: 'היום', sev: 2, root: S.inc.root ? 'apic' : null, ttr: S.inc.ttr, human: S.t >= T('08:21:00') ? S.inc.human : null, mttr: null, actions: S.audit.filter(a => a.inc === 'INC-2291'), open: true });
  return L.concat(S.past);
}
const DMAX = 1200;
function dumbHtml() {
  const rows = incList().filter(i => i.ttr && i.human);
  return `<div class="row hdr"><div class="lab muted small">תקלה</div><div class="trk"></div><div class="gain small" style="font-family:var(--ui);color:var(--ink3)">נחסך</div></div>` +
    rows.map(i => {
      const a = i.ttr / DMAX * 100, h = i.human / DMAX * 100;
      return `<div class="row ${i.open ? 'live' : ''}"><div class="lab"><b><a class="lnk" href="#incident-${i.id.toLowerCase()}">${i.id}</a></b><span>${esc(i.title)} · ${esc(i.day)}</span></div>
        <div class="trk" data-id="${i.id}"><div class="ln" style="right:${a}%;width:${h - a}%"></div><div class="dot a" style="right:${a}%"></div><div class="dot h" style="right:${h}%"></div></div>
        <div class="gain">${mmss(i.human - i.ttr)}</div></div>`;
    }).join('') +
    `<div class="row"><div></div><div class="axis">${[0, 5, 10, 15, 20].map(m => `<span style="right:${m * 60 / DMAX * 100}%">${m}${m === 20 ? ' דק׳' : ''}</span>`).join('')}</div><div></div></div>`;
}
function incKpis() {
  const p = S.past.filter(x => x.ttr);
  const saved = avg(p.map(x => x.human - x.ttr));
  return `<div class="kpi win"><span>זמן ממוצע עד שורש</span><b>${mmss(avg(p.map(x => x.ttr)))}</b><small>${p.length} תקלות ב-30 יום</small></div>
    <div class="kpi"><span>עד התראה לבני אדם</span><b>${mmss(avg(p.map(x => x.human)))}</b><small>Instana, Elastic Watcher, טלפון</small></div>
    <div class="kpi"><span>נחסך בממוצע</span><b>${mmss(saved)}</b><small>דקות לכל תקלה</small></div>
    <div class="kpi"><span>MTTR חציוני</span><b>${p.map(x => x.mttr).sort((a, b) => a - b)[Math.floor(p.length / 2)]} דק׳</b><small>מהשגיאה הראשונה עד סגירה</small></div>`;
}
function incRows() {
  return incList().map(i => `<tr class="click" data-go="incident-${i.id.toLowerCase()}">
    <td data-l="תקלה"><a class="lnk" href="#incident-${i.id.toLowerCase()}">${i.id}</a><div class="small muted">${esc(i.title)}</div></td>
    <td data-l="מתי">${esc(i.day)}</td><td data-l="חומרה"><span class="chip ${i.sev === 2 ? 'ser' : 'warn'}">חומרה ${i.sev}</span></td>
    <td data-l="שורש">${i.root ? esc(E_[i.root].name) : '<span class="muted">בחקירה</span>'}</td>
    <td data-l="עד שורש" class="num">${i.ttr ? mmss(i.ttr) : '—'}</td><td data-l="MTTR" class="num">${i.mttr ? i.mttr + ' דק׳' : '—'}</td>
    <td data-l="פעולות" class="num">${i.actions.length}</td><td data-l="מצב">${i.open ? '<span class="st crit"><i></i>פעילה</span>' : '<span class="st ok"><i></i>נסגרה</span>'}</td></tr>`).join('');
}
VIEWS.incidents = {
  head: () => ({ title: 'תקלות', crumb: 'תפעול' }),
  render: () => `<div class="pagehead"><div><h2>תקלות</h2><p>לכל תקלה: מתי הסוכנים מצאו את השורש, ומתי בני אדם קיבלו את ההתראה הראשונה. הפער ביניהם הוא הזמן שהמערכת חוסכת.</p></div></div>
    <div class="kpis k4" id="inc-kpis">${incKpis()}</div>
    <section class="card" id="dumb-card"><div class="ch"><h2>זמן עד שורש, מול ההתראה הראשונה לבני אדם</h2><div class="end lgd"><span><i style="background:var(--acc)"></i>הסוכנים מצאו שורש</span><span><i style="background:var(--ink3)"></i>התראה ראשונה לבני אדם</span></div></div>
      <div class="cb"><div class="dumb" id="dumb">${dumbHtml()}</div></div></section>
    <section class="card" style="margin-top:16px"><div class="ch"><h2>כל התקלות</h2><span class="sub">30 הימים האחרונים</span></div>
      <div class="tw"><table class="t stack"><thead><tr><th>תקלה</th><th>מתי</th><th>חומרה</th><th>שורש</th><th>עד שורש</th><th>MTTR</th><th>פעולות</th><th>מצב</th></tr></thead><tbody id="inc-rows">${incRows()}</tbody></table></div></section>`,
  mount(el) {
    el.addEventListener('click', e => { const tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) go(tr.dataset.go); });
    const dumb = $('#dumb', el);
    dumb.addEventListener('pointermove', e => {
      const t = e.target.closest('.trk[data-id]'); if (!t) return tipHide();
      const i = incList().find(x => x.id === t.dataset.id);
      tipShow(`<div class="h">${i.id}</div><div class="r"><span>הסוכנים מצאו שורש</span><b>${mmss(i.ttr)}</b></div><div class="r"><span>התראה לבני אדם</span><b>${mmss(i.human)}</b></div><div class="r"><span>נחסך</span><b style="color:var(--acc)">${mmss(i.human - i.ttr)}</b></div>`, e);
    });
    dumb.addEventListener('pointerleave', tipHide);
  },
  on(ev) { if (['inc', 'incidents', 'reset', 'audit'].includes(ev)) { $('#dumb').innerHTML = dumbHtml(); $('#inc-rows').innerHTML = incRows(); $('#inc-kpis').innerHTML = incKpis(); } },
  leave: tipHide
};

/* ---------- incident room ---------- */
const STEPS = ['זוהתה חריגה', 'נפתחה תקלה', 'נמצא שורש', 'אישור פעולה', 'התאוששות', 'נסגרה'];
const IV = { tl: 0, rcaKey: '', samples: -1, actKey: '' };
function iHead() {
  const inc = S.inc;
  const st = inc.status === 'pending' ? '<span class="chip">עוד לא נפתחה</span>' : inc.status === 'open' ? '<span class="st crit"><i></i>פעילה</span>' : '<span class="st ok"><i></i>נסגרה</span>';
  return `<span class="chip ser">חומרה 2</span>${st}<span class="chip">4 רכיבים מושפעים</span>${inc.opened ? `<span class="chip">נפתחה ב-<span class="mono">${fmt(inc.opened)}</span></span>` : ''}<span class="chip">בעלים: צוות אינטגרציה</span>`;
}
function iElapsed() {
  const inc = S.inc;
  if (inc.status === 'resolved') return `${mmss(inc.mttr)}<small>מהשגיאה הראשונה עד סגירה</small>`;
  return S.t >= inc.t0 ? `${mmss(S.t - inc.t0)}<small>מהשגיאה הראשונה</small>` : `—<small>עוד אין שגיאות</small>`;
}
function iSteps() {
  const inc = S.inc;
  return STEPS.map((s, n) => {
    const done = inc.stage > n || (n === 5 && inc.stage === 5), now = inc.stage === n && n < 5;
    return `<div class="step ${done ? 'done' : ''} ${now ? 'now' : ''}"><b>${s}</b><span>${inc.stageAt[n] != null ? fmt(inc.stageAt[n]) : '—'}</span></div>`;
  }).join('');
}
function iRca() {
  const inc = S.inc;
  const ruled = inc.ruled.length ? `<ul class="ruled">${inc.ruled.map(r => `<li><b>${esc(E_[r.id].name)}</b><span class="muted">${esc(r.why)}</span></li>`).join('')}</ul>` : '';
  if (!inc.root) {
    const msg = S.t < inc.t0 ? ['בוקר רגיל', 'עוד אין חריגה. הצופה בודק baselines.'] : inc.status === 'pending' ? ['הצופה זיהה חתימת שגיאה חדשה', 'עוד לפני שמישהו קיבל התראה, הסוכנים כבר אוספים ראיות'] : ['החוקר מחפש שורש', `בודק ${inc.blast.length} רכיבים מושפעים ואת השינויים ב-30 הדקות האחרונות`];
    return `<div class="ch"><h2>שורש</h2><span class="sub">חוקר</span></div><div class="cb"><div class="pending"><div class="spin"></div><b style="color:var(--ink)">${msg[0]}</b><span>${msg[1]}</span></div>${ruled ? `<div class="rsec"><h4>נשלל עד עכשיו (${inc.ruled.length})</h4>${ruled}</div>` : ''}</div>`;
  }
  const f = inc.root.f, FL = [['temporal', 'קרבה בזמן'], ['change', 'שינוי ברכיב'], ['signature', 'חתימת שגיאה'], ['blast', 'התאמה לרדיוס']];
  return `<div class="ch"><h2>שורש</h2><span class="sub">נמצא אחרי ${mmss(inc.ttr)} דקות · לפני כל התראה לבני אדם</span></div><div class="cb">
    <div class="top-row"><div class="conf">${confRing(inc.root.conf)}<small>ביטחון</small></div>
      <div class="who"><small>שורש משוער</small><b>retail-accounts 2.3.1 ב-API Connect</b><span class="small muted">פורסם ב-08:12 · MR ${SCENARIO_CHANGE.mr} · כתב r.amar, אישר n.peretz</span></div>
      <a class="btn sm" href="#changes">לשינוי</a></div>
    <div class="factors">${FL.map(([k, t]) => `<div class="factor"><span>${t}</span><b>${f[k].toFixed(2)}</b><div class="bar"><i style="width:${f[k] * 100}%"></i></div></div>`).join('')}</div>
    <div class="rsec"><h4>למה</h4><p>הפריסה ב-08:12 שינתה את <span class="mono">accountId</span> ממחרוזת למספר. מזהי חשבון עם אפס מוביל, כמו <span class="mono">0012-4471-09</span>, נכשלים ב-Map policy או מגיעים ל-account-details בלי האפס ומחזירים 404. עדכוני חשבון שנכשלו נערמים ב-DLQ.</p></div>
    <div class="rsec"><h4>השינוי</h4><pre class="code">${diffHtml(SCENARIO_CHANGE.diff)}</pre></div>
    <div class="rsec"><h4>נשלל (${inc.ruled.length})</h4>${ruled}</div></div>`;
}
const tlLi = it => `<li class="k-${it.kind}"><time>${typeof it.t === 'string' ? it.t : fmt(it.t)}</time><span class="pt"><i></i></span><div class="txt"><span class="tag">${TAG[it.kind] || ''}</span>${esc(it.text)}<span class="src">${esc(it.src)}</span></div></li>`;
function iActs() {
  const inc = S.inc, out = [];
  S.audit.filter(a => a.inc === 'INC-2291').slice().reverse().forEach(a => out.push(doneRow(a)));
  if (S.running) out.push(runCard(S.running));
  S.approvals.forEach(ap => out.push(actCard(ap)));
  if (!out.length) out.push(`<p class="small muted" style="margin:0">${inc.root ? 'האופרטור מכין הצעה.' : 'עוד אין הצעות. האופרטור יציע פעולה כשיהיה שורש בביטחון מספיק.'}</p>`);
  if (inc.status === 'resolved') out.push(`<div class="auto" style="background:var(--accs)"><span class="st recover"><i></i></span><div><b>טיוטת post-mortem מוכנה</b><div class="small muted">ההיסטוריון והרשם כתבו ציר זמן, שורש, פעולות ומה ללמוד. ממתינה לסקירה של צוות האינטגרציה.</div></div></div>`);
  return out.join('');
}
function iImpact() {
  const bad = S.inc.blast.filter(id => E_[id].status !== 'ok').length;
  return `<div><span>בקשות שנכשלו</span><b>${nf.format(Math.round(S.failed))}</b></div><div><span>לקוחות שנפגעו, הערכה</span><b>${nf.format(Math.round(S.failed * .41))}</b></div>
    <div><span>הודעות ב-DLQ</span><b>${nf.format(Math.round(S.dlq))}</b></div><div><span>רכיבים עדיין מושפעים</span><b>${bad}/4</b></div>`;
}
function iWho() {
  return ['chief', 'inv', 'hist', 'oper', 'watch'].map(id => `<li><span class="av">${AG_[id].ini}</span><div class="grow"><b>${esc(AG_[id].name)}</b><span>${esc(S.now[id])}</span></div></li>`).join('');
}
function incChart(el) {
  const inc = S.inc; if (!inc || !el) return;
  const W = Math.max(300, Math.round(el.clientWidth - 36)), rowH = 56, gap = 18, top = 34, axis = 22;
  const rows = [['apic', 'API Connect · שגיאות 5xx לדקה', 450], ['account', 'account-details · 404 לדקה', 300], ['dlq', 'DLQ · הודעות בתור', 200]];
  const H = top + rows.length * (rowH + gap) - gap + axis;
  const T0 = T('08:11:30'), T1 = inc.closedAt ? inc.closedAt + 60 : Math.max(S.t + 40, T('08:23:00'));
  const X = t => ((t - T0) / (T1 - T0) * W).toFixed(1);
  const sm = S.samples.filter(s => s.t <= T1);
  let g = '';
  rows.forEach(([k, label, floor], i) => {
    const y0 = top + i * (rowH + gap), yb = y0 + rowH, max = Math.max(floor, ...sm.map(s => s[k])) * 1.08;
    const Y = v => (yb - v / max * (rowH - 18)).toFixed(1);
    g += `<line class="base" x1="0" x2="${W}" y1="${yb}" y2="${yb}"/><text class="lab" x="${W}" y="${y0 + 8}" direction="rtl" text-anchor="start">${label}</text>`;
    if (sm.length > 1) {
      const pts = sm.map(s => `${X(s.t)},${Y(s[k])}`);
      g += `<path class="area" d="M${X(sm[0].t)},${yb} L${pts.join(' L')} L${X(sm[sm.length - 1].t)},${yb} Z"/><path class="line" d="M${pts.join(' L')}"/>`;
      g += `<text class="val" x="0" y="${y0 + 8}" direction="rtl" text-anchor="end">עכשיו ${nf.format(sm[sm.length - 1][k])}</text>`;
    }
  });
  const mk = [[T('08:12:04'), 'chg', 'פריסה 2.3.1']];
  if (inc.stageAt[2] != null) mk.push([inc.stageAt[2], 'root', 'שורש']);
  if (S.fixAt) mk.push([S.fixAt, 'fix', 'rollback']);
  if (S.t >= T('08:21:00')) mk.push([T('08:21:00'), '', 'התראת Instana']);
  if (S.drainAt) mk.push([S.drainAt, 'fix', 'redrive']);
  mk.sort((a, b) => a[0] - b[0]).forEach(([t, c, l], i) => {
    if (t > T1) return;
    const x = X(t), anchor = x < 40 ? 'end' : x > W - 40 ? 'start' : 'middle';
    g += `<line class="mk ${c}" x1="${x}" x2="${x}" y1="${top - 6}" y2="${H - axis}"/><text class="mkl" x="${x}" y="${i % 2 ? 24 : 11}" text-anchor="${anchor}" direction="rtl">${l}</text>`;
  });
  for (let t = Math.ceil(T0 / 120) * 120; t <= T1; t += 120) { const x = X(t); g += `<line class="grid" x1="${x}" x2="${x}" y1="${H - axis}" y2="${H - axis + 4}"/><text class="tk" x="${x}" y="${H - 5}" text-anchor="middle">${fmt(t, false)}</text>`; }
  g += `<line class="xh" id="xh" x1="0" x2="0" y1="${top - 6}" y2="${H - axis}"/><rect class="hit" x="0" y="${top - 6}" width="${W}" height="${H - axis - top + 6}"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="שגיאות לפי רכיב לאורך התקלה">${g}</svg>`;
  const svg = $('svg', el), xh = $('#xh', el), hit = $('.hit', el);
  hit.addEventListener('pointermove', e => {
    if (!sm.length) return;
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, t = T0 + px / W * (T1 - T0);
    const s = sm.reduce((b, x) => Math.abs(x.t - t) < Math.abs(b.t - t) ? x : b, sm[0]);
    xh.setAttribute('x1', X(s.t)); xh.setAttribute('x2', X(s.t)); xh.style.opacity = .5;
    tipShow(`<div class="h">${fmt(s.t)}</div><div class="r"><span>API Connect 5xx</span><b>${nf.format(s.apic)}</b></div><div class="r"><span>account-details 404</span><b>${nf.format(s.account)}</b></div><div class="r"><span>DLQ</span><b>${nf.format(s.dlq)}</b></div>`, e);
  });
  hit.addEventListener('pointerleave', () => { xh.style.opacity = 0; tipHide(); });
}
function liveIncHtml() {
  const inc = S.inc;
  if (!inc) return `<div class="card"><div class="empty" style="padding:56px 18px"><b>INC-2291 עוד לא קרתה</b><p style="max-width:34em;margin:6px auto 18px">זו התקלה של התרחיש: פריסה ב-API Connect שמשנה את accountId ממחרוזת למספר. הפעילו את התרחיש וצפו בה מכאן, או ממפת חדר הבקרה.</p><button class="btn pri" id="go-scn">הפעלת התרחיש</button> <a class="btn" href="#control">לחדר הבקרה</a></div></div>`;
  return `<div class="ihead"><div><h2>INC-2291 · שגיאות בשירותי חשבונות</h2><div class="meta" id="i-meta">${iHead()}</div></div><div class="end"><div class="elapsed" id="i-el">${iElapsed()}</div></div></div>
    <div class="stepper" id="i-steps">${iSteps()}</div>
    <div class="inc-grid"><div class="col">
      <section class="card rca" id="i-rca">${iRca()}</section>
      <section class="card"><div class="ch"><h2>שגיאות לפי רכיב</h2><span class="sub">כל שורה בסקאלה משלה · ריחוף מציג ערכים</span></div><div class="sm" id="i-chart"></div></section>
      <section class="card"><div class="ch"><h2>ציר זמן</h2><span class="sub">נבנה אוטומטית מ-GitLab, APIC, APM, MQ ו-Instana</span></div><ol class="tl" id="i-tl">${inc.timeline.map(tlLi).join('')}</ol></section>
    </div><div class="col">
      <section class="card"><div class="ch"><h2>פעולות</h2><span class="sub">האופרטור מציע, אתם מאשרים</span></div><div class="cb" id="i-acts" style="display:flex;flex-direction:column;gap:10px">${iActs()}</div></section>
      <section class="card"><div class="ch"><h2>השפעה</h2><span class="sub">מתעדכן חי</span></div><div class="impact" id="i-imp">${iImpact()}</div></section>
      <section class="card"><div class="ch"><h2>רדיוס הפגיעה</h2><span class="sub">4 מתוך 9 רכיבים במורד</span></div><div class="minimap" id="i-map"></div></section>
      <section class="card"><div class="ch"><h2>מי עובד על זה</h2></div><ul class="mini-list" id="i-who">${iWho()}</ul></section>
    </div></div>`;
}
const PASTX = {
  'INC-2274': [88, 'שינוי batch size ב-acct-sync עבר בלי בדיקת זיכרון. נוסף gate בבדיקות הביצועים.'],
  'INC-2260': [95, 'חידוש התעודה לא היה במעקב. הרשם מתריע עכשיו 30 יום לפני תפוגה.'],
  'INC-2248': [76, 'הטעינה הוזזה ל-05:30, והצופה מתריע כשהיא חורגת מחלון הלילה.'],
  'INC-2231': [84, 'health monitor ו-iRule משתנים עכשיו באותה בקשת שינוי.'],
  'INC-2219': [81, 'נוספה התראת GC ל-customer-profile, והגרסה נוספה לבדיקות עומס.']
};
function pastIncHtml(p) {
  const [conf, lesson] = PASTX[p.id] || [85, ''];
  const rel = s => '+' + mmss(s);
  const tl = [];
  if (!p.chg.startsWith('אין')) tl.push({ t: '−', kind: 'change', src: 'היסטוריון', text: p.chg });
  tl.push({ t: rel(0), kind: 'error', src: 'צופה', text: 'שגיאה ראשונה ב-' + E_[p.root].name });
  tl.push({ t: rel(p.ttr), kind: 'root', src: 'חוקר', text: 'נמצא שורש: ' + p.rootTxt });
  tl.push({ t: rel(p.human), kind: 'alert', src: 'Instana / Watcher', text: 'ההתראה הראשונה לבני אדם' });
  p.actions.forEach((a, i) => tl.push({ t: rel(p.human + 120 + i * 240), kind: 'action', src: 'אופרטור', text: RB_[a].name }));
  tl.push({ t: '+' + p.mttr + ':00', kind: 'close', src: 'מנהל-על', text: 'התקלה נסגרה' });
  return `<div class="ihead"><div><h2>${p.id} · ${esc(p.title)}</h2><div class="meta"><span class="chip ${p.sev === 2 ? 'ser' : 'warn'}">חומרה ${p.sev}</span><span class="st ok"><i></i>נסגרה</span><span class="chip">${esc(p.day)}</span><span class="chip">${p.comps} רכיבים מושפעים</span></div></div>
      <div class="end"><div class="elapsed">${p.mttr} דק׳<small>מהשגיאה הראשונה עד סגירה</small></div></div></div>
    <div class="stepper">${STEPS.map(s => `<div class="step done"><b>${s}</b><span>&nbsp;</span></div>`).join('')}</div>
    <div class="inc-grid"><div class="col">
      <section class="card rca"><div class="ch"><h2>שורש</h2><span class="sub">נמצא אחרי ${mmss(p.ttr)} דקות</span></div><div class="cb">
        <div class="top-row"><div class="conf">${confRing(conf)}<small>ביטחון</small></div><div class="who"><small>שורש · ${esc(E_[p.root].name)}</small><b>${esc(p.rootTxt)}</b><span class="small muted">${esc(p.chg)}</span></div><a class="btn sm" href="#entity-${p.root}">לרכיב</a></div>
        ${lesson ? `<div class="rsec"><h4>מה למדנו</h4><p>${esc(lesson)}</p></div>` : ''}</div></section>
      <section class="card"><div class="ch"><h2>ציר זמן</h2><span class="sub">זמנים יחסית לשגיאה הראשונה</span></div><ol class="tl">${tl.map(tlLi).join('')}</ol></section>
    </div><div class="col">
      <section class="card"><div class="ch"><h2>מספרים</h2></div><div class="impact"><div><span>זמן עד שורש</span><b>${mmss(p.ttr)}</b></div><div><span>התראה לבני אדם</span><b>${mmss(p.human)}</b></div><div><span>נחסך</span><b style="color:var(--acc)">${mmss(p.human - p.ttr)}</b></div><div><span>בקשות שנכשלו</span><b>${nf.format(p.failed)}</b></div></div></section>
      <section class="card"><div class="ch"><h2>פעולות שהופעלו</h2></div><div class="cb" style="display:flex;flex-direction:column;gap:8px">${p.actions.length ? p.actions.map(a => `<div class="auto"><span class="st ok"><i></i></span><div><b>${esc(RB_[a].name)}</b><div class="small muted"><span class="mono">${a}</span></div></div></div>`).join('') : '<p class="small muted" style="margin:0">לא הופעלו runbooks. הטיפול נעשה ידנית.</p>'}</div></section>
    </div></div>`;
}
VIEWS.incident = {
  head: p => { const id = (p || '').toUpperCase(); return { title: id || 'תקלה', crumb: '<a href="#incidents">תקלות</a> · ' + esc(id) }; },
  render(p) {
    const id = (p || '').toUpperCase();
    if (id === 'INC-2291') return liveIncHtml();
    const past = S.past.find(x => x.id === id);
    return past ? pastIncHtml(past) : `<div class="card"><div class="empty"><b>התקלה לא נמצאה</b><a href="#incidents">לרשימת התקלות</a></div></div>`;
  },
  mount(el, p) {
    IV.live = (p || '').toUpperCase() === 'INC-2291';
    if (!IV.live) return;
    const b = $('#go-scn', el); if (b) b.onclick = () => { startScenario(); renderView(); };
    if (!S.inc) return;
    IV.tl = S.inc.timeline.length; IV.rcaKey = (S.inc.root ? 'r' : 'p') + S.inc.ruled.length + (S.inc.status === 'pending' ? 'p' : ''); IV.samples = S.samples.length; IV.actKey = '';
    incChart($('#i-chart', el));
    const m = createMap({ mini: true, viewBox: '120 118 790 586', onNode: id => go('entity-' + id) });
    $('#i-map', el).appendChild(m.svg); m.highlight(S.inc.blast.concat(['f5', 'iisbr', 'db2ods', 'cics', 'payments']));
    bindActs($('#i-acts', el));
  },
  on(ev) {
    if (!IV.live) return;
    if (ev === 'reset') return renderView();
    const inc = S.inc; if (!inc || !$('#i-el')) return;
    if (ev === 'tick') {
      $('#i-el').innerHTML = iElapsed(); $('#i-imp').innerHTML = iImpact(); $('#i-who').innerHTML = iWho();
      if (S.samples.length !== IV.samples) { IV.samples = S.samples.length; incChart($('#i-chart')); }
    }
    if (ev === 'inc' || ev === 'tick') {
      const key = (inc.root ? 'r' : 'p') + inc.ruled.length + (inc.status === 'pending' ? 'p' : '') + (S.t < inc.t0 ? 'b' : '');
      if (key !== IV.rcaKey) { IV.rcaKey = key; $('#i-rca').innerHTML = iRca(); }
    }
    if (ev === 'inc') {
      $('#i-meta').innerHTML = iHead(); $('#i-steps').innerHTML = iSteps();
      const tl = $('#i-tl'); while (IV.tl < inc.timeline.length) tl.insertAdjacentHTML('beforeend', tlLi(inc.timeline[IV.tl++]));
    }
    if (['approvals', 'run', 'audit', 'inc'].includes(ev)) {
      const key = S.approvals.map(a => a.id).join() + '|' + (S.running ? S.running.step : '') + '|' + S.audit.length + inc.status + !!inc.root;
      if (key !== IV.actKey) { IV.actKey = key; $('#i-acts').innerHTML = iActs(); bindActs($('#i-acts')); }
    }
  },
  leave: tipHide
};

/* ---------- entities ---------- */
const EF = { q: '', lane: -1, gaps: false };
function entFiltered() {
  const q = EF.q.trim().toLowerCase();
  return ENT.filter(e => (EF.lane < 0 || e.lane === EF.lane) && (!EF.gaps || e.cmdb[0] !== 'registered' || linksOf(e.id).some(l => l.cmdb !== true))
    && (!q || [e.name, e.sub, e.platform, TEAMS[e.team], e.id].some(s => String(s).toLowerCase().includes(q))));
}
const cmdbCell = e => e.cmdb[0] === 'registered' ? `<span class="mono small">${e.cmdb[1]}</span>` : e.cmdb[0] === 'partial' ? '<span class="chip gap">רשומה חלקית</span>' : '<span class="chip gap">לא רשום</span>';
function entRows(list) {
  return list.length ? list.map(e => `<tr class="click" data-go="entity-${e.id}"><td data-l="רכיב"><a class="lnk" href="#entity-${e.id}">${esc(e.name)}</a><div class="small muted">${esc(e.sub)}</div></td>
    <td data-l="שכבה">${esc(LANES[e.lane].name)}</td><td data-l="צוות">${esc(TEAMS[e.team])}</td><td data-l="CMDB">${cmdbCell(e)}</td>
    <td data-l="כיסוי">${covDots(e.cov)}</td><td data-l="בקשות לדקה" class="num">${e.rpm ? nf.format(e.rpm) : '—'}</td><td data-l="מצב">${stChip(e.status)}</td></tr>`).join('')
    : `<tr><td colspan="7"><div class="empty"><b>אין רכיבים שמתאימים</b>נסו לנקות את הסינון</div></td></tr>`;
}
VIEWS.entities = {
  head: () => ({ title: 'מפה ורכיבים', crumb: 'הבנה' }),
  render: () => `<div class="pagehead"><div><h2>מפה ורכיבים</h2><p>${ENT.length} רכיבים ו-${LINKS.length} קשרים. כל קשר נבנה מראיות: לוגים, APM, Instana ו-API Connect. ה-CMDB הוא עוד מקור, לא מקור האמת.</p></div></div>
    <div class="filters"><input class="inp" id="ef-q" placeholder="חיפוש רכיב, צוות או טכנולוגיה" value="${esc(EF.q)}" aria-label="חיפוש רכיב">
      <button class="fchip" data-lane="-1" aria-pressed="${EF.lane < 0}">הכל</button>${LANES.map((l, i) => `<button class="fchip" data-lane="${i}" aria-pressed="${EF.lane === i}">${esc(l.name)}</button>`).join('')}
      <button class="fchip" id="ef-gaps" aria-pressed="${EF.gaps}">רק עם פער CMDB</button></div>
    <section class="card mapcard"><div class="ch"><h2>הרכיבים שנבחרו על המפה</h2><span class="sub" id="ef-count"></span></div><div class="mapscroll" id="ent-map"></div></section>
    <section class="card" style="margin-top:16px"><div class="tw"><table class="t stack"><thead><tr><th>רכיב</th><th>שכבה</th><th>צוות</th><th>CMDB</th><th>כיסוי</th><th>בקשות לדקה</th><th>מצב</th></tr></thead><tbody id="ent-rows"></tbody></table></div></section>`,
  mount(el) {
    const m = createMap({ onNode: id => go('entity-' + id), onLink: id => openLinkDrawer(id) });
    $('#ent-map', el).appendChild(m.svg); centerMap($('#ent-map', el));
    const upd = () => {
      const list = entFiltered(); $('#ent-rows', el).innerHTML = entRows(list);
      $('#ef-count', el).textContent = list.length === ENT.length ? 'כל הרכיבים' : `${list.length} מתוך ${ENT.length}`;
      m.highlight(list.length === ENT.length ? null : list.map(e => e.id));
    };
    $('#ef-q', el).addEventListener('input', e => { EF.q = e.target.value; upd(); });
    $$('[data-lane]', el).forEach(b => b.addEventListener('click', () => { EF.lane = +b.dataset.lane; $$('[data-lane]', el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); }));
    $('#ef-gaps', el).addEventListener('click', e => { EF.gaps = !EF.gaps; e.currentTarget.setAttribute('aria-pressed', String(EF.gaps)); upd(); });
    el.addEventListener('click', e => { const tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a')) go(tr.dataset.go); });
    upd(); VIEWS.entities.upd = upd;
  },
  on(ev) { if (ev === 'status' && VIEWS.entities.upd) VIEWS.entities.upd(); }
};

/* ---------- entity ---------- */
function depsSvg(id) {
  const ups = LINKS.filter(l => l.b === id), downs = LINKS.filter(l => l.a === id);
  const W = 680, H = 318, nw = 118, nh = 34, me = { x: W / 2, y: 159 };
  const place = (arr, y) => arr.map((l, i) => { const step = Math.min(134, (W - 30) / Math.max(1, arr.length)); return { l, x: W / 2 + (i - (arr.length - 1) / 2) * step, y }; });
  const U = place(ups, 52), D = place(downs, 266);
  let g = `<text class="dr" x="${W - 2}" y="14" direction="rtl" text-anchor="start">קוראים לו (${ups.length})</text><text class="dr" x="${W - 2}" y="${H - 4}" direction="rtl" text-anchor="start">הוא קורא ל (${downs.length})</text>`;
  const edge = (p, up) => {
    const x1 = p.x, y1 = up ? p.y + nh / 2 : p.y - nh / 2, x2 = me.x + (p.x - me.x) * .25, y2 = up ? me.y - nh / 2 : me.y + nh / 2, my = (y1 + y2) / 2;
    const cls = p.l.cmdb === false ? 'de gap' : 'de', dash = p.l.cmdb === 'only' ? ' style="stroke-dasharray:1.5 4"' : '';
    const lx = x1 + (x2 - x1) * .35, ly = y1 + (y2 - y1) * .35;
    return `<path class="${cls}"${dash} d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}"/><text class="dl" x="${lx}" y="${ly + 4}">${esc(p.l.proto)}</text>`;
  };
  U.forEach(p => g += edge(p, true)); D.forEach(p => g += edge(p, false));
  const node = (eid, x, y, cls = '') => `<g class="dn ${cls}" data-id="${eid}" transform="translate(${x},${y})" tabindex="0" role="link" aria-label="${esc(E_[eid].name)}"><rect x="${-nw / 2}" y="${-nh / 2}" width="${nw}" height="${nh}" rx="8"/><text>${esc(E_[eid].name)}</text></g>`;
  U.forEach(p => g += node(p.l.a, p.x, p.y)); D.forEach(p => g += node(p.l.b, p.x, p.y));
  g += node(id, me.x, me.y, 'me');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="תלויות של ${esc(E_[id].name)}">${g}</svg>`;
}
/* what the component runs on: VMs, physical servers and their live CPU, from vCenter */
const cpuCol = v => v >= 90 ? 'var(--crit)' : v >= 78 ? 'var(--warn)' : 'var(--acc)';
function infraHtml(id) {
  const r = RUN[id], L = window.INFRA_LIVE; if (!r || !L) return '<p class="muted small" style="margin:0">אין נתוני תשתית</p>';
  const hs = r.hosts.map(h => L.host(h)).filter(H => H && H.cpu != null);
  let h = '';
  if (r.vms) h += `<div class="inf-vms"><span class="small muted">${r.vms.length === 1 ? 'VM אחד' : r.vms.length + ' VMs'}</span>${r.vms.map(v => `<span class="chip mono">${esc(v)}</span>`).join('')}</div>`;
  if (r.phys) h += `<div class="inf-phys">${id === 'ghost' ? '<span class="chip gap">פער</span> ' : ''}${esc(r.phys)}</div>`;
  if (r.note) h += `<p class="small muted" style="margin:0 0 8px">${esc(r.note)}</p>`;
  h += hs.map(H => {
    const nb = (L.known[H.id] || []).filter(([x]) => x !== id), ph = H.c.phys;
    return `<div class="inf-host" data-h="${H.id}"><div class="inf-top"><b class="mono">${esc(H.id)}</b><span class="small muted">${esc(H.c.name)}</span></div>
      <div class="inf-m"><span>CPU</span><i class="bar"><i data-cpu style="width:${Math.round(H.cpu)}%;background:${cpuCol(H.cpu)}"></i></i><b class="num" data-cpu-t>${Math.round(H.cpu)}%</b></div>
      ${ph ? '' : `<div class="inf-m"><span>CPU Ready</span><i class="bar"><i data-rdy style="width:${Math.min(100, H.ready * 4)}%;background:${H.ready >= 10 ? 'var(--crit)' : 'var(--ink3)'}"></i></i><b class="num" data-rdy-t>${Math.round(H.ready)}%</b></div>`}
      ${nb.length ? `<div class="small inf-nb">באותו שרת פיזי: ${nb.map(([x, n]) => entLink(x) + (n ? ` (${n} VMs)` : '')).join(', ')}</div>` : ''}</div>`;
  }).join('');
  if (hs.some(H => !H.c.phys && (L.known[H.id] || []).length > 1)) h += '<p class="small muted" style="margin:8px 0 0">שכנים על אותו שרת פיזי מתחלקים ב-CPU. עומס על אחד מהם נראה אצל השני כ-CPU Ready גבוה, גם כשאין ביניהם שום קשר קריאה.</p>';
  return h;
}
function infraTick() {
  const L = window.INFRA_LIVE; if (!L) return;
  document.querySelectorAll('#e-infra .inf-host').forEach(el => {
    const H = L.host(el.dataset.h); if (!H || H.cpu == null) return;
    const c = el.querySelector('[data-cpu]'), ct = el.querySelector('[data-cpu-t]'), r = el.querySelector('[data-rdy]'), rt = el.querySelector('[data-rdy-t]');
    if (c) { c.style.width = Math.round(H.cpu) + '%'; c.style.background = cpuCol(H.cpu); ct.textContent = Math.round(H.cpu) + '%'; }
    if (r) { r.style.width = Math.min(100, H.ready * 4) + '%'; r.style.background = H.ready >= 10 ? 'var(--crit)' : 'var(--ink3)'; rt.textContent = Math.round(H.ready) + '%'; }
  });
}
VIEWS.entity = {
  head: p => { const e = E_[p]; return { title: e ? e.name : 'רכיב', crumb: '<a href="#entities">מפה ורכיבים</a> · ' + (e ? esc(e.name) : '') }; },
  render(p) {
    const e = E_[p]; if (!e) return `<div class="card"><div class="empty"><b>הרכיב לא נמצא</b><a href="#entities">לרשימת הרכיבים</a></div></div>`;
    const lk = linksOf(e.id), chg = S.changes.filter(c => c.ent === e.id), rbs = RUNBOOKS.filter(r => r.targets.includes(e.id));
    const regLinks = lk.filter(l => l.cmdb !== false).length, obsLinks = lk.filter(l => l.cmdb !== 'only').length;
    return `<div class="ent-head"><span class="ico">${esc(e.sub.split(' ')[0])}</span><div><h2>${esc(e.name)}</h2><div class="meta" id="e-meta">${stChip(e.status)}${e.changed ? '<span class="chip acc">שינוי אחרון</span>' : ''}<span class="chip">${esc(e.sub)}</span><span class="chip">${esc(TEAMS[e.team])}</span><span class="chip">קריטיות: ${esc(e.crit)}</span>${e.cmdb[0] !== 'registered' ? '<span class="chip gap">פער CMDB</span>' : ''}</div></div>
      <div style="margin-inline-start:auto;display:flex;gap:8px"><button class="btn" id="e-onmap">הצגה במפה</button><button class="btn" id="e-ask">שאלה לסוכנים</button></div></div>
    <div class="ent-grid"><div class="col">
      <section class="card"><div class="ch"><h2>תלויות</h2><span class="sub">לחיצה על רכיב עוברת אליו</span></div><div class="cb deps" id="e-deps">${depsSvg(e.id)}</div></section>
      <section class="card"><div class="ch"><h2>60 הדקות האחרונות</h2></div><div class="cb"><div class="ent-stats"><div><span>בקשות לדקה</span><b>${e.rpm ? nf.format(e.rpm) : '—'}</b></div><div><span>p95</span><b>${e.p95 ? e.p95 + 'ms' : '—'}</b></div><div><span>שגיאות</span><b>${e.err}%</b></div></div>${spark(series(e), 600, 54)}</div></section>
      <section class="card"><div class="ch"><h2>קשרים וראיות</h2><span class="sub">ביטחון = 1 − Π(1 − w)</span></div><div class="tw"><table class="t stack"><thead><tr><th>כיוון</th><th>רכיב</th><th>פרוטוקול</th><th>ראיות</th><th>ביטחון</th><th>CMDB</th></tr></thead><tbody>
        ${lk.map(l => { const out = l.a === e.id, o = out ? l.b : l.a; return `<tr class="click" data-link="${l.id}"><td data-l="כיוון">${out ? 'יוצא' : 'נכנס'}</td><td data-l="רכיב">${entLink(o)}</td><td data-l="פרוטוקול">${esc(l.proto)}${l.det ? `<div class="small muted">${esc(l.det)}</div>` : ''}</td><td data-l="ראיות"><span class="small">${l.ev.map(k => esc(EVID[k][0])).join(' · ')}</span></td><td data-l="ביטחון" class="num"><b>${l.conf}%</b></td><td data-l="CMDB">${l.cmdb === true ? 'רשום' : l.cmdb === false ? '<span class="chip gap">לא רשום</span>' : '<span class="chip">רק ב-CMDB</span>'}</td></tr>`; }).join('')}
      </tbody></table></div></section>
    </div><div class="col">
      <section class="card"><div class="ch"><h2>פרטים</h2></div><div class="cb"><dl class="kv"><dt>סוג</dt><dd>${esc(e.kind)}</dd><dt>פלטפורמה</dt><dd>${esc(e.platform)}</dd><dt>גרסה</dt><dd><span class="mono">${esc(e.ver)}</span></dd><dt>צוות</dt><dd>${esc(TEAMS[e.team])}</dd>
        <dt>לוגים</dt><dd>${e.logs.map(x => `<div class="mono small">${esc(x)}</div>`).join('')}</dd>
        <dt>מפתחות</dt><dd>${e.keys.length ? e.keys.map(([k, ok]) => `<div class="small">${ok ? '✓' : '✕'} <span class="mono">${esc(k)}</span>${ok ? '' : ' <span class="muted">לא נשלח</span>'}</div>`).join('') : '<span class="muted">אין</span>'}</dd>
        <dt>קוד</dt><dd>${e.repos.length ? e.repos.map(r => `<div class="small">${esc(r)}</div>`).join('') : '<span class="muted">לא ידוע</span>'}</dd></dl></div></section>
      <section class="card"><div class="ch"><h2>תשתית</h2><span class="sub">vCenter · דגימה כל 20 שניות</span></div><div class="cb" id="e-infra">${infraHtml(e.id)}</div></section>
      <section class="card"><div class="ch"><h2>CMDB מול מה שנצפה</h2></div><div class="cb" style="padding-top:6px"><table class="cmp"><thead><tr><th></th><th>CMDB</th><th>נצפה</th></tr></thead><tbody>
        <tr><td>רשומה</td><td class="${e.cmdb[0] !== 'registered' ? 'diff' : ''}">${e.cmdb[0] === 'registered' ? 'קיימת' : e.cmdb[0] === 'partial' ? 'חלקית' : 'אין'}</td><td>פעיל${e.rpm ? ', ' + nf.format(e.rpm) + ' לדקה' : ''}</td></tr>
        <tr><td>בעלים</td><td class="${e.cmdb[0] !== 'registered' ? 'diff' : ''}">${e.cmdb[0] === 'registered' ? esc(TEAMS[e.team]) : 'לא רשום'}</td><td>${esc(TEAMS[e.team])}</td></tr>
        <tr><td>קשרים</td><td class="${regLinks !== obsLinks || lk.some(l => l.cmdb !== true) ? 'diff' : ''}">${regLinks}</td><td>${obsLinks}</td></tr></tbody></table></div></section>
      ${e.notes.length ? `<section class="card"><div class="ch"><h2>הערות הסוכנים</h2></div><div class="cb" style="padding-block:4px">${e.notes.map(([a, t]) => `<div class="note"><span class="av">${AG_[a].ini}</span><div><b class="small">${esc(AG_[a].name)}</b><div>${esc(t)}</div></div></div>`).join('')}</div></section>` : ''}
      <section class="card"><div class="ch"><h2>שינויים</h2></div><ul class="mini-list">${chg.length ? chg.map(c => `<li><span class="scm">${esc(c.scm)}</span><div class="grow"><b>${esc(c.title)}</b><span>${DAYS[c.day]} ${c.at} · ${esc(c.who)}</span></div></li>`).join('') : '<li class="muted">אין שינויים ב-3 הימים האחרונים</li>'}</ul></section>
      <section class="card"><div class="ch"><h2>Runbooks לרכיב</h2></div><ul class="mini-list">${rbs.length ? rbs.map(r => `<li><div class="grow"><b>${esc(r.name)}</b><span class="mono">${r.id}</span></div><span class="chip ${RISK[r.risk][1]}">${RISK[r.risk][0]}</span></li>`).join('') : '<li class="muted">אין runbooks מוגדרים</li>'}</ul></section>
    </div></div>`;
  },
  mount(el, p) {
    const e = E_[p]; if (!e) return;
    $$('#e-deps .dn', el).forEach(n => { const f = () => { if (n.dataset.id !== p) go('entity-' + n.dataset.id); }; n.addEventListener('click', f); n.addEventListener('keydown', ev => { if (ev.key === 'Enter') f(); }); });
    $$('tr[data-link]', el).forEach(tr => tr.addEventListener('click', ev => { if (!ev.target.closest('a')) openLinkDrawer(tr.dataset.link); }));
    $('#e-onmap', el).onclick = () => { const ids = [p, ...linksOf(p).map(l => l.a === p ? l.b : l.a)]; go('control'); setTimeout(() => { CTRL.highlight(ids); CTRL.select('node', p); setTimeout(() => { CTRL.highlight(null); CTRL.select(null); }, 8000); }, 120); };
    $('#e-ask', el).onclick = () => { openPalette(); const i = $('#pal-in'); i.value = e.name; palRender(); };
    clearInterval(this.iv); this.iv = setInterval(infraTick, 1000);
  },
  on(ev) { if (ev === 'status' && CUR.param && E_[CUR.param]) { const m = $('#e-meta'); if (m) m.firstElementChild.outerHTML = stChip(E_[CUR.param].status); } },
  leave() { clearInterval(this.iv); }
};

/* ---------- changes ---------- */
const CF = { scm: 'הכל' };
function citem(c) {
  const linked = c.id === 'c0' && S.inc && S.inc.root;
  return `<article class="citem ${linked ? 'linked' : ''} ${c.live && !c.seen ? 'new' : ''}" id="c-${c.id}"><time>${c.at}</time>
    <div><h3>${esc(c.title)}</h3><div class="meta"><span class="scm">${esc(c.scm)}</span><span class="mono">${esc(c.repo)}</span><span>כתב <b>${esc(c.who)}</b></span><span>אישר <b>${esc(c.ok)}</b></span><span>${entLink(c.ent)}</span><span>${esc(c.kind)}</span></div>
      <div class="why">${c.why.map(esc).join(' · ')}</div>
      ${c.diff ? `<pre class="code">${diffHtml(c.diff)}</pre>` : ''}
      ${linked ? `<p class="small" style="margin:8px 0 0;color:var(--crit);font-weight:600">מקושר ל-<a href="#incident-inc-2291" style="color:inherit">INC-2291</a> כשורש, בביטחון 91%</p>` : ''}</div>
    <div class="risk ${riskCls(c.risk)}"><span>ציון סיכון</span><b>${c.risk}</b><div class="bar"><i style="width:${c.risk}%"></i></div></div></article>`;
}
function chgList() {
  const list = S.changes.filter(c => CF.scm === 'הכל' || c.scm === CF.scm);
  let html = '', day = -1;
  list.forEach(c => { if (c.day !== day) { day = c.day; html += `<h3 class="cday">${DAYS[day]}</h3>`; } html += citem(c); c.seen = true; });
  return html || '<div class="card"><div class="empty"><b>אין שינויים</b>נסו מערכת אחרת</div></div>';
}
function chgSide() {
  const today = S.changes.filter(c => c.day === 0), hot = S.inc && S.inc.root;
  const hrs = Array.from({ length: 9 }, (_, h) => today.filter(c => +c.at.slice(0, 2) === h));
  const mx = Math.max(2, ...hrs.map(a => a.length));
  const scm = {}; S.changes.forEach(c => scm[c.scm] = (scm[c.scm] || 0) + 1);
  return `<section class="card"><div class="ch"><h2>היום לפי שעה</h2><span class="sub">${today.length} שינויים</span></div><div class="hours">${hrs.map((a, h) => `<div><b>${a.length || ''}</b><i class="${hot && a.some(c => c.id === 'c0') ? 'hot' : ''}" style="height:${a.length / mx * 70}px"></i><span>${pad(h)}</span></div>`).join('')}</div><div style="height:12px"></div></section>
    <section class="card"><div class="ch"><h2>לפי מערכת</h2></div><ul class="mini-list">${Object.entries(scm).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li><span class="scm">${esc(k)}</span><div class="grow"></div><b class="num">${n}</b></li>`).join('')}</ul></section>
    <section class="card"><div class="ch"><h2>איך מחושב הסיכון</h2></div><div class="cb small" style="color:var(--ink2)">ההיסטוריון שוקל: גודל השינוי, אם הרכיב בנתיב קריטי, כמה צרכנים יש לו, אם יש מאשר שני, שעה ביום, ותקלות קודמות אחרי שינויים דומים. מעל 50 נחשב גבוה.</div></section>`;
}
VIEWS.changes = {
  head: () => ({ title: 'שינויים', crumb: 'הבנה' }),
  render: () => {
    const scms = ['הכל', ...new Set(S.changes.map(c => c.scm))];
    return `<div class="pagehead"><div><h2>שינויים</h2><p>פריסות, קונפיג ושינויי מיינפריים מ-GitLab, Azure DevOps, TFS, ClearCase, Endevor ו-ServiceNow, בציר אחד. מי כתב, מי אישר, ומה הסיכון.</p></div></div>
      <div class="filters" id="cf">${scms.map(s => `<button class="fchip" data-scm="${esc(s)}" aria-pressed="${CF.scm === s}">${esc(s)}</button>`).join('')}</div>
      <div class="chg-layout"><div id="chg-list">${chgList()}</div><div class="grid" id="chg-side">${chgSide()}</div></div>`;
  },
  mount(el) {
    $$('[data-scm]', el).forEach(b => b.addEventListener('click', () => { CF.scm = b.dataset.scm; $$('[data-scm]', el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('#chg-list', el).innerHTML = chgList(); }));
  },
  on(ev) { if (['changes', 'inc', 'reset'].includes(ev)) { $('#chg-list').innerHTML = chgList(); $('#chg-side').innerHTML = chgSide(); } }
};

/* ---------- actions ---------- */
const MODE = { auto: '✓ רץ אוטומטית', approval: 'באישור איש פיקוח', two: 'שני מאשרים', blocked: 'חסום' };
function rbCard(r) {
  const [rl, rc] = RISK[r.risk];
  const prog = r.mode === 'auto' ? `${r.ok} הצלחות` : r.mode === 'approval' && r.risk === 'low' ? `${r.ok} מתוך ${r.need} לאוטומציה` : r.mode === 'approval' ? 'סיכון בינוני: תמיד באישור' : r.mode === 'two' ? 'לעולם לא אוטומטי' : 'משתמשים ב-redrive עם גיבוי';
  return `<div class="card rb ${r.mode === 'blocked' ? 'blocked' : ''}"><div class="hd"><b>${esc(r.name)}</b><span class="chip ${rc}">סיכון ${rl}</span></div><code>${r.id}</code><p>${esc(r.desc)}</p>
    <div class="prog"><span style="color:var(--ink2);font-weight:500">${MODE[r.mode]}</span><span>${prog}</span></div>${r.mode === 'approval' && r.risk === 'low' ? `<div class="bar"><i style="width:${Math.min(100, r.ok / r.need * 100)}%"></i></div>` : ''}</div>`;
}
function queueHtml() {
  const out = [];
  if (S.running) out.push(runCard(S.running));
  S.approvals.forEach(ap => out.push(actCard(ap)));
  return out.length ? out.join('') : `<div class="empty" style="padding:22px"><b>אין פעולות שממתינות לך</b>כשהאופרטור יציע פעולה, היא תופיע כאן עם dry-run.${S.phase === 'routine' ? '<div style="margin-top:12px"><button class="btn sm" id="q-scn">הפעלת התרחיש כדי לראות אישור</button></div>' : ''}</div>`;
}
const auditRows = () => S.audit.map(a => `<tr><td data-l="מתי">${esc(a.at)}</td><td data-l="Runbook"><span class="mono small">${a.rb}</span></td><td data-l="יעד">${esc(a.target)}</td><td data-l="מי">${esc(a.by)}</td><td data-l="מצב">${esc(a.mode)}</td><td data-l="תוצאה">${a.res === 'הצליח' ? '<span class="st ok"><i></i>הצליח</span>' : esc(a.res)}</td><td data-l="תקלה">${a.inc ? `<a href="#incident-${a.inc.toLowerCase()}">${a.inc}</a>` : '—'}</td></tr>`).join('');
VIEWS.actions = {
  head: () => ({ title: 'פעולות ואישורים', crumb: 'תפעול' }),
  render: () => `<div class="pagehead"><div><h2>פעולות ואישורים</h2><p>האופרטור מציע runbook מוגדר מראש, עם dry-run. איש פיקוח מאשר, ה-executor מריץ, והכל נרשם. פעולה רצה לבד רק אם היא בסיכון נמוך והצליחה 10 פעמים.</p></div></div>
    <section class="card"><div class="ch"><h2>ממתין לאישורך</h2><span class="sub" id="q-n">${S.approvals.length ? S.approvals.length + ' פעולות' : ''}</span></div><div class="cb queue" id="act-queue">${queueHtml()}</div></section>
    <h3 class="cday" style="margin-top:22px">Runbooks מוגדרים</h3><div class="rb-grid" id="rb-grid">${RUNBOOKS.map(rbCard).join('')}</div>
    <section class="card" style="margin-top:16px"><div class="ch"><h2>יומן פעולות</h2><span class="sub">audit · לא ניתן למחיקה</span></div><div class="tw"><table class="t stack"><thead><tr><th>מתי</th><th>Runbook</th><th>יעד</th><th>מי</th><th>מצב</th><th>תוצאה</th><th>תקלה</th></tr></thead><tbody id="audit-rows">${auditRows()}</tbody></table></div></section>`,
  mount(el) { VIEWS.actions.bind(el); },
  bind(el) { bindActs($('#act-queue', el)); const q = $('#q-scn', el); if (q) q.onclick = () => { startScenario(); go('control'); }; },
  on(ev) {
    if (['approvals', 'run', 'reset'].includes(ev)) { $('#act-queue').innerHTML = queueHtml(); $('#q-n').textContent = S.approvals.length ? S.approvals.length + ' פעולות' : ''; VIEWS.actions.bind(document); }
    if (['audit', 'reset'].includes(ev)) { $('#audit-rows').innerHTML = auditRows(); $('#rb-grid').innerHTML = RUNBOOKS.map(rbCard).join(''); const f = $('#audit-rows tr'); if (f && ev === 'audit') f.classList.add('flash'); }
  }
};

/* ---------- agents ---------- */
const AGV = { sel: 'carto' };
function agCard(a) {
  const g = AGS_[a.id];
  return `<article class="card agc ${g.busy ? 'busy' : ''} ${AGV.sel === a.id ? 'sel' : ''}" data-a="${a.id}" tabindex="0" role="button" aria-label="קונסולה של ${esc(a.name)}"><div class="hd"><span class="av">${a.ini}</span><div><b>${esc(a.name)}</b><span>${esc(a.role)}</span></div></div>
    <div class="now"><small>עכשיו</small><span class="nowt">${esc(S.now[a.id])}</span></div>
    <div class="tools">${a.tools.map(t => `<code>${t}</code>`).join('')}</div>
    <div class="stats"><span>${a.metric[0]}</span><b>${a.metric[1]}</b></div></article>`;
}
function consoleLine(l) {
  const heb = /[\u0590-\u05FF]/.test(l.text);
  const body = l.kind === 'tool' ? `<span class="tool">→ ${esc(l.text)}</span>` : l.kind === 'ok' ? `<span class="ok">← ${heb ? `<span class="he">${esc(l.text)}</span>` : esc(l.text)}</span>` : l.kind === 'bad' ? `<span class="bad">✕ ${esc(l.text)}</span>` : `<span class="he">${esc(l.text)}</span>`;
  return `<div><span class="t">${fmt(l.t)}</span> ${body}</div>`;
}
function consoleHtml() { const L = S.logs[AGV.sel]; return L.slice(-80).map(consoleLine).join('') + '<div class="cur"></div>'; }
VIEWS.agents = {
  head: p => ({ title: 'סוכנים', crumb: 'מערכת' }),
  render(p) {
    if (p && AG_[p]) AGV.sel = p;
    return `<div class="pagehead"><div><h2>סוכנים</h2><p>שבעה סוכנים, לכל אחד תפקיד, כלים מוגדרים והרשאות קריאה בלבד. כל קריאה לכלי נרשמת, ואפשר לראות אותה כאן בזמן אמת.</p></div></div>
      <div class="ag-grid" id="ag-grid">${AGENTS.map(agCard).join('')}</div>
      <div class="ag-bottom"><section class="card"><div class="ch"><h2>קונסולה · <span id="con-name">${esc(AG_[AGV.sel].name)}</span></h2><span class="sub">קריאות לכלים ותשובות, חי</span></div><div class="cb"><div class="console" id="console" aria-live="off">${consoleHtml()}</div></div></section>
      <section class="card"><div class="ch"><h2>גבולות</h2><span class="sub">מה הסוכנים לא יכולים לעשות</span></div><ul class="mini-list guard">
        <li><span class="st ok"><i></i></span><div class="grow"><b>אין כתיבה למערכות מקור</b><span>כל החיבורים בקריאה בלבד. אין מפתח כתיבה בשום מקום.</span></div></li>
        <li><span class="st ok"><i></i></span><div class="grow"><b>פעולות רק דרך executor</b><span>runbook מוגדר מראש, dry-run, אישור ו-audit.</span></div></li>
        <li><span class="st ok"><i></i></span><div class="grow"><b>שדות רגישים מסוננים</b><span>14 שדות חסומים ב-Elastic (FLS): ת״ז, מספר חשבון מלא, כתובות.</span></div></li>
        <li><span class="st ok"><i></i></span><div class="grow"><b>תקציב שאילתות</b><span>לכל סוכן ולכל מקור, עם עצירה אוטומטית.</span></div></li>
        <li><span class="st ok"><i></i></span><div class="grow"><b>הכל נרשם</b><span>כל קריאה לכלי וכל תשובה נשמרות 400 יום.</span></div></li></ul></section></div>`;
  },
  mount(el) {
    const sel = id => { AGV.sel = id; $$('.agc', el).forEach(c => c.classList.toggle('sel', c.dataset.a === id)); $('#con-name', el).textContent = AG_[id].name; const c = $('#console', el); c.innerHTML = consoleHtml(); c.scrollTop = c.scrollHeight; };
    $('#ag-grid', el).addEventListener('click', e => { const c = e.target.closest('.agc'); if (c) sel(c.dataset.a); });
    $('#ag-grid', el).addEventListener('keydown', e => { const c = e.target.closest('.agc'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel(c.dataset.a); } });
    const c = $('#console', el); c.scrollTop = c.scrollHeight;
  },
  on(ev, d) {
    if (ev === 'agent') { const c = $(`.agc[data-a="${d}"]`); if (c) { $('.nowt', c).textContent = S.now[d]; c.classList.toggle('busy', AGS_[d].busy); } }
    if (ev === 'alog' && d.agent === AGV.sel) {
      const c = $('#console'); if (!c) return; const L = S.logs[d.agent], near = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
      c.lastChild.remove(); c.insertAdjacentHTML('beforeend', consoleLine(L[L.length - 1]) + '<div class="cur"></div>');
      while (c.children.length > 120) c.firstChild.remove();
      if (near) c.scrollTop = c.scrollHeight;
    }
  }
};

/* ---------- coverage ---------- */
const GAPK = { observed: ['נצפה, לא רשום', 'gap'], unknown: ['לא מזוהה', 'crit'], stale: ['רשום, לא נצפה', ''], partial: ['רשומה חלקית', 'warn'] };
const KEYM = [['ערוצים', 'pnnnf'], ['Imperva · F5', 'npnnf'], ['API Connect', 'pffnf'], ['OpenShift', 'ffnpf'], ['IIS', 'nnnnf'], ['IBM MQ', 'nnnff'], ['WebSphere · CICS', 'nnnpf'], ['DB2 · SQL', 'npnnf']];
VIEWS.coverage = {
  head: () => ({ title: 'פערים וכיסוי', crumb: 'הבנה' }),
  render: () => {
    const strong = LINKS.filter(l => l.cmdb !== 'only' && l.conf >= 80).length, all = LINKS.filter(l => l.cmdb !== 'only').length;
    return `<div class="pagehead"><div><h2>פערים וכיסוי</h2><p>איפה המפה לא שלמה: מה נצפה ולא רשום, מה רשום ולא נצפה, ואיפה אין מפתח שמחבר בקשה בין שתי מערכות.</p></div></div>
    <div class="kpis k4"><div class="kpi"><span>קשרים בביטחון 80% ומעלה</span><b>${strong}/${all}</b><small>השאר מוסקים</small></div><div class="kpi"><span>פערי CMDB פתוחים</span><b>${GAPS.length}</b><small>3 מהם בלי בעלים</small></div>
      <div class="kpi"><span>מקטעים בלי מפתח</span><b>${HOPS.filter(h => h.pct < 40).length}</b><small>מתוך ${HOPS.length} מקטעים</small></div><div class="kpi"><span>כיסוי ממוצע</span><b>${Math.round(avg(HOPS.map(h => h.pct)))}%</b><small>בקשות שאפשר לעקוב אחריהן</small></div></div>
    <section class="card cov-top" id="gaps"><div class="ch"><h2>פערים מול CMDB</h2><span class="sub">כל שורה עם ראיה ובעלים</span></div><div class="tw"><table class="t stack"><thead><tr><th>סוג</th><th>מה</th><th>ראיה</th><th>נצפה</th><th>בעלים</th><th></th></tr></thead><tbody>
      ${GAPS.map((g, i) => `<tr><td data-l="סוג"><span class="chip ${GAPK[g.kind][1]}">${GAPK[g.kind][0]}</span></td><td data-l="מה">${g.from ? `<a class="lnk" href="#entity-${g.from}">${esc(g.what)}</a>` : esc(g.what)}</td><td data-l="ראיה" class="small">${esc(g.ev)}</td><td data-l="נצפה" class="small">${esc(g.seen)}</td><td data-l="בעלים" class="small">${esc(g.owner)}</td><td class="r"><button class="btn sm" data-task="${i}">פתיחת משימה</button></td></tr>`).join('')}
    </tbody></table></div></section>
    <div class="cov-layout">
      <section class="card"><div class="ch"><h2>כיסוי correlation לפי מקטע</h2><span class="sub">כמה בקשות אפשר לעקוב אחריהן מקצה לקצה</span></div><div style="padding:6px 0">${HOPS.map(h => `<div class="hop"><div>${esc(h.hop)}<small>${esc(h.key)}</small></div><div class="bar"><i style="width:${h.pct}%;background:${h.pct < 40 ? 'var(--ser)' : 'var(--acc)'}"></i></div><b>${h.pct}%</b></div>`).join('')}</div></section>
      <div class="grid">
        <section class="card"><div class="ch"><h2>מפתחות לפי שכבה</h2></div><div class="cb"><div class="matrix"><div class="mh"></div>${['trace', 'correlation id', 'global tx', 'MQMD', 'IP וזמן'].map(c => `<div class="mh">${c}</div>`).join('')}
          ${KEYM.map(([n, v]) => `<div>${esc(n)}</div>${[...v].map(c => `<div class="mc"><i class="${c === 'f' ? '' : c}" aria-label="${c === 'f' ? 'מלא' : c === 'p' ? 'חלקי' : 'אין'}"></i></div>`).join('')}`).join('')}</div>
          <div class="lgd" style="margin-top:12px"><span><i style="background:var(--acc)"></i>מלא</span><span><i style="border:2px solid var(--acc)"></i>חלקי</span><span><i style="background:var(--line);width:6px;height:6px"></i>אין</span></div></div></section>
        <section class="card"><div class="ch"><h2>המלצת הקרטוגרף</h2></div><div class="cb" style="display:flex;gap:12px;align-items:flex-start"><span class="av">ק</span><div><p style="margin:0 0 10px">שליחת header של correlation מ-IIS-WEB01 ומ-IIS-BR02, שתי שורות ב-web.config, תהפוך שני קשרים מוסקים לקשרים עם מפתח, ותעלה את הכיסוי של המקטע IIS אל SQL מ-22% לכ-80%.</p><button class="btn pri sm" id="cov-task">פתיחת משימה לצוות הערוצים</button></div></div></section>
      </div>
    </div>`;
  },
  mount(el) {
    $$('[data-task]', el).forEach(b => b.addEventListener('click', () => { const g = GAPS[+b.dataset.task]; b.disabled = true; b.textContent = 'נפתחה משימה'; toast('good', 'נפתחה משימה', `${g.what} · ${g.owner}`, ''); }));
    $('#cov-task', el).onclick = e => { e.currentTarget.disabled = true; toast('good', 'נפתחה משימה לצוות הערוצים', 'כולל קטע ה-web.config והקשרים שייסגרו', ''); };
  }
};

/* ---------- sources ---------- */
const SRC_AB = { elastic: 'EL', instana: 'IN', cmdb: 'SN', gitlab: 'GL', ado: 'AZ', tfs: 'TF', clearcase: 'CC', endevor: 'EN', apicm: 'AC', mq: 'MQ' };
VIEWS.sources = {
  head: () => ({ title: 'מקורות נתונים', crumb: 'מערכת' }),
  render: () => `<div class="pagehead"><div><h2>מקורות נתונים</h2><p>${SOURCES.length} מקורות, כולם בקריאה בלבד. לכל חיבור הרשאה משלו ותקציב שאילתות, וכל שאילתה נרשמת. מה שממתין להרשאה מסומן.</p></div></div>
    <div class="src-grid" id="src-grid">${SOURCES.map(s => `<article class="card src"><div class="hd"><span class="lg">${SRC_AB[s.id]}</span><div><b>${esc(s.name)}</b><span>${esc(s.what)}</span></div><span class="st ${s.st}"><i></i>${{ ok: 'מחובר', warn: 'חלקי', pending: 'ממתין' }[s.st]}</span></div>
      <div class="mode">${LOCK}${esc(s.mode)}</div>
      <dl>${s.stats.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="bar" title="תקציב שאילתות"><i style="width:${s.budget}%"></i></div>
      <div class="foot"><span>תקציב היום: ${s.budget}%</span><span>עדכון ${esc(s.last)}</span></div></article>`).join('')}</div>`
};

/* ---------- boot ---------- */
(function seed() {
  const F = [
    ['07:52:10', 'chief', 'סיכום הלילה: טעינת ODS הסתיימה ב-02:00, אין תקלות פתוחות', ''],
    ['07:54:40', 'hist', 'שייך את CHG0081234 לשינוי ה-iRule ב-F5 (06:10)', ''],
    ['07:57:02', 'audit', 'עדכן פער: IIS-WEB01 פונה ל-IIS-BR02 ולא רשום ב-CMDB', 'gap'],
    ['07:58:30', 'hist', 'שייך את release #312 ב-Azure DevOps ל-payments (07:48)', 'acc'],
    ['08:01:15', 'carto', `אימת את הקשר API Connect${ARR}account-details: 4 ראיות, ביטחון 99%`, ''],
    ['08:03:20', 'watch', 'payments אחרי פריסה: baseline תקין, p95 160ms', ''],
    ['08:04:48', 'carto', `אימת את הקשר IBM MQ${ARR}acct-sync: 2 ראיות, ביטחון 86%`, '']
  ];
  F.forEach(([t, a, x, k]) => S.feed.unshift({ t: T(t), agent: a, text: x, kind: k, link: '' }));
  const LG = {
    carto: [['tool', 'elastic.esql("FROM metrics-apm.service_destination* | STATS calls = SUM(span.destination.service.response_time.count) BY service.name, span.destination.service.resource")'], ['ok', '41 pairs · 1,284 calls/min matched'], ['he', 'אימת 41 זוגות שירותים מ-APM']],
    watch: [['tool', 'baseline.check(entity="payments", window="15m", metric="error_rate,p95")'], ['ok', 'ok · p95=160ms err=0.3%']],
    inv: [['tool', 'incident.list(status="open")'], ['ok', '0 open']],
    hist: [['tool', 'ado.release(project="Payments", id=312)'], ['ok', 'payments 1.9.1 · approved a.sharabi'], ['he', 'שייך release #312 ל-payments']],
    audit: [['tool', 'cmdb.diff(entity="iisweb")'], ['ok', '1 unregistered relation'], ['he', 'פער CMDB: IIS-WEB01 אל IIS-BR02']],
    oper: [['tool', 'metrics.read("ibmmq.queue.depth", queue="*.DLQ")'], ['ok', 'depth=0']],
    chief: [['tool', 'notify.teams(channel="ops-morning", summary=true)'], ['ok', 'sent']]
  };
  Object.entries(LG).forEach(([a, L]) => L.forEach(([k, x], i) => S.logs[a].push({ t: T('08:04:00') + i * 7, kind: k, text: x })));
})();

function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme(store.get('bhq-theme'));
$('#btn-theme').addEventListener('click', () => {
  const cs = getComputedStyle(document.documentElement).colorScheme.trim();
  const cur = document.documentElement.dataset.theme || (cs === 'dark' || cs === 'light' ? cs : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const nx = cur === 'dark' ? 'light' : 'dark'; applyTheme(nx); store.set('bhq-theme', nx);
});
controlMap();
renderView(); shellBadges(); shellClock(); shellScn(); shellSpeed();
requestAnimationFrame(loop);
