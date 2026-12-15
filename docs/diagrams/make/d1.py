"""Diagram 1: use case. Diagram 2: activity (the analysis pipeline)."""
from dlib import *


def elbow(ax, pts, color=INK, ls="-", lw=1.1, label=None, lsize=7.2, ldy=0.22):
    xs = [p[0] for p in pts[:-1]]
    ys = [p[1] for p in pts[:-1]]
    ax.plot(xs, ys, color=color, ls=ls, lw=lw, zorder=2, solid_capstyle="round")
    arrow(ax, pts[-2], pts[-1], color=color, ls=ls, lw=lw)
    if label:
        text(ax, pts[0][0] + (pts[1][0] - pts[0][0]) * 0.5, pts[0][1] + ldy, label, size=lsize)


def usecase():
    W, H = 18.0, 12.0
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Use Case Diagram",
          "actors and use cases taken from index.html / game.html and the modules that serve them")

    boundary(ax, 3.9, 0.6, 10.6, 9.9, "ChessLens (static web app)")
    ax_a, ax_b = 6.6, 12.0
    rows = {"a1": 9.5, "a2": 8.5, "a3": 7.5, "a4": 6.5, "a5": 5.5, "a6": 4.5, "a7": 3.5, "a8": 2.5}
    A = {
        "a1": "Import games by username",
        "a2": "Paste a PGN",
        "a3": "Choose a game",
        "a4": "Navigate the game on the board",
        "a5": "Analyze the game",
        "a6": "Read the coach + best line",
        "a7": "Play on a free board",
        "a8": "Flip the board / jump by keyboard",
    }
    for k, label in A.items():
        ell(ax, ax_a, rows[k], 4.4, 0.9, label, size=8.0)

    B = {"b1": (9.5, "Fetch games from the\npublic API"),
         "b2": (5.5, "Evaluate every position"),
         "b3": (4.5, "Classify every move"),
         "b4": (3.5, "Compute accuracy\n+ reports")}
    for k, (y, label) in B.items():
        ell(ax, ax_b, y, 4.2, 0.92, label, fc=FILL2, size=8.0)

    actor(ax, 1.6, 7.5, "Player")
    for k in A:
        arrow(ax, (2.0, 7.5), (4.4, rows[k]), style="-", lw=0.9, color=MUTED)

    for y, label in [(9.5, "Chess.com public API"), (7.5, "Lichess cloud-eval"), (5.5, "Stockfish 19\n(Web Worker)")]:
        rbox(ax, 15.0, y - 0.42, 2.6, 0.84, label, fc="#ffffff", ec=INK, size=7.6)
    arrow(ax, (15.0, 9.5), (14.1, 9.5), style="-", lw=0.9, color=MUTED)
    arrow(ax, (15.0, 7.5), (14.1, 5.7), style="-", lw=0.9, color=MUTED)
    arrow(ax, (15.0, 5.5), (14.1, 5.4), style="-", lw=0.9, color=MUTED)

    for y1, y2, x1, x2 in [(9.5, 9.5, 8.8, 9.9), (5.5, 5.5, 8.8, 9.9)]:
        arrow(ax, (x1, y1), (x2, y2), ls=(0, (4, 3)), style="-|>", lw=1.0,
              label="«include»", lsize=7.0, ldy=0.26)
    arrow(ax, (8.6, 5.4), (9.9, 4.7), ls=(0, (4, 3)), style="-|>", lw=1.0,
          label="«include»", lsize=7.0, ldy=0.3, ldx=-0.35)
    arrow(ax, (8.6, 5.3), (9.9, 3.7), ls=(0, (4, 3)), style="-|>", lw=1.0,
          label="«include»", lsize=7.0, ldy=-0.32, ldx=-0.5)

    rbox(ax, 4.3, 0.85, 5.4, 0.62,
         "The chosen game is handed to game.html\nin sessionStorage as \"chesslens.game\"",
         fc="#ffffff", ec=LINE, ls=(0, (3, 3)), size=7.0, color=MUTED)
    text(ax, 12.4, 1.16, "«include» = the analyzing use case always\nruns these three steps; "
                         "the Player never triggers them directly.",
         size=7.2, color=MUTED, style="italic")
    save(fig, "01-use-case")


def activity():
    W, H = 13.0, 21.4
    fig, ax = canvas(W, H)
    title(ax, W, H, "ChessLens - Activity Diagram",
          "one pass of \"Analyze the game\"  (js/game.js analyze(), js/analysis.js)")

    CX, SX, CH = 6.3, 10.6, 12.55     # spine, side column, return channel

    def bx(y, label, w=4.9, h=0.85, fc=FILL, size=8.0):
        rbox(ax, CX - w / 2, y - h / 2, w, h, label, fc=fc, size=size)

    def sb(y, label, h=0.8, fc=FILL3, size=7.8):
        rbox(ax, SX - 1.6, y - h / 2, 3.2, h, label, fc=fc, size=size)

    ax.add_patch(Circle((CX, 19.6), 0.18, fc=INK, ec=INK, zorder=4))
    bx(18.75, "Load the game: PGN from\nsessionStorage, or ?demo=N", h=0.95)
    diamond(ax, CX, 17.2, 2.5, 1.25, "PGN valid?")
    bx(15.6, "Replay the moves: FEN per ply,\nSAN and UCI lists", h=0.95)
    bx(14.2, "Boot Stockfish 19 (WASM),\nfall back to the bundled engine", h=0.95)
    bx(12.9, "For each position 0..n", fc=FILL2)
    diamond(ax, CX, 11.4, 2.6, 1.3, "Game already\nover?")
    diamond(ax, CX, 9.6, 2.9, 1.3, "In the Lichess\ncloud cache?")
    bx(8.0, "Engine search: depth 20, 2.5 s cap", h=0.8)
    bx(6.7, "Classify each move: win-prob loss,\nmate awareness, sacrifice check", h=0.95)
    diamond(ax, CX, 5.1, 3.0, 1.35, "Illegal best move\nfor that position?")
    diamond(ax, CX, 3.3, 3.0, 1.35, "Critical move?\n(mistake / blunder /\nbrilliant)")
    bx(2.0, "Accuracy per player + class tally", h=0.8)
    bx(0.95, "Render: eval bar, graph, badges, arrows,\ncoach line, best line", h=0.95)
    ax.add_patch(Circle((CX, 0.2), 0.15, fc="#ffffff", ec=INK, lw=1.4, zorder=4))
    ax.add_patch(Circle((CX, 0.2), 0.09, fc=INK, ec=INK, zorder=5))

    sb(11.4, "Terminal eval:\nmate / stalemate / draw")
    sb(9.6, "Use the cloud eval")
    sb(5.1, "Re-grade deeper, or\ndrop the grade entirely")
    sb(3.3, "Re-check at depth + 6,\nthen reclassify")
    sb(17.2, "Show the error,\ndisable Analyze", fc="#fef2f2")
    ax.add_patch(Circle((SX, 15.6), 0.17, fc="#ffffff", ec=INK, lw=1.4, zorder=4))
    ax.add_patch(Circle((SX, 15.6), 0.1, fc=INK, ec=INK, zorder=5))
    text(ax, SX, 15.05, "end", size=7.5, color=MUTED)

    # spine
    arrow(ax, (CX, 19.42), (CX, 19.22))
    arrow(ax, (CX, 18.27), (CX, 17.82))
    arrow(ax, (CX, 16.57), (CX, 16.07), label="yes", lsize=7.2, ldx=-0.35, ldy=0.0)
    arrow(ax, (CX, 15.12), (CX, 14.67))
    arrow(ax, (CX, 13.72), (CX, 13.32))
    arrow(ax, (CX, 12.47), (CX, 12.05))
    arrow(ax, (CX, 10.75), (CX, 10.25), label="no", lsize=7.2, ldx=-0.3, ldy=0.0)
    arrow(ax, (CX, 8.95), (CX, 8.4), label="no", lsize=7.2, ldx=-0.3, ldy=0.0)
    arrow(ax, (CX, 7.6), (CX, 7.17))
    arrow(ax, (CX, 6.22), (CX, 5.78))
    arrow(ax, (CX, 4.42), (CX, 3.98), label="no", lsize=7.2, ldx=-0.3, ldy=0.0)
    arrow(ax, (CX, 2.62), (CX, 2.4), label="no", lsize=7.2, ldx=-0.3, ldy=0.0)
    arrow(ax, (CX, 1.6), (CX, 1.43))
    arrow(ax, (CX, 0.47), (CX, 0.36))

    # invalid PGN leaves the flow
    arrow(ax, (CX + 1.25, 17.2), (SX - 1.6, 17.2), label="no", lsize=7.2, ldy=0.22)
    arrow(ax, (SX, 16.8), (SX, 15.78))

    # a position that is over, or cached at Lichess, skips the engine search
    arrow(ax, (CX + 1.3, 11.4), (SX - 1.6, 11.4), label="yes", lsize=7.2, ldy=0.22)
    arrow(ax, (CX + 1.45, 9.6), (SX - 1.6, 9.6), label="yes", lsize=7.2, ldy=0.22)
    ax.plot([SX + 1.6, CH], [11.4, 11.4], color=INK, lw=1.1, zorder=2)
    ax.plot([SX + 1.6, CH], [9.6, 9.6], color=INK, lw=1.1, zorder=2)
    ax.plot([CH, CH], [11.4, 6.7], color=INK, lw=1.1, zorder=2)
    arrow(ax, (CH, 6.7), (CX + 2.45, 6.7))

    # re-grading and the deeper critical-move pass both end up at the accuracy step
    elbow(ax, [(CX + 1.5, 5.1), (SX - 1.6, 5.1)], label="yes", lsize=7.2, ldy=0.22)
    elbow(ax, [(CX + 1.5, 3.3), (SX - 1.6, 3.3)], label="yes", lsize=7.2, ldy=0.22)
    ax.plot([SX + 1.6, CH], [5.1, 5.1], color=INK, lw=1.1, zorder=2)
    ax.plot([SX + 1.6, CH], [3.3, 3.3], color=INK, lw=1.1, zorder=2)
    ax.plot([CH, CH], [5.1, 2.1], color=INK, lw=1.1, zorder=2)
    arrow(ax, (CH, 2.1), (CX + 2.45, 2.1))
    ax.plot([CH, CH], [3.3, 1.85], color=INK, lw=1.1, zorder=2)
    arrow(ax, (CH, 1.85), (CX + 2.45, 1.85))

    text(ax, 2.3, 12.9, "loop over\nevery ply", size=7.6, color=MUTED, style="italic")
    save(fig, "02-activity")


usecase()
activity()
