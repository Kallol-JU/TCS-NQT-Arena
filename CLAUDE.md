# TCS NQT Arena — Build Spec (Private 2-User Full-Mock Platform)

Build a clean, functional, zero-fluff private TCS NQT mock test platform for exactly 2 users (me and my friend). Prioritize **exam realism, strict timing, reliable coding execution, and accurate stats** over flashy landing-page aesthetics.

## 1. Tech Stack

- **Client (`client/`):** React + Vite + Tailwind CSS + `react-router-dom` + Axios + `@monaco-editor/react` (with all AI/autocomplete disabled) + Recharts (for trend charts). Deployed on Vercel (keep `client/vercel.json` SPA rewrite intact).
- **Server (`server/`):** Node.js + Express + MongoDB (Mongoose) + JWT auth + bcryptjs. CORS configured for local Vite (`5173`) and production Vercel URL via `CLIENT_URL` env var.
- **No public signup.** Seed exactly 2 accounts via `server/src/scripts/seedUsers.js` reading `USER1_*` / `USER2_*` from `.env` (with clean fallback dev defaults printed in console if unset).

## 2. Exact TCS NQT Exam Rules (Enforce Strictly)

Only **full mocks** are allowed — no partial/sectional practice mode.

- **No negative marking.**
- **Strict sequential section locking:** Each section has its own countdown timer. When time hits `00:00` (or the user clicks Submit Section), auto-save and immediately advance to the next section. **Zero backtracking** to completed sections (enforce on both client UI and server attempt state).
- **Section order & exact counts/durations (190 min total):**
  1. `numerical` — Part A: Numerical Ability — 20 MCQs, 25 min, `calculatorEnabled: true`
  2. `verbal` — Part A: Verbal Ability — 25 MCQs, 25 min, `calculatorEnabled: false`
  3. `reasoning` — Part A: Reasoning Ability — 20 MCQs, 25 min, `calculatorEnabled: false`
  4. `advanced_qr` — Part B: Advanced Quantitative & Reasoning — 15 MCQs, 25 min, `calculatorEnabled: true`
  5. `coding` — Part B: Advanced Coding — 2 problems, 90 min, `calculatorEnabled: false`

- **TCS iON Role Target Bands (show on ResultPage & LeaderboardPage):**
  - **Ninja:** Numerical >= 12, Verbal >= 15, Reasoning >= 12
  - **Digital:** Numerical >= 15, Verbal >= 18, Reasoning >= 15, Adv Q&R >= 8, Coding fully passed >= 1
  - **Prime:** Numerical >= 17, Verbal >= 20, Reasoning >= 17, Adv Q&R >= 11, Coding fully passed == 2

## 3. Mock JSON Contract (`server/src/data/mocks/*.json`)

Mocks are stored **only on the server** as `mock-01.json`, `mock-02.json`, etc.

- Dynamically read all `.json` files in `server/src/data/mocks/` so dropping a new file adds it automatically with zero code changes.
- **Never send** `correctIndex`, `solution`, `hiddenCases`, or `referenceSolution` to the client during an active exam. Send them only after the attempt is marked `completed` (for `ResultPage`).
- Support an included sample `mock-01.json` stub (or seed 1 minimal test mock with 2-3 questions per section if none exist? Actually, keep section loading dynamic so it gracefully loads real 80+2 JSON files, and add a small `mock-smoke-test.json` flagged `isSmokeTest: true` if needed for testing).

## 4. Coding Compiler (`judgeService.js` & `CodingEditor.jsx`)

Do **NOT** use `emkc.org/api/v2/piston` (public API is whitelist-only).
Use **OnlineCompiler.io** via its Judge0-compatible endpoint:

- Env vars: `COMPILER_BASE_URL=https://api.onlinecompiler.io/api/judge0`, `COMPILER_API_KEY=...`
- Send `X-Auth-Token: <COMPILER_API_KEY>` header.
- Supported languages: C, C++, Java, Python 3 (map language keys to Judge0 language IDs cleanly in one config object).
- **Proxied through `server/src/routes/compiler.js`:**
  - `POST /api/compiler/run` — Runs user code against `sampleCases` (plus optional `customStdin`). Returns stdout, stderr, compile output, time, memory, and per-case pass/fail.
  - `POST /api/compiler/submit` — Runs user code against **all `hiddenCases`**, computes exact pass count (e.g., `6/7 passed`, `fullyPassed: boolean`), saves latest code + verdict to the active `Attempt`, and returns only case counts/verdicts (never leak hidden inputs/outputs!).
- **Exact stdout comparison:** Normalize `\r\n` -> `\n`, trim trailing whitespace on each line and trailing empty lines at EOF. Anything extra (like `"Enter a number:"`) must FAIL.
- **Editor realism (`CodingEditor.jsx`):**
  - Disable autocomplete & suggestions in Monaco: `quickSuggestions: false`, `suggestOnTriggerCharacters: false`, `parameterHints: { enabled: false }`, `tabCompletion: "off"`, `inlineSuggest: { enabled: false }`, `minimap: { enabled: false }`.
  - Split pane: left = problem statement, input/output format, constraints, sample cases; right = language selector, editor, custom stdin toggle, `Compile & Run`, `Submit Code`, test case status pills.
  - Persist code per problem in `localStorage` + auto-save to backend every 30s and before section timeout.

## 5. On-Screen Scientific Calculator (`ScientificCalculator.jsx`)

Match the TCS iON floating calculator:

- Draggable floating modal with minimize/close button, shown **only** when `calculatorEnabled === true`.
- **Click-only input by default** (no keyboard typing into display) with a small toggle if user wants keyboard during debugging.
- Functions: `0–9`, `.`, `+ − × ÷`, `=`, `C`, `CE`, `←`, `±`, `%`, `√`, `∛`, `1/x`, `x²`, `x³`, `xʸ`, `log`, `ln`, `eˣ`, `10ˣ`, `sin/cos/tan`, `sin⁻¹/cos⁻¹/tan⁻¹`, `Deg/Rad` toggle, `n!`, `π`, `e`, `(`, `)`, `MC`, `MR`, `MS`, `M+`, `M-`.
- Clean error handling (`Divide by zero`, `Invalid input`).

## 6. TCS iON Exam UI (`ExamPage.jsx` & `QuestionPalette.jsx`)

- Top bar: Mock title, current section pill + locked badges for past/future sections, live countdown timer (`MM:SS`, turns amber < 5 min, red < 1 min), calculator toggle button (when allowed).
- Question Palette status colors (exact 5 states):
  - Not Visited (grey)
  - Not Answered (red)
  - Answered (green)
  - Marked for Review (purple)
  - Answered & Marked for Review (purple with green dot — **counts as answered on submit**)
- Action buttons: `Mark for Review & Next`, `Clear Response`, `Save & Next`, and `Submit Section` (with confirmation modal).
- Track `timeSpentSec` per section and per question.
- Warn on `beforeunload` / tab close during active exam. Resume active attempt cleanly if page accidentally refreshes (timer calculated from server `sectionStartedAt` timestamp, never reset on refresh).

## 7. Backend API Routes

- `POST /api/auth/login` -> JWT + user info
- `GET /api/auth/me`
- `GET /api/mocks` -> list of available full mocks + each user's attempt status
- `POST /api/attempts/start` -> creates attempt with `currentSectionIndex: 0`, `sectionStartedAt: now`
- `GET /api/attempts/:attemptId` -> returns active attempt + current section questions (stripped of secrets) or full review if `completed`
- `PUT /api/attempts/:attemptId/answer` -> saves MCQ selection & review status
- `POST /api/attempts/:attemptId/advance-section` -> locks current section, computes section score server-side, advances to next (or finalizes attempt after `coding`)
- `POST /api/compiler/run` & `POST /api/compiler/submit`
- `GET /api/stats/leaderboard` -> head-to-head comparison of both users across all completed mocks (avg MCQ score, coding pass rate, role badge history, best mock, avg time per section)
- `GET /api/stats/mock/:mockId` -> side-by-side comparison for a specific mock

## 8. Implementation Order

1. `server/` models, `seedUsers.js`, mock loader, auth, attempt state machine, and `judgeService.js`.
2. `client/` auth + Dashboard + Instructions + `ExamPage` with `SectionTimer` and `QuestionPalette`.
3. `ScientificCalculator.jsx` and `CodingEditor.jsx`.
4. `ResultPage.jsx` (full solutions review after completion) and `LeaderboardPage.jsx` (side-by-side user stats + Recharts trend graph).
5. Verify both `npm run build` (client) and server startup with zero errors.
