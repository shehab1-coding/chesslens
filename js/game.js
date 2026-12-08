import { Chess } from "../lib/chess.js";
import { COACH_PHRASES, coachLine } from "./coach.js";

const $ = (id) => document.getElementById(id);
const PIECE_IMG = { p: "P", n: "N", b: "B", r: "R", q: "Q", k: "K" };
const CLS_LABEL = { brilliant: "عبقرية", best: "أفضل", excellent: "ممتازة", good: "كويسة", inaccuracy: "عدم دقة", mistake: "خطأ", blunder: "فادحة" };
const SAN_GLYPH = { brilliant: "!!", best: "★", excellent: "!", good: "", inaccuracy: "?!", mistake: "?", blunder: "??" };
const BOARD_GLYPH = { brilliant: "!!", best: "★", excellent: "!", good: "👍", inaccuracy: "?!", mistake: "?", blunder: "??" };
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const DEMO_PGN = '[Event "ماتش تجريبي"]\n[White "الأبيض"]\n[Black "الأسود"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0';
const DEMO2_PGN = '[Event "ماتش تجريبي 2"]\n[White "الأبيض"]\n[Black "الأسود"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. a3 Bc5 5. Qxf7# 1-0';
const DEMO3_PGN = '[Event "ماتش تجريبي 3"]\n[White "الأبيض"]\n[Black "الأسود"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Ncb4 1-0';

// ---------- state ----------
let meta = null;
let positions = [];      // fens, index 0 = start
let sans = [];           // SAN per move
let ucis = [];           // UCI per move
let currentPly = 0;
let orientation = "w";
let analyzed = false;
let analyzing = false;
let abortAnalysis = false;
let evalsStm = [];       // per position: {cp, mate} from side-to-move perspective
let bests = [];          // best move UCI per position
let srcs = [];           // per position: which evaluator produced it (terminal/cloud/engine@depth)
let pvs = [];            // per position: engine principal variation (UCI moves)
let classes = [];        // per move: {cls, tag} - tag: missed_mate | mate_delivered | doomed | only_move | best_bad | null
let freeMode = false;
let freeGame = null;
let freeSelected = null;
let dragInfo = null;
let suppressClick = false;
let depth = 20;

const params = new URLSearchParams(location.search);
if (params.get("depth")) depth = parseInt(params.get("depth"), 10) || 20;

// ---------- engine ----------
class Engine {
  constructor(url) {
    this.worker = new Worker(url || "lib/stockfish-19-lite-single.js");
    this.ready = false;
    this.res = null;
    this.bestInfo = null;
    this.syncRes = null;
    this.dead = false;
    this.queue = Promise.resolve(); // serializes searches so a stale bestmove can never land in another position's slot
    this.worker.onmessage = (e) => this.onMsg(String(e.data));
    this.worker.onerror = () => { this.dead = true; };
    this.worker.postMessage("uci");
  }
  onMsg(line) {
    if (line === "uciok") { this.ready = true; return; }
    if (line === "readyok") {
      if (this.syncRes) { const r = this.syncRes; this.syncRes = null; r(); }
      return;
    }
    if (line.startsWith("info ")) {
      if (/lowerbound|upperbound/.test(line)) return; // aspiration-window bounds are not real evals
      if (/info depth 0 score mate 0/.test(line)) {
        // side to move is checkmated or stalemated: stockfish.js (fallback) sends no bestmove here.
        // give a real bestmove a short chance to arrive, then resolve as terminal.
        setTimeout(() => {
          if (this.res) {
            if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
            if (this.dogTimer) { clearTimeout(this.dogTimer); this.dogTimer = null; }
            const r = { cp: -10000, mate: 0, bestmove: "(none)", pv: "" };
            const res = this.res;
            this.res = null;
            res(r);
          }
        }, 400);
        return;
      }
      const d = line.match(/depth (\d+)/);
      const s = line.match(/score (cp|mate) (-?\d+)/);
      const pv = line.match(/ pv (.+)$/);
      if (d && s) {
        const dep = parseInt(d[1], 10);
        if (!this.bestInfo || dep >= this.bestInfo.depth) {
          this.bestInfo = { depth: dep, kind: s[1], val: parseInt(s[2], 10), pv: pv ? pv[1] : "" };
        }
      }
    } else if (line.startsWith("bestmove")) {
      if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
      if (this.dogTimer) { clearTimeout(this.dogTimer); this.dogTimer = null; }
      const bm = line.split(/\s+/)[1] || "";
      if (this.res) {
        const info = this.bestInfo || { depth: 0, kind: "cp", val: 0, pv: "" };
        let cp, mate = null;
        if (info.kind === "mate") {
          mate = info.val;
          cp = info.val > 0 ? 10000 - info.val * 10 : -10000 - info.val * 10;
        } else {
          cp = info.val;
        }
        const r = { cp, mate, bestmove: bm, pv: info.pv, depth: info.depth || 0 };
        this.res(r);
        this.res = null;
      }
    }
  }
  // wait until the worker has processed everything sent so far (engine idle, no stale output pending)
  sync() {
    return new Promise((resolve) => {
      this.syncRes = resolve;
      this.worker.postMessage("isready");
    });
  }
  evaluate(fen, dep, capMs) {
    const run = this.queue.then(() => this.evaluateOnce(fen, dep, capMs || 2500));
    this.queue = run.catch(() => {});
    return run;
  }
  async evaluateOnce(fen, dep, capMs) {
    if (this.dead) throw new Error("engine dead");
    await this.sync();
    return await new Promise((resolve, reject) => {
      this.res = resolve;
      this.bestInfo = null;
      this.stopTimer = setTimeout(() => {
        this.worker.postMessage("stop");
      }, capMs);
      // hard watchdog: a search that never answers means the worker is stuck; kill it so the caller rebuilds
      this.dogTimer = setTimeout(() => {
        if (this.res) {
          this.res = null;
          this.dead = true;
          try { this.worker.terminate(); } catch (e) {}
          reject(new Error("engine stuck"));
        }
      }, Math.max(20000, dep * 1000));
      this.worker.postMessage("position fen " + fen);
      this.worker.postMessage("go depth " + dep);
    });
  }
}
let engine = null;

// Prefer the strong Stockfish 19 (wasm); if it fails to boot, fall back to the bundled asm.js engine.
async function createEngine() {
  function tryBoot(url) {
    return new Promise((resolve) => {
      let eng;
      try { eng = new Engine(url); } catch (e) { resolve(null); return; }
      const to = setTimeout(() => { try { eng.worker.terminate(); } catch (e) {} resolve(null); }, 20000);
      eng.worker.addEventListener("error", () => { clearTimeout(to); resolve(null); });
      const check = setInterval(() => {
        if (eng.ready) { clearInterval(check); clearTimeout(to); resolve(eng); }
      }, 100);
    });
  }
  return (await tryBoot("lib/stockfish-19-lite-single.js")) || (await tryBoot("lib/stockfish.js"));
}

// ---------- helpers ----------
function stmWhite(fen) { return fen.split(" ")[1] === "w"; }
function winPercentWhite(cp) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }
function clampCp(cp) { return Math.max(-1500, Math.min(1500, cp)); }
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function squareToXY(sq) {
  const f = sq.charCodeAt(0) - 97;
  const r = parseInt(sq[1], 10);
  if (orientation === "w") return { x: f + 0.5, y: 8 - r + 0.5 };
  return { x: 7 - f + 0.5, y: r - 0.5 };
}

// ---------- board ----------
const squareDivs = [];

function buildBoard() {
  const board = $("board");
  board.innerHTML = "";
  squareDivs.length = 0;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const div = document.createElement("div");
      const isLight = (row + col) % 2 === 0;
      div.className = "square " + (isLight ? "light" : "dark");
      board.appendChild(div);
      squareDivs.push(div);
    }
  }
  board.addEventListener("click", onBoardClick);
}

function squareNameAt(row, col) {
  if (orientation === "w") return String.fromCharCode(97 + col) + (8 - row);
  return String.fromCharCode(97 + 7 - col) + (row + 1);
}

function render() {
  const fen = freeMode ? freeGame.fen() : positions[currentPly];
  const pos = new Chess(fen).board();
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const div = squareDivs[row * 8 + col];
      const sqName = squareNameAt(row, col);
      div.dataset.square = sqName;
      const bRow = orientation === "w" ? row : 7 - row;
      const bCol = orientation === "w" ? col : 7 - col;
      const cell = pos[bRow][bCol];
      div.innerHTML = "";
      div.classList.remove("last-move", "selected", "clickable");
      if (cell) {
        const img = document.createElement("img");
        img.className = "piece";
        img.src = "pieces/" + cell.color + PIECE_IMG[cell.type] + ".svg";
        img.alt = "";
        div.appendChild(img);
      }
      // coordinates
      const bottomRow = orientation === "w" ? 7 : 0;
      const leftCol = orientation === "w" ? 0 : 7;
      if (row === bottomRow) {
        const c = document.createElement("span");
        c.className = "coord file";
        c.textContent = sqName[0];
        div.appendChild(c);
      }
      if (col === leftCol) {
        const c = document.createElement("span");
        c.className = "coord rank";
        c.textContent = sqName[1];
        div.appendChild(c);
      }
    }
  }
  // highlights
  if (!freeMode && currentPly > 0) {
    const u = ucis[currentPly - 1];
    markSquare(u.slice(0, 2), "last-move");
    markSquare(u.slice(2, 4), "last-move");
  }
  if (freeMode && freeSelected) markSquare(freeSelected, "selected");
  // classification badge on the destination square of the current move (chess.com style)
  if (analyzed && !freeMode && currentPly > 0 && classes[currentPly - 1]) {
    const toSq = ucis[currentPly - 1].slice(2, 4);
    const div = squareDivs.find((d) => d.dataset.square === toSq);
    if (div) {
      const c = classes[currentPly - 1];
      const bd = document.createElement("span");
      bd.className = "mv-badge " + c.cls;
      bd.textContent = BOARD_GLYPH[c.cls] || "";
      div.appendChild(bd);
    }
  }
  renderArrow();
  renderEval();
  renderMoveList();
  drawGraph();
  $("board").classList.toggle("free-drag", freeMode);
}

// ---------- eval graph ----------
function whiteWpAt(i) {
  if (!evalsStm[i]) return null;
  const cp = stmWhite(positions[i]) ? evalsStm[i].cp : -evalsStm[i].cp;
  return winPercentWhite(clampCp(cp));
}

function drawGraph() {
  const card = $("graph-card");
  if (!card) return;
  if (!analyzed || freeMode || !evalsStm.length) { card.classList.add("hidden"); return; }
  card.classList.remove("hidden");
  const cv = $("eval-graph");
  const ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  const n = evalsStm.length;
  ctx.fillStyle = "#312e2b";
  ctx.fillRect(0, 0, W, H);
  // white area: height = white win% at each ply
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let i = 0; i < n; i++) {
    const wp = whiteWpAt(i);
    const x = n === 1 ? 0 : (i / (n - 1)) * W;
    ctx.lineTo(x, H * (1 - (wp === null ? 50 : wp) / 100));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = "#f5f5f4";
  ctx.fill();
  // midline
  ctx.strokeStyle = "rgba(0,0,0,.25)";
  ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
  // current-ply marker
  if (currentPly > 0 && n > 1) {
    const x = (currentPly / (n - 1)) * W;
    ctx.strokeStyle = "#e8902a";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    ctx.lineWidth = 1;
  }
}

function markSquare(sq, cls) {
  for (const div of squareDivs) {
    if (div.dataset.square === sq) { div.classList.add(cls); return; }
  }
}

function renderArrow() {
  const svg = $("arrows");
  svg.innerHTML = "";
  if (freeMode || !analyzed || currentPly === 0) return;
  const c = classes[currentPly - 1];
  if (!c || c.cls === "best") return;
  const u = bests[currentPly - 1];
  if (!u || u.length < 4 || u === "(none)") return;
  const a = squareToXY(u.slice(0, 2));
  const b = squareToXY(u.slice(2, 4));
  const markerId = "arrowhead";
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // stop the shaft just before the target center so the head sits on the square
  const ex = b.x - (dx / len) * 0.18, ey = b.y - (dy / len) * 0.18;
  svg.innerHTML =
    `<defs><marker id="${markerId}" markerUnits="userSpaceOnUse" markerWidth="0.55" markerHeight="0.55" refX="0.5" refY="0.27" orient="auto">` +
    `<path d="M0,0 L0.55,0.27 L0,0.55 z" fill="rgba(30,120,30,0.8)"/></marker></defs>` +
    `<line x1="${a.x}" y1="${a.y}" x2="${ex}" y2="${ey}" stroke="rgba(30,120,30,0.8)" stroke-width="0.16" stroke-linecap="round" marker-end="url(#${markerId})"/>`;
}

function renderEval() {
  const fill = $("eval-fill");
  const num = $("eval-num");
  if (!analyzed || freeMode) {
    fill.style.height = "50%";
    num.textContent = "0.0";
    return;
  }
  const ev = evalsStm[currentPly];
  if (!ev) return;
  const whiteCp = stmWhite(positions[currentPly]) ? ev.cp : -ev.cp;
  const wp = winPercentWhite(clampCp(whiteCp));
  fill.style.height = wp + "%";
  if (ev.mate !== null && ev.mate !== undefined) {
    if (ev.mate === 0) {
      num.textContent = stmWhite(positions[currentPly]) ? "0-1" : "1-0";
      return;
    }
    const m = stmWhite(positions[currentPly]) ? ev.mate : -ev.mate;
    num.textContent = (m > 0 ? "M" : "-M") + Math.abs(m);
  } else {
    num.textContent = (whiteCp / 100).toFixed(1);
  }
}

function renderMoveList() {
  const list = $("moves-list");
  list.innerHTML = "";
  for (let i = 0; i < sans.length; i += 2) {
    const row = document.createElement("div");
    row.className = "move-row";
    const num = document.createElement("span");
    num.className = "move-num";
    num.textContent = (i / 2 + 1) + ".";
    row.appendChild(num);
    for (let j = i; j < Math.min(i + 2, sans.length); j++) {
      row.appendChild(moveButton(j));
    }
    if (i + 1 >= sans.length) row.appendChild(document.createElement("span"));
    list.appendChild(row);
  }
}

function moveButton(ply) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "mv" + (currentPly === ply + 1 && !freeMode ? " current" : "");
  const span = document.createElement("span");
  const glyph = analyzed && classes[ply] ? SAN_GLYPH[classes[ply].cls] : "";
  span.textContent = sans[ply] + glyph;
  btn.appendChild(span);
  if (analyzed && classes[ply]) {
    const b = document.createElement("span");
    b.className = "badge " + classes[ply].cls;
    b.title = clsName(classes[ply].cls);
    b.textContent = CLS_LABEL[classes[ply].cls];
    btn.appendChild(b);
  }
  btn.addEventListener("click", () => {
    if (freeMode) return;
    currentPly = ply + 1;
    render();
    updateCoach();
  });
  return btn;
}

function clsName(cls) {
  return { brilliant: "نقلة عبقرية", best: "أفضل نقلة", excellent: "ممتازة", good: "كويسة", inaccuracy: "عدم دقة", mistake: "خطأ", blunder: "غلطة فادحة" }[cls] || "";
}

// ---------- coach ----------
function setCoach(text) { $("coach-bubble").textContent = text; }

function updateCoach() {
  if (!analyzed) { const el = $("best-line"); if (el) el.classList.add("hidden"); return; }
  if (currentPly === 0) { setCoach("دي بداية الماتش. دوس قدام عشان تمشي في النقلات."); const el = $("best-line"); if (el) el.classList.add("hidden"); return; }
  const ply = currentPly - 1;
  const c = classes[ply];
  if (!c) return;
  let bestSan = "";
  try {
    const ch = new Chess(positions[ply]);
    const u = bests[ply];
    if (u && u.length >= 4 && u !== "(none)") {
      bestSan = ch.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" }).san;
    }
  } catch (e) { bestSan = ""; }
  const key = c.tag || c.cls;
  setCoach(coachLine(key, ply, sans[ply], bestSan) + " (" + clsName(c.cls) + ")");
  updateBestLine(ply, c);
}

function updateBestLine(ply, c) {
  const el = $("best-line");
  if (!el) return;
  if (!c || c.cls === "best" || c.cls === "brilliant" || !pvs[ply]) { el.classList.add("hidden"); return; }
  try {
    const ch = new Chess(positions[ply]);
    const moves = pvs[ply].split(" ").filter(Boolean).slice(0, 4);
    const out = [];
    for (const u of moves) {
      if (u.length < 4) break;
      const m = ch.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" });
      if (!m) break;
      out.push(m.san);
    }
    if (!out.length) { el.classList.add("hidden"); return; }
    el.textContent = "الخط الأفضل: " + out.join(" ");
    el.classList.remove("hidden");
  } catch (e) { el.classList.add("hidden"); }
}

// ---------- analysis ----------
function moverWp(cp) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }

const PIECE_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

function isSacrifice(ply) {
  // chess.com-style: the moved piece (minor or heavier) is left where the opponent can take it,
  // and the move was not a trade or recapture of equal value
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

function materialFor(fen, color) {
  const ch = new Chess(fen);
  let s = 0;
  for (const row of ch.board()) for (const c of row) if (c && c.color === color) s += PIECE_VAL[c.type] || 0;
  return s;
}

function classify(ply) {
  const before = evalsStm[ply];
  const afterOpp = evalsStm[ply + 1];
  if (!before || !afterOpp) return null; // ungraded position: show nothing rather than a wrong verdict
  const after = {
    cp: -afterOpp.cp,
    mate: afterOpp.mate === null || afterOpp.mate === undefined ? null : -afterOpp.mate,
  };
  let wpLoss = moverWp(before.cp) - moverWp(after.cp);
  if (wpLoss < 0) wpLoss = 0;
  const isBest = ucis[ply] === bests[ply];
  // brilliant first: a real sacrifice that is also the engine's top choice is brilliant even when it mates
  if (isBest && wpLoss <= 2 && before.cp > -150 &&
      (before.mate === null || before.mate > 0) &&
      (before.mate !== null || moverWp(before.cp) <= 97) &&
      isSacrifice(ply)) {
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

function computeAccuracy() {
  for (const side of [true, false]) { // true = white
    let sum = 0, count = 0;
    for (let i = 0; i < sans.length; i++) {
      if (stmWhite(positions[i]) !== side) continue;
      if (!evalsStm[i] || !evalsStm[i + 1]) continue;
      const moverWpBefore = side ? winPercentWhite(clampCp(evalsStm[i].cp)) : 100 - winPercentWhite(clampCp(evalsStm[i].cp));
      const moverWpAfter = side ? winPercentWhite(clampCp(evalsStm[i + 1].cp)) : 100 - winPercentWhite(clampCp(evalsStm[i + 1].cp));
      sum += Math.max(0, moverWpBefore - moverWpAfter);
      count++;
    }
    const avg = count ? sum / count : 0;
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * avg) - 3.1669));
    $(side ? "white-acc" : "black-acc").textContent = count ? "دقة " + acc.toFixed(1) + "%" : "";
  }
  // per-side classification report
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
    $(side ? "white-report" : "black-report").textContent = parts.length ? (side ? "الأبيض: " : "الأسود: ") + parts.join(" · ") : "";
  }
}

function terminalEval(fen) {
  const ch = new Chess(fen);
  if (ch.isCheckmate()) return { cp: -10000, mate: 0, bestmove: "(none)", pv: "" };
  if (ch.isStalemate() || ch.isDraw()) return { cp: 0, mate: null, bestmove: "(none)", pv: "" };
  return null;
}

async function cloudEval(fen) {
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

// engine access with rebuild-on-stuck: a wedged worker is replaced and the position retried once
async function evalWithEngine(fen, dep, capMs) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!engine) engine = await createEngine();
      if (!engine) return null;
      return await engine.evaluate(fen, dep, capMs);
    } catch (e) {
      try { if (engine) engine.worker.terminate(); } catch (e2) {}
      engine = null;
    }
  }
  return null;
}

// is u a legal move in fen?
function isLegalBest(fen, u) {
  if (!u || u.length < 4 || u === "(none)") return true; // no claim to check
  try {
    const ch = new Chess(fen);
    return !!ch.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" });
  } catch (e) { return false; }
}

async function analyze() {
  if (analyzing) { abortAnalysis = true; return; }
  if (analyzed) { setCoach(coachLine("done", 0)); return; }
  analyzing = true;
  abortAnalysis = false;
  const btn = $("analyze-btn");
  btn.textContent = "وقف التحليل";
  $("progress-wrap").classList.remove("hidden");
  setCoach(COACH_PHRASES.working[Math.floor(Math.random() * COACH_PHRASES.working.length)]);
  const n = positions.length;
  evalsStm = new Array(n);
  bests = new Array(n);
  srcs = new Array(n);
  pvs = new Array(n);
  for (let i = 0; i < n; i++) {
    if (abortAnalysis) break;
    let r = terminalEval(positions[i]);
    if (r) r.src = "terminal";
    if (!r) { r = await cloudEval(positions[i]); if (r) r.src = "cloud"; }
    if (!r) {
      r = await evalWithEngine(positions[i], depth, 2500);
      if (r) r.src = "engine";
    }
    if (!r) {
      evalsStm[i] = null;
      bests[i] = "";
      pvs[i] = "";
      srcs[i] = "bad";
      $("progress-fill").style.width = ((i + 1) / n * 100) + "%";
      $("progress-text").textContent = "بيحلل... " + (i + 1) + " من " + n;
      continue;
    }
    evalsStm[i] = { cp: r.cp, mate: r.mate };
    bests[i] = r.bestmove;
    pvs[i] = r.pv || "";
    srcs[i] = r.src + (r.depth ? "@" + r.depth : "");
    $("progress-fill").style.width = ((i + 1) / n * 100) + "%";
    $("progress-text").textContent = "بيحلل... " + (i + 1) + " من " + n;
    if (i === currentPly) renderEval();
  }
  analyzing = false;
  btn.textContent = "حلل الماتش";
  if (abortAnalysis) {
    $("progress-text").textContent = "التحليل اتوقف عند نقلة " + evalsStm.filter(Boolean).length + " من " + n;
    setCoach("وقفت التحليل في النص. دوس \"حلل الماتش\" يكمل من الأول.");
    evalsStm = [];
    bests = [];
    return;
  }
  classes = [];
  for (let i = 0; i < sans.length; i++) classes.push(classify(i));
  // integrity sweep: an engine-graded position whose best move is ILLEGAL in that position means
  // eval/bestmove data got crossed between positions - never show it; re-grade those positions.
  const bad = [];
  for (let i = 0; i < positions.length; i++) {
    if (!(srcs[i] || "").startsWith("engine")) continue;
    if (!isLegalBest(positions[i], bests[i])) bad.push(i);
  }
  if (bad.length && !abortAnalysis) {
    $("progress-wrap").classList.remove("hidden");
    for (let k = 0; k < bad.length; k++) {
      if (abortAnalysis) break;
      const j = bad[k];
      $("progress-text").textContent = "بيراجع " + (k + 1) + " من " + bad.length;
      $("progress-fill").style.width = ((k + 1) / bad.length * 100) + "%";
      const r = await evalWithEngine(positions[j], depth + 6, 5000);
      if (r && isLegalBest(positions[j], r.bestmove)) {
        evalsStm[j] = { cp: r.cp, mate: r.mate };
        bests[j] = r.bestmove;
        pvs[j] = r.pv || "";
        srcs[j] = "engine@" + (r.depth || 0) + "!";
      } else {
        evalsStm[j] = null;
        bests[j] = "";
        pvs[j] = "";
        srcs[j] = "bad";
      }
    }
    classes = [];
    for (let i = 0; i < sans.length; i++) classes.push(classify(i));
  }
  // second pass: re-verify critical moves (mistakes, blunders, brilliants) deeper when the LOCAL engine graded them
  const crit = [];
  for (let i = 0; i < sans.length; i++) {
    const c = classes[i];
    if (c && (c.cls === "mistake" || c.cls === "blunder" || c.cls === "brilliant") &&
        ((srcs[i] || "").startsWith("engine") || (srcs[i + 1] || "").startsWith("engine"))) crit.push(i);
  }
  if (crit.length && !abortAnalysis) {
    const todo = crit.slice(0, 12);
    $("progress-wrap").classList.remove("hidden");
    for (let k = 0; k < todo.length; k++) {
      if (abortAnalysis) break;
      const i = todo[k];
      $("progress-text").textContent = "بيدقق النقلات الحرجة... " + (k + 1) + " من " + todo.length;
      $("progress-fill").style.width = ((k + 1) / todo.length * 100) + "%";
      for (const j of [i, i + 1]) {
        if (j >= positions.length || !(srcs[j] || "").startsWith("engine")) continue;
        const r = await evalWithEngine(positions[j], depth + 6, 4000);
        if (r && isLegalBest(positions[j], r.bestmove)) {
          evalsStm[j] = { cp: r.cp, mate: r.mate };
          bests[j] = r.bestmove;
          pvs[j] = r.pv || "";
          srcs[j] = "engine@" + (r.depth || 0) + "+";
        }
      }
    }
    classes = [];
    for (let i = 0; i < sans.length; i++) classes.push(classify(i));
  }
  analyzed = true;
  window.__dbg = { sans, ucis, bests, evalsStm, classes, srcs };
  computeAccuracy();
  $("progress-wrap").classList.add("hidden");
  render();
  setCoach(coachLine("done", 0));
  updateCoach();
}

// ---------- free mode ----------
function toggleFree() {
  freeMode = !freeMode;
  if (freeMode) {
    freeGame = new Chess();
    freeSelected = null;
    $("free-toggle").textContent = "ارجع للماتش";
    setCoach("رقعة حرة: دوس على أي قطعة وبعدين على المربع اللي عايز تحركها عليه. لما تخلص دوس \"ارجع للماتش\".");
  } else {
    $("free-toggle").textContent = "رقعة حرة";
    $("analyze-btn").classList.remove("hidden");
    updateCoach();
  }
  render();
}

function onBoardClick(e) {
  if (!freeMode) return;
  if (suppressClick) return;
  const div = e.target.closest(".square");
  if (!div) return;
  const sq = div.dataset.square;
  const turn = freeGame.turn();
  if (!freeSelected) {
    const piece = freeGame.get(sq);
    if (piece && piece.color === turn) selectFree(sq);
    return;
  }
  if (sq === freeSelected) { clearFree(); render(); return; }
  const targets = freeGame.moves({ square: freeSelected, verbose: true });
  const t = targets.find((m) => m.to === sq);
  if (t) {
    ensureAudio();
    const mv = freeGame.move({ from: freeSelected, to: sq, promotion: "q" });
    playSound(soundForSan(mv.san || ""));
    clearFree();
    render();
    return;
  }
  const piece = freeGame.get(sq);
  if (piece && piece.color === turn) selectFree(sq);
  else { clearFree(); render(); }
}

function selectFree(sq) {
  clearFree();
  freeSelected = sq;
  render();
  const targets = freeGame.moves({ square: sq, verbose: true });
  for (const m of targets) {
    for (const div of squareDivs) {
      if (div.dataset.square === m.to) {
        const d = document.createElement("span");
        d.className = m.captured ? "ring" : "dot";
        div.appendChild(d);
      }
    }
  }
}

// ---------- drag & drop (free board) ----------
function initDrag() {
  const board = $("board");
  board.addEventListener("pointerdown", (e) => {
    const div = e.target.closest(".square");
    if (!div) return;
    const sq = div.dataset.square;
    if (freeMode && freeGame) {
      const piece = freeGame.get(sq);
      if (!piece || piece.color !== freeGame.turn()) return;
      dragInfo = { from: sq, x0: e.clientX, y0: e.clientY, moved: false, img: null };
      return;
    }
    // analysis board: dragging a piece switches into free play from the shown position
    if (freeMode || !positions.length) return;
    const ch = new Chess(positions[currentPly]);
    const piece = ch.get(sq);
    if (!piece || piece.color !== ch.turn()) return;
    dragInfo = { from: sq, x0: e.clientX, y0: e.clientY, moved: false, img: null, fromAnalysis: true };
  });
  document.addEventListener("pointermove", (e) => {
    if (!dragInfo) return;
    if (!dragInfo.moved) {
      if (Math.hypot(e.clientX - dragInfo.x0, e.clientY - dragInfo.y0) < 6) return;
      dragInfo.moved = true;
      if (dragInfo.fromAnalysis && !freeMode) enterFreeFromCurrent();
      const src = squareDivs.find((d) => d.dataset.square === dragInfo.from);
      const pieceImg = src && src.querySelector(".piece");
      if (pieceImg) {
        const ghost = pieceImg.cloneNode();
        ghost.classList.add("drag-ghost");
        document.body.appendChild(ghost);
        dragInfo.img = ghost;
        pieceImg.style.opacity = "0.25";
        dragInfo.orig = pieceImg;
      }
    }
    if (dragInfo.img) {
      const rect = $("board").getBoundingClientRect();
      const size = rect.width / 8;
      dragInfo.img.style.width = size + "px";
      dragInfo.img.style.height = size + "px";
      dragInfo.img.style.left = (e.clientX - size / 2) + "px";
      dragInfo.img.style.top = (e.clientY - size / 2) + "px";
    }
  });
  document.addEventListener("pointerup", (e) => {
    if (!dragInfo) return;
    const d = dragInfo;
    dragInfo = null;
    if (d.img) d.img.remove();
    if (d.orig) d.orig.style.opacity = "";
    if (!d.moved) return; // plain click: the board click handler owns selection
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 80);
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const div = el && el.closest ? el.closest(".square") : null;
    const to = div && div.dataset.square ? div.dataset.square : null;
    if (to && to !== d.from) {
      ensureAudio();
      const targets = freeGame.moves({ square: d.from, verbose: true });
      const t = targets.find((m) => m.to === to);
      if (t) {
        const mv = freeGame.move({ from: d.from, to, promotion: "q" });
        playSound(soundForSan(mv.san || ""));
      }
    }
    clearFree();
    render();
  });
}

function enterFreeFromCurrent() {
  freeMode = true;
  freeGame = new Chess(positions[currentPly]);
  freeSelected = null;
  $("free-toggle").textContent = "ارجع للماتش";
  $("analyze-btn").classList.add("hidden");
  setCoach("دلوقتي بتلعب حر من الوضع ده. جرّب أي نقلة، ولما تخلص دوس \"ارجع للماتش\".");
  render();
}

function clearFree() { freeSelected = null; }

// ---------- navigation ----------
// ---------- sounds ----------
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function tone(freq, at, dur, vol) {
  const t = audioCtx.currentTime + at;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(audioCtx.destination);
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
}
function playSound(kind) {
  if (!audioCtx || audioCtx.state !== "running") return;
  if (kind === "capture") { tone(150, 0, 0.12, 0.22); tone(90, 0.02, 0.1, 0.15); }
  else if (kind === "check") { tone(540, 0, 0.12, 0.16); tone(680, 0.07, 0.14, 0.14); }
  else if (kind === "end") { tone(330, 0, 0.22, 0.2); tone(262, 0.16, 0.3, 0.18); tone(196, 0.32, 0.4, 0.16); }
  else { tone(230, 0, 0.07, 0.13); } // normal move
}
function playBrilliantSting() {
  // subtle three-note sparkle for brilliant moves (no voice)
  if (audioCtx && audioCtx.state === "running") {
    tone(523, 0, 0.12, 0.12); tone(659, 0.09, 0.12, 0.12); tone(784, 0.18, 0.22, 0.14);
  }
}
function soundForSan(san) {
  if (/#/.test(san)) return "end";
  if (/\+/.test(san)) return "check";
  if (/x/.test(san)) return "capture";
  return "move";
}

function goTo(ply) {
  if (freeMode) return;
  const next = Math.max(0, Math.min(sans.length, ply));
  if (next !== currentPly && next > 0 && sans[next - 1]) {
    const c = analyzed && classes[next - 1];
    if (c && c.cls === "brilliant") playBrilliantSting();
    else playSound(soundForSan(sans[next - 1]));
  }
  currentPly = next;
  render();
  updateCoach();
}

// ---------- load ----------
function loadGame() {
  const demo = params.get("demo");
  let raw = null;
  if (demo) {
    meta = { white: "الأبيض", black: "الأسود", whiteElo: "", blackElo: "", result: "1-0", site: "demo" };
    raw = demo === "2" ? DEMO2_PGN : demo === "3" ? DEMO3_PGN : DEMO_PGN;
  } else {
    try { raw = sessionStorage.getItem("chesslens.game"); } catch (e) { raw = null; }
    if (raw) { meta = JSON.parse(raw); raw = meta.pgn; }
  }
  if (!raw) {
    setCoach("مفيش ماتش محمل. ارجع للصفحة الرئيسية واختار ماتش أو الصق PGN.");
    $("analyze-btn").disabled = true;
    positions = [START_FEN];
    return;
  }
  const chess = new Chess();
  try { chess.loadPgn(raw); } catch (e) {
    setCoach("الـ PGN ده مش شغال. ارجع وجرب واحد تاني.");
    $("analyze-btn").disabled = true;
    positions = [START_FEN];
    return;
  }
  sans = chess.history();
  ucis = chess.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ""));
  const replay = new Chess();
  positions = [replay.fen()];
  for (const san of sans) { replay.move(san); positions.push(replay.fen()); }
  // orient the board toward the user: if they played black, black goes at the bottom
  if (meta.user && meta.black && String(meta.black).toLowerCase() === String(meta.user).toLowerCase()) {
    orientation = "b";
  }
  $("game-title").textContent = (meta.white || "الأبيض") + " ضد " + (meta.black || "الأسود");
  $("white-name").textContent = meta.whiteElo ? meta.white + " (" + meta.whiteElo + ")" : (meta.white || "الأبيض");
  $("black-name").textContent = meta.blackElo ? meta.black + " (" + meta.blackElo + ")" : (meta.black || "الأسود");
  if (sans.length === 0) {
    setCoach("الماتش ده مفيهوش نقلات.");
    $("analyze-btn").disabled = true;
  }
}

// ---------- init ----------
buildBoard();
initDrag();
loadGame();
if (params.get("free")) {
  // primary free-board entry from the home page: always a fresh free board
  positions = [START_FEN];
  sans = [];
  ucis = [];
  $("game-title").textContent = "رقعة حرة";
  freeMode = true;
  freeGame = new Chess();
  freeSelected = null;
  $("free-toggle").classList.add("hidden");
  $("analyze-btn").classList.add("hidden");
  document.querySelector(".nav-btns").classList.add("hidden");
  setCoach("دي رقعة حرة: دوس على أي قطعة عشان تشوف نقلاتها الممكنة، وبعدين دوس على المربع اللي عايز تحطها فيه. جرّب براحتك، مفيش غلط هنا.");
}
render();

$("nav-start").addEventListener("click", () => goTo(0));
$("nav-prev").addEventListener("click", () => goTo(currentPly - 1));
$("nav-next").addEventListener("click", () => goTo(currentPly + 1));
$("nav-end").addEventListener("click", () => goTo(sans.length));
$("flip-btn").addEventListener("click", () => { orientation = orientation === "w" ? "b" : "w"; render(); });
$("free-toggle").addEventListener("click", toggleFree);
$("analyze-btn").addEventListener("click", analyze);
$("eval-graph").addEventListener("click", (e) => {
  if (!analyzed || !evalsStm.length) return;
  const r = e.target.getBoundingClientRect();
  const frac = (e.clientX - r.left) / r.width;
  goTo(Math.max(0, Math.min(sans.length, Math.round(frac * (evalsStm.length - 1)))));
});

document.addEventListener("pointerdown", ensureAudio);
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
  if (e.key === "ArrowRight") goTo(currentPly - 1);
  else if (e.key === "ArrowLeft") goTo(currentPly + 1);
  else if (e.key === "Home") goTo(0);
  else if (e.key === "End") goTo(sans.length);
});

if (params.get("auto")) {
  setTimeout(() => { analyze(); }, 300);
}

