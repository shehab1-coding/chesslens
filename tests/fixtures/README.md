# QA fixtures (CL-6)

Three demo games with expectations that `tests/fixtures.test.mjs` checks in
`npm test`, so a regression in parsing, replay or sacrifice detection fails CI
instead of reaching the discussion.

| Fixture | What it proves | Expectation |
|---|---|---|
| `clean-win.pgn` | short forced mate | 7 plies, final position is checkmate, `terminalEval` returns mate 0 |
| `sacrifice.pgn` | Opera Game queen sacrifice | 33 plies, `16. Qb8+` is detected by `isSacrifice`, final position is checkmate |
| `missed-mate.pgn` | mate in one not played | 10 plies, `4. Qxf7#` was legal and mating at ply 6, the played `4. Qd1` was not |

## Manual browser matrix (fill in during QA, do not pre-tick)

| Check | Chrome desktop | Chrome Android | Safari iOS |
|---|---|---|---|
| Import by chess.com username | [ ] | [ ] | [ ] |
| Paste PGN and analyze | [ ] | [ ] | [ ] |
| Grades, eval bar, coach text render | [ ] | [ ] | [ ] |
| Free board: legal moves only, flip works | [ ] | [ ] | [ ] |
| Layout at 360px width, no overlap | [ ] | [ ] | [ ] |
