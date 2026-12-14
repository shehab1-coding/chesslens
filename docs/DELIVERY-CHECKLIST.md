# Delivery checklist - what is done and what needs a human account

Status after the course-package branch was pushed (PR #1). The live site
builds from `main` and was not touched.

## Done on the branch

- [x] Code split into modules, per-player accuracy fix
- [x] 28 unit tests passing (`npm test`), including 3 QA PGN fixtures
- [x] GPLv3 LICENSE + third-party notices
- [x] Ten diagrams as SVG in `docs/diagrams/` (Use Case, Activity, Class,
      Architecture, Data Model/ERD, Sequence, Object, DFD, Component,
      Deployment) with generators in `docs/diagrams/make/`
- [x] Six Jira tickets divided among the six team members
      (`docs/jira/tickets.md` + ready-to-import CSV)
- [x] Branch `feat/course-package` pushed, PR #1 opened against `main`

## Needs the team (accounts / data only you have)

### 1. Add the CI workflow file (2 minutes, GitHub web UI)
The automation could not push `.github/workflows/ci.yml` (the GitHub App has
no workflows permission). On GitHub: open the `feat/course-package` branch,
Add file -> Create new file -> name it `.github/workflows/ci.yml`, paste:

```yaml
name: CI

on:
  push:
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node-version: [20, 22]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node-version }}
      - name: Syntax-check every browser module
        run: for f in js/*.js; do node --check "$f"; done
      - name: Unit tests
        run: npm test
```

Then confirm the PR shows a green check. There is deliberately no deploy
job, so CI can never publish or break the live site.

### 2. Jira board
- Create the team Jira account/site and a Scrum (or Kanban) project.
- Invite the six members (their email addresses are needed for assignees).
- Import `docs/jira/chesslens-jira-import.csv`
  (Jira settings -> System -> External system import -> CSV), mapping the
  Assignee column to each member's account email, or import without
  assignees and assign CL-1..CL-6 by hand from `docs/jira/tickets.md`.
- Columns: To Do -> In Progress -> In Review -> Done.
  Sprint 1: 15-17 Dec. Do not backdate or mark unfinished work Done:
  CL-1..CL-5 are review-and-merge tickets for code already on the branch.

### 3. Lucidchart diagrams
The diagrams exist as SVG/PNG-ready files, not yet as Lucid documents.
In Lucidchart: create a document per diagram (or one document, one page
each), then either redraw from the SVG reference or insert the SVG image
and add the shapes over it so the document stays editable. Start with the
three named in the task (Use Case, Activity, Class); the other seven are
already drawn if the full list is required. Share the Lucid link with the
team/TA.

### 4. Small confirmations
- [ ] University + faculty line for the README (not in any file yet)
- [ ] Source/licence of the chess-piece SVGs (assumed Cburnett/Wikimedia
      CC BY-SA 3.0 in THIRD-PARTY-NOTICES.md)
- [ ] Supervisor/TA names in the README (د. صفاء صبحي / رحاب أحمد) match
      the section the team is registered with
- [ ] Browser matrix in `tests/fixtures/README.md` filled in by hand
      (Chrome desktop/Android, Safari iOS) - not pre-ticked
- [ ] Merge PR #1 only after CI is green, then re-check the live site
