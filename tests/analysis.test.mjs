// tests/analysis.test.mjs — unit tests for the grading logic (js/analysis.js).
// Run with: npm test   (node --test, no dependencies)
import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "../lib/chess.js";
import {
  classify,
  computeAccuracy,
  isLegalBest,
  isSacrifice,
  winPercentWhite,
  moverWp,
  clampCp,
  terminalEval,
  stmWhite,
} from "../js/analysis.js";

// Rebuild the same per-ply data the game keeps, straight from a PGN.
function ctxFromPgn(pgn) {
  const ch = new Chess();
  ch.loadPgn(pgn);
  const sans = ch.history();
  const ucis = ch.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ""));
  const replay = new Chess();
  const positions = [replay.fen()];
  for (const san of sans) { replay.move(san); positions.push(replay.fen()); }
  return {
    sans,
    ucis,
    positions,
    evalsStm: new Array(positions.length).fill(null),
    bests: new Array(positions.length).fill(""),
    classes: new Array(sans.length).fill(null),
  };
}

const DEMO = '[Event "t"]\n[White "W"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0';
const SAC_PGN = '[Event "t"]\n[White "W"]\n[Black "B"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Ncb4 *';

// Helper: set one ply's eval pair (both from the side-to-move's point of view, like the app stores them).
function setEval(ctx, ply, before, afterOpp) {
  ctx.evalsStm[ply] = before;
  ctx.evalsStm[ply + 1] = afterOpp;
}

test("fixture builder replays the PGN into positions, sans and ucis", () => {
  const ctx = ctxFromPgn(DEMO);
  assert.equal(ctx.sans.length, 7);
  assert.equal(ctx.positions.length, 8);
  assert.equal(ctx.ucis[0], "e2e4");
  assert.equal(ctx.sans[6], "Qxf7#");
});

test("classify returns null for a position that was never graded", () => {
  const ctx = ctxFromPgn(DEMO);
  assert.equal(classify(ctx, 0), null);
});

test("classify: engine's own move inside the safe band is best", () => {
  const ctx = ctxFromPgn(DEMO);
  ctx.bests[0] = ctx.ucis[0];
  setEval(ctx, 0, { cp: 30, mate: null }, { cp: -30, mate: null });
  assert.deepEqual(classify(ctx, 0), { cls: "best", tag: null });
});

test("classify: loss bands map to excellent / good / inaccuracy / mistake / blunder", () => {
  // before 0cp = 50% for the mover. afterOpp.cp is the opponent's eval, so after.cp = -afterOpp.cp.
  const bands = [
    { afterOpp: 21.7, cls: "excellent" }, // ~2% win-probability lost
    { afterOpp: 43.6, cls: "good" },      // ~4%
    { afterOpp: 87.7, cls: "inaccuracy" },// ~8%
    { afterOpp: 204.7, cls: "mistake" },  // ~18%
    { afterOpp: 471.0, cls: "blunder" },  // ~35%
  ];
  for (const band of bands) {
    const ctx = ctxFromPgn(DEMO);
    ctx.bests[0] = "a2a3"; // not what was played, so isBest is false
    setEval(ctx, 0, { cp: 0, mate: null }, { cp: band.afterOpp, mate: null });
    const loss = moverWp(0) - moverWp(-band.afterOpp);
    assert.ok(loss > 0, "fixture must actually lose win probability");
    assert.equal(classify(ctx, 0).cls, band.cls, `loss ${loss.toFixed(1)} should be ${band.cls}`);
  }
});

test("classify: a won mate that is not converted is flagged missed_mate", () => {
  const ctx = ctxFromPgn(DEMO);
  ctx.bests[0] = "a2a3";
  setEval(ctx, 0, { cp: 900, mate: 3 }, { cp: 200, mate: null });
  assert.deepEqual(classify(ctx, 0), { cls: "blunder", tag: "missed_mate" });
});

test("classify: delivering mate is best with the mate_delivered tag", () => {
  const ctx = ctxFromPgn(DEMO);
  const last = ctx.sans.length - 1;
  ctx.bests[last] = ctx.ucis[last];
  setEval(ctx, last, { cp: 500, mate: 2 }, { cp: -10000, mate: 0 });
  assert.deepEqual(classify(ctx, last), { cls: "best", tag: "mate_delivered" });
});

test("classify: the engine's best move in a lost position is best_bad", () => {
  const ctx = ctxFromPgn(DEMO);
  // opponent has mate in 2 whatever we do, and we were not mated before the move
  setEval(ctx, 0, { cp: -800, mate: null }, { cp: 9000, mate: 2 });
  ctx.bests[0] = ctx.ucis[0];
  assert.deepEqual(classify(ctx, 0), { cls: "best", tag: "best_bad" });
});

test("classify: already lost to a forced mate, every move is doomed", () => {
  const ctx = ctxFromPgn(DEMO);
  setEval(ctx, 0, { cp: -800, mate: -3 }, { cp: 9000, mate: 2 });
  ctx.bests[0] = ctx.ucis[0];
  assert.deepEqual(classify(ctx, 0), { cls: "best", tag: "doomed" });
  ctx.bests[0] = "a2a3";
  assert.deepEqual(classify(ctx, 0), { cls: "good", tag: "doomed" });
});

test("classify: only move in a lost position gets the only_move tag", () => {
  const ctx = ctxFromPgn(DEMO);
  ctx.bests[0] = ctx.ucis[0];
  setEval(ctx, 0, { cp: -300, mate: null }, { cp: 300, mate: null });
  assert.deepEqual(classify(ctx, 0), { cls: "best", tag: "only_move" });
});

test("classify: allowing a forced mate is a blunder when it costs real win probability", () => {
  const ctx = ctxFromPgn(DEMO);
  ctx.bests[0] = "a2a3";
  setEval(ctx, 0, { cp: 0, mate: null }, { cp: 900, mate: 1 });
  assert.deepEqual(classify(ctx, 0), { cls: "blunder", tag: "allowed_mate" });
});

test("classify: an engine-best sacrifice is brilliant (the regression the app was built around)", () => {
  const ctx = ctxFromPgn(SAC_PGN);
  const ply = 10; // 6. Nxf7, knight thrown at the king
  assert.equal(ctx.sans[ply], "Nxf7");
  assert.ok(isSacrifice(ctx, ply), "Nxf7 must be recognised as a sacrifice");
  ctx.bests[ply] = ctx.ucis[ply];
  setEval(ctx, ply, { cp: 80, mate: null }, { cp: -80, mate: null });
  assert.deepEqual(classify(ctx, ply), { cls: "brilliant", tag: null });
});

test("classify: the same sacrifice that forces mate is brilliant_mate", () => {
  const ctx = ctxFromPgn(SAC_PGN);
  const ply = 10;
  ctx.bests[ply] = ctx.ucis[ply];
  setEval(ctx, ply, { cp: 80, mate: null }, { cp: -9000, mate: -2 });
  assert.deepEqual(classify(ctx, ply), { cls: "brilliant", tag: "brilliant_mate" });
});

test("classify: a sacrifice that is not the engine's choice is never brilliant", () => {
  const ctx = ctxFromPgn(SAC_PGN);
  const ply = 10;
  ctx.bests[ply] = "d2d4"; // engine wanted something else
  setEval(ctx, ply, { cp: 80, mate: null }, { cp: 60, mate: null });
  assert.notEqual(classify(ctx, ply).cls, "brilliant");
});

test("isSacrifice: a quiet pawn move is not a sacrifice", () => {
  const ctx = ctxFromPgn(DEMO);
  assert.equal(isSacrifice(ctx, 0), false); // 1. e4
});

test("computeAccuracy: perfect play scores ~100% and counts every graded ply", () => {
  const ctx = ctxFromPgn(DEMO); // 7 plies: white moves at 0,2,4,6 - black at 1,3,5
  for (let i = 0; i < ctx.positions.length; i++) ctx.evalsStm[i] = { cp: i % 2 === 0 ? 20 : -20, mate: null };
  const res = computeAccuracy(ctx);
  assert.equal(res.white.count, 4);
  assert.equal(res.black.count, 3);
  assert.ok(Math.abs(res.white.accuracy - 99.9999) < 0.001, `white ${res.white.accuracy}`);
  assert.ok(Math.abs(res.black.accuracy - 99.9999) < 0.001, `black ${res.black.accuracy}`);
});

test("computeAccuracy: accuracy follows the documented formula on the average loss", () => {
  const ctx = ctxFromPgn(DEMO);
  // white move 1 throws the game away: 0cp -> +500cp for black
  ctx.evalsStm[0] = { cp: 0, mate: null };
  ctx.evalsStm[1] = { cp: 500, mate: null };
  // white move 2 keeps the eval exactly where it was (-500 for white, so +500 for black to move)
  ctx.evalsStm[2] = { cp: -500, mate: null };
  ctx.evalsStm[3] = { cp: 500, mate: null };
  const loss = winPercentWhite(0) - (100 - winPercentWhite(500));
  const expected = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * (loss / 2)) - 3.1669));
  const res = computeAccuracy(ctx);
  assert.equal(res.white.count, 2);
  assert.ok(Math.abs(res.white.accuracy - expected) < 1e-9, `${res.white.accuracy} vs ${expected}`);
  // black's one graded move (ply 1) kept the eval exactly where it was, so black is at ~100%
  assert.equal(res.black.count, 1);
  assert.ok(Math.abs(res.black.accuracy - 99.9999) < 0.001, `black ${res.black.accuracy}`);
});

test("computeAccuracy: ungraded plies are skipped, not counted as perfect", () => {
  const ctx = ctxFromPgn(DEMO);
  ctx.evalsStm[0] = { cp: 0, mate: null };
  ctx.evalsStm[1] = { cp: 0, mate: null };
  // plies 1..6 left ungraded
  const res = computeAccuracy(ctx);
  assert.equal(res.white.count, 1);
  assert.equal(res.black.count, 0);
});

test("computeAccuracy: the per-side tally lists only classes that happened", () => {
  const ctx = ctxFromPgn(DEMO);
  for (let i = 0; i < ctx.positions.length; i++) ctx.evalsStm[i] = { cp: 0, mate: null };
  ctx.classes = [{ cls: "brilliant" }, { cls: "mistake" }, { cls: "mistake" }, null, null, null, null];
  const res = computeAccuracy(ctx);
  assert.equal(res.white.parts, "عبقرية 1 · خطأ 1");
  assert.equal(res.black.parts, "خطأ 1");
});

test("computeAccuracy: a side with no graded plies reports zero, not a fake 100%", () => {
  const ctx = ctxFromPgn(DEMO);
  const res = computeAccuracy(ctx);
  assert.equal(res.white.count, 0);
  assert.equal(res.white.accuracy, 0);
  assert.equal(res.white.parts, "");
});

test("isLegalBest: accepts a legal move and rejects an illegal one", () => {
  const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  assert.equal(isLegalBest(start, "e2e4"), true);
  assert.equal(isLegalBest(start, "e2e5"), false, "e2e5 is not a legal move");
  assert.equal(isLegalBest(start, "e1e3"), false, "the king cannot jump two squares");
  assert.equal(isLegalBest(start, "e7e8q"), false, "no white pawn on e7");
});

test("isLegalBest: no claim to check means nothing to reject", () => {
  const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  assert.equal(isLegalBest(start, "(none)"), true);
  assert.equal(isLegalBest(start, ""), true);
  assert.equal(isLegalBest(start, null), true);
  assert.equal(isLegalBest(start, "e2"), true);
});

test("isLegalBest: promotions and castling are judged on the real board", () => {
  const promo = "5k2/4P3/8/8/8/8/8/4K3 w - - 0 1";
  assert.equal(isLegalBest(promo, "e7e8q"), true);
  assert.equal(isLegalBest(promo, "e7e8n"), true);
  assert.equal(isLegalBest(promo, "e7e8k"), false, "you cannot promote to a king");
  const castle = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
  assert.equal(isLegalBest(castle, "e1g1"), true);
  assert.equal(isLegalBest(castle, "e1c1"), true);
  assert.equal(isLegalBest(castle, "e1g3"), false);
});

test("isLegalBest: the crossed-data bug this guard exists for is caught", () => {
  // Position after 1.e4 e5, engine answer meant for a different position (a white move by black to play).
  const ctx = ctxFromPgn(DEMO);
  const fen = ctx.positions[2];
  assert.equal(stmWhite(fen), true);
  assert.equal(isLegalBest(fen, "e2e4"), false, "the pawn already left e2");
  assert.equal(isLegalBest(fen, "g1f3"), true);
});

test("terminalEval: checkmate, stalemate and a normal position", () => {
  const mate = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
  const term = terminalEval(mate);
  assert.equal(term.cp, -10000);
  assert.equal(term.mate, 0);
  const stalemate = "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1";
  assert.deepEqual(terminalEval(stalemate), { cp: 0, mate: null, bestmove: "(none)", pv: "" });
  assert.equal(terminalEval("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"), null);
});

test("winPercentWhite and clampCp stay inside the bar", () => {
  assert.equal(winPercentWhite(0), 50);
  assert.ok(winPercentWhite(10000) <= 100 && winPercentWhite(10000) > 99.99);
  assert.ok(winPercentWhite(-10000) >= 0 && winPercentWhite(-10000) < 0.01);
  assert.equal(clampCp(99999), 1500);
  assert.equal(clampCp(-99999), -1500);
});
