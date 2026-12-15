"""Diagram 3: class/module. Diagram 4: architecture. Diagram 5: data model."""
from dlib import *


def cut(b, px, py):
    x, y, w, h = b
    cx, cy = x + w / 2, y + h / 2
    dx, dy = px - cx, py - cy
    if dx == 0 and dy == 0:
        return (cx, cy)
    sx = (w / 2) / abs(dx) if dx else 1e9
    sy = (h / 2) / abs(dy) if dy else 1e9
    s = min(sx, sy)
    return (cx + dx * s, cy + dy * s)


def edges(b1, b2):
    c1 = (b1[0] + b1[2] / 2, b1[1] + b1[3] / 2)
    c2 = (b2[0] + b2[2] / 2, b2[1] + b2[3] / 2)
    return cut(b1, *c2), cut(b2, *c1)


def uml_box(ax, x, ytop, w, name, stereo, attrs, meths, accent=BLUE, fc=FILL):
    lh, hh = 0.235, 0.52
    h = hh + (0.14 + lh * len(attrs) if attrs else 0) + (0.14 + lh * len(meths) if meths else 0)
    y = ytop - h
    ax.add_patch(Rectangle((x, y), w, h, fc=fc, ec=INK, lw=1.2, zorder=3))
    ax.add_patch(Rectangle((x, ytop - hh), w, hh, fc=accent, ec=INK, lw=1.2, zorder=4))
    text(ax, x + w / 2, ytop - 0.19, name, size=8.8, weight="bold", color="white")
    text(ax, x + w / 2, ytop - 0.39, "«%s»" % stereo, size=6.8, color="#e8eefc", style="italic")
    yy = ytop - hh
    for section in (attrs, meths):
        if not section:
            continue
        ax.plot([x, x + w], [yy, yy], color=INK, lw=1.0, zorder=4)
        for r in section:
            yy -= lh
            text(ax, x + 0.1, yy + 0.09, r, size=6.9, ha="left")
        yy -= 0.07
    return (x, y, w, h)


def classes():
    W, H = 19.2, 12.0
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Class Diagram (modules of the shipped code)",
          "JavaScript modules, not an ES class hierarchy: a box is a module, its functions are its operations")

    chess = uml_box(ax, 0.5, 11.0, 3.7, "Chess", "class  lib/chess.js",
                    ["-_turn: 'w' | 'b'", "-_history: Move[]"],
                    ["+fen(): string", "+move(m): Move", "+moves(o): Move[]", "+history(): string[]",
                     "+loadPgn(pgn)", "+isCheckmate()", "+isDraw()"],
                    accent="#334155")
    analysis = uml_box(ax, 4.8, 11.0, 4.8, "Analysis", "module  js/analysis.js",
                       ["PIECE_VAL (pure data)"],
                       ["+classify(ctx, ply): Grade", "+computeAccuracy(ctx)", "+isSacrifice(ctx, ply)",
                        "+isLegalBest(fen, uci)", "+terminalEval(fen)", "+cloudEval(fen)",
                        "+winPercentWhite(cp)"],
                       accent=GREEN, fc=FILL3)
    engine = uml_box(ax, 10.2, 11.0, 3.4, "Engine", "class  js/engine.js",
                     ["-worker: Worker", "-queue: Promise", "-bestInfo", "-dead: boolean"],
                     ["+evaluate(fen, depth, capMs)", "+sync(): Promise", "-onMsg(line)"],
                     accent="#7c3aed")
    state = uml_box(ax, 14.2, 11.0, 4.4, "State", "module  js/state.js",
                    ["meta, positions[], sans[], ucis[]", "currentPly, orientation, depth",
                     "evalsStm[], bests[], pvs[], classes[]", "analyzed, freeMode, freeGame"],
                    ["+$ (id): Element"],
                    accent="#0f766e")

    board = uml_box(ax, 0.5, 7.6, 3.7, "BoardView", "module  js/board.js",
                    ["squareDivs[]"],
                    ["+buildBoard()", "+render()", "+renderEval()", "+renderMoveList()",
                     "+drawGraph()", "+goTo(ply)", "+toggleFree()", "+initDrag()", "+updateCoach()"],
                    accent="#b45309", fc=FILL4)
    ctrl = uml_box(ax, 4.8, 7.6, 4.8, "GameController", "module  js/game.js",
                   [],
                   ["-loadGame()", "-analyze()", "-progress(i, n)", "+init()"],
                   accent="#1d4ed8", fc=FILL2)
    coach = uml_box(ax, 10.2, 7.6, 3.4, "Coach", "module  js/coach.js",
                    ["+COACH_PHRASES"],
                    ["+coachLine(cls, ply,", "        move, best)"],
                    accent="#be123c")
    home = uml_box(ax, 14.2, 7.6, 4.4, "HomePage", "module  js/home.js",
                   ["site: chesscom | lichess"],
                   ["+fetchChesscom(user)", "+fetchLichess(user)", "+openPgn()", "+renderGames(games)"],
                   accent="#1d4ed8", fc=FILL2)
    sound = uml_box(ax, 0.5, 3.5, 3.2, "Sound", "module  js/sound.js",
                    ["audioCtx"],
                    ["+ensureAudio()", "+playSound(kind)"],
                    accent="#475569")

    def rel(a, b, label=None, ls="-", color=INK, ldy=0.16, ldx=0.0, lpos=0.5, lsize=6.9):
        p1, p2 = edges(a, b)
        arrow(ax, p1, p2, style="-|>", ls=ls, color=color, lw=1.0, label=label,
              lsize=lsize, ldy=ldy, ldx=ldx, lpos=lpos)

    rel(board, chess, "calls")
    rel(ctrl, analysis, "calls")
    rel(ctrl, engine, "calls", ldx=0.5, ldy=0.12)
    rel(ctrl, coach, "calls", ldy=0.18, lpos=0.55)
    rel(ctrl, board, "calls", ldy=0.18, lpos=0.55)
    rel(board, sound, "plays")
    rel(board, analysis, "winPercentWhite()", ls=(0, (4, 3)), ldx=-0.5, ldy=0.3)
    rel(analysis, chess, "replays moves", ls=(0, (4, 3)), ldy=0.24, ldx=-0.2)

    # GameController and HomePage reach the shared state
    ax.plot([9.0, 9.0], [7.6, 7.95], color=INK, lw=1.0, zorder=2)
    ax.plot([9.0, 14.0], [7.95, 7.95], color=INK, lw=1.0, zorder=2)
    ax.plot([14.0, 14.0], [7.95, 9.4], color=INK, lw=1.0, zorder=2)
    arrow(ax, (14.0, 9.4), (14.2, 9.4))
    text(ax, 11.6, 8.12, "reads / writes state", size=6.9, color=INK, style="italic")

    # external boxes, reached down the gaps between columns
    ext1 = sbox(ax, 10.2, 2.6, 3.4, 0.9, "Stockfish 19\nWeb Worker  (GPLv3)", fc="#ffffff", ec=LINE, size=7.4)
    ext2 = sbox(ax, 14.2, 2.6, 4.4, 0.9, "sessionStorage +\nchess.com / Lichess APIs", fc="#ffffff", ec=LINE, size=7.4)
    ax.plot([10.2, 9.9], [9.6, 9.6], color=LINE, lw=1.0, ls=(0, (4, 3)), zorder=2)
    ax.plot([9.9, 9.9], [9.6, 3.05], color=LINE, lw=1.0, ls=(0, (4, 3)), zorder=2)
    arrow(ax, (9.9, 3.05), (10.2, 3.05), color=LINE, ls=(0, (4, 3)))
    ax.plot([14.2, 13.9], [6.9, 6.9], color=LINE, lw=1.0, ls=(0, (4, 3)), zorder=2)
    ax.plot([13.9, 13.9], [6.9, 3.05], color=LINE, lw=1.0, ls=(0, (4, 3)), zorder=2)
    arrow(ax, (13.9, 3.05), (14.2, 3.05), color=LINE, ls=(0, (4, 3)))

    text(ax, 6.6, 1.7, "Solid arrows: one module calls into another.  Dashed: uses / depends on.\n"
                       "Analysis imports neither the DOM nor the state, which is what lets node --test grade it directly.",
         size=7.6, color=MUTED, style="italic")
    save(fig, "03-class")


def architecture():
    W, H = 17.4, 11.8
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Architecture (deployment and components)",
          "static site, no backend of ours: everything runs in the browser tab")

    band(ax, 0.5, 9.1, 16.4, 1.45, "GitHub Pages  -  static hosting over HTTPS")
    sbox(ax, 2.4, 9.25, 12.6, 0.72, "main branch root  ->  index.html, game.html, css/, js/, lib/, pieces/",
         fc="#ffffff", size=8.2)

    band(ax, 0.5, 1.75, 16.4, 7.15, "Browser tab")
    sbox(ax, 0.9, 6.7, 6.6, 1.6,
         "Presentation\nindex.html · game.html\ncss/style.css · pieces/*.svg · coach.svg", fc=FILL2, size=8.0)
    sbox(ax, 0.9, 3.4, 6.6, 2.9,
         "Application modules (ES modules)\nhome.js · game.js · board.js\nanalysis.js · coach.js\n"
         "state.js · sound.js", fc=FILL2, size=8.0)
    sbox(ax, 8.5, 6.7, 7.8, 1.6,
         "Engine layer  (Web Worker)\nstockfish-19-lite-single.js + .wasm\nfallback: stockfish.js",
         fc=FILL3, size=8.0)
    sbox(ax, 8.5, 4.9, 7.8, 1.4, "Vendor library\nchess.js 1.4.0  (BSD-2-Clause)", fc="#ffffff", size=8.0)
    sbox(ax, 8.5, 3.4, 4.2, 1.1, "sessionStorage\n\"chesslens.game\"", fc=FILL4, size=7.8)
    text(ax, 14.7, 3.95, "no database,\nno server state", size=7.4, color=MUTED, style="italic")

    band(ax, 0.5, 0.15, 16.4, 1.5, "Internet services  (HTTPS, public, no key)")
    sbox(ax, 0.9, 0.3, 6.6, 0.62, "api.chess.com  -  player game archives", fc="#ffffff", size=7.9)
    sbox(ax, 8.5, 0.3, 7.8, 0.62, "lichess.org/api/cloud-eval  -  known positions", fc="#ffffff", size=7.9)

    arrow(ax, (8.0, 9.25), (8.0, 8.3), label="HTTPS GET", lsize=7.2, ldy=0.0, ldx=0.85)
    arrow(ax, (4.2, 6.7), (4.2, 6.3), label="DOM events", lsize=7.2, ldy=0.16, ldx=0.6)
    arrow(ax, (7.5, 5.7), (8.5, 7.3), label="postMessage / UCI", lsize=7.2, ldy=0.2, ldx=1.3)
    arrow(ax, (7.5, 5.3), (8.5, 5.6), label="import", lsize=7.2, ldy=-0.16)
    arrow(ax, (6.9, 3.95), (8.5, 3.95), label="read / write", lsize=7.2, ldy=0.16)
    arrow(ax, (2.6, 3.4), (2.6, 0.92), label="HTTPS GET / JSON", lsize=7.2, ldx=0.95, ldy=0.0)
    ax.plot([6.6, 7.05], [3.6, 3.0], color=INK, lw=1.0, zorder=2)
    ax.plot([7.05, 14.4], [3.0, 3.0], color=INK, lw=1.0, zorder=2)
    arrow(ax, (14.4, 3.0), (14.4, 0.92), label="HTTPS GET", lsize=7.2, ldx=-0.9, ldy=0.25)
    save(fig, "04-architecture")


def datamodel():
    W, H = 17.4, 9.0
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Data Model (no database: what the app actually keeps)",
          "the one persisted record, and the in-memory structures built from it")

    rec = uml_box(ax, 0.5, 7.9, 4.5, "GameRecord", "persisted  sessionStorage",
                  ["pgn: string", "white, black: string", "whiteElo, blackElo: number", "result: string",
                   "date, site: string", "timeClass: string", "user: string"],
                  [], accent="#b45309", fc=FILL4)
    game = uml_box(ax, 6.4, 7.9, 4.2, "Game", "in memory  js/state.js",
                   ["meta: GameRecord", "positions[]: FEN", "sans[]: string", "ucis[]: string"],
                   [], accent="#0f766e")
    pos = uml_box(ax, 11.9, 7.9, 5.1, "PositionEval", "in memory, one per ply",
                  ["index: number", "fen: string", "cp: number (side to move)", "mate: number | null",
                   "bestUci: string", "pv: string", "src: terminal | cloud | engine@d"],
                  [], accent="#7c3aed")
    acc = uml_box(ax, 6.4, 4.4, 4.2, "AccuracyResult", "in memory, per player",
                  ["side: white | black", "accuracy: number", "count: number", "parts: string"],
                  [], accent="#1d4ed8", fc=FILL2)
    grade = uml_box(ax, 11.9, 4.4, 5.1, "MoveGrade", "in memory, one per move",
                    ["ply: number", "cls: brilliant | best | excellent |", "        good | inaccuracy |"
                     " mistake | blunder", "tag: missed_mate | mate_delivered |",
                     "        doomed | only_move | best_bad | null"],
                    [], accent="#be123c")

    def rel(a, b, l1, l2, off=0.2):
        p1, p2 = edges(a, b)
        dx, dy = p2[0] - p1[0], p2[1] - p1[1]
        ax.plot([p1[0], p2[0]], [p1[1], p2[1]], color=INK, lw=1.1, zorder=2)
        nx, ny = (-dy, dx)
        L = (nx * nx + ny * ny) ** 0.5 or 1
        nx, ny = nx / L * off, ny / L * off
        text(ax, p1[0] + dx * 0.22 + nx, p1[1] + dy * 0.22 + ny, l1, size=7.6, weight="bold")
        text(ax, p1[0] + dx * 0.78 + nx, p1[1] + dy * 0.78 + ny, l2, size=7.6, weight="bold")

    rel(rec, game, "1", "1")
    rel(game, pos, "1", "0..*")
    rel(game, acc, "1", "1")
    rel(game, grade, "1", "0..*")

    text(ax, 3.2, 2.4, "Derived, never stored: positions, evals\nand grades are rebuilt on every analysis.",
         size=7.6, color=MUTED, style="italic")
    text(ax, 3.2, 1.4, "Survives a page reload: only GameRecord,\nand only until the tab is closed.",
         size=7.6, color=MUTED, style="italic")
    text(ax, 13.6, 2.4, "0..* on PositionEval = plies + 1 (the start position included).\n"
                        "0..* on MoveGrade = plies. Both come straight from chess.js history().",
         size=7.4, color=MUTED, style="italic")
    save(fig, "05-data-model")


classes()
architecture()
datamodel()
