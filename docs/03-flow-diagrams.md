# תרשימי זרימה

כל התרשימים כתובים ב-Mermaid ומוצגים ישירות ב-GitLab וב-GitHub. הם משקפים את מה שתואר בבריף. רכיבים וקשרים שלא ידועים בוודאות מסומנים "לאמת".

> Mermaid מצייר טקסט משמאל לימין, ולכן בתוויות שמערבות עברית ואנגלית כל שפה נמצאת בשורה משלה. כך הטקסט נשאר קריא.

1. [השרשרת המלאה, מבחוץ פנימה](#1-השרשרת-המלאה-מבחוץ-פנימה)
2. [לאן הולכים הלוגים](#2-לאן-הולכים-הלוגים)
3. [שרשרת הקורלציה, קפיצה אחר קפיצה](#3-שרשרת-הקורלציה-קפיצה-אחר-קפיצה)
4. [איך נבנית המפה מהראיות](#4-איך-נבנית-המפה-מהראיות)
5. [הארכיטקטורה של Better HQ ארגוני](#5-הארכיטקטורה-של-better-hq-ארגוני)
6. [תרחיש התקלה ב-API Connect](#6-תרחיש-התקלה-ב-api-connect)
7. [האלגוריתם לאיתור שורש](#7-האלגוריתם-לאיתור-שורש)
8. [מחזור החיים של פעולה (runbook)](#8-מחזור-החיים-של-פעולה-runbook)

---

## 1. השרשרת המלאה, מבחוץ פנימה

```mermaid
flowchart TB
  subgraph L1["1 · ערוצים"]
    WEB["אתר הבנק"]
    APP["אפליקציה"]
    BR["עמדות סניף"]
  end
  subgraph L2["2 · כניסה"]
    WAF["Imperva WAF / F5 ASM<br/>לאמת מה בפועל"]
    LB["F5 LTM"]
  end
  subgraph L3["3 · אינטגרציה"]
    APIC["IBM API Connect<br/>DataPower Gateway"]
    RAW["REST API<br/>לא עטופים"]
    WAS["WebSphere<br/>רוטינות למיינפריים"]
  end
  subgraph L4["4 · פנימי"]
    subgraph OCP["OpenShift"]
      MS["מיקרו-סרוויסים"]
    end
    subgraph IISF["IIS"]
      IISW["IIS<br/>מידע לאתר"]
      IISB["IIS<br/>אפליקציות סניף"]
      IISX["IIS + SQL<br/>מערכות נוספות"]
    end
  end
  subgraph L5["5 · ליבה ותורים"]
    MQ[["IBM MQ"]]
    SNF["סניפית / סניפית פלוס"]
    subgraph MF["Mainframe z/OS"]
      CICS["CICS"]
    end
  end
  subgraph L6["6 · נתונים"]
    DB2Z[("DB2 z/OS")]
    DB2L[("DB2 LUW / ODS")]
    SQL[("SQL Server")]
  end

  WEB -->|HTTPS| WAF
  APP -->|HTTPS| WAF
  WAF --> LB
  LB -->|HTTPS| APIC
  LB -->|HTTPS| RAW
  LB -->|HTTPS| IISW
  BR -->|"HTTP<br/>פנימי"| IISB
  BR -->|"לקוח סניפית"| SNF
  APIC -->|REST| MS
  APIC -->|"REST / SOAP"| IISX
  APIC -->|REST| WAS
  RAW --> MS
  RAW --> IISW
  IISB -->|REST| APIC
  WAS -->|"CICS TG (ECI)"| CICS
  MS -->|JDBC| DB2L
  MS -->|JDBC| DB2Z
  MS -->|"MQ PUT / GET"| MQ
  IISW -->|ADO.NET| SQL
  IISB -->|ADO.NET| SQL
  IISX -->|ADO.NET| SQL
  IISX <-->|"REST<br/>חלקם לא רשומים"| IISB
  SNF -->|CICS| CICS
  SNF -->|MQ| MQ
  MQ -->|"MQ channels / CICS bridge"| CICS
  CICS --> DB2Z
```

**מה חשוב לראות כאן:** API Connect הוא צומת. כמעט כל ערוץ חיצוני עובר דרכו, וגם אפליקציות הסניף. לכן שינוי אחד בו (כמו המרת string ל-int) מגיע לכל הארגון. מצד שני, הנתיב סניפית ‏←‏ CICS לא עובר דרכו, וזה בדיוק מה שמאפשר לשלול חשודים בזמן תקלה.

---

## 2. לאן הולכים הלוגים

קו מלא: ידוע שהנתונים נמצאים שם. קו מקווקו: "מקווה", צריך לאמת בשלב 0.

```mermaid
flowchart LR
  subgraph SRC["רכיבים"]
    WAF["Imperva / F5"]
    APIC["API Connect"]
    OCP["OpenShift"]
    IIS["IIS"]
    MQ["IBM MQ"]
    WAS["WebSphere"]
    MF["Mainframe / CICS"]
    DB["DB2 / SQL Server"]
    SNF["סניפית"]
  end
  subgraph EL["Elastic"]
    LOGS["logs-*<br/>WAF · IIS · MQ · files"]
    APM["traces-apm* / metrics-apm*<br/>כיסוי חלקי"]
    AN["API Connect analytics<br/>לאמת"]
  end
  subgraph IN["Instana"]
    TOPO["topology + traces"]
    EV["events / alerts"]
  end
  subgraph REF["מקורות ייחוס"]
    CMDB["CMDB<br/>מעודכן ידנית"]
    CODE["ClearCase · Azure DevOps<br/>GitLab · TFS · mainframe"]
  end

  WAF --> LOGS
  APIC -.->|לאמת| AN
  OCP --> APM
  OCP --> LOGS
  IIS --> LOGS
  MQ -.->|"error log, metrics<br/>לאמת"| LOGS
  WAS -.->|לאמת| LOGS
  MF -.->|"SMF via CDP?<br/>לאמת"| LOGS
  DB -.->|לאמת| LOGS
  SNF -.->|לאמת| LOGS
  OCP --> TOPO
  IIS -.-> TOPO
  MQ -.-> TOPO
  TOPO --> EV
```

**למה Instana לא הראתה את התקלה:** היא רואה traces ומדדים מהרכיבים שיש עליהם agent, אבל לא את הלוגים. שגיאת המרה בתוך policy של API Connect היא שורה בלוג וב-analytics, לא בהכרח trace איטי. לכן התמונה המלאה דורשת את שניהם יחד.

---

## 3. שרשרת הקורלציה, קפיצה אחר קפיצה

על כל קו: איזה מפתח מחבר בין שני הצדדים. קו עבה: יש מפתח משותף. קו מקווקו: מחברים לפי זמן, IP או שם תוכנית (הסקה). צבע הרכיב: כחול = מפתח מלא, צהוב = חלקי, אפור = הסקה בלבד.

```mermaid
flowchart LR
  C["לקוח<br/>אתר / אפליקציה"] -.->|"client IP, session"| W["Imperva / F5"]
  W -.->|"X-Forwarded-For<br/>incap request id"| A["API Connect<br/>DataPower"]
  A ==>|"global_transaction_id<br/>X-Global-Transaction-ID"| O["OpenShift<br/>מיקרו-סרוויסים"]
  O ==>|"x-correlation-id<br/>trace.id (APM)"| O2["OpenShift<br/>שירות נוסף"]
  O -.->|"client info<br/>CLIENT_APPLNAME"| D[("DB2")]
  O ==>|"MQMD CorrelId<br/>אם נרשם"| Q[["MQ"]]
  Q -.->|"זמן + שם תוכנית"| M["CICS"]
  A -.->|"IP<br/>זמן"| I["IIS"]
  I -.->|"program_name, host_name"| S[("SQL Server")]
  B["עמדת סניף"] -.->|"משתמש + זמן"| SN["סניפית"]
  SN -.->|"task number<br/>זמן"| M

  classDef full fill:#e2eef6,stroke:#0b5f8c,color:#0f1a2a
  classDef part fill:#fff5dc,stroke:#b7791f,color:#3b2800
  classDef none fill:#f1f3f6,stroke:#778397,color:#0f1a2a
  class A,O,O2 full
  class W,Q,D,S part
  class C,I,M,B,SN none
```

| קפיצה | מה יש היום | איך מגשרים בלי לשנות כלום | שיפור זול (המלצה, לא תנאי) |
|---|---|---|---|
| לקוח ‏←‏ Imperva/F5 | IP, session | IP + זמן + נתיב URL | F5 iRule שמוסיף `X-Request-ID` |
| Imperva/F5 ‏←‏ API Connect | XFF, incap id | XFF + זמן + נתיב | לרשום את `X-Request-ID` ב-analytics של APIC |
| API Connect ‏←‏ OpenShift | global transaction ID ב-DataPower | לבדוק אם ה-header מועבר הלאה | להעביר `X-Global-Transaction-ID` כ-correlation ID |
| OpenShift ‏←‏ OpenShift | correlation ID (במה שפותח אצלנו) | קיים | להוסיף `traceparent` (W3C) |
| OpenShift ‏←‏ DB2 | חלקי, דרך APM | client info ב-DB2 | להגדיר `clientApplicationInformation` ב-JDBC |
| OpenShift ‏←‏ MQ | MQMD CorrelId קיים בפרוטוקול | אם האפליקציה רושמת אותו | לרשום MsgId/CorrelId בלוג של כל put/get |
| API Connect ‏←‏ IIS | אין | IP + זמן + נתיב | שדה מותאם בלוג IIS עם `X-Correlation-ID` |
| WebSphere / MQ ‏←‏ CICS | אין | זמן + שם תוכנית + userid | IBM Z APM Connect, אם קיים, נותן traces לתוך CICS (לאמת) |
| IIS ‏←‏ SQL Server | אין | `program_name` + host | `Application Name=` ב-connection string |

---

## 4. איך נבנית המפה מהראיות

```mermaid
flowchart LR
  subgraph S["מקורות · קריאה בלבד"]
    S1["Elastic APM"]
    S2["API Connect analytics"]
    S3["לוגים<br/>IIS · WAF · MQ · OpenShift"]
    S4["Instana topology"]
    S5["MQ handles<br/>DB sessions"]
    S6["קוד וקונפיג"]
    S7["CMDB"]
  end
  subgraph X["חילוץ ראיות"]
    X1["קשתות מפורשות<br/>span, API→backend"]
    X2["שרשראות לפי<br/>correlation ID"]
    X3["IP<br/>מיפוי לישויות"]
    X4["queue names, URLs<br/>connection strings"]
  end
  R["זיהוי ישויות<br/>aliases<br/>אישור אדם"]
  E["ניקוד קשתות<br/>conf = 1 − Π(1 − w)"]
  G[("גרף תלויות")]
  D["השוואה מול CMDB"]
  O1["נצפה, לא רשום"]
  O2["רשום, לא נצפה"]
  O3["רכיב לא מזוהה"]

  S1 --> X1
  S2 --> X1
  S4 --> X1
  S3 --> X2
  S3 --> X3
  S5 --> X3
  S6 --> X4
  X1 --> R
  X2 --> R
  X3 --> R
  X4 --> R
  S7 --> R
  R --> E --> G --> D
  S7 --> D
  D --> O1
  D --> O2
  D --> O3
```

---

## 5. הארכיטקטורה של Better HQ ארגוני

```mermaid
flowchart TB
  subgraph SRC["מקורות הבנק"]
    ES["Elastic"]
    INS["Instana"]
    CM["CMDB"]
    SCM["GitLab · ADO · TFS<br/>ClearCase · mainframe"]
    APIM["API Connect mgmt"]
    OPS["MQ · OpenShift · DBs<br/>phase 1b"]
  end

  subgraph CORE["Better HQ"]
    COL["Collectors<br/>הרשאה נפרדת לכל מקור"]
    NORM["Normalizer<br/>ECS + correlation keys"]
    STORE[("Evidence store<br/>Postgres")]
    KB[("Knowledge base<br/>pgvector")]
    subgraph AG["סוכנים"]
      CH["מנהל-על"]
      CA["קרטוגרף"]
      WA["צופה"]
      IV["חוקר"]
      HI["היסטוריון"]
      AU["רשם"]
      OP["אופרטור"]
    end
    MCP["MCP tools<br/>read-only + limits"]
  end

  subgraph OUT["ממשק ופעולה"]
    UI["דשבורד חי<br/>מפה, ציר זמן, שאלות"]
    APR["אישור איש פיקוח"]
    EXE["Executor<br/>dry-run · audit · rollback"]
  end

  ES --> COL
  INS --> COL
  INS -->|"webhook<br/>התראות"| WA
  CM --> COL
  SCM --> COL
  APIM --> COL
  OPS -.-> COL
  COL --> NORM --> STORE
  STORE <--> MCP
  KB <--> MCP
  MCP <--> AG
  ES -.->|"שאילתות במקום"| MCP
  INS -.-> MCP
  AG --> UI
  OP -->|"runbook<br/>הצעה"| APR
  APR -->|אושר| EXE
  EXE -->|"פעולה מוגבלת"| OPS
  EXE -->|"audit<br/>תוצאה"| STORE
```

---

## 6. תרחיש התקלה ב-API Connect

אותו תרחיש שמוצג בדמו. הזמנים מומצאים, הסדר מייצג את מה שתואר בבריף.

```mermaid
sequenceDiagram
  autonumber
  participant DEV as מפתח · צוות אינטגרציה
  participant APIC as API Connect
  participant OCP as account-details · OpenShift
  participant MQ as IBM MQ
  participant BR as IIS-BR02 · סניפים
  participant INS as Instana
  participant BHQ as Better HQ · סוכנים
  participant SUP as איש פיקוח

  DEV->>APIC: 08:12:04 · retail-accounts 2.3.1 · פרסום לייצור
  BHQ-->>BHQ: snapshot + diff · היסטוריון קולט את השינוי
  APIC->>APIC: 08:14:31 · cannot convert to integer · שגיאה ראשונה
  BHQ-->>BHQ: APIC · צופה: חתימת שגיאה חדשה
  APIC->>OCP: מזהים בלי אפס מוביל
  OCP-->>APIC: 08:15:10 · HTTP 404 · רשומה לא נמצאה
  BHQ-->>BHQ: 08:15:40 · INC-2291 · נפתחה תקלה
  Note over BHQ: Imperva · customer-profile · Snifit→CICS<br/>חוקר: נבדקו ונשללו
  OCP->>MQ: הודעות בפורמט שגוי
  MQ-->>MQ: 08:16:40 · acct-sync → DLQ · הודעות נדחות
  BHQ->>SUP: 08:17:10 · retail-accounts 2.3.1 · 91% · שורש משוער
  BR->>APIC: 08:18:05 · IIS-BR02 · שגיאות באפליקציית הסניף
  INS->>INS: 08:21:00 · slow calls · התראה ראשונה לבני אדם
  Note over INS: בלי ציר זמן, הצוות היה נשלח לכיוון הלא נכון
  SUP->>BHQ: אישור חזרה לגרסה הקודמת
  BHQ->>APIC: Supersede → 2.3.0 (executor)
  BHQ->>SUP: השגיאות חזרו לרגיל. מוצע להחזיר את ההודעות שנדחו
  SUP->>BHQ: אישור החזרת ההודעות
  BHQ->>MQ: backup + move → ACC.UPDATE.REQ
```

---

## 7. האלגוריתם לאיתור שורש

```mermaid
flowchart TD
  T["חריגה או התראה"] --> W["חלון זמן<br/>T0 − 60m … now"]
  W --> C["מועמדים<br/>ישויות חריגות + שכנים עד 2 קפיצות"]
  C --> O["זמן התחלה לכל ישות<br/>ברזולוציה של שניות"]
  O --> G{"עקבי עם הגרף?<br/>התלות נכשלה לפני הקורא"}
  G -->|כן| R["מועמד לשורש"]
  G -->|לא| SY["סימפטום"]
  R --> CH{"שינוי בשעתיים<br/>שלפני ההתחלה?"}
  CH -->|כן| S1["ציון גבוה"]
  CH -->|לא| S2["ציון רגיל"]
  S1 --> SG{"חתימת שגיאה חדשה?"}
  S2 --> SG
  SG --> RANK["דירוג<br/>3 השערות מובילות"]
  RANK --> V["חוקר מאמת בשאילתות<br/>ושולל רכיבים תקינים בנתיב"]
  V --> OUT["ציר זמן, כרטיס שורש<br/>ופעולות מוצעות"]
```

---

## 8. מחזור החיים של פעולה (runbook)

```mermaid
stateDiagram-v2
  state "הוצעה ע״י סוכן" as Proposed
  state "dry-run" as DryRun
  state "ממתינה לאישור" as Pending
  state "נדחתה" as Rejected
  state "בביצוע" as Executing
  state "אימות" as Verifying
  state "הושלמה" as Done
  state "rollback" as RolledBack
  state "מועמדת לאוטומציה" as Candidate
  state "אוטומטית" as Auto

  [*] --> Proposed
  Proposed --> DryRun
  DryRun --> Pending
  Pending --> Rejected: נדחה
  Pending --> Executing: אושר
  Executing --> Verifying
  Verifying --> Done: האימות עבר
  Verifying --> RolledBack: האימות נכשל
  Done --> Candidate: 10 הצלחות, אפס חזרות, סיכון נמוך
  Candidate --> Auto: בעל המערכת מאשר
  Auto --> Executing: מצב תואם
  Auto --> Pending: כישלון אחד מחזיר לאישור ידני
  Rejected --> [*]
  RolledBack --> [*]
```
