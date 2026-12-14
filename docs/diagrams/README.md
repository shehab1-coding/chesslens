# Diagrams

Ten diagrams, drawn from the code that is actually in this repository, not from imagination. Every element can be
traced back to a file and a function name, which is what makes them safe to defend in the discussion.

| File | What it answers | Built from |
|---|---|---|
| `01-use-case.png` | who uses the site and what they can do | `index.html`, `game.html`, `js/home.js`, `js/game.js` |
| `02-activity.png` | what happens between "Analyze" and the grades on screen | `js/game.js` `analyze()`, `js/analysis.js` |
| `03-class.png` | which modules exist and who calls whom | the seven files in `js/` plus `lib/chess.js` |
| `04-architecture.png` | what runs where: browser, worker, storage, external APIs | the module graph and the two `fetch()` calls |
| `05-data-model.png` | what the app stores and what it only keeps in memory (ERD-shaped) | `sessionStorage` write in `home.js`, state in `js/state.js` |
| `06-sequence.png` | the order of calls in one analysis | `js/home.js`, `js/game.js`, `js/engine.js`, `js/analysis.js`, `js/board.js` |
| `07-object.png` | one concrete analyzed game as objects in memory | state shapes in `js/state.js` and `js/analysis.js` |
| `08-dfd.png` | where data enters, how it flows, and what is stored (level 1) | the two `fetch()` calls, `sessionStorage`, in-memory state |
| `09-component.png` | the replaceable parts and their interfaces | the module graph in `js/` plus `lib/` |
| `10-deployment.png` | what runs where: Pages, browser tab, worker, APIs | GitHub Pages hosting and `.github/workflows/ci.yml` |

Each diagram is a PNG (to hand in or paste into the report) and an SVG (crisp at any size). The generators are in
`make/`: `dlib.py` has the drawing primitives, `d1.py` draws diagrams 1 and 2, `d2.py` draws 3, 4 and 5, `d3.py` draws 6 to 10.
They need only matplotlib, so the team can regenerate them after any change:

```bash
cd docs/diagrams/make && python3 d1.py && python3 d2.py && python3 d3.py
```

## How to use them in the discussion

- **Use case.** The `«include»` arrows are the point: the player triggers "Analyze the game" and the app *always*
  evaluates positions, classifies moves and computes accuracy. Nobody triggers those three directly, which is why
  they sit on the right of the boundary.
- **Activity.** The two decisions that are easy to be asked about: why a position that is already over never reaches
  the engine (mate/stalemate is decided by `terminalEval()`), and why there is a second pass at depth + 6 (mistakes,
  blunders and brilliants are re-checked before they are shown).
- **Class.** `Analysis` imports neither the DOM nor the state. That single fact is why `npm test` can grade it in
  Node, and it is the cleanest answer to "how do you know the grading works?".
- **Architecture.** There is no backend of ours. The browser tab is the whole application, the engine runs in a Web
  Worker, and the only traffic is two public read-only APIs.
- **Data model.** Nothing is persisted except the chosen game, and only in `sessionStorage` for that tab. There is no
  database to lose, and every grade is recomputed from the PGN each time.
- **Sequence / DFD.** The same analysis told two ways: call order over time, and data transformation. The engine
  loop and the cloud-eval shortcut appear in both.
- **Object.** One finished analysis with concrete values, so the class diagram's boxes can be pointed at as
  real instances with multiplicities.
- **Component / Deployment.** Component is about replaceable parts in the code; deployment is about nodes at
  runtime. The CI node deliberately has no deploy arrow to the live site.

## Honest limits of these diagrams

- `03-class.png` is a **module** diagram in class-diagram notation: JavaScript here has no class inheritance, so
  boxes are modules and functions are operations. Only `Chess` and `Engine` are real ES classes.
- The activity diagram shows one analysis pass; it does not try to show the DOM updates after each progress tick.
- `05-data-model.png` is an ERD-shaped view of in-memory structures, not of a database schema, because there is no
  database.
