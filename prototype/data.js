/* Better HQ ארגוני: אב-טיפוס. כל השמות, המספרים, קטעי הקוד והאנשים כאן הם נתוני דמה. */

const LANES = [
  { y: 64, name: 'ערוצים', sub: 'WEB · APP · BR' },
  { y: 180, name: 'כניסה', sub: 'WAF · LB' },
  { y: 296, name: 'אינטגרציה', sub: 'APIC · WAS' },
  { y: 412, name: 'פנימי', sub: 'OCP · IIS' },
  { y: 528, name: 'ליבה ותורים', sub: 'MQ · CICS · CORE' },
  { y: 644, name: 'נתונים', sub: 'DB2 · SQL' }
];
const col = c => 75 + (c - 1) * 150;

const TEAMS = {
  digital: 'ערוצים דיגיטליים', sec: 'אבטחת מידע', net: 'תקשורת', chan: 'פיתוח ערוצים', integ: 'אינטגרציה', mf: 'מיינפריים',
  cust: 'צוות לקוח', acct: 'צוות חשבונות', pay: 'צוות תשלומים', branch: 'מערך סניפים', mq: 'צוות MQ', core: 'מערכות ליבה', dba: 'DBA', unknown: 'לא ידוע'
};

const N = (id, lane, x, name, sub, d) => Object.assign({ id, lane, x, y: LANES[lane].y, name, sub }, d);
const ENT = [
  N('web', 0, col(4), 'אתר הבנק', 'WEB · אונליין', { kind: 'ערוץ', platform: 'Web', team: 'digital', crit: 'קריטי', cmdb: ['registered', 'CI-10021'], cov: 1, rpm: 5200, p95: 380, err: .3, ver: '4.18.2', logs: ['logs-imperva.cloudwaf-*', 'Instana EUM (website)'], keys: [['session id', 1], ['traceparent', 0]], repos: ['GitLab · digital/online-web'], notes: [['carto', 'כל התעבורה לאתר עוברת דרך Imperva. לא נמצאו עקיפות.']] }),
  N('mobile', 0, col(5), 'אפליקציה', 'APP · iOS/Android', { kind: 'ערוץ', platform: 'Mobile', team: 'digital', crit: 'קריטי', cmdb: ['registered', 'CI-10022'], cov: 1, rpm: 7400, p95: 410, err: .2, ver: '7.2.0', logs: ['logs-imperva.cloudwaf-*', 'Instana EUM (mobile)'], keys: [['device id', 1], ['traceparent', 0]], repos: ['GitLab · digital/mobile-app'], notes: [['watch', 'זמן תגובה חציוני 410ms, בתוך הטווח הרגיל לשעה הזו.']] }),
  N('branch', 0, 1050, 'עמדות סניף', 'BR · כ-1,900 עמדות', { kind: 'ערוץ', platform: 'Windows', team: 'branch', crit: 'גבוה', cmdb: ['registered', 'CI-GRP-0300'], cov: 1, rpm: 6000, p95: 0, err: .1, ver: '—', logs: ['logs-windows.forwarded-*'], keys: [['user id', 1], ['correlation id', 0]], repos: [], notes: [['carto', 'העמדות פונות גם ל-IIS-BR02 וגם ישירות לסניפית פלוס.']] }),
  N('imperva', 1, col(4), 'Imperva', 'WAF · Cloud', { kind: 'כניסה', platform: 'SaaS', team: 'sec', crit: 'קריטי', cmdb: ['registered', 'CI-SEC-0042'], cov: 1, rpm: 12600, p95: 18, err: .05, ver: 'ספק', logs: ['logs-imperva.cloudwaf-*'], keys: [['incap request id', 1], ['X-Forwarded-For', 1]], repos: ['קונפיג אצל הספק'], notes: [['inv', 'כמות החסימות לשעה זהה לממוצע של 4 השבועות האחרונים.']] }),
  N('f5', 1, col(5), 'F5 LTM', 'LB · איזון עומסים', { kind: 'כניסה', platform: 'Appliance', team: 'net', crit: 'קריטי', cmdb: ['registered', 'CI-NET-0110'], cov: 1, rpm: 12600, p95: 4, err: .02, ver: '17.1', logs: ['logs-f5_bigip.log-*'], keys: [['X-Forwarded-For', 1], ['X-Request-ID', 0]], repos: ['iRules · Git (תקשורת)'], notes: [['carto', 'SNAT מסתיר את כתובת הלקוח. X-Forwarded-For משמש לחיבור.']] }),
  N('rawapi', 2, col(2), 'APIs ישירים', 'API · לא עטוף', { kind: 'אינטגרציה', platform: 'NGINX', team: 'chan', crit: 'בינוני', cmdb: ['partial', 'CI-API-077', 'אין בעלים רשום'], cov: 2, rpm: 1300, p95: 95, err: .4, ver: '—', logs: ['logs-nginx.access-*', 'traces-apm-*'], keys: [['trace.id (APM)', 1], ['correlation id', 0]], repos: ['GitLab · channels/direct-api'], notes: [['audit', 'רשום ב-CMDB כמי שפונה ל-WebSphere, אבל פנייה כזו לא נצפתה 30 יום.']] }),
  N('apic', 2, col(4), 'API Connect', 'APIC · DataPower v10', { kind: 'אינטגרציה', platform: 'IBM APIC', team: 'integ', crit: 'קריטי', cmdb: ['registered', 'CI-INT-0001'], cov: 3, rpm: 9800, p95: 42, err: .1, ver: 'retail-accounts 2.3.0', logs: ['apic-analytics-*', 'logs-datapower.gw-*'], keys: [['global_transaction_id', 1], ['traceparent', 0]], repos: ['GitLab · integration/apic-products'], notes: [['carto', 'צומת מרכזי: 4 קשרים יוצאים ו-2 נכנסים במפה הזו, 61 בארגון כולו.']] }),
  N('was', 2, col(6), 'WebSphere', 'WAS · גישה למיינפריים', { kind: 'אינטגרציה', platform: 'WAS 9', team: 'mf', crit: 'גבוה', cmdb: ['registered', 'CI-MF-0210'], cov: 1, rpm: 600, p95: 140, err: .3, ver: '9.0.5', logs: ['logs-websphere.systemout-*'], keys: [['correlation id', 0]], repos: ['ClearCase · VOB /mf_bridge'], notes: [['carto', 'הקשר ל-CICS מוסק מקונפיגורציית CICS TG ומכתובות IP. אין trace.']] }),
  N('profile', 3, col(1), 'customer-profile', 'OCP · prd-a', { kind: 'שירות', platform: 'OpenShift', team: 'cust', crit: 'גבוה', cmdb: ['registered', 'CI-OCP-1402'], cov: 3, rpm: 3300, p95: 88, err: .2, ver: '2.4.0', logs: ['traces-apm-*', 'logs-kubernetes.container_logs-*'], keys: [['x-correlation-id', 1], ['trace.id', 1]], repos: ['GitLab · core-svc/customer-profile'], notes: [] }),
  N('account', 3, col(2), 'account-details', 'OCP · prd-a', { kind: 'שירות', platform: 'OpenShift', team: 'acct', crit: 'קריטי', cmdb: ['registered', 'CI-OCP-1407'], cov: 3, rpm: 4100, p95: 120, err: .2, ver: '3.8.1', logs: ['traces-apm-*', 'logs-kubernetes.container_logs-*'], keys: [['x-correlation-id', 1], ['trace.id', 1]], repos: ['GitLab · core-svc/account-details'], notes: [['watch', 'p95 בשגרה: 120ms.']] }),
  N('payments', 3, col(3), 'payments', 'OCP · prd-a', { kind: 'שירות', platform: 'OpenShift', team: 'pay', crit: 'קריטי', cmdb: ['registered', 'CI-OCP-1410'], cov: 2, rpm: 1200, p95: 160, err: .3, ver: '1.9.1', logs: ['traces-apm-*', 'logs-kubernetes.container_logs-*'], keys: [['x-correlation-id', 1], ['trace.id', 0]], repos: ['Azure DevOps · Payments/payments-svc'], notes: [] }),
  N('acctsync', 3, col(4), 'acct-sync', 'OCP · צרכן MQ', { kind: 'שירות', platform: 'OpenShift', team: 'acct', crit: 'גבוה', cmdb: ['registered', 'CI-OCP-1419'], cov: 2, rpm: 900, p95: 60, err: .1, ver: '1.12.0', logs: ['logs-kubernetes.container_logs-*'], keys: [['MQMD CorrelId', 1], ['x-correlation-id', 0]], repos: ['GitLab · core-svc/acct-sync'], notes: [] }),
  N('iisweb', 3, col(5), 'IIS-WEB01', 'IIS · מידע לאתר', { kind: 'שירות', platform: 'IIS 10', team: 'digital', crit: 'בינוני', cmdb: ['registered', 'CI-WIN-2201'], cov: 1, rpm: 1500, p95: 70, err: .4, ver: '—', logs: ['logs-iis.access-*', 'logs-iis.error-*'], keys: [['c-ip', 1], ['correlation id', 0]], repos: ['TFS · $/WebInfo'], notes: [['audit', 'פונה ל-IIS-BR02 בפורט 443. הקשר לא רשום ב-CMDB.']] }),
  N('iisbr', 3, col(7), 'IIS-BR02', 'IIS · אפליקציות סניף', { kind: 'שירות', platform: 'IIS 10', team: 'branch', crit: 'גבוה', cmdb: ['registered', 'CI-WIN-2240'], cov: 1, rpm: 2100, p95: 110, err: .3, ver: '—', logs: ['logs-iis.access-*'], keys: [['c-ip', 1], ['correlation id', 0]], repos: ['Azure DevOps · Branch/BranchApps'], notes: [] }),
  N('mq', 4, col(4), 'IBM MQ', 'MQ · QM_PRD1', { kind: 'תורים', platform: 'IBM MQ 9.3', team: 'mq', crit: 'קריטי', cmdb: ['registered', 'CI-MQ-0003'], cov: 2, rpm: 3400, p95: 3, err: 0, ver: '9.3', logs: ['logs-ibmmq.errorlog-*', 'metrics-ibmmq.*'], keys: [['MQMD MsgId / CorrelId', 1]], repos: ['הגדרות MQSC · Git (תשתיות)'], notes: [['carto', 'לפי handles פתוחים, 3 אפליקציות כותבות ל-ACC.UPDATE.REQ.']] }),
  N('cics', 4, col(6), 'CICS', 'CICS · CICSPRD1', { kind: 'ליבה', platform: 'z/OS', team: 'mf', crit: 'קריטי', cmdb: ['registered', 'CI-MF-0001'], cov: 1, rpm: 7400, p95: 12, err: .05, ver: 'TS 6.1', logs: ['SMF 110 (לבדוק אם נשלח ל-Elastic)', 'logs-cics.msgusr-*'], keys: [['task number', 1], ['correlation id', 0]], repos: ['Endevor · ACCT*'], notes: [['carto', 'אין trace. הקשרים ל-CICS מוסקים מזמן, משם תוכנית ומכתובת.']] }),
  N('snifit', 4, col(8), 'סניפית פלוס', 'CORE · מערכת ליבה', { kind: 'ליבה', platform: 'Windows + MF', team: 'core', crit: 'קריטי', cmdb: ['registered', 'CI-CORE-0001'], cov: 1, rpm: 3900, p95: 90, err: .2, ver: 'SNF 7.4.2', logs: ['logs-snifit.app-*'], keys: [['session id', 1], ['correlation id', 0]], repos: ['ClearCase · VOB /snifit_plus'], notes: [] }),
  N('db2ods', 5, col(2), 'DB2 · ODS', 'DB · LUW', { kind: 'נתונים', platform: 'DB2 LUW 11.5', team: 'dba', crit: 'גבוה', cmdb: ['registered', 'CI-DB-0410'], cov: 2, rpm: 7400, p95: 6, err: 0, ver: '11.5', logs: ['logs-db2.diag-*'], keys: [['CLIENT_APPLNAME', 1]], repos: [], notes: [['carto', 'זוהו 2 אפליקציות מחוברות לפי client info.']] }),
  N('db2zos', 5, col(6), 'DB2 z/OS', 'DB · DSNP', { kind: 'נתונים', platform: 'DB2 13 z/OS', team: 'mf', crit: 'קריטי', cmdb: ['registered', 'CI-DB-0001'], cov: 1, rpm: 5200, p95: 2, err: 0, ver: '13', logs: ['SMF 101 (לבדוק)'], keys: [['correlation id (accounting)', 1]], repos: [], notes: [] }),
  N('sqlbr', 5, col(7), 'SQL-BR', 'SQL · Server 2019', { kind: 'נתונים', platform: 'SQL Server 2019', team: 'dba', crit: 'גבוה', cmdb: ['registered', 'CI-DB-0520'], cov: 1, rpm: 2500, p95: 9, err: 0, ver: '2019 CU22', logs: ['logs-microsoft_sqlserver.log-*'], keys: [['program_name', 1]], repos: [], notes: [['audit', 'חיבור קבוע מ-10.42.7.19, כתובת שלא מופיעה ב-CMDB.']] }),
  N('ghost', 5, col(8), '10.42.7.19', '? · לא מזוהה', { kind: 'לא מזוהה', platform: '?', team: 'unknown', crit: '?', cmdb: ['none', '—'], cov: 0, rpm: 12, p95: 0, err: 0, ver: '?', logs: ['נצפה רק בצד SQL-BR'], keys: [], repos: [], notes: [['audit', 'חיבורי TDS רק בין 02:00 ל-03:00. כנראה job לילי. נשלחה שאלה לצוות DBA.']], ghost: true })
];
const E_ = Object.fromEntries(ENT.map(e => [e.id, e]));

const EVID = {
  apm: ['Elastic APM', .9], corr: ['Correlation ID', .85], apic: ['API Connect analytics', .9], inst: ['Instana', .85],
  waf: ['לוגי Imperva/F5', .7], ip: ['כתובות IP בלוגים', .6], mq: ['MQ handles / לוגי אפליקציה', .8], db: ['חיבורי DB פעילים', .8],
  code: ['סריקת קוד וקונפיג', .4], cmdb: ['CMDB', .3]
};
const L = (a, b, proto, ev, rpm, x) => Object.assign({ a, b, proto, ev, rpm, cmdb: true }, x);
const LINKS = [
  L('web', 'imperva', 'HTTPS', ['waf', 'cmdb'], 5200),
  L('mobile', 'imperva', 'HTTPS', ['waf', 'cmdb'], 7400),
  L('imperva', 'f5', 'HTTPS', ['waf', 'ip', 'cmdb'], 12600),
  L('f5', 'apic', 'HTTPS', ['waf', 'apic', 'cmdb'], 9800),
  L('f5', 'rawapi', 'HTTPS', ['ip', 'cmdb'], 1300),
  L('f5', 'iisweb', 'HTTPS', ['ip', 'cmdb'], 1500),
  L('branch', 'iisbr', 'HTTP פנימי', ['ip', 'cmdb'], 2100),
  L('branch', 'snifit', 'TCP · לקוח סניפית', ['ip', 'cmdb'], 3900),
  L('apic', 'account', 'REST', ['apic', 'corr', 'apm', 'cmdb'], 4100, { det: 'accounts-v2 · /accounts/{id}' }),
  L('apic', 'payments', 'REST', ['apic', 'corr', 'cmdb'], 1200, { det: 'payments-api' }),
  L('apic', 'profile', 'REST', ['apic', 'corr', 'apm', 'cmdb'], 2600, { det: 'customer-api' }),
  L('apic', 'was', 'REST', ['apic', 'cmdb'], 600, { det: 'mf-legacy-api' }),
  L('rawapi', 'profile', 'REST', ['apm', 'corr', 'cmdb'], 700),
  L('rawapi', 'iisweb', 'REST', ['ip', 'cmdb'], 500),
  L('was', 'cics', 'CICS TG (ECI)', ['ip', 'code', 'cmdb'], 600, { det: 'תוכניות ACCTINQ, CUSTINQ' }),
  L('account', 'db2ods', 'JDBC', ['apm', 'db', 'cmdb'], 4300),
  L('account', 'mq', 'MQ PUT', ['mq', 'apm', 'cmdb'], 900, { det: 'ACC.UPDATE.REQ' }),
  L('mq', 'acctsync', 'MQ GET', ['mq', 'cmdb'], 900, { det: 'ACC.UPDATE.REQ' }),
  L('acctsync', 'cics', 'CICS TG', ['code', 'ip', 'cmdb'], 900, { det: 'תוכנית ACCTUPD' }),
  L('payments', 'mq', 'MQ PUT', ['mq', 'cmdb'], 400, { det: 'PAY.REQ' }),
  L('mq', 'cics', 'MQ / CICS bridge', ['mq', 'cmdb'], 1300, { det: 'ערוץ QM_PRD1 אל QMZ1' }),
  L('profile', 'db2ods', 'JDBC', ['apm', 'db', 'cmdb'], 3100),
  L('iisbr', 'apic', 'REST', ['apic', 'ip', 'cmdb'], 1700, { det: 'accounts-v2, customer-api' }),
  L('iisbr', 'sqlbr', 'TDS 1433', ['db', 'cmdb'], 2500),
  L('iisweb', 'iisbr', 'REST 443', ['ip', 'code'], 140, { cmdb: false }),
  L('snifit', 'cics', 'CICS', ['ip', 'cmdb'], 3600),
  L('snifit', 'mq', 'MQ', ['mq', 'cmdb'], 800, { det: 'SNF.REQ' }),
  L('cics', 'db2zos', 'DB2 attach', ['db', 'cmdb'], 5200),
  L('ghost', 'sqlbr', 'TDS 1433', ['db', 'ip'], 12, { cmdb: false, det: 'רק בין 02:00 ל-03:00' }),
  L('rawapi', 'was', 'לא ידוע', ['cmdb'], 0, { cmdb: 'only' })
];
LINKS.forEach((l, i) => {
  l.id = 'l' + i;
  l.conf = Math.min(99, Math.round((1 - l.ev.reduce((p, k) => p * (1 - EVID[k][1]), 1)) * 100));
  l.key = l.ev.some(k => k === 'apm' || k === 'corr' || k === 'apic');
});

const AGENTS = [
  { id: 'chief', ini: 'מ', name: 'מנהל-על', role: 'מתאם בין הסוכנים ומדבר עם בני אדם', tools: ['ask.answer', 'incident.open', 'notify.teams'], today: 41, metric: ['שאלות שנענו', '41'] },
  { id: 'carto', ini: 'ק', name: 'קרטוגרף', role: 'בונה ומאמת את מפת התלויות מראיות', tools: ['elastic.esql', 'elastic.field_caps', 'instana.topology', 'vcenter.inventory', 'cmdb.read'], today: 1284, metric: ['קשרים שאומתו היום', '1,284'] },
  { id: 'watch', ini: 'צ', name: 'צופה', role: 'baselines, חריגות וחתימות שגיאה חדשות', tools: ['elastic.esql', 'instana.events', 'vcenter.perf', 'baseline.check'], today: 9620, metric: ['בדיקות baseline', '9,620'] },
  { id: 'inv', ini: 'ח', name: 'חוקר', role: 'ציר זמן ואיתור שורש לתקלה', tools: ['graph.blast_radius', 'elastic.esql', 'change.search', 'signature.compare'], today: 3, metric: ['תקלות שנחקרו החודש', '6'] },
  { id: 'hist', ini: 'ה', name: 'היסטוריון', role: 'שינויים, פריסות וקוד: מה השתנה ומי שינה', tools: ['gitlab.mr', 'ado.release', 'tfs.changeset', 'cleartool.lshistory', 'endevor.package'], today: 57, metric: ['שינויים ששויכו היום', '57'] },
  { id: 'audit', ini: 'ר', name: 'רשם', role: 'השוואה מול CMDB ותיעוד פערים', tools: ['cmdb.read', 'cmdb.diff', 'gap.report'], today: 12, metric: ['פערים חדשים השבוע', '12'] },
  { id: 'oper', ini: 'א', name: 'אופרטור', role: 'מציע ומריץ runbooks, רק באישור', tools: ['runbook.dry_run', 'runbook.request_approval', 'executor.run'], today: 2, metric: ['פעולות החודש', '19'] }
];
const AG_ = Object.fromEntries(AGENTS.map(a => [a.id, a]));

const RUNBOOKS = [
  { id: 'apic.api.rollback', name: 'החזרת גרסת API ב-API Connect', desc: 'Supersede של מוצר לגרסה הקודמת, עם גיבוי ובדיקה סינתטית.', risk: 'med', mode: 'approval', ok: 6, need: 10, last: 'לפני 12 ימים', targets: ['apic'], steps: ['גיבוי הגדרות המוצר', 'Supersede לגרסה הקודמת', 'קריאות סינתטיות ל-3 נתיבים', 'אימות ירידת שגיאות'] },
  { id: 'mq.dlq.redrive', name: 'החזרת הודעות מה-DLQ לתור', desc: 'גיבוי ה-DLQ לקובץ, ואז העברה בקצב מבוקר חזרה לתור המקורי.', risk: 'med', mode: 'approval', ok: 9, need: 10, last: 'לפני יומיים', targets: ['mq'], steps: ['גיבוי ה-DLQ לקובץ', 'העברה בקצב 200 הודעות לשנייה', 'אימות שהתור מתרוקן', 'סגירה ותיעוד'] },
  { id: 'acctsync.retry.pause', name: 'השהיית retry של acct-sync', desc: 'עוצר ניסיונות חוזרים כדי לא להעמיס על ה-DLQ בזמן תקלה במעלה הזרם.', risk: 'low', mode: 'auto', ok: 14, need: 10, last: 'לפני יומיים', targets: ['acctsync'], steps: ['שינוי feature flag', 'אימות שהצרכן בהמתנה'] },
  { id: 'ocp.deployment.restart', name: 'Restart הדרגתי ל-deployment', desc: 'rollout restart עם maxUnavailable=1 ובדיקת readiness.', risk: 'low', mode: 'auto', ok: 23, need: 10, last: 'לפני 5 ימים', targets: ['profile', 'account', 'payments', 'acctsync'], steps: ['rollout restart', 'המתנה ל-readiness', 'אימות שגיאות'] },
  { id: 'ocp.scale', name: 'הגדלת replicas', desc: 'הגדלה זמנית עד פי 2, עם החזרה אוטומטית אחרי שעתיים.', risk: 'low', mode: 'approval', ok: 8, need: 10, last: 'לפני 9 ימים', targets: ['profile', 'account', 'payments'], steps: ['scale', 'אימות קיבולת', 'תזמון החזרה'] },
  { id: 'iis.apppool.recycle', name: 'Recycle ל-App Pool ב-IIS', desc: 'recycle מבוקר לשרת אחד בכל פעם.', risk: 'low', mode: 'approval', ok: 4, need: 10, last: 'לפני 3 שבועות', targets: ['iisweb', 'iisbr'], steps: ['הוצאה מ-pool', 'recycle', 'החזרה ובדיקה'] },
  { id: 'f5.pool.disable', name: 'הוצאת שרת מ-pool ב-F5', desc: 'דורש שני מאשרים. לעולם לא אוטומטי.', risk: 'high', mode: 'two', ok: 2, need: 0, last: 'לפני חודש', targets: ['f5'], steps: ['בדיקת קיבולת שאר החברים', 'disable', 'אימות'] },
  { id: 'apic.plan.ratelimit', name: 'הגבלת קצב לצרכן ב-API Connect', desc: 'מגביל client_id אחד לפי plan, בלי לגעת בשאר הצרכנים. חוזר אוטומטית אחרי 4 שעות.', risk: 'low', mode: 'approval', ok: 7, need: 10, last: 'לפני חודשיים', targets: ['apic'], steps: ['גיבוי ה-plan', 'החלת rate limit על ה-client_id', 'אימות שקצב הבקשות ירד', 'תזמון החזרה'] },
  { id: 'vm.migrate', name: 'העברת VM לשרת פיזי אחר (vMotion)', desc: 'מעביר VM בלי השבתה לשרת עם CPU פנוי באותו אשכול.', risk: 'med', mode: 'approval', ok: 5, need: 10, last: 'לפני 3 שבועות', targets: ['iisbr', 'was', 'apic'], steps: ['בדיקת קיבולת בשרת היעד', 'vMotion', 'אימות CPU Ready'] },
  { id: 'mq.queue.clear', name: 'ריקון תור (CLEAR QLOCAL)', desc: 'חסום: מאבד הודעות. משתמשים ב-redrive עם גיבוי.', risk: 'high', mode: 'blocked', ok: 0, need: 0, last: '—', targets: ['mq'], steps: [] }
];
const RB_ = Object.fromEntries(RUNBOOKS.map(r => [r.id, r]));

/* שינויים: day 0 = היום, 1 = אתמול, 3 = לפני 3 ימים */
const CHANGES = [
  { id: 'c1', day: 0, at: '07:48', scm: 'Azure DevOps', repo: 'Payments/payments-svc', title: 'release #312 · payments 1.9.1 לייצור', who: 't.biton', ok: 'a.sharabi', ent: 'payments', risk: 28, kind: 'פריסה', why: ['שינוי קטן (3 קבצים)', 'בשעות פעילות'] },
  { id: 'c2', day: 0, at: '07:30', scm: 'GitLab', repo: 'core-svc/customer-profile', title: 'feature flag new-kyc-banner הופעל', who: 'o.golan', ok: '—', ent: 'profile', risk: 12, kind: 'קונפיג', why: ['flag בלבד', 'אפשר לבטל מיד'] },
  { id: 'c3', day: 0, at: '06:55', scm: 'Endevor', repo: 'ACCTINQ · package P-44127', title: 'promote לייצור של תוכנית ACCTINQ', who: 'm.halabi', ok: 'y.dahan', ent: 'cics', risk: 35, kind: 'מיינפריים', why: ['תוכנית בנתיב קריטי', 'נבדקה ב-QA אתמול'] },
  { id: 'c4', day: 0, at: '06:10', scm: 'ServiceNow', repo: 'CHG0081234', title: 'עדכון iRule xff-normalize ב-F5', who: 'a.sharabi', ok: 'e.navon', ent: 'f5', risk: 22, kind: 'רשת', why: ['חלון תחזוקה', 'rollback מוכן'] },
  { id: 'c5', day: 0, at: '02:00', scm: 'Scheduler', repo: 'ods-nightly-load', title: 'טעינת לילה ל-ODS הסתיימה', who: 'batch', ok: '—', ent: 'db2ods', risk: 8, kind: 'batch', why: ['שגרה'] },
  { id: 'c6', day: 1, at: '22:10', scm: 'GitLab', repo: 'core-svc/account-details', title: 'replicas הוגדלו מ-4 ל-6', who: 'd.levi', ok: '—', ent: 'account', risk: 15, kind: 'תשתית', why: ['הגדלה בלבד'] },
  { id: 'c7', day: 1, at: '17:40', scm: 'GitLab', repo: 'digital/online-web', title: 'פריסת 4.18.2 · pipeline #9921', who: 's.mizrahi', ok: 'r.amar', ent: 'web', risk: 30, kind: 'פריסה', why: ['42 קבצים', 'עברה בדיקות E2E'] },
  { id: 'c8', day: 1, at: '15:20', scm: 'TFS', repo: '$/WebInfo', title: 'changeset 88412 · עדכון דפי מידע', who: 'k.peled', ok: '—', ent: 'iisweb', risk: 18, kind: 'פריסה', why: ['תוכן בלבד'] },
  { id: 'c9', day: 1, at: '11:05', scm: 'ClearCase', repo: 'VOB /snifit_plus', title: 'baseline SNF_7.4.2', who: 'b.ohana', ok: 'm.halabi', ent: 'snifit', risk: 40, kind: 'פריסה', why: ['מערכת ליבה', 'אין בדיקות אוטומטיות בכלי'] },
  { id: 'c10', day: 1, at: '09:30', scm: 'Git (תשתיות)', repo: 'mqsc/qm_prd1', title: 'MAXDEPTH של ACC.UPDATE.REQ הוגדל ל-50,000', who: 'i.zur', ok: '—', ent: 'mq', risk: 20, kind: 'קונפיג', why: ['שינוי פרמטר'] },
  { id: 'c11', day: 3, at: '14:00', scm: 'GitLab', repo: 'integration/apic-products', title: 'payments-api 1.9.0 פורסם לייצור', who: 'r.amar', ok: 'n.peretz', ent: 'apic', risk: 34, kind: 'פריסה', why: ['API חדש, בלי שינוי בקיימים'] }
];
const SCENARIO_CHANGE = { id: 'c0', day: 0, at: '08:12', scm: 'GitLab', repo: 'integration/apic-products', title: 'retail-accounts 2.3.1 פורסם לייצור · pipeline #7310', who: 'r.amar', ok: 'n.peretz', ent: 'apic', risk: 62, kind: 'פריסה', why: ['שינוי סכמה בפרמטר נתיב (accountId)', 'צומת עם 61 צרכנים', 'מאשר יחיד'], mr: '!482', commit: 'a3f9c2e',
  diff: ['  parameters:', '    - name: accountId', '      in: path', '-     schema: { type: string }', '+     schema: { type: integer }'] };

const PAST = [
  { id: 'INC-2274', title: 'עומק תור ACC.UPDATE.REQ', day: 'לפני יומיים', sev: 2, root: 'acctsync', rootTxt: 'acct-sync נפל על זיכרון אחרי הגדלת batch size', ttr: 232, human: 670, mttr: 24, comps: 3, actions: ['ocp.deployment.restart', 'mq.dlq.redrive'], failed: 0, chg: 'GitLab · core-svc/acct-sync · batch.size=500' },
  { id: 'INC-2260', title: 'תעודה שפגה ב-IIS-BR02', day: 'לפני 8 ימים', sev: 2, root: 'iisbr', rootTxt: 'תעודת TLS פגה. החידוש לא בוצע', ttr: 108, human: 390, mttr: 41, comps: 2, actions: [], failed: 2140, chg: 'אין שינוי. פג תוקף' },
  { id: 'INC-2248', title: 'נעילות ב-DB2 ODS', day: 'לפני 15 ימים', sev: 3, root: 'db2ods', rootTxt: 'טעינת הלילה התחילה באיחור וחפפה לשעות פעילות', ttr: 370, human: 1140, mttr: 52, comps: 4, actions: [], failed: 830, chg: 'Scheduler · ods-nightly-load הוזז ל-05:30' },
  { id: 'INC-2231', title: 'שרת מהבהב ב-pool של F5', day: 'לפני 22 ימים', sev: 3, root: 'f5', rootTxt: 'health monitor לא תאם את ה-iRule החדש', ttr: 265, human: 880, mttr: 35, comps: 2, actions: ['f5.pool.disable'], failed: 410, chg: 'ServiceNow · CHG0080119 · iRule' },
  { id: 'INC-2219', title: 'האטה ב-customer-profile', day: 'לפני 29 ימים', sev: 3, root: 'profile', rootTxt: 'לחץ GC אחרי גרסה 2.3.9', ttr: 302, human: 555, mttr: 28, comps: 2, actions: ['ocp.deployment.restart'], failed: 0, chg: 'GitLab · customer-profile 2.3.9' }
];

const GAPS = [
  { kind: 'observed', from: 'iisweb', to: 'iisbr', what: 'IIS-WEB01 פונה ל-IIS-BR02 (REST 443)', ev: 'כתובות IP + קוד', seen: 'לפני 41 ימים', owner: 'ערוצים דיגיטליים' },
  { kind: 'unknown', from: 'ghost', to: 'sqlbr', what: '10.42.7.19 מתחבר ל-SQL-BR כל לילה', ev: 'חיבורי DB פעילים', seen: 'לפני 19 ימים', owner: 'DBA' },
  { kind: 'stale', from: 'rawapi', to: 'was', what: 'APIs ישירים פונים ל-WebSphere לפי CMDB', ev: 'לא נצפה 30 יום', seen: '—', owner: 'פיתוח ערוצים' },
  { kind: 'partial', from: 'rawapi', to: null, what: 'APIs ישירים: אין בעלים רשום', ev: 'רשומה חלקית', seen: '—', owner: '—' },
  { kind: 'observed', from: null, to: null, what: 'payments פונה ל-redis-pay-01 (6379)', ev: 'APM + חיבורים', seen: 'לפני 6 ימים', owner: 'צוות תשלומים' },
  { kind: 'observed', from: null, to: null, what: 'branch-print-svc כותב ל-PRT.OUT ב-MQ', ev: 'MQ handles', seen: 'לפני 12 ימים', owner: 'מערך סניפים' },
  { kind: 'stale', from: null, to: null, what: 'IIS-WEB01 אמור לפנות ל-SQL-WEB (CMDB)', ev: 'לא נצפה 30 יום', seen: '—', owner: 'ערוצים דיגיטליים' },
  { kind: 'unknown', from: null, to: null, what: '10.40.3.88 קורא ל-customer-api ב-APIC', ev: 'API Connect analytics', seen: 'לפני 3 ימים', owner: '?' }
];

const HOPS = [
  { hop: 'Imperva אל F5', key: 'X-Forwarded-For', pct: 88 },
  { hop: 'F5 אל API Connect', key: 'global_transaction_id', pct: 96 },
  { hop: 'API Connect אל OpenShift', key: 'x-correlation-id', pct: 78 },
  { hop: 'OpenShift אל DB2 ODS', key: 'APM spans', pct: 92 },
  { hop: 'OpenShift אל MQ', key: 'MQMD CorrelId', pct: 64 },
  { hop: 'MQ אל CICS', key: 'MsgId', pct: 35 },
  { hop: 'IIS אל SQL', key: 'program_name', pct: 22 },
  { hop: 'עמדות אל סניפית', key: 'session id', pct: 15 },
  { hop: 'WebSphere אל CICS', key: 'none · IP + time', pct: 0 }
];

const SOURCES = [
  { id: 'elastic', name: 'Elastic', what: 'לוגים, APM, metrics', st: 'ok', mode: 'API key לקריאה בלבד', stats: [['אינדקסים נראים', '1,284'], ['data streams', '312'], ['שדות מסוננים (FLS)', '14']], budget: 34, last: 'לפני 4 שניות' },
  { id: 'instana', name: 'Instana', what: 'טופולוגיה, אירועים, התראות', st: 'ok', mode: 'API token לקריאה + webhook', stats: [['שירותים', '186'], ['אירועים היום', '412'], ['webhook', 'פעיל']], budget: 12, last: 'לפני 11 שניות' },
  { id: 'cmdb', name: 'ServiceNow CMDB', what: 'רכיבים וקשרים רשומים', st: 'ok', mode: 'קריאה בלבד', stats: [['CIs', '4,812'], ['קשרים', '9,330'], ['סנכרון', 'כל 6 שעות']], budget: 3, last: 'לפני 2 שעות' },
  { id: 'gitlab', name: 'GitLab', what: 'קוד, MRs, pipelines', st: 'ok', mode: 'token לקריאה', stats: [['פרויקטים', '1,120'], ['פריסות היום', '38']], budget: 8, last: 'לפני דקה' },
  { id: 'ado', name: 'Azure DevOps', what: 'repos ו-releases', st: 'ok', mode: 'PAT לקריאה', stats: [['repos', '214'], ['releases היום', '9']], budget: 5, last: 'לפני 3 דקות' },
  { id: 'tfs', name: 'TFS', what: 'changesets', st: 'ok', mode: 'חשבון שירות לקריאה', stats: [['collections', '6'], ['changesets היום', '17']], budget: 2, last: 'לפני 15 דקות' },
  { id: 'clearcase', name: 'ClearCase', what: 'היסטוריית VOBs', st: 'warn', mode: 'cleartool דרך שרת קפיצה, פעם בלילה', stats: [['VOBs', '23'], ['עיכוב', 'עד 24 שעות']], budget: 0, last: 'הלילה 03:10' },
  { id: 'endevor', name: 'Endevor', what: 'חבילות מיינפריים', st: 'pending', mode: 'ממתין להרשאה', stats: [['בקשה', 'REQ-55120']], budget: 0, last: '—' },
  { id: 'apicm', name: 'API Connect mgmt', what: 'מוצרים, גרסאות, צרכנים', st: 'ok', mode: 'קריאה בלבד', stats: [['catalogs', '3'], ['מוצרים', '148']], budget: 4, last: 'לפני 40 שניות' },
  { id: 'vcenter', name: 'VMware vCenter', what: 'VMs, שרתים פיזיים, CPU ו-CPU Ready', st: 'ok', mode: 'תפקיד Read-Only', stats: [['VMs', '612'], ['שרתי ESX', '22'], ['דגימה', 'כל 20 שניות']], budget: 6, last: 'לפני 20 שניות' },
  { id: 'mq', name: 'IBM MQ', what: 'handles, עומקי תורים', st: 'pending', mode: 'שלב 1b: ממתין להרשאה', stats: [['queue managers', '4']], budget: 0, last: '—' }
];

const ASK = [
  { q: 'מה השתנה הבוקר?', hl: ['payments', 'profile', 'cics', 'f5'], a: 'מאז 06:00 היו 4 שינויים בייצור: payments 1.9.1 (07:48), feature flag ב-customer-profile (07:30), חבילת Endevor ל-ACCTINQ (06:55) ו-iRule ב-F5 (06:10). אף אחד מהם לא מקושר כרגע לחריגה.', go: 'changes' },
  { q: 'מי מדבר עם SQL-BR?', hl: ['iisbr', 'ghost', 'sqlbr'], a: 'שני מקורות: IIS-BR02 (2,500 בקשות לדקה, רשום ב-CMDB) והכתובת 10.42.7.19, שמתחברת רק בין 02:00 ל-03:00 ולא רשומה. שאלה נשלחה לצוות DBA.', go: 'entity-sqlbr' },
  { q: 'איפה חסר לנו correlation?', hl: ['was', 'cics', 'iisweb', 'iisbr', 'snifit', 'sqlbr'], a: '6 רכיבים מחוברים רק לפי IP וזמן. הפער הגדול: WebSphere אל CICS, בלי מפתח בכלל. רישום header של correlation ב-IIS יסגור שני קשרים בבת אחת.', go: 'coverage' },
  { q: 'מה הסיכון בפריסה של payments היום?', hl: ['payments', 'mq'], a: 'סיכון נמוך (28): 3 קבצים, בלי שינוי חוזה, עם מאשר. payments כותב ל-PAY.REQ ב-MQ, וקצב ההודעות לא השתנה מאז הפריסה.', go: 'changes' }
];

/* תשתית: אשכולות VMware, שרתים פיזיים (ESX), ועל אילו VMs רץ כל רכיב מוכר. נתוני דמה. */
const CLUSTERS = [
  { id: 'dmz', name: 'אשכול DMZ', n: 4, pre: 'esx-d' },
  { id: 'a', name: 'אשכול A · אינטגרציה וסניפים', n: 6, pre: 'esx-a' },
  { id: 'b', name: 'אשכול B · OpenShift', n: 8, pre: 'esx-b' },
  { id: 'db', name: 'אשכול DB', n: 4, pre: 'esx-c' },
  { id: 'mf', name: 'מיינפריים · LPAR', n: 2, pre: 'LPAR-PRD', phys: true },
  { id: 'ext', name: 'פיזי וענן', n: 1, pre: 'ext', phys: true }
];
const RUN = {
  web: { vms: ['web-fe-01', 'web-fe-02', 'web-fe-03'], hosts: ['esx-d01', 'esx-d02'] },
  mobile: { vms: ['mob-bff-01', 'mob-bff-02', 'mob-bff-03'], hosts: ['esx-d02', 'esx-d03'] },
  branch: { phys: 'כ-1,900 עמדות פיזיות בסניפים', hosts: ['ext1'] },
  imperva: { phys: 'שירות ענן (SaaS)', hosts: ['ext1'] },
  f5: { phys: 'זוג appliances פיזיים', hosts: ['ext1'] },
  rawapi: { vms: ['nginx-api-01', 'nginx-api-02'], hosts: ['esx-d04'] },
  apic: { vms: ['apigw-p01', 'apigw-p02', 'apigw-p03', 'apigw-p04'], hosts: ['esx-a03', 'esx-a04'] },
  was: { vms: ['was-prd-01', 'was-prd-02'], hosts: ['esx-a04', 'esx-a05'] },
  profile: { vms: ['ocp-w-03', 'ocp-w-07'], hosts: ['esx-b02', 'esx-b05'], note: 'pods על workers של OpenShift' },
  account: { vms: ['ocp-w-01', 'ocp-w-04', 'ocp-w-08'], hosts: ['esx-b01', 'esx-b03', 'esx-b06'], note: 'pods על workers של OpenShift' },
  payments: { vms: ['ocp-w-02', 'ocp-w-06'], hosts: ['esx-b01', 'esx-b04'], note: 'pods על workers של OpenShift' },
  acctsync: { vms: ['ocp-w-05'], hosts: ['esx-b03'], note: 'pods על workers של OpenShift' },
  iisweb: { vms: ['iis-web-vm-01'], hosts: ['esx-d03'] },
  iisbr: { vms: ['brapp-vm-01', 'brapp-vm-02'], hosts: ['esx-a03'] },
  mq: { vms: ['mq-prd-01', 'mq-prd-02'], hosts: ['esx-a01', 'esx-a02'] },
  cics: { phys: 'LPAR-PRD1 (z/OS)', hosts: ['LPAR-PRD1'] },
  snifit: { vms: ['snf-app-01', 'snf-app-02'], hosts: ['esx-a06'] },
  db2ods: { vms: ['db2-ods-01'], hosts: ['esx-c01'] },
  db2zos: { phys: 'LPAR-PRD1 ו-PRD2 (z/OS)', hosts: ['LPAR-PRD1', 'LPAR-PRD2'] },
  sqlbr: { vms: ['sql-br-01'], hosts: ['esx-c02'] },
  ghost: { phys: 'לא ידוע: הכתובת לא מופיעה ב-vCenter', hosts: [] }
};

