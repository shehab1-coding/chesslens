# ChessLens - Jira board content

Created **15 December 2026**, one day before the course discussion, to record what is still missing.
It is not backdated and nothing on it is marked Done that was not done.

**Read this before importing.** The code for CL-1, CL-2, CL-3, CL-4 and CL-5 already exists on the branch
`feat/course-package` (commits are named in each description). Those tickets are therefore *review and merge*
work, not *write it from scratch* work. Do not rewrite the history of the board to hide that: if the doctor
asks, the honest answer is "the branch was ready, the board tracks the review and merge".

## How to import

1. `chesslens-jira-import.csv` is in this folder.
2. In Jira: **Settings -> System -> External system import -> CSV**, or on a project: **Issues -> Import issues**.
3. Map `Summary`, `Issue Type`, `Priority`, `Labels`, `Due date`, `Description` and `External issue ID`.
4. `Assignee` is filled with the Arabic name because the team's Jira account emails were not available.
   Either replace each name with the account email in the CSV before importing, or import with the assignee
   column unmapped and set the six assignees on the board afterwards.
5. `Definition of Done` has no default field in Jira: map it to a custom text field if the project has one,
   otherwise leave it out - the same checklist is already inside the description.

## The tickets

### CL-1 - Unit tests for the grading logic: classify, computeAccuracy, isLegalBest

**Assignee:** احمد طارق احمد  |  **Priority:** High  |  **Due:** 2026-12-16  |  **Labels:** tests,quality

**Description**

The project shipped with zero automated tests. The three functions that decide what the user sees are js/analysis.js classify() (move grade), computeAccuracy() (per-player accuracy) and isLegalBest() (the guard that throws away an eval whose bestmove is illegal in that position).

What exists now: tests/analysis.test.mjs plus tests/fixtures.test.mjs, 28 tests, run with `npm test` (node --test, no dependencies). They cover every grade band, the mate cases (missed_mate, mate_delivered, doomed, allowed_mate), the brilliant sacrifice cases, accuracy on a perfect game and on a thrown game, ungraded plies being skipped, and isLegalBest on legal moves, illegal moves, promotions, castling and "(none)".

Already on branch feat/course-package (not merged, main untouched): commit 159eb70. The Definition of Done is review + merge + green CI, not writing it from scratch.

**Definition of Done**

```
[ ] `npm test` passes locally on Node 20 and 22
[ ] every function in js/analysis.js has at least one test
[ ] a reviewer can read a failing test and know which behaviour broke
[ ] tests run in CI on every push (see CL-5)
[ ] merged to main, CI green
```

### CL-2 - Add LICENSE (GPLv3) and third-party notices for the bundled Stockfish engine

**Assignee:** ابرام نادي كرم  |  **Priority:** High  |  **Due:** 2026-12-16  |  **Labels:** licence,legal

**Description**

The README called the project open source but the repository had no licence file at all, and lib/ ships Stockfish.js 19 (GPLv3, (c) Chess.com LLC) plus chess.js 1.4.0 (BSD-2-Clause). Distributing a GPLv3 engine as part of the page means the distributed work is GPLv3.

What exists now: LICENSE (verbatim GNU GPL v3) and THIRD-PARTY-NOTICES.md listing every bundled component, its owner, its licence, its source link, and the two public services called at runtime (chess.com API, Lichess cloud-eval) with what is sent to each. The piece set is the Cburnett set (CC BY-SA 3.0) and is attributed.

Already on branch feat/course-package (not merged, main untouched): commit a89e797. The Definition of Done is review + merge + green CI, not writing it from scratch.

**Definition of Done**

```
[ ] LICENSE is the unmodified GPLv3 text
[ ] every file in lib/ and pieces/ appears in THIRD-PARTY-NOTICES.md with owner + licence + source
[ ] README links to both files
[ ] the team confirms the real source of pieces/*.svg (Cburnett/Wikimedia assumed)
[ ] merged to main
```

### CL-3 - Correct the README: privacy claim, team, how to run, tests, licence

**Assignee:** اشرف ناجي قيصر  |  **Priority:** Medium  |  **Due:** 2026-12-16  |  **Labels:** docs

**Description**

Three claims in the README did not match the code:
1. "nothing leaves your machine" - a position Lichess already has cached is sent to lichess.org/api/cloud-eval, and usernames go to the chess.com / Lichess APIs.
2. "drag your games from chess.com" - the site fetches them by username, nothing is dragged.
3. "open source" - there was no licence file behind it.

Also missing: the team table with student IDs, the supervisor and TA, how to run the site locally (it must be served over HTTP because of ES modules and the Web Worker), how to run the tests, the project structure, and an honest "known limits" section.

Already on branch feat/course-package (not merged, main untouched): commit 929729f. The Definition of Done is review + merge + green CI, not writing it from scratch.

**Definition of Done**

```
[ ] every feature bullet can be traced to code that does it
[ ] no claim about privacy or hosting that the code contradicts
[ ] team table with all six IDs, supervisor Dr. Safaa Sobhy, TA Rehab Ahmed
[ ] local run instructions that actually work from a clean clone
[ ] merged to main
```

### CL-4 - Split js/game.js (1009 lines) into modules

**Assignee:** شهاب محمود السيد  |  **Priority:** High  |  **Due:** 2026-12-15  |  **Labels:** refactor,maintainability

**Description**

One file held the app state, the engine plumbing, the grading logic, the rendering, the sound and the event wiring, so nothing could be tested or reviewed on its own.

Split into: js/state.js (shared state + constants), js/engine.js (Stockfish worker, search queue, rebuild-on-stuck), js/analysis.js (pure grading, no DOM), js/board.js (rendering, navigation, coach bubble, free board, drag & drop), js/sound.js (WebAudio) and js/game.js (load + analysis pipeline + wiring, now ~230 lines).

No behaviour change: headless Chrome dumps of index.html, game.html?demo=1 and game.html?free=1 are byte-identical to main before the split.

Already on branch feat/course-package (not merged, main untouched): commit aece1aa. The Definition of Done is review + merge + green CI, not writing it from scratch.

**Definition of Done**

```
[ ] no module over 350 lines
[ ] js/analysis.js imports neither the DOM nor the state
[ ] every page renders exactly as before (screenshot or DOM diff attached to the PR)
[ ] live site still works after merge (check the deployed URL, not just localhost)
[ ] merged to main
```

### CL-5 - GitHub Actions CI: syntax-check every module and run the unit tests

**Assignee:** فهد بكر بخيت  |  **Priority:** High  |  **Due:** 2026-12-16  |  **Labels:** ci,devops

**Description**

Nothing checked the repository before a push, so a typo could reach main and the live site.

What exists now: .github/workflows/ci.yml runs on every push and pull request, on Node 20 and 22, with read-only permissions: `node --check` on every file in js/, then `npm test`. There is deliberately no deploy job - the site keeps building from main through GitHub Pages, so a red build can never publish a half-finished branch or take the site down.

Already on branch feat/course-package (not merged, main untouched): commit fe9a666. The Definition of Done is review + merge + green CI, not writing it from scratch.

**Definition of Done**

```
[ ] the workflow runs on a pull request and shows a green check
[ ] a deliberately broken js/ file makes it fail (test it once, then revert)
[ ] no workflow touches GitHub Pages or main directly
[ ] branch protection on main requires this check (optional but recommended)
[ ] merged to main
```

### CL-6 - QA pass: demo PGNs, browser matrix, mobile check (optional sixth ticket)

**Assignee:** عمر علي مهدي  |  **Priority:** Medium  |  **Due:** 2026-12-17  |  **Labels:** qa,optional

**Description**

Extra ticket so the sixth member has a real slice. It is not in the study guide's list of gaps - drop it if the board must stay at five.

Done on the branch: tests/fixtures holds three PGNs (clean win, Opera Game queen sacrifice, missed mate in one) with an expectations table in tests/fixtures/README.md, checked by tests/fixtures.test.mjs in npm test. Still manual: walk the site on Chrome desktop, Chrome Android, Safari iOS (import, analyze, navigate, free board, drag a piece, flip the board) and fill in the matrix in that README - do not pre-tick it.

**Definition of Done**

```
[x] three PGN fixtures in tests/fixtures with expectations
[x] the expectations are checked by a test, not by eye
[ ] browser matrix filled in (Chrome desktop, Chrome Android, Safari iOS) with pass/fail per flow
[ ] every failure found is either fixed or filed as its own ticket
[ ] merged to main
```

## Board settings to use

| Setting | Value |
|---|---|
| Project type | Scrum (or Kanban if the doctor prefers) |
| Columns | To Do -> In Progress -> In Review -> Done |
| Sprint | Sprint 1 - 15 Dec to 17 Dec |
| Workflow | Task: To Do -> In Progress -> In Review -> Done |

The five tickets the study guide asks for are CL-1 to CL-5. CL-6 is an extra slice for the sixth member and
can be deleted if the board has to stay at exactly five.
