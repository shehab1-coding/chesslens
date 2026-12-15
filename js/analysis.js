// js/analysis.js — the grading logic. Pure functions only: no DOM, no state import, no engine.
// Every function takes the data it needs, so the same code runs in the browser and under `node --test`.
import { Chess } from "../lib/chess.js";

export const PIECE_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

export function stmWhite(fen) { return fen.split(" ")[1] === "w"; }
export function winPercentWhite(cp) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }
export function clampCp(cp) { return Math.max(-1500, Math.min(1500, cp)); }
export function moverWp(cp) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }

export function materialFor(fen, color) {
  const ch = new Chess(fen);
  let s = 0;
  for (const row of ch.board()) for (const c of row) if (c && c.color === color) s += PIECE_VAL[c.type] || 0;
  return s;
}

// chess.com-style: the moved piece (minor or heavier) is left where the opponent can take it,
// and the move was not a trade or recapture of equal value.
// ctx needs { positions, sans, ucis }.
export function isSacrifice(ctx, ply) {
  const { sans, ucis, positions } = ctx;
  const sanMove = sans[ply];
  if (!sanMove || sanMove[0] === "O") return false; // castling
  const u = ucis[ply];
  if (u.length > 4) return false; // promotion
  const moverColor = stmWhite(positions[ply]) ? "w" : "b";
  const to = u.slice(2, 4);
  const ch = new Chess(positions[ply + 1]);
  const piece = ch.get(to);
  if (!piece || piece.color !== moverColor) return false;
  if ((PIECE_VAL[piece.type] || 0) < 300) return false; // pawn moves are not sacrifices
  const canBeTaken = ch.moves({ verbose: true }).some((m) => m.to === to && m.captured);
  if (!canBeTaken) return false;
  if (sanMove.includes("x")) {
    // exclude trades: we captured material worth about as much as the piece we expose
    const opp = moverColor === "w" ? "b" : "w";
    const oppDrop = materialFor(positions[ply], opp) - materialFor(positions[ply + 1], opp);
    if (oppDrop >= (PIECE_VAL[piece.type] || 0) - 100) return false;
    // exclude pure recaptures: the opponent just captured on this same square
    const prev = sans[ply - 1] || "";
    if (prev.includes("x") && ucis[ply - 1] && ucis[ply - 1].slice(2, 4) === to) return false;
  }
  return true;
}

// Grade one move. ctx needs { positions, sans, ucis, evalsStm, bests }.
export function classify(ctx, ply) {
  const before = ctx.evalsStm[ply];
  const afterOpp = ctx.evalsStm[ply + 1];
  if (!before || !afterOpp) return null; // ungraded position: show nothing rather than a wrong verdict
  const after = {
    cp: -afterOpp.cp,
    mate: afterOpp.mate === null || afterOpp.mate === undefined ? null : -afterOpp.mate,
  };
  let wpLoss = moverWp(before.cp) - moverWp(after.cp);
  if (wpLoss < 0) wpLoss = 0;
  const isBest = ctx.ucis[ply] === ctx.bests[ply];
  // brilliant first: a real sacrifice that is also the engine's top choice is brilliant even when it mates
  if (isBest && wpLoss <= 2 && before.cp > -150 &&
      (before.mate === null || before.mate > 0) &&
      (before.mate !== null || moverWp(before.cp) <= 97) &&
      isSacrifice(ctx, ply)) {
    return { cls: "brilliant", tag: after.mate !== null && after.mate > 0 ? "brilliant_mate" : null };
  }
  // mate awareness
  if (before.mate !== null && before.mate > 0) {
    if (after.mate !== null && after.mate >= 0) return { cls: "best", tag: "mate_delivered" };
    if (after.cp < -100) return { cls: "blunder", tag: "missed_mate" };
    return { cls: "mistake", tag: "missed_mate" };
  }
  if (after.mate !== null && after.mate < 0) {
    if (before.mate !== null && before.mate < 0) return { cls: isBest ? "best" : "good", tag: "doomed" };
    if (isBest) return { cls: "best", tag: "best_bad" };
    return { cls: wpLoss > 12 ? "blunder" : "mistake", tag: "allowed_mate" };
  }
  if (isBest) {
    if (after.cp <= -400) return { cls: "best", tag: "best_bad" };
    if (before.cp <= -250) return { cls: "best", tag: "only_move" };
    return { cls: "best", tag: null };
  }
  if (wpLoss <= 2) return { cls: "excellent", tag: before.cp <= -250 ? "only_move" : null };
  if (wpLoss <= 5) return { cls: "good", tag: null };
  if (wpLoss <= 12) return { cls: "inaccuracy", tag: null };
  if (wpLoss <= 25) return { cls: "mistake", tag: null };
  return { cls: "blunder", tag: null };
}

// Per-side accuracy and the per-side classification tally.
// ctx needs { positions, sans, evalsStm, classes }. Returns plain data; the view decides how to show it.
export function computeAccuracy(ctx) {
  const { positions, sans, evalsStm, classes } = ctx;
  const out = {
    white: { accuracy: 0, count: 0, parts: "" },
    black: { accuracy: 0, count: 0, parts: "" },
  };
  for (const side of [true, false]) { // true = white
    let sum = 0, count = 0;
    for (let i = 0; i < sans.length; i++) {
      if (stmWhite(positions[i]) !== side) continue;
      if (!evalsStm[i] || !evalsStm[i + 1]) continue;
      // Every eval is stored from the side-to-move's point of view, so the eval after the move is the
      // opponent's: flip it back before comparing win probability for the player who moved.
      const moverWpBefore = winPercentWhite(clampCp(evalsStm[i].cp));
      const moverWpAfter = 100 - winPercentWhite(clampCp(evalsStm[i + 1].cp));
      sum += Math.max(0, moverWpBefore - moverWpAfter);
      count++;
    }
    const avg = count ? sum / count : 0;
    const acc = count ? Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * avg) - 3.1669)) : 0;
    const bucket = side ? out.white : out.black;
    bucket.accuracy = acc;
    bucket.count = count;
  }
  const ORDER = ["brilliant", "best", "excellent", "good", "inaccuracy", "mistake", "blunder"];
  const NAMES = { brilliant: "عبقرية", best: "أفضل نقلة", excellent: "ممتازة", good: "كويسة", inaccuracy: "عدم دقة", mistake: "خطأ", blunder: "غلطة فادحة" };
  for (const side of [true, false]) {
    const counts = {};
    for (let i = 0; i < sans.length; i++) {
      if (stmWhite(positions[i]) !== side) continue;
      const c = classes[i];
      if (c) counts[c.cls] = (counts[c.cls] || 0) + 1;
    }
    const parts = ORDER.filter((k) => counts[k]).map((k) => NAMES[k] + " " + counts[k]);
    (side ? out.white : out.black).parts = parts.join(" · ");
  }
  return out;
}

export function terminalEval(fen) {
  const ch = new Chess(fen);
  if (ch.isCheckmate()) return { cp: -10000, mate: 0, bestmove: "(none)", pv: "" };
  if (ch.isStalemate() || ch.isDraw()) return { cp: 0, mate: null, bestmove: "(none)", pv: "" };
  return null;
}

export async function cloudEval(fen) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch("https://lichess.org/api/cloud-eval?fen=" + encodeURIComponent(fen) + "&multiPv=1", { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    const j = await res.json();
    if (!j.pvs || !j.pvs[0]) return null;
    const pv = j.pvs[0];
    const white = stmWhite(fen);
    let cp, mate = null;
    if (pv.mate !== undefined && pv.mate !== null) {
      mate = white ? pv.mate : -pv.mate; // lichess cp/mate are from White's perspective
      cp = mate > 0 ? 10000 - Math.abs(mate) * 10 : -10000 + Math.abs(mate) * 10;
    } else {
      cp = white ? pv.cp : -pv.cp;
    }
    return { cp, mate, bestmove: (pv.moves || "").split(" ")[0] || "", pv: pv.moves || "" };
  } catch (e) { return null; }
}

// is u a legal move in fen? The integrity guard: an engine bestmove that is illegal means the eval and the
// bestmove got crossed between positions, so the grade must not be shown.
export function isLegalBest(fen, u) {
  if (!u || u.length < 4 || u === "(none)") return true; // no claim to check
  try {
    const ch = new Chess(fen);
    return !!ch.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" });
  } catch (e) { return false; }
}
