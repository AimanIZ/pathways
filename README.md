# ◈ Pathways — A Web-Based Progression System for Programming Skill Development Using Competency-Gated Progression

Final Year Project — Bachelor of Computer Science (Hons.) Netcentric Computing

Learners follow a structured programming track (C Programming / Web Development) split into three phases —
**Foundations → Core Concepts → Applied Practice**. Each phase gates progression behind a **randomised
competency quiz**; failing the gate triggers a **Weighted Decision Matrix (WDM)** remedial recommendation.
Progress is tracked on a personal dashboard (streaks, scores, study time, estimated completion), and learners
receive **Nodemailer** email notifications (inactivity reminders, milestones, weekly summaries).

---

## Tech stack (as specified in the proposal, Ch. 2.5 & 3)

| Layer     | Technology                          | Where                    |
| --------- | ----------------------------------- | ------------------------ |
| Frontend  | **React.js** (Vite, React Router)   | `client/`                |
| Backend   | **Node.js + Express.js** (REST API) | `server/`                |
| Database  | **MySQL** (works with MariaDB)      | `database/schema.sql`    |
| Email     | **Nodemailer**                      | `server/src/services/`   |
| Auth      | **JWT** (jsonwebtoken + bcryptjs)   | `server/src/middleware/` |
| IDE       | **Visual Studio Code**              | —                        |

> ⚠️ Note: the stack is **JavaScript** (Node.js / React / Express) — *not* Java the language.
> The report states “the use of JavaScript both on the client and server side”.

```
progression-system/
├── package.json            # npm workspaces + `npm run dev` (runs API + web together)
├── database/
│   ├── schema.sql          # MySQL schema (matches the ERD in the report)
│   └── seed.sql            # Base seed; the curriculum migration finalises 53 resources and 180 questions
├── server/
│   ├── .env.example        # copy to .env and adjust
│   └── src/
│       ├── index.js        # Express app, auto-seed, scheduler startup
│       ├── db.js           # mysql2 connection pool
│       ├── seed.js         # applies schema.sql + seed.sql
│       ├── middleware/auth.js      # JWT + admin guards
│       ├── routes/         # auth, tracks, quiz (gate + WDM), dashboard, notifications, admin
│       ├── services/
│       │   ├── wdm.js      # ⭐ Weighted Decision Matrix recommender
│       │   ├── streak.js   # streak calculation + activity log
│       │   └── email.js    # Nodemailer (SMTP or console mode) + templates
│       └── scheduler.js    # inactivity + weekly email jobs
└── client/                 # React (Vite) — pages/, components/, context/, api/
```

---

## Getting started (VS Code)

**Prerequisites**

1. **Node.js 18+** — <https://nodejs.org>
2. **MySQL** — easiest on Windows: **XAMPP** (start the *MySQL* module) or a native MySQL/MariaDB install.

**Steps**

```bash
# 1. open the project folder in VS Code, then in the integrated terminal:
npm install

# 2. configure the API
cp server/.env.example server/.env     # on Windows: copy server\.env.example server\.env
```

Edit `server/.env` if your MySQL credentials differ from the defaults. Two options:

- **Option A — XAMPP root:** set `DB_USER=root`, `DB_PASS=` (empty), keep `DB_NAME=progression_db`.
- **Option B — dedicated app user (matches `.env.example`):** in MySQL/phpMyAdmin run:
  ```sql
  CREATE USER 'appuser'@'localhost' IDENTIFIED BY 'apppass123';
  GRANT ALL PRIVILEGES ON progression_db.* TO 'appuser'@'localhost';
  FLUSH PRIVILEGES;
  ```

```bash
# 3. For a new database, initialise it via phpMyAdmin
#    → import database/schema.sql then database/seed.sql
#    For an existing Pathways database, skip these imports.

# 4. run everything (API on :3001 + web app on :5173)
npm run dev
```

Open **http://localhost:5173** — the Vite dev server proxies all `/api` calls to Express, so there are no CORS
issues in development.

**Useful commands**

| Command                | What it does                                  |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | API + web app together                        |
| `npm run seed`         | Rebuild the database from scratch (drops all) |
| `npm run migrate`      | Upgrade the existing database without reseeding |
| `npm run build`        | Production build of the React client          |
| `npm run demo`         | Start a separate local FYP presentation instance |

Startup also runs the additive migrations, including the curriculum update.

**Demo accounts (created by the seed)**

| Role    | Email                     | Password     |
| ------- | ------------------------- | ------------ |
| Learner | `learner@progression.com` | `Learner@123`|
| Admin   | `admin@progression.com`   | `Admin@123`  |

---

## FYP presentation mode

1. Start MySQL and run `npm run demo` from the project root. The MySQL account needs permission to create and remove an isolated demo database.
2. On the regular local app, sign in as an administrator and click **Open presentation demo** on the admin overview. This opens the separate demo and signs you into its presenter account. You can also open [the local presentation site](http://127.0.0.1:5174) directly and use the temporary credentials printed in the terminal.
3. Open **Learning tracks → C Programming**. Foundations is ready to quiz after preparation. Core Concepts and Applied Practice are locked.
4. Start the Foundations quiz, click **Prepare 4/10**, and use **Submit answers**. Open a recommendation's **Score breakdown** and show that Core Concepts remains locked.
5. Return to the phase, start a fresh quiz, choose **Prepare 10/10**, and submit. Continue to Core Concepts or show the updated dashboard. The **Prepare 6/10** and **Prepare 7/10** buttons let you show the passing boundary.
6. To reset, stop the launcher with **Ctrl+C**, then run it again and sign in with the new credentials.

The presentation launcher uses a new database and separate local ports. It disables SMTP and the background notification scheduler. If it is forcibly terminated, a temporary demo database may remain, and restarting still creates a fresh one.

### Hosted presentation

Deploy the same Git commit to two Vercel projects. Give the main project and the presentation project separate databases, database credentials, and JWT secrets. The presentation database name must match `pathways_demo_<24 lowercase hex characters>`. Prepare it with the normal schema, curriculum and migrations, plus `database/demo-handoffs.sql`, and provision a fictional learner.

Set `PATHWAYS_DEMO_ORIGIN` to the presentation site's origin and `PATHWAYS_DEMO_HANDOFF_SECRET` to the same random secret of at least 32 characters in both projects. Set `VITE_PATHWAYS_HOSTED_DEMO=1` on the main project. On the presentation project set `PATHWAYS_ADMIN_ORIGIN` to the main site's origin, `PATHWAYS_FYP_DEMO=1`, and `PATHWAYS_DEMO_LEARNER_ID` to the fictional learner's ID. For TiDB Cloud set `DB_TLS=1` in both projects. The local presentation launcher remains available independently.

---

## How the competency gate works

1. **Enroll** in a track → phase 1 becomes `unlocked`, later phases stay `locked`.
2. **Study** the phase: complete all curated content items (YouTube/freeCodeCamp videos, MDN &
   GeeksforGeeks articles, practice). Time on the phase page is tracked via a 30 s heartbeat.
3. **Quiz** (unlocked only when 100 % of the content is done): 10 distinct questions are drawn
   **at random** from the phase's bank of 30, option order is shuffled per attempt, and answers are
   graded **server-side** (the correct answer is never sent to the browser).
4. **Pass** (at least 7 out of 10): the next phase unlocks, a first-pass milestone notification is generated if enabled, and on the
   final phase — the track is marked complete.
5. **Fail**: the attempt is stored (score, time, per-topic misses) and the **WDM engine** returns the
   top-3 remedial resources with a transparent, per-criterion score breakdown.

## Weighted Decision Matrix (`server/src/services/wdm.js`)

On a failed attempt, every content item in the phase is scored as a candidate alternative:

| Criterion                   | Weight | Signal used                                                                 |
| --------------------------- | :----: | --------------------------------------------------------------------------- |
| Topic match                 |  0.35  | does the resource cover the topics the learner missed (ranked by misses)?   |
| Attempt-based depth         |  0.25  | 1st fail → core review (depth 2–3); repeated fails → deeper (depth 4–5)     |
| Time-on-content fit         |  0.25  | little time → re-learn (video/article); lots of time → hands-on practice    |
| Phase-level fit             |  0.15  | early phases favour video; later phases favour practice                     |

`composite = Σ weight × score` — the UI shows the full breakdown table so learners can see *why*
a resource was recommended (transparency is a core requirement in the report, Ch. 2.4.4).

## Email notifications (`services/email.js` + `scheduler.js`)

| Type         | Trigger                                                        |
| ------------ | -------------------------------------------------------------- |
| `milestone`  | Phase gate passed / track completed (immediate)                |
| `inactivity` | No activity for `INACTIVITY_DAYS` (default 3) — checked every 6 h |
| `weekly`     | Every Sunday 09:00 — phases completed, quizzes, avg score, streak |

- Set `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` in `server/.env` to send real mail (e.g. Gmail App Password,
  port 587, or your university SMTP).
- **Leave `SMTP_HOST` empty for development** — emails are printed to the API terminal instead, and
  still recorded in the `notifications` table (shown in the *Notifications* page).
- Learners can toggle each type on the Notifications page (`PUT /api/notifications/settings`).

## REST API overview

| Method | Endpoint                                   | Purpose (auth)                     |
| ------ | ------------------------------------------ | ---------------------------------- |
| POST   | `/api/auth/register` · `/api/auth/login`   | create account / JWT login         |
| GET    | `/api/auth/me`                             | current user (JWT)                 |
| GET    | `/api/tracks`                              | public track list                  |
| POST   | `/api/tracks/:id/enroll`                   | enroll in a track (JWT)            |
| GET    | `/api/tracks/:id`                          | track + phase progress (JWT)       |
| GET    | `/api/tracks/:tid/phases/:pid/content`     | content items + completion (JWT)   |
| POST   | `/api/tracks/content/:id/complete`         | toggle content completion (JWT)    |
| POST   | `/api/tracks/progress/heartbeat`           | add study seconds (JWT)            |
| GET    | `/api/phases/:id/quiz`                     | gate check + randomised quiz (JWT) |
| POST   | `/api/phases/:id/quiz/submit`              | grade, unlock, or WDM (JWT)        |
| GET    | `/api/phases/:id/attempts`                 | attempt history (JWT)              |
| GET    | `/api/dashboard`                           | streaks, stats, per-track view (JWT)|
| GET    | `/api/notifications` · PUT `…/settings`    | email history / preferences (JWT)  |
| GET    | `/api/admin/stats`                         | admin overview (JWT+admin)         |
| GET/POST/PUT/DELETE | `/api/admin/content[/:id]`   | content CRUD (admin)               |
| GET/POST/PUT/DELETE | `/api/admin/questions[/:id]` | question bank CRUD (admin)        |
| GET/PUT/DELETE      | `/api/admin/users[/:id]`     | user management (admin)            |

## Seeded learning content

- **C Programming** — Foundations (K&R Dr. Chuck full course, GfG data types/operators/loops/functions),
  Core Concepts (pointers, arrays, strings, structs, dynamic memory, file I/O), Applied Practice
  (recursion, linked lists, sorting, C11 reference, Valgrind, CSES).
- **Web Development** — Foundations (freeCodeCamp HTML/CSS + JS full courses, MDN, GfG), Core Concepts
  (Flexbox, Grid, DOM, events, ES6, Web Storage), Applied Practice (Node, Fetch, REST, React, OWASP XSS,
  npm, freeCodeCamp backend certification).

All content is editable through **Admin → Content** (title, URL, source, topic tag, depth, type, active),
and every quiz question through **Admin → Question bank** — matching the *centralised deployment of
changes* requirement in the report.

## Mapping to the report

| Report requirement                                   | Implementation                                  |
| ---------------------------------------------------- | ----------------------------------------------- |
| ≥ 2 tracks × 3 phases (1.4)                          | 2 tracks × 3 phases, seeded                      |
| Multi-source curated content (1.4)                   | YouTube/freeCodeCamp/MDN/GeeksforGeeks/practice |
| Competency-gated progression (1.4, 2.3)              | `quiz.js` gate check + pass threshold            |
| Randomised quiz from question bank (1.2, 3.4.3)      | shuffle draw of `quiz_size` + option shuffling   |
| WDM remedial recommendation (2.4.3)                  | `services/wdm.js` (4 weighted criteria)          |
| Personal dashboard: phases, scores, streaks (1.4)    | `dashboard.js` + streaks + Recharts              |
| Expected completion date (3.4.2)                     | per-track ETA from actual pace                   |
| Email notifications (1.4, 2.5.3)                     | Nodemailer: inactivity / milestone / weekly      |
| JWT authentication (2.5.5)                           | `middleware/auth.js`                             |
| Admin: dashboard, content, quiz bank, users (3.3.1)  | `/api/admin/*` + `/admin/*` pages                |
| MySQL database with the 7 ERD entities (3.4.2)       | `database/schema.sql`                            |
