// tests/fixtures.test.mjs — QA demo games (CL-6): parsing, replay, expectations.
// Run with: npm test   (node --test, no dependencies)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Chess } from "../lib/chess.js";
import { isSacrifice, terminalEval } from "../js/analysis.js";

function load(name) {
  const pgn = readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
  const ch = new Chess();
  ch.loadPgn(pgn);
  const sans = ch.history();
  const ucis = ch.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ""));
  const replay = new Chess();
  const positions = [replay.fen()];
  for (const san of sans) { replay.move(san); positions.push(replay.fen()); }
  return { sans, ucis, positions, finalFen: positions[positions.length - 1] };
}

test("clean-win fixture: 7 plies ending in checkmate", () => {
  const g = load("clean-win.pgn");
  assert.equal(g.sans.length, 7);
  assert.equal(g.sans[6], "Qxf7#");
  assert.equal(new Chess(g.finalFen).isCheckmate(), true);
  assert.deepEqual(terminalEval(g.finalFen), { cp: -10000, mate: 0, bestmove: "(none)", pv: "" });
});

test("sacrifice fixture: Opera Game, Qb8+ is a sacrifice, Rd8# mates", () => {
  const g = load("sacrifice.pgn");
  assert.equal(g.sans.length, 33);
  assert.equal(g.sans[30], "Qb8+");
  assert.equal(isSacrifice(g, 30), true);
  assert.equal(g.sans[32], "Rd8#");
  assert.equal(new Chess(g.finalFen).isCheckmate(), true);
});

test("missed-mate fixture: Qxf7# was available at ply 6 but Qd1 was played", () => {
  const g = load("missed-mate.pgn");
  assert.equal(g.sans.length, 10);
  assert.equal(g.sans[6], "Qd1");
  const alt = new Chess(g.positions[6]);
  alt.move("Qxf7#");
  assert.equal(alt.isCheckmate(), true);
  assert.equal(new Chess(g.positions[7]).isCheckmate(), false);
});
