# תוכנית עבודה: Better HQ ארגוני

המסמך מפרט איך לוקחים את Better HQ מרמת פרויקט לרמת ארגון: מתחברים ל-Elastic, Instana ו-CMDB בקריאה בלבד, בונים מפת תלויות מהנתונים עצמם, מחברים כל תקלה לציר זמן אחד, מוסיפים הקשר של שינויי קוד ופריסות, ורק בסוף מאפשרים פעולות, בהתחלה באישור איש פיקוח.

התרשימים נמצאים ב-[03-flow-diagrams.md](03-flow-diagrams.md). השאלות הפתוחות ב-[04-open-questions.md](04-open-questions.md).

> **הערה על גרסאות:** שמות שדות, אינדקסים ונתיבי API כתובים לפי מה שמוכר בגרסאות הנפוצות של Elastic 8.x/9.x, Instana ו-IBM API Connect v10. כל אחד מהם צריך אימות מול הגרסה שמותקנת בבנק. מקומות שבהם אני פחות בטוח מסומנים "לאמת".

---

## 0. עקרונות

1. **קריאה בלבד עד שלב 4.** אין שום כתיבה למערכות הבנק בשלבי הגילוי, הקורלציה והקשר השינויים.
2. **לא משנים את הארגון.** כל הקשרים נגזרים מהנתונים שכבר קיימים: לוגים, APM, Instana, CMDB, קוד. שינויי קונפיג קטנים שישפרו את התמונה (למשל רישום header של correlation ב-IIS) הם המלצות, לא תנאי להתחלה.
3. **אין קשר בלי ראיה.** כל קשר במפה נושא רשימת ראיות, משקל לכל ראיה, ציון ביטחון, ומתי נצפה לראשונה ולאחרונה.
4. **ה-CMDB הוא רמז.** הוא נכנס למפה כראיה חלשה (משקל 0.3), ומשמש בעיקר להשוואה.
5. **לא מעתיקים את הלוגים.** שואלים את Elastic במקום (אגרגציות, ES|QL) ושומרים אצלנו רק עובדות נגזרות: ישויות, קשרים, baselines, חתימות שגיאה, שינויים ותקלות.
6. **פרטיות.** לוגים של בנק מכילים מספרי חשבון, ת"ז ושמות. מסננים ברמת ה-role ב-Elastic (field-level security) ומסווים לפני שמשהו מגיע למודל.
7. **מודל-אגנוסטי.** הסוכנים מדברים עם כלים דרך ממשק אחיד (MCP), כך שאפשר להחליף את Opus במודל פנימי בהמשך בלי לשכתב את הכלים.

---

## 1. ארכיטקטורה בקצרה

```
מקורות (קריאה בלבד)          ליבת Better HQ                       ממשק ופעולה
──────────────────           ──────────────────────────           ─────────────────
Elastic (logs, APM)  ─┐      collectors → normalizer               דשבורד חי (2D)
Instana (REST+alerts) ├──►   evidence store (Postgres)      ──►    ציר זמן לתקלה
CMDB                  │      graph: entities / edges                שאלות לסוכנים
GitLab / ADO / TFS    │      changes / incidents / signatures       ─────────────────
ClearCase / mainframe │      knowledge base (pgvector)              executor נפרד
API Connect (mgmt)   ─┘      agent runtime (Better HQ הקיים)  ──►   (שלב 4 בלבד)
```

רכיבים:

| רכיב | תפקיד | הערות |
|---|---|---|
| **Collectors** | מושכים נתונים מכל מקור, במנות ובחלונות זמן | כל collector עם credential משלו, read-only |
| **Normalizer** | ממפה כל אירוע לסכמה אחידה: ישות, זמן, סוג, מפתחות קורלציה | מבוסס ECS כשאפשר |
| **Evidence store** | Postgres: `entities`, `aliases`, `edges`, `edge_evidence`, `changes`, `incidents`, `signatures`, `baselines` | Neo4j אפשרי בהמשך, לא נדרש בהתחלה |
| **Knowledge base** | כרטיס לכל רכיב, post-mortems, היסטוריית תקלות, embeddings | Postgres + pgvector |
| **Agent runtime** | הסוכנים של Better HQ, עם כלים חדשים (סעיף 7) | ממחזרים מה שקיים, ראו 01-discovery |
| **UI** | מפה חיה, drill-down, ציר זמן, אישורים | SVG או Canvas, בלי WebGL |
| **Executor** | מריץ runbooks מאושרים בלבד | שירות נפרד עם הרשאות משלו, לא של הסוכנים |

---

## 2. שלב 0: גישה ומלאי (שבועיים)

**המטרה:** לדעת מה באמת יש ב-Elastic וב-Instana, לפני שמתכננים שאילתות.

### 2.1 הרשאת קריאה ב-Elastic

תפקיד ייעודי עם הרשאות קריאה בלבד. כדאי להסתיר שדות רגישים כבר ברמת ה-role:

```json
POST /_security/role/betterhq_reader
{
  "cluster": ["monitor"],
  "indices": [
    {
      "names": ["logs-*", "traces-apm*", "metrics-apm*", "logs-apm*",
                "filebeat-*", "metricbeat-*", "apic-analytics-*"],
      "privileges": ["read", "view_index_metadata", "monitor"],
      "field_security": {
        "grant": ["*"],
        "except": ["user.email", "user.full_name", "customer.*", "http.request.body.*"]
      }
    }
  ]
}
```

ו-API key שמוגבל לאותו תפקיד, עם תפוגה:

```json
POST /_security/api_key
{
  "name": "betterhq-reader",
  "expiration": "90d",
  "role_descriptors": { "betterhq_reader": { "...": "אותו תוכן כמו למעלה" } }
}
```

- רשימת האינדקסים בתבנית היא ניחוש. היא תתעדכן אחרי המלאי.
- אם יש כמה clusters, צריך cross-cluster search (`cluster_a:logs-*`) או key לכל cluster.
- `monitor` נדרש ל-`_cat/indices` ולסטטיסטיקות. אם הצוות מעדיף, אפשר בלעדיו ולהסתפק ב-`_resolve/index`.

### 2.2 מלאי Elastic

```http
GET _cat/indices?format=json&h=index,docs.count,store.size,creation.date.string&s=index
GET _data_stream?expand_wildcards=all
GET _resolve/index/*
GET logs-*,traces-apm*/_field_caps?fields=trace.id,transaction.id,*correlation*,*global_transaction*,source.ip,destination.ip,client.ip,host.name,host.ip,service.name,url.domain,event.dataset
```

ואז נפח לפי מקור (ES|QL, זמין מ-8.11 ו-GA ב-8.14):

```esql
FROM logs-*
| WHERE @timestamp > NOW() - 1 day
| STATS docs = COUNT(*) BY event.dataset, data_stream.namespace
| SORT docs DESC
| LIMIT 200
```

**התוצר: "מפת מקורות"**, טבלה אחת שעונה לכל dataset על השאלות:

| dataset | איזה רכיב | אילו מפתחות קורלציה יש | אילו שדות IP | נפח ליום | retention |
|---|---|---|---|---|---|
| `imperva.cloudwaf` | Imperva | incap request id, XFF | `source.ip` | ... | ... |
| `iis.access` | שרתי IIS | אין (בברירת מחדל) | `source.ip` (c-ip) | ... | ... |
| ... | | | | | |

### 2.3 גישה ל-Instana

- API token עם הרשאות צפייה בלבד (בהגדרות ה-token מסמנים רק הרשאות קריאה, בלי configure).
- כל קריאה: header `Authorization: apiToken <TOKEN>`, מול `https://<unit>-<tenant>.instana.io` או כתובת ה-backend המקומי.
- ה-OpenAPI הרשמי מפורסם, ומשם מאמתים את הנתיבים לגרסה שלנו.

| מה צריך | נתיב (לאמת לגרסה) |
|---|---|
| אפליקציות ושירותים | `GET /api/application-monitoring/applications`, `GET /api/application-monitoring/services` |
| מפת שירותים (קשרים) | `GET /api/application-monitoring/topology/services` |
| מדדים לשירות | `POST /api/application-monitoring/metrics/services` |
| ניתוח קריאות לפי מקור/יעד | `POST /api/application-monitoring/analyze/call-groups` |
| traces | `POST /api/application-monitoring/analyze/traces`, `GET .../analyze/traces/{id}` |
| אירועים (issues, incidents, changes) | `GET /api/events?from=...&to=...` |
| תשתית (MQ, DB2, IIS, WAS) | `GET /api/infrastructure-monitoring/snapshots?plugin=...` |
| סימוני גרסה | `GET /api/releases` |

ההתראות (ה"פיקים" שכבר מגיעים היום) ממשיכות להגיע ב-webhook מ-alert channel של Instana.

### 2.4 CMDB

לא ידוע איזה מוצר. אם זה ServiceNow:

```http
GET /api/now/table/cmdb_ci_appl?sysparm_fields=sys_id,name,owned_by,support_group,ip_address&sysparm_limit=1000
GET /api/now/table/cmdb_rel_ci?sysparm_fields=parent,child,type&sysparm_limit=1000
```

עם משתמש שיש לו ACL קריאה בלבד על `cmdb_ci*` ו-`cmdb_rel_ci`. אם זה מוצר אחר, מספיק export שבועי ל-CSV בהתחלה.

---

## 3. שלב 1: גילוי, בניית מפת התלויות (4 עד 6 שבועות)

### 3.1 מודל הישויות

| סוג ישות | דוגמה | מזהים אפשריים |
|---|---|---|
| `channel` | אתר, אפליקציה, עמדות סניף | שם דומיין, user agent |
| `edge` | Imperva, F5 | שם site, VIP |
| `api_product` / `api` | retail-accounts / accounts-v2 | שם מוצר + גרסה, base path |
| `service` | account-details | `service.name`, label של deployment, image |
| `iis_site` / `app_pool` | IIS-BR02 / BranchApps | site name, host |
| `host` | שרת | `host.name`, `host.ip`, FQDN |
| `vm` | brapp-vm-01 | שם VM ב-vCenter, `guest.hostName`, `guest.ipAddress`, MoRef |
| `esx_host` / `cluster` | esx-a03 / אשכול A | שם השרת הפיזי ב-vCenter, שם האשכול |
| `lpar` | LPAR-PRD1 | שם LPAR ו-sysplex |
| `mq_qmgr` / `mq_queue` | QM_PRD1 / ACC.UPDATE.REQ | שם QM, שם תור |
| `cics_region` / `cics_program` | CICSPRD1 / ACCTINQ | applid, שם תוכנית/טרנזקציה |
| `database` | DB2 ODS, SQL-BR | שם instance/subsystem, DSN |
| `unknown` | 10.42.7.19 | כתובת IP בלבד |

**זיהוי ישויות (entity resolution) הוא החלק הקשה.** אותו רכיב מופיע בשמות שונים בכל מקור: `acct-svc` ב-APM, `account-details` ב-OpenShift, `ACCT_SRV_PRD` ב-CMDB, `10.1.2.3` בלוג של IIS. טבלת `aliases` מחזיקה את כל השמות של כל ישות. כללים פשוטים מאחדים מה שבטוח (אותו host + port), והסוכן מציע איחודים עם ראיות, שאדם מאשר.

### 3.2 מקורות לקשרים, והמשקל של כל אחד

| מקור ראיה | איזה קשר הוא נותן | משקל |
|---|---|---|
| Elastic APM (spans, service destinations) | שירות ‏←‏ שירות / DB / תור | 0.9 |
| API Connect analytics | API ‏←‏ backend | 0.9 |
| Correlation ID משותף בשני רכיבים, בהפרש של שניות | A לפני B | 0.85 |
| Instana topology | שירות ‏←‏ שירות | 0.85 |
| חיבורים פעילים ל-DB (DMV / MON_GET_CONNECTION) | אפליקציה ‏←‏ DB | 0.8 |
| MQ: handles פתוחים / לוגי אפליקציה עם שם תור | אפליקציה ‏←‏ תור | 0.8 |
| לוגי WAF/LB | ערוץ ‏←‏ backend pool | 0.7 |
| כתובת IP של קורא בלוג של יעד (IIS c-ip, SQL host) | קורא ‏←‏ יעד | 0.6 |
| סריקת קוד וקונפיג (URLs, connection strings, שמות תורים) | קשר מוצהר, לא בהכרח פעיל | 0.4 |
| CMDB | קשר רשום | 0.3 |
| אנומליות מתואמות בזמן | השערה בלבד | 0.2 |

**ציון ביטחון לקשר:** `conf = 1 − Π(1 − wᵢ)` על כל הראיות. ראיה אחת חזקה מספיקה, וגם כמה חלשות מצטברות. קשר שלא נצפה 30 יום מקבל סטטוס "רדום", לא נמחק.

### 3.3 שאילתות לדוגמה

**קשרים מתוך APM** (metricset של service destination; לאמת את שמות השדות בגרסה המותקנת. בגרסאות חדשות יש גם `service.target.name` / `service.target.type`):

```esql
FROM metrics-apm.service_destination*
| WHERE @timestamp > NOW() - 1 day
| STATS calls    = SUM(span.destination.service.response_time.count),
        total_us = SUM(span.destination.service.response_time.sum.us)
  BY service.name, span.destination.service.resource
| EVAL avg_ms = total_us / calls / 1000
| SORT calls DESC
```

**שרשרת לפי correlation ID** (המיקרו-סרוויסים ב-OpenShift. שם השדה תלוי באיך זה נרשם: `labels.correlation_id`, `http.request.headers.x-correlation-id` וכו'):

```esql
FROM logs-*, traces-apm*
| WHERE @timestamp > NOW() - 15 minutes AND labels.correlation_id IS NOT NULL
| STATS first_seen = MIN(@timestamp), services = VALUES(service.name), n = COUNT(*)
  BY labels.correlation_id
| WHERE MV_COUNT(services) > 1
| LIMIT 1000
```

את הסדר בתוך כל שרשרת (מי לפני מי) מחשבים בצד שלנו, על דגימה. לסריקות גדולות משתמשים ב-point in time + `search_after` ולא בשאילתה אחת ענקית.

**קשרים לפי IP מתוך IIS** (אין correlation ID, אז מסיקים לפי מי פונה):

```esql
FROM logs-iis.access-*
| WHERE @timestamp > NOW() - 1 day
| STATS hits = COUNT(*),
        errors = SUM(CASE(http.response.status_code >= 500, 1, 0))
  BY source.ip, iis.access.site_name, destination.port
| SORT hits DESC
```

ואז מתרגמים כל `source.ip` לישות: `host.ip` מ-Elastic Agent/Beats, כתובות pods מ-OpenShift, שדות IP ב-CMDB, DNS הפוך, ו-pool members של F5. **שימו לב:** מאחורי F5 עם SNAT, כל הקוראים נראים כמו ה-IP של ה-F5. שם צריך את `X-Forwarded-For` אם הוא נרשם.

**API Connect analytics:** אירועי ה-analytics של v10 כוללים שם API וגרסה, מוצר, קטלוג, status code, זמן תגובה, ו-`global_transaction_id` של DataPower. לפי הקונפיגורציה, יש גם את כתובת ה-backend. זה מקור הזהב לקשר "API ‏←‏ שירות", וה-global transaction ID הוא המפתח הכי טוב שיש לנו כדי לחבר בין הכניסה לבין OpenShift. לאמת מה בדיוק נשמר ואיפה (offload ל-Elastic, Kafka או syslog).

### 3.4 מקורות "פסיביים" נוספים (שלב 1b, דורשים הרשאת קריאה אצל צוותי התשתית)

אלה לא דורשים שינוי באפליקציות, ונותנים קשרים בביטחון גבוה:

| מקור | מה שואלים | מה מקבלים |
|---|---|---|
| **IBM MQ** | `DISPLAY QSTATUS(<q>) TYPE(HANDLE) ALL`, `DISPLAY CONN(*) TYPE(HANDLE) ALL`, `DISPLAY CHSTATUS(*)` (או אותו דבר ב-PCF / MQ REST API) | איזו אפליקציה פתחה איזה תור, מאיזו כתובת (`APPLTAG`, `CONNAME`), ואילו ערוצים מחברים בין QMs |
| **SQL Server** | `sys.dm_exec_sessions` (host_name, program_name, login_name) | מי מחובר לאיזה DB, מאיזה שרת |
| **DB2 LUW** | `MON_GET_CONNECTION` (application name, client hostname) | אותו דבר ל-DB2 |
| **DB2 z/OS** | נתוני accounting (SMF 101) עם client info | זיהוי אפליקציות שמגיעות דרך JDBC, אם הן מגדירות client info |
| **OpenShift** | Network Observability Operator, אם מותקן (flow logs) | תעבורה בין pods ולכתובות חיצוניות |
| **רשת** | לוגי firewall או NetFlow, אם נשלחים ל-Elastic | קשרים בין שרתים שאין להם לוגים בכלל |
| **VMware vCenter** | מלאי (VM, שרת פיזי, אשכול) ו-PerformanceManager | מי רץ על איזה שרת פיזי, CPU ו-CPU Ready (ראו 3.5) |

### 3.5 שכבת התשתית: VMs, שרתים פיזיים ו-CPU

יש תקלות שלא משאירות שום סימן בגרף הקריאות. דוגמה: שותף Open Banking מתחיל למשוך יתרות בלולאה, והתעבורה ל-API Connect קופצת פי 4. ה-gateways של API Connect רצים על VMs, וה-VMs האלה יושבים על אותו שרת פיזי (ESX) כמו ה-VMs של IIS-BR02, אפליקציות הסניפים. ה-gateways אוכלים את ה-CPU של השרת, וה-VMs של הסניפים מחכים לתורם. הסניפים איטיים, בלי אף שגיאה בלוגים, ולפי ה-traces רק חלק קטן מהזמן הוא המתנה ל-API Connect. רק שכבת התשתית מסבירה את זה: "שכן רועש" על אותו שרת.

שכבה זו לא מתריעה בעצמה. CPU של שרת פיזי לבד לא אומר הרבה, והמיינפריים עובד כרגיל ב-60% עד 70%. היא שכבת הקשר: כשמשהו איטי ואין לו הסבר בגרף הקריאות, החוקר בודק על מה הוא רץ ומי עוד יושב שם.

**מקור:** VMware vCenter, בתפקיד Read-Only (כולל הרשאה לקרוא נתוני ביצועים). שתי דרכים:

1. אם כבר יש ייצוא ל-Elastic (האינטגרציה VMware vSphere של Elastic Agent, או המודול vsphere של Metricbeat), קוראים משם.
2. אחרת, ה-cartographer שואל את ה-vSphere API ישירות: מלאי כל 15 דקות, ו-PerformanceManager ב-realtime (דגימה כל 20 שניות) רק לשרתים שמעניינים אותנו ברגע נתון.

**מה אוספים:**

| נתון | מאיפה | למה |
|---|---|---|
| VM ‏←‏ שרת פיזי ‏←‏ אשכול | מלאי vCenter | הקשר `runs_on` |
| `guest.hostName`, `guest.ipAddress` של כל VM | VMware Tools | חיבור VM לשמות ולכתובות שמופיעים ב-Elastic, ב-OpenShift וב-CMDB |
| `cpu.usage` לשרת ול-VM | PerformanceManager | עומס |
| `cpu.ready` (summation, ms) | PerformanceManager | כמה זמן VM חיכה ל-CPU. האות החשוב בשכן רועש |
| `cpu.costop`, זיכרון ballooned/swapped, latency של datastore | PerformanceManager | עוד סוגים של חנק |
| אירועי vMotion ו-DRS, חוקי affinity | אירועי vCenter | אירועי שינוי להיסטוריון, ומה מותר להזיז |

**חישוב CPU Ready באחוזים** (לדגימת realtime של 20 שניות): `ready% = cpu.ready.summation / 20,000 × 100`, ולחלק במספר ה-vCPUs כשמסתכלים על ה-VM כולו. מעל 5% מורגש, מעל 10% זו בעיה.

**שאילתה לדוגמה**, אם המדדים כבר ב-Elastic (שמות ה-data streams והשדות תלויים בגרסת האינטגרציה, לאמת):

```esql
FROM metrics-vsphere.host-*
| WHERE @timestamp > NOW() - 30 minutes
| EVAL cpu_pct = vsphere.host.cpu.used.mhz / vsphere.host.cpu.total.mhz * 100
| STATS cpu = AVG(cpu_pct) BY vsphere.host.name, BUCKET(@timestamp, 1 minute)
| WHERE cpu > 80
```

**ישויות וקשרים:**

- `runs_on`: שירות ‏←‏ VM ‏←‏ שרת פיזי. ראיות: התאמת `host.name` או `host.ip` מ-Elastic ל-`guest.hostName` או `guest.ipAddress` (0.9), node של OpenShift ‏←‏ VM לפי שם (0.9), CMDB (0.3).
- `shares_host`: קשר מחושב בין שני רכיבים שיש להם VMs על אותו שרת פיזי. הוא לא קשר קריאה ולא מצויר בגרף הרגיל, אבל הוא נכנס לחישוב ההשפעה (blast radius) של תקלה.
- מיינפריים: `lpar` מנתוני RMF/SMF (רשומות 70 ו-72), אם הם יוצאים החוצה (שאלה 7.1).

**כלל בחוקר:** רכיב איטי בלי שגיאות, שה-breakdown של APM מראה שרוב הזמן הולך בתוכו (self time) ולא בקריאות החוצה. בודקים CPU Ready של ה-VMs שלו. אם הוא מעל 10%, ובאותה דקה קפץ העומס אצל שכן על אותו שרת פיזי, זו השערת "שכן רועש", והיא מקבלת משקל בציון השורש לצד זמן, שינוי וחתימה.

**פעולות:** `apic.plan.ratelimit` (הגבלת קצב לצרכן אחד ב-API Connect, סיכון נמוך, חוזרת אוטומטית אחרי כמה שעות), `vm.migrate` (vMotion לשרת עם מקום, סיכון בינוני). חוקי anti-affinity ב-DRS הם המלצה לצוות התשתיות, לא פעולה שלנו.

### 3.6 מחזור החיים של רכיב שמתגלה

הגילוי אוטומטי. הסיווג והאיחוד באישור אדם. רכיב חדש עובר ארבעה שלבים:

| שלב | מה קורה | אוטומטי? |
|---|---|---|
| **מועמד** | שם חדש מופיע במקור אחד (`service.name` חדש ב-APM, backend חדש ב-API Connect, כתובת IP לא מוכרת) ולא תואם לשום ישות. מופיע במפה מיד, מסומן "חדש" | כן |
| **ראיות** | הקשרים שלו מצטברים, כל אחד עם ציון ביטחון `1 − Π(1 − wᵢ)`. קשר מתחת ל-0.7 מצויר מקווקו, מעל 0.7 מלא | כן |
| **סיווג** | הקרטוגרף מציע תחום עסקי ושכבה לפי ה-namespace, השכנים ותבנית הקריאות | הצעה אוטומטית |
| **איחוד או רכיב חדש** | הרשם מחפש אותו רכיב בשמות אחרים: אותו host ו-port, אותו namespace, אותו צוות בעלים, שם דומה, סדרות זמן חופפות. מציע איחוד עם הראיות, ואדם מאשר או משאיר נפרד | רק באישור |

איחוד שאושר נכתב לטבלת `aliases`, ומשאיר משימה לעדכן את ה-CMDB. דחייה נשמרת, כדי שאותה הצעה לא תחזור, ופותחת משימה לבדוק את הרשומה. מועמד בלי מפתח קורלציה (רק כתובת IP, כמו 10.42.7.19) נשאר "לא מזוהה" עד שנמצא לו בעלים.

**מדדים:** זמן מהתצפית הראשונה ועד הסיווג; כמה מועמדים אוחדו לרשומה קיימת מול כמה היו באמת חדשים; כמה הצעות איחוד נדחו.

### 3.7 השוואה מול CMDB

שלוש קטגוריות של פערים, בדוח שבועי לבעלי ה-CMDB:

1. **נצפה, לא רשום:** קשר עם ביטחון מעל 0.7 שאין לו רשומה ב-CMDB.
2. **רשום, לא נצפה:** קשר ב-CMDB בלי אף ראיה ב-30 הימים האחרונים. אולי הוסר, אולי פשוט אין לנו לוגים ממנו.
3. **רכיב לא מזוהה:** כתובת IP שמדברת עם רכיבים מוכרים ולא מתאימה לשום ישות.

### 3.8 תוצרים ומדדים לשלב 1

- מפה עם כל מערכות הייצור המרכזיות.
- **מדד:** לפחות 80% מהמערכות הידועות מופיעות עם קשר אחד לפחות; לפחות 50% מהקשרים נשענים על 2 מקורות ראיה או יותר.
- דוח פערים ראשון מול CMDB, עם לפחות 20 פערים שאומתו מול בעלי המערכות.

---

## 4. שלב 2: קורלציה וציר זמן לתקלה (4 עד 6 שבועות, במקביל לסוף שלב 1)

### 4.1 אותות

- **Baselines לכל ישות ומדד** (שיעור שגיאות, p95, נפח, עומק תור): חציון ו-MAD לפי שעה ביום ויום בשבוע. חריגה = סטייה גדולה לאורך 2 דקות רצופות. אם יש רישיון ל-Elastic ML, אפשר להשתמש ב-anomaly jobs הקיימים במקום.
- **חתימות שגיאה:** הופכים הודעות שגיאה לתבניות (בלי ערכים משתנים) לכל רכיב. ב-Elastic יש לזה את אגרגציית `categorize_text`. **חתימה חדשה**, שלא נראתה 30 יום, היא אחד האותות החזקים ביותר לשורש.
- **אירועי Instana** (issues, incidents, changes) וההתראות שכבר מגיעות.
- **שינויים** משלב 3.

### 4.2 האלגוריתם כשמשהו נדלק

1. **חלון:** T0 = החריגה הראשונה. מסתכלים מ-T0 פחות 60 דקות ועד עכשיו.
2. **מועמדים:** כל הישויות החריגות בחלון, ועוד השכנים שלהן עד 2 קפיצות בגרף.
3. **זמן התחלה לכל ישות**, ברזולוציה של שניות מהלוגים הגולמיים (לא מהדקה של ה-baseline).
4. **עקביות עם הגרף:** אם A קורא ל-B, ו-B נכשל לפני A, אז B מועמד לשורש ו-A סימפטום. שורש סביר = ישות שהתחילה לפני כל השכנים החריגים שתלויים בה, ושאף תלות שלה לא התחילה לפניה.
5. **קרבה לשינוי:** שינוי באותה ישות (קוד, קונפיג, פרסום API, פריסה) בשעתיים שלפני ההתחלה מעלה את הציון מאוד.
6. **חתימה חדשה** באותה ישות מעלה את הציון.
7. **שלילה מפורשת:** בודקים רכיבים בנתיב שנראים תקינים, ומציגים אותם כ"נשלל". זה מה שעוצר את "לא, זה לא פה, זה שם".

ציון התחלתי (נכייל על תקלות עבר):

```
score = 0.35·קדימות_בזמן + 0.25·קרבה_לשינוי + 0.20·חתימה_חדשה + 0.20·רדיוס_פגיעה
```

שלוש ההשערות המובילות עוברות לסוכן החוקר, שמאמת כל אחת בשאילתות נוספות וכותב את ההסבר.

### 4.3 מה מקבל המשתמש

- **ציר זמן אחד:** השינוי, השגיאה הראשונה, ההשפעה לפי הסדר, מה נשלל, ומתי הגיעה ההתראה האנושית הראשונה.
- **כרטיס שורש:** מה קרה, מה השתנה, מי שינה, למה זה השורש, מה נשלל, ומה עושים.
- **רדיוס פגיעה:** כל הרכיבים שקוראים לשורש (ישירות או בעקיפין) ונהיו חריגים, כולל איזה ערוץ עסקי נפגע (אתר, אפליקציה, סניפים) וכמה בקשות נכשלו.

### 4.4 בדיקה על תקלות עבר (חשוב)

לפני שמראים את זה לאף אחד: לוקחים 5 עד 10 תקלות אמיתיות מהשנה האחרונה, כולל תקלת ה-string ל-int ב-API Connect, ומריצים את האלגוריתם על הנתונים ההיסטוריים ב-Elastic (בתוך ה-retention).

**מדד:** בלפחות 4 מתוך 5 תקלות, השורש האמיתי נמצא בין 3 ההשערות המובילות, ותוך פחות מ-5 דקות מהשגיאה הראשונה (בסימולציה).

---

## 5. שלב 3: הקשר שינויים, "מה השתנה ומי שינה" (4 שבועות)

### 5.1 סכמת אירוע שינוי

```json
{
  "time": "2026-12-03T08:12:04Z",
  "entities": ["api:retail-accounts", "apic:catalog/prod"],
  "source": "gitlab",
  "type": "api_publish",
  "author": "r.amar",
  "approver": "n.peretz",
  "ref": { "commit": "a3f9c2e", "mr": 482, "pipeline": 7310 },
  "summary": "map accountId as integer",
  "diff_url": "https://gitlab.bank.local/integration/apic-products/-/merge_requests/482"
}
```

סוגים: `code`, `deploy`, `config`, `api_publish`, `infra`, `db_schema`, `mq_definition`, `change_request`.

### 5.2 מחברים לכל מקור

| מקור | איך | הרשאה |
|---|---|---|
| **Azure DevOps / TFS** (שרת מקומי) | `{collection}/{project}/_apis/git/repositories/{id}/commits?searchCriteria.fromDate=...`, TFVC: `_apis/tfvc/changesets`, builds: `_apis/build/builds?minTime=...`, releases: `_apis/release/deployments` (ב-host של vsrm). `api-version` לפי גרסת השרת | PAT עם Code (Read), Build (Read), Release (Read) |
| **GitLab** | `GET /api/v4/projects/:id/repository/commits?since=`, `/deployments`, `/merge_requests?state=merged&updated_after=` | token עם `read_api` ו-`read_repository` |
| **Git אחר** | mirror clone ו-`git log --since` | deploy key לקריאה |
| **ClearCase** | `cleartool lshistory -all -since <date> -fmt "%d\|%u\|%En\|%Vn\|%c\n" <vob>`, ב-UCM גם `lsact` ו-`lsbl` | משתמש קריאה על שרת עם client של ClearCase |
| **קוד מיינפריים** | תלוי בכלי: Endevor, ChangeMan ZMF או ISPW. לכולם יש ממשק REST או ייצוא | לברר מול צוות המיינפריים |
| **API Connect** | snapshot של מוצרים ו-APIs בכל קטלוג כל כמה דקות (platform REST API או `apic` CLI), והשוואה לגרסה הקודמת | משתמש צפייה בקטלוגים |
| **OpenShift** | `GET /apis/apps/v1/deployments` (ReplicaSets, image tags, annotations) ו-events | service account עם cluster role `view` |
| **ניהול שינויים** | בקשות שינוי מאושרות (ServiceNow / Remedy / אחר) | קריאה |
| **Instana** | אירועי change שהוא מזהה לבד | כבר קיים |

**הטריק הכללי למערכת בלי לוג שינויים:** snapshot והשוואה. אותו דבר עובד ל-API Connect, להגדרות MQ (`DISPLAY QLOCAL(*) ALL`), ל-iRules של F5, ל-`applicationHost.config` של IIS ולמניפסטים של OpenShift.

### 5.3 חיבור שינוי לישות

הסוכן ההיסטוריון בונה מיפוי repo ↔ ישות: שם repo, שם image, שם pipeline, שם מוצר ב-API Connect, VOB ב-ClearCase. Image tag מוביל ל-commit SHA. יש גם מיפוי זהויות בין מערכות (משתמש AD, משתמש GitLab, משתמש ClearCase, TSO id במיינפריים), כדי ש"מי שינה" יהיה אדם אחד ולא ארבעה שמות.

### 5.4 למידה מתמשכת

- **כרטיס רכיב חי** לכל ישות: מה הוא עושה, בעלים, repos, תלויות, תקלות עבר, שגיאות אופייניות, runbooks. הסוכנים מעדכנים אותו, ואדם יכול לתקן.
- **סיכום יומי** לכל פרויקט: מה נפרס, מה השתנה, מה נשבר.
- **אחרי כל תקלה:** טיוטת post-mortem שנכנסת לבסיס הידע, והקשר בין חתימת השגיאה לשורש נשמר לפעם הבאה.

**מדד לשלב 3:** לפחות 90% מהפריסות לייצור משויכות לישות במפה.

---

## 6. שלב 4: פעולה (6 שבועות לחמשת ה-runbooks הראשונים)

### 6.1 מבנה runbook

```yaml
id: mq.dlq.redrive
title: החזרת הודעות מ-DLQ לתור המקורי
risk: medium
targets: { kind: mq_queue }
preconditions:
  - incident.root_cause_resolved == true
  - target.open_input_count >= 1          # יש צרכן פעיל
steps:
  - browse: { queue: "{{dlq}}", sample: 50 }          # מוצג באישור
  - backup: { to: "BHQ.BACKUP.{{incident_id}}" }
  - move:   { from: "{{dlq}}", to: "{{queue}}", rate_per_sec: 50 }
verify:
  - "depth({{dlq}}) == 0 within 10m"
  - "error_rate({{consumer}}) < baseline * 1.2"
rollback:
  - move: { from: "{{queue}}", to: "BHQ.HOLD.{{incident_id}}" }
approval: { mode: supervisor, approvers: 1 }
auto_eligible: { after_successful_runs: 10, max_rollbacks: 0, max_risk: low }
```

> **על "ניקוי תור MQ":** `CLEAR QLOCAL` מוחק הודעות בלי דרך חזרה, ובבנק הודעה בתור יכולה להיות פעולה של לקוח. ברירת המחדל צריכה להיות גיבוי והעברה, כמו למעלה. ניקוי אמיתי רק לתורים שסומנו מראש כזמניים (heartbeat, ניטור).

### 6.2 Executor

- שירות נפרד, עם credentials משלו לכל סוג פעולה. לסוכנים אין הרשאת כתיבה בכלל.
- **dry-run** לכל פעולה, מוצג למאשר.
- **אישור:** איש פיקוח אחד לסיכון בינוני; שני מאשרים (כולל בעל המערכת) לסיכון גבוה.
- **הגבלות:** קצב, חלונות זמן, מקסימום ישויות בפעולה אחת, ו-kill switch גלובלי.
- **audit log** שלא ניתן לשינוי: מי ביקש, מי אישר, מה רץ, מה התוצאה.
- **אימות אחרי ביצוע** וחזרה אוטומטית ל-rollback אם האימות נכשל.

### 6.3 דוגמאות לפי רמת סיכון

| סיכון | דוגמאות | מצב |
|---|---|---|
| נמוך | פתיחת כרטיס, הודעה לבעלים, איסוף thread dump, `oc rollout restart` לשירות stateless, recycle ל-app pool ב-IIS, הגבלת קצב זמנית לצרכן אחד ב-API Connect | מועמד לאוטומציה |
| בינוני | redrive של DLQ, scale של deployment, השבתת route אחד, vMotion של VM לשרת פיזי אחר | אישור איש פיקוח |
| גבוה | rollback של מוצר ב-API Connect (Supersede), rollback של פריסה | שני מאשרים |
| אסור לאוטומציה | כל דבר שנוגע ב-DB, מחיקת הודעות, שינוי הרשאות | ידני בלבד |

### 6.4 מצב אוטומטי (שלב ב')

- **מדיניות לכל זוג (סוג פעולה, סוג ישות),** לא גורפת.
- **קידום לאוטומטי:** אחרי N הרצות מאושרות (למשל 10), בלי rollback, ורק לסיכון נמוך. בעל המערכת חייב לאשר את הקידום.
- **הורדה מיידית** מאוטומטי בכל כישלון או rollback.
- בני אדם מקבלים הודעה אחרי כל פעולה אוטומטית, וסקירה חודשית של מה רץ לבד.

---

## 7. הסוכנים

### 7.1 תפקידים

| סוכן | אחריות | מתי רץ |
|---|---|---|
| **מנהל-על** | מתאם, מדבר עם בני אדם, כותב את סיכום התקלה | תמיד; מוביל בתקלה |
| **קרטוגרף** | בונה ומרענן את המפה, כולל שכבת התשתית מ-vCenter, ומציע סיווג ואיחוד לרכיבים שהתגלו | כל 15 דקות + לילה מלא |
| **צופה** | baselines, חריגות, חתימות חדשות, עומס חריג ו-CPU Ready בשרתים, פותח תקלה | רציף |
| **חוקר** | ניתוח שורש, ציר זמן, שלילת חשודים | בתקלה; בזמן פנוי מריץ ניתוח חוזר על תקלות עבר |
| **היסטוריון** | קולט שינויים מכל המקורות, משייך לישויות, מעדכן כרטיסי רכיב | כל 5 דקות + סיכום יומי |
| **רשם** | השוואה מול CMDB, דוח פערים | יומי + שבועי |
| **אופרטור** | מציע runbooks, מריץ דרך ה-executor אחרי אישור | בתקלה |

אלה מתחברים לכיוון של Jarvis / Better Job: מנהל-העל הוא "הסוכן המנהל העליון", וכל אחד מהאחרים יכול לשבת ב"חדר" או בקונסולה משלו (שגיאות, סיכונים, QA).

### 7.2 כלים (דרך MCP)

| כלי | מה הוא עושה | מגבלות |
|---|---|---|
| `elastic.esql`, `elastic.search` | שאילתות קריאה | טווח זמן מקסימלי, מקסימום שורות, timeout, cache |
| `instana.*` | topology, events, metrics, traces | read-only token |
| `cmdb.lookup` | חיפוש ישות ויחסים | קריאה |
| `vcenter.inventory`, `vcenter.perf` | מי רץ על איזה שרת פיזי, CPU ו-CPU Ready | תפקיד Read-Only, realtime רק לשרתים בודדים, בלי פעולות |
| `graph.query`, `graph.propose_edge`, `graph.propose_merge` | קריאה מהגרף והצעות (לא כתיבה ישירה) | הצעות עוברות אישור או כללים |
| `changes.query` | שינויים לפי ישות וחלון זמן | קריאה |
| `code.search`, `code.diff` | חיפוש ב-repos ו-diff לשינוי | קריאה |
| `runbook.propose` | מכין פעולה + dry-run | אין `execute` לסוכנים |
| `incident.write` | ציר זמן, כרטיס שורש, הערות | רק ל-store של Better HQ |

כדאי לבדוק אם קיים MCP server רשמי ל-Elastic (Elastic Agent Builder בגרסאות 9.x חושף endpoint כזה) ול-Instana. אם כן, אפשר לעטוף אותם עם המגבלות שלנו במקום לכתוב מאפס.

### 7.3 מודל ועלות

- **Opus** לחוקר ולמנהל-העל, שם האיכות חשובה.
- **מודל קטן יותר** לסיכומים שגרתיים, להפקת חתימות ולתיוג.
- המודל מקבל אגרגציות ודגימות, לא לוגים גולמיים בכמויות. PII מסווה לפני השליחה.
- לבדוק מול אבטחת מידע ורגולציה איך המודל מוגש (API ישיר, ענן, או פנימי). ראו 04-open-questions.

---

## 8. שלב 5: הממשק

- **מפה חיה דו-ממדית,** בשכבות מבחוץ פנימה: ערוצים, כניסה, אינטגרציה, פנימי, ליבה ותורים, נתונים. ראו את [הדמו](../demo/index.html) ואת [05-ui-design.md](05-ui-design.md).
- **SVG** עד כמה מאות ישויות; מעבר לזה Canvas 2D. בלי WebGL ובלי Three.js.
- **Semantic zoom:** תחומים, אחר כך מערכות, אחר כך רכיבים. אף אחד לא צריך לראות 2,000 ישויות בבת אחת.
- **פריסה בשכבות** (למשל ELK.js layered) כדי שהשרשרת תישאר קריאה.
- **תקציב ביצועים:** 60fps על GPU משולב, ופחות מ-5% CPU כשהמסך פתוח ושקט.

---

## 9. לוח זמנים

| שלב | משך | תוצר | מדד הצלחה |
|---|---|---|---|
| 0: גישה ומלאי | שבועיים | הרשאות, מפת מקורות | כל המקורות המרכזיים ממופים לרכיב |
| 1: גילוי | 4 עד 6 שבועות | מפה + דוח פערים | 80% מהמערכות עם קשר; 50% מהקשרים עם 2+ ראיות |
| 2: קורלציה | 4 עד 6 שבועות | ציר זמן + כרטיס שורש | 4/5 תקלות עבר: שורש ב-top 3, פחות מ-5 דקות |
| 3: שינויים | 4 שבועות | "מה השתנה ומי" | 90% מהפריסות משויכות |
| 4: פעולה | 6 שבועות | 5 runbooks באישור | 0 פעולות בלי audit; 0 פעולות לא מאושרות |
| 5: ממשק ואוטומציה | מתמשך | דשבורד ארגוני; פעולות אוטומטיות ראשונות | MTTI (זמן לזיהוי) יורד ב-50% |

**הצעה להתחלה מהירה:** אפשר להראות ערך כבר בסוף שבוע 4, עם מפה חלקית (APM + API Connect + IIS לפי IP) וניתוח חוזר של תקלת ה-API Connect מתוך הנתונים ההיסטוריים.

---

## 10. סיכונים

| סיכון | השפעה | מה עושים |
|---|---|---|
| הלוגים לא באמת ב-Elastic ("מקווה") | חורים במפה | שלב 0 עונה על זה מוקדם; מקורות פסיביים (3.4) משלימים |
| Retention קצר | אי אפשר לבדוק על תקלות עבר | לבקש snapshot של חלון התקלה, או לשמור חתימות ו-baselines אצלנו |
| עומס על Elastic מהשאילתות | צוות Elastic עוצר את הפרויקט | אגרגציות בלבד, cache, תקציב שאילתות, שעות לילה לסריקות כבדות |
| PII מגיע למודל | חשיפה רגולטורית | field-level security, מיסוך, לוג של כל מה שנשלח |
| אמון נמוך בהמלצות | אף אחד לא משתמש | כל טענה עם ראיות וקישור לשאילתה; בדיקה על תקלות עבר לפני השקה |
| איחוד ישויות שגוי | מפה מטעה | איחודים עם ראיות + אישור אדם; אפשר לבטל |
