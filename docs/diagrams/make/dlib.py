"""Drawing primitives for the ChessLens UML diagrams (matplotlib, no external deps)."""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Ellipse, Rectangle, Circle, FancyArrowPatch

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONT = "DejaVu Sans"
INK = "#1f2937"
MUTED = "#64748b"
LINE = "#94a3b8"
BLUE = "#1d4ed8"
GREEN = "#047857"
AMBER = "#b45309"
RED = "#b91c1c"
FILL = "#f8fafc"
FILL2 = "#eef2ff"
FILL3 = "#ecfdf5"
FILL4 = "#fffbeb"


def canvas(w, h, dpi=170):
    fig, ax = plt.subplots(figsize=(w, h))
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.set_aspect("equal")
    ax.axis("off")
    fig.subplots_adjust(0, 0, 1, 1)
    return fig, ax


def save(fig, name, dpi=170):
    fig.savefig(f"{OUT}/{name}.png", dpi=dpi, facecolor="white")
    fig.savefig(f"{OUT}/{name}.svg", facecolor="white")
    plt.close(fig)
    print("wrote", name)


def text(ax, x, y, s, size=9, weight="normal", color=INK, ha="center", va="center", style="normal"):
    ax.text(x, y, s, fontsize=size, fontweight=weight, color=color, ha=ha, va=va,
            family=FONT, style=style, zorder=6, linespacing=1.45)


def rbox(ax, x, y, w, h, label, fc=FILL, ec=INK, lw=1.2, size=8.5, weight="normal",
         ls="-", r=0.12, color=INK):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}",
                                fc=fc, ec=ec, lw=lw, ls=ls, zorder=3))
    text(ax, x + w / 2, y + h / 2, label, size=size, weight=weight, color=color)
    return (x, y, w, h)


def sbox(ax, x, y, w, h, label, fc=FILL, ec=INK, lw=1.2, size=8.5, weight="normal", color=INK, ls="-"):
    ax.add_patch(Rectangle((x, y), w, h, fc=fc, ec=ec, lw=lw, ls=ls, zorder=3))
    text(ax, x + w / 2, y + h / 2, label, size=size, weight=weight, color=color)
    return (x, y, w, h)


def ell(ax, cx, cy, w, h, label, fc="#ffffff", ec=INK, lw=1.2, size=8.2, color=INK):
    ax.add_patch(Ellipse((cx, cy), w, h, fc=fc, ec=ec, lw=lw, zorder=3))
    text(ax, cx, cy, label, size=size, color=color)


def diamond(ax, cx, cy, w, h, label, fc=FILL4, ec=AMBER, lw=1.2, size=7.8):
    pts = [(cx, cy + h / 2), (cx + w / 2, cy), (cx, cy - h / 2), (cx - w / 2, cy)]
    ax.add_patch(plt.Polygon(pts, closed=True, fc=fc, ec=ec, lw=lw, zorder=3))
    text(ax, cx, cy, label, size=size)


def arrow(ax, p1, p2, style="-|>", ls="-", color=INK, lw=1.1, label=None, lsize=7.4,
          lpos=0.5, ldx=0.0, ldy=0.22, mut=11, shrinkA=1, shrinkB=1, lcolor=None):
    ax.add_patch(FancyArrowPatch(p1, p2, arrowstyle=style, mutation_scale=mut, color=color,
                                 lw=lw, linestyle=ls, shrinkA=shrinkA, shrinkB=shrinkB, zorder=2))
    if label:
        x = p1[0] + (p2[0] - p1[0]) * lpos + ldx
        y = p1[1] + (p2[1] - p1[1]) * lpos + ldy
        text(ax, x, y, label, size=lsize, color=lcolor or color, style="italic")


def actor(ax, x, y, label, s=1.0, size=9):
    ax.add_patch(Circle((x, y + 0.62 * s), 0.19 * s, fc="#ffffff", ec=INK, lw=1.3, zorder=4))
    ax.plot([x, x], [y + 0.43 * s, y - 0.05 * s], color=INK, lw=1.3, zorder=4)
    ax.plot([x - 0.3 * s, x + 0.3 * s], [y + 0.3 * s, y + 0.3 * s], color=INK, lw=1.3, zorder=4)
    ax.plot([x - 0.24 * s, x, x + 0.24 * s], [y - 0.45 * s, y - 0.05 * s, y - 0.45 * s],
            color=INK, lw=1.3, zorder=4)
    text(ax, x, y - 0.78 * s, label, size=size, weight="bold")


def band(ax, x, y, w, h, title, fc="#f1f5f9", ec=LINE, size=9):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.14",
                                fc=fc, ec=ec, lw=1.3, ls=(0, (5, 3)), zorder=1))
    text(ax, x + 0.2, y + h - 0.34, title, size=size, weight="bold", ha="left", color="#334155")


def boundary(ax, x, y, w, h, title):
    ax.add_patch(Rectangle((x, y), w, h, fc="#ffffff", ec=INK, lw=1.4, zorder=1))
    text(ax, x + w / 2, y + h - 0.3, title, size=10, weight="bold")


def title(ax, w, h, main, sub):
    text(ax, w / 2, h - 0.45, main, size=14, weight="bold")
    text(ax, w / 2, h - 0.85, sub, size=9, color=MUTED, style="italic")
