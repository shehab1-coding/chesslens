"""Diagrams 6-10: sequence, object, DFD, component, deployment.

Drawn from the shipped code, same style as d1.py / d2.py.
Run:  python3 d3.py   (needs only matplotlib)
"""
from dlib import *


def sequence():
    W, H = 17.5, 11
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Sequence Diagram",
          "one analysis, from picking a game to the grades on screen")
    actors = [("Player", 1.1), ("HomePage\njs/home.js", 3.0),
              ("sessionStorage", 4.9), ("GameController\njs/game.js", 6.9),
              ("Chess\nlib/chess.js", 8.8), ("Engine\njs/engine.js", 10.6),
              ("Stockfish /\nLichess", 12.4), ("Analysis\njs/analysis.js", 14.2),
              ("BoardView\njs/board.js", 16.1)]
    top, bot = 9.35, 0.7
    xs = {}
    for name, x in actors:
        xs[name] = x
        rbox(ax, x - 0.72, top, 1.44, 0.75, name, fc=FILL2, size=7.6, weight="bold")
        ax.plot([x, x], [bot, top], color=LINE, lw=1.0, ls=(0, (4, 3)), zorder=1)
    P, HP, SS, GC, CH, EN, SF, AN, BV = [a[0] for a in actors]
    msgs = [
        (P, HP, "enter username / paste PGN"),
        (HP, SS, "store chosen game (chesslens.game)"),
        (P, GC, "open game.html, press Analyze"),
        (GC, SS, "load PGN"),
        (GC, CH, "loadPgn(), replay: FEN per ply"),
        (GC, EN, "evaluate(fen, depth 20)  [loop 0..n]"),
        (EN, SF, "UCI search / cloud-eval lookup"),
        (SF, EN, "bestmove + eval (cp / mate)"),
        (EN, GC, "eval per position"),
        (GC, AN, "classify() each move, re-check critical at depth + 6"),
        (AN, GC, "grades + accuracy per player"),
        (GC, BV, "render(): board, eval bar, badges, coach, best line"),
        (BV, P, "grades on screen; navigate / free board"),
    ]
    y = 8.9
    for a, b, label in msgs:
        arrow(ax, (xs[a], y), (xs[b], y), label=label, lsize=7.2,
              ldy=0.17, lw=1.0)
        y -= 0.62
    text(ax, W / 2, 0.35, "The engine loop runs once per position; terminal positions "
         "(mate / stalemate) skip the engine and are graded by terminalEval().",
         size=8.4, color=MUTED, style="italic")
    save(fig, "06-sequence")


def objbox(ax, x, y, w, h, head, lines, fc=FILL):
    sbox(ax, x, y, w, h, "", fc=fc)
    ax.plot([x, x + w], [y + h - 0.62, y + h - 0.62], color=INK, lw=1.1, zorder=4)
    text(ax, x + w / 2, y + h - 0.31, head, size=8.6, weight="bold")
    # underline the instance name, UML object-diagram style
    ax.plot([x + w / 2 - 1.15, x + w / 2 + 1.15], [y + h - 0.5, y + h - 0.5],
            color=INK, lw=0.9, zorder=5)
    text(ax, x + 0.18, y + h - 0.95, lines, size=7.9, ha="left", va="top")


def object_diagram():
    W, H = 15, 10
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Object Diagram",
          "one concrete analyzed game, as the objects exist in memory after Analyze")
    objbox(ax, 0.5, 6.2, 4.2, 2.9, "gameRecord : GameRecord",
           "pgn = \"1. e4 e5 2. Nf3 ...\"\nwhite = \"SHEHAB713\"\nblack = \"opponent\"\n"
           "result = \"1-0\"\ntimeClass = \"blitz\"\nuser = \"SHEHAB713\"", fc=FILL4)
    objbox(ax, 5.6, 6.2, 4.2, 2.9, "game : Game",
           "meta = gameRecord\npositions = [FEN x 41]\nsans = [\"e4\", \"e5\", \"Nf3\", ...]\n"
           "ucis = [\"e2e4\", \"e7e5\", ...]\ncurrentPly = 17\norientation = \"white\"", fc=FILL2)
    objbox(ax, 10.7, 6.2, 3.9, 2.9, "eval17 : PositionEval",
           "index = 17\nfen = \"r1bqk... w KQkq -\"\ncp = 142  (side to move)\nmate = null\n"
           "bestUci = \"c1c4\"\nsrc = \"engine@20\"", fc=FILL3)
    objbox(ax, 5.6, 2.2, 4.2, 2.9, "grade17 : MoveGrade",
           "ply = 17\nsan = \"Bxc4\"\ncls = \"brilliant\"\ntag = \"brilliant_mate\"\n"
           "loss = 0.0 win-prob pts\nbest = \"Bxc4\"", fc="#fdf2f8")
    objbox(ax, 10.7, 2.2, 3.9, 2.9, "accuracy : AccuracyResult",
           "white = 91.4%\nblack = 78.2%\nwhiteCount = 20 graded\nblackCount = 20 graded\n"
           "classes = {brilliant: 1,\n  best: 9, blunder: 2, ...}", fc=FILL)
    objbox(ax, 0.5, 2.2, 4.2, 2.9, "engine : Engine",
           "worker = Stockfish 19 (WASM)\nqueue = settled Promise\ndead = false\n"
           "depth = 20\nfallback = stockfish.js", fc=FILL)
    arrow(ax, (4.7, 7.6), (5.6, 7.6), style="-", label="1        1", ldy=0.2)
    arrow(ax, (9.8, 7.9), (10.7, 7.9), style="-", label="1     0..*", ldy=0.2)
    arrow(ax, (7.7, 6.2), (7.7, 5.1), style="-", label="1   0..*", ldx=0.55, ldy=0)
    arrow(ax, (9.8, 3.9), (10.7, 3.9), style="-", label="1     1", ldy=0.2)
    arrow(ax, (4.7, 4.4), (5.6, 4.4), style="-", ls=(0, (4, 3)),
          label="evaluates", ldy=0.2)
    text(ax, W / 2, 1.35, "Only gameRecord is persisted (sessionStorage, this tab only). "
         "Every other object is rebuilt from the PGN on each analysis.",
         size=8.6, color=MUTED, style="italic")
    text(ax, W / 2, 0.85, "Values are one illustrative finished analysis, not stored user data.",
         size=8.6, color=MUTED, style="italic")
    save(fig, "07-object")


def dfd():
    W, H = 15, 10
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Data Flow Diagram (level 1)",
          "where the data enters, how it is transformed, and what is stored")
    # external entities
    sbox(ax, 0.4, 7.6, 2.5, 1.1, "Player", fc=FILL2, weight="bold")
    sbox(ax, 0.4, 4.9, 2.5, 1.1, "Chess.com /\nLichess APIs", fc=FILL2, weight="bold", size=8)
    sbox(ax, 0.4, 2.2, 2.5, 1.1, "Stockfish 19\n(Web Worker)", fc=FILL2, weight="bold", size=8)
    # processes
    ell(ax, 5.3, 8.15, 3.1, 1.25, "1.0 Import game\nusername or PGN", fc=FILL3, size=8.4)
    ell(ax, 5.3, 5.45, 3.1, 1.25, "2.0 Parse & replay\nFEN / SAN / UCI per ply", fc=FILL3, size=8.4)
    ell(ax, 9.6, 5.45, 3.1, 1.25, "3.0 Evaluate positions\ncloud cache, else engine", fc=FILL3, size=8.4)
    ell(ax, 9.6, 2.75, 3.1, 1.25, "4.0 Classify moves\n+ accuracy per player", fc=FILL3, size=8.4)
    ell(ax, 13.2, 8.15, 2.9, 1.25, "5.0 Render report\nboard, badges, coach", fc=FILL3, size=8.4)
    # data stores
    for x, y, label in [(5.3, 1.15, "D1  sessionStorage\n\"chesslens.game\" (chosen game)"),
                        (12.6, 1.15, "D2  In-memory state\npositions, evals, grades")]:
        ax.plot([x - 1.9, x + 1.9], [y + 0.45, y + 0.45], color=INK, lw=1.2)
        ax.plot([x - 1.9, x + 1.9], [y - 0.45, y - 0.45], color=INK, lw=1.2)
        ax.plot([x - 1.9, x - 1.9], [y - 0.45, y + 0.45], color=INK, lw=1.2)
        text(ax, x + 0.1, y, label, size=8)
    arrow(ax, (2.9, 8.35), (3.75, 8.35), label="username / PGN", ldy=0.28)
    arrow(ax, (2.9, 5.9), (4.0, 7.6), label="game archive (JSON)", ldx=-0.85, ldy=0.1)
    arrow(ax, (5.3, 7.5), (5.3, 6.1), label="chosen game", ldx=0.95, ldy=0)
    arrow(ax, (6.85, 5.45), (8.05, 5.45), label="positions", ldy=0.28)
    arrow(ax, (2.9, 2.75), (8.3, 5.0), label="bestmove + eval", ldx=-1.4, ldy=0.3)
    arrow(ax, (2.9, 4.95), (8.55, 4.82), label="cloud eval (known positions)", ldy=-0.3)
    arrow(ax, (9.6, 4.8), (9.6, 3.4), label="evals", ldx=0.55, ldy=0)
    arrow(ax, (10.7, 3.3), (12.2, 7.5), label="grades + accuracy", ldx=0.8, ldy=0)
    arrow(ax, (11.75, 8.55), (2.9, 8.75), label="report on screen", ldy=0.3)
    arrow(ax, (4.4, 7.6), (4.6, 1.65), label="write chosen game", ldx=-0.35, ldy=0)
    arrow(ax, (5.9, 1.65), (5.75, 4.85), label="read PGN", ldx=0.62, ldy=0)
    arrow(ax, (11.0, 2.35), (12.1, 1.65), label="store", ldx=0.45, ldy=0.12)
    text(ax, W / 2, 0.35, "No server and no database of ours: D1 lives in the tab, "
         "D2 is rebuilt from the PGN every time.",
         size=8.6, color=MUTED, style="italic")
    save(fig, "08-dfd")


def component():
    W, H = 15, 10
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Component Diagram",
          "the replaceable parts and the interfaces between them")
    comps = [
        (0.5, 7.3, 3.6, 1.7, "<<component>>\nPresentation\nindex.html - game.html - css", FILL2),
        (0.5, 4.7, 3.6, 1.7, "<<component>>\nHome\njs/home.js - import UI", FILL),
        (5.7, 7.3, 3.6, 1.7, "<<component>>\nGameController\njs/game.js - pipeline", FILL2),
        (5.7, 4.7, 3.6, 1.7, "<<component>>\nBoardView + Coach + Sound\njs/board.js - coach.js - sound.js", FILL),
        (10.9, 7.3, 3.6, 1.7, "<<component>>\nAnalysis (pure)\njs/analysis.js - grading", FILL3),
        (10.9, 4.7, 3.6, 1.7, "<<component>>\nEngine adapter\njs/engine.js - UCI queue", FILL3),
        (0.5, 1.6, 3.6, 1.7, "<<component>>\nchess.js 1.4.0\nrules, PGN, FEN (BSD-2)", FILL4),
        (5.7, 1.6, 3.6, 1.7, "<<component>>\nState\njs/state.js - shared state", FILL4),
        (10.9, 1.6, 3.6, 1.7, "<<component>>\nStockfish 19 WASM\nworker + fallback (GPLv3)", FILL4),
    ]
    for x, y, w, h, label, fc in comps:
        sbox(ax, x, y, w, h, label, fc=fc, size=8.4)
        # UML component glyph, top right
        gx, gy = x + w - 0.55, y + h - 0.42
        ax.add_patch(Rectangle((gx, gy), 0.34, 0.26, fc="white", ec=INK, lw=1.0, zorder=5))
        ax.add_patch(Rectangle((gx - 0.09, gy + 0.16), 0.16, 0.09, fc="white", ec=INK, lw=1.0, zorder=6))
        ax.add_patch(Rectangle((gx - 0.09, gy + 0.02), 0.16, 0.09, fc="white", ec=INK, lw=1.0, zorder=6))
    arrow(ax, (4.1, 8.15), (5.7, 8.15), label="DOM events", ldy=0.25)
    arrow(ax, (2.3, 7.3), (2.3, 6.4), label="mounts", ldx=0.6, ldy=0)
    arrow(ax, (4.1, 5.55), (5.7, 7.6), label="sessionStorage\nhandoff", ldx=-0.2, ldy=0.15)
    arrow(ax, (7.5, 7.3), (7.5, 6.4), label="render()", ldx=0.65, ldy=0)
    arrow(ax, (9.3, 8.15), (10.9, 8.15), label="classify()", ldy=0.25)
    arrow(ax, (9.3, 7.6), (10.9, 5.9), label="evaluate()", ldx=0.1, ldy=0.2)
    arrow(ax, (6.6, 7.3), (3.4, 3.3), label="loadPgn / replay", ldx=-0.9, ldy=0.1)
    arrow(ax, (8.4, 7.3), (8.0, 3.3), label="read / write", ldx=0.75, ldy=0)
    arrow(ax, (12.7, 4.7), (12.7, 3.3), label="postMessage (UCI)", ldx=1.15, ldy=0)
    arrow(ax, (10.9, 5.2), (9.3, 2.6), label="evals", ldx=-0.5, ldy=0.1)
    text(ax, W / 2, 0.8, "Analysis has no DOM and no state dependency, so it is unit-tested "
         "directly in Node (tests/analysis.test.mjs).",
         size=8.6, color=MUTED, style="italic")
    save(fig, "09-component")


def deployment():
    W, H = 15, 10
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Deployment Diagram",
          "what runs where: static hosting, one browser tab, two public APIs")
    band(ax, 0.5, 7.6, 14, 1.9, "<<device>>  GitHub Pages (static hosting, HTTPS)")
    sbox(ax, 3.4, 8.0, 8.2, 0.95,
         "<<artifact>> chesslens site, built from main\nindex.html - game.html - css/ - js/ - lib/ - pieces/",
         fc="white", size=8.4)
    band(ax, 0.5, 2.9, 9.2, 4.2, "<<device>>  Player's browser tab")
    sbox(ax, 0.9, 5.5, 3.9, 1.15, "<<execution environment>>\nPage (ES modules)\nhome - game - board - analysis",
         fc=FILL2, size=8)
    sbox(ax, 5.4, 5.5, 3.9, 1.15, "<<execution environment>>\nWeb Worker\nStockfish 19 WASM + fallback",
         fc=FILL3, size=8)
    sbox(ax, 0.9, 3.35, 3.9, 1.15, "<<artifact>> sessionStorage\n\"chesslens.game\" (tab only)",
         fc=FILL4, size=8)
    sbox(ax, 5.4, 3.35, 3.9, 1.15, "<<artifact>> chess.js + piece SVGs\nbundled in lib/ and pieces/",
         fc=FILL4, size=8)
    band(ax, 10.1, 2.9, 4.4, 4.2, "<<device>>  External services")
    sbox(ax, 10.5, 5.5, 3.6, 1.15, "api.chess.com\npublic game archives", fc="white", size=8.4)
    sbox(ax, 10.5, 3.35, 3.6, 1.15, "lichess.org/api/cloud-eval\ncached position evals", fc="white", size=8.4)
    band(ax, 0.5, 0.7, 14, 1.7, "<<device>>  GitHub (source + CI)")
    sbox(ax, 1.2, 1.0, 5.6, 0.95, "<<artifact>> repository shehab1-coding/chesslens\nmain = live site, branches = review",
         fc="white", size=8.2)
    sbox(ax, 8.2, 1.0, 5.6, 0.95, "<<execution environment>> GitHub Actions\nsyntax check + unit tests, no deploy job",
         fc="white", size=8.2)
    arrow(ax, (7.5, 8.0), (4.5, 6.65), label="HTTPS GET", ldx=-0.8, ldy=0.15)
    arrow(ax, (4.8, 6.05), (5.4, 6.05), label="UCI", ldy=0.25)
    arrow(ax, (4.8, 5.9), (10.5, 6.0), label="HTTPS GET / JSON", ldy=0.28)
    arrow(ax, (4.8, 5.6), (10.5, 4.1), label="HTTPS GET", ldx=0.6, ldy=-0.3)
    arrow(ax, (4.0, 2.4), (4.0, 2.9), label="Pages build", ldx=0.85, ldy=0)
    arrow(ax, (8.2, 1.45), (6.8, 1.45), label="checks on push / PR", ldy=0.28)
    save(fig, "10-deployment")


if __name__ == "__main__":
    sequence()
    object_diagram()
    dfd()
    component()
    deployment()
