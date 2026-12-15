# Third-party notices — ChessLens

ChessLens ships other people's work inside the browser page. This file lists what is bundled, under
which licence, and where it came from. It exists because the engine is GPLv3: anyone who receives the
site has the right to the corresponding source and to the licence text.

## 1. Stockfish 19 (chess engine) — GPLv3

| File | What it is |
|---|---|
| `lib/stockfish-19-lite-single.js` + `lib/stockfish-19-lite-single.wasm` | Stockfish.js 19 build (NNUE, single-threaded, lite net), run as a Web Worker |
| `lib/stockfish.js` | Fallback build of the same engine (asm.js/older wasm) used when the 19 build fails to boot |

* Copyright: Stockfish — T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors.
  Stockfish.js 19 build — (c) 2026, Chess.com, LLC (<https://github.com/nmrugg/stockfish.js>).
  Multi-variant build — Daniel Dugovic and contributors; compiled to JS/WASM by Niklas Fiekas.
  Neural networks by Chris Bao (sscg13).
* Licence: **GNU General Public License, version 3** (full text in `LICENSE`).
* Source: <https://github.com/official-stockfish/Stockfish> and <https://github.com/nmrugg/stockfish.js>.
* Because these files are distributed as part of this repository, the repository as a whole is
  distributed under GPLv3. The unminified sources of the engine are available at the links above.

## 2. chess.js 1.4.0 (chess rules, PGN parsing) — BSD-2-Clause

| File | What it is |
|---|---|
| `lib/chess.js` | Bundled ES module build of chess.js 1.4.0 (via jsDelivr/Rollup) |

* Copyright: (c) 2024, Jeff Hlywa and contributors (<https://github.com/jhlywa/chess.js>).
* Licence: BSD-2-Clause. Redistribution in source and binary form is permitted provided the copyright
  notice and the licence conditions are kept. The original header in `lib/chess.js` is preserved.

## 3. Piece artwork — `pieces/*.svg`

The twelve SVG piece images are the standard "Cburnett" chess set used by Wikipedia/Wikimedia and
Lichess, by Colin M.L. Burnett.

* Licence: **CC BY-SA 3.0** (attribution + share-alike), see
  <https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces>.
* The team must keep this attribution in the README, and any modified piece set stays under the same
  licence. If the files actually came from somewhere else, replace this entry with that source's terms.

## 4. Services called at runtime (no code bundled)

| Service | Use | Terms |
|---|---|---|
| `api.chess.com` public API | read a player's public game archive by username | chess.com API terms |
| `lichess.org/api/cloud-eval` | evaluation of well-known positions | Lichess API terms |

No account, no API key and no personal data are sent; the request carries a username or a FEN position.
The FEN of a position you are analysing is sent to Lichess when that position is already in their cloud
cache. The site works with the local engine alone if that call is blocked.
