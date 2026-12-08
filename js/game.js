import { Chess } from "../lib/chess.js";
import { COACH_PHRASES, coachLine } from "./coach.js";

const $ = (id) => document.getElementById(id);
const PIECE_IMG = { p: "P", n: "N", b: "B", r: "R", q: "Q", k: "K" };
const CLS_LABEL = { best: "!!", excellent: "!", good: "✓", inaccuracy: "?!", mistake: "?", blunder: "??" };
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const DEMO_PGN = '[Event "ماتش تجريبي"]\n[White "الأبيض"]\n[Black "الأسود"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0';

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
let classes = [];        // classification per move
let freeMode = false;
let freeGame = null;
let freeSelected = null;
let depth = 11;

const params = new URLSearchParams(location.search);
if (params.get("depth")) depth = parseInt(params.get("depth"), 10) || 11;

// ---------- engine ----------
class Engine {
  constructor() {
    this.worker = new Worker("lib/stockfish.js");
    this.res = null;
    this.bestInfo = null;
    this.worker.onmessage = (e) => this.onMsg(String(e.data));
    this.worker.postMessage("uci");
  }
  onMsg(line) {
    if (line.startsWith("info ")) {
      if (/info depth 0 score mate 0/.test(line)) {
        // side to move is checkmated or stalemated: stockfish.js sends no bestmove here
        if (this.res) {
          const r = { cp: -10000, mate: 0, bestmove: "(none)", pv: "" };
          this.res(r);
          this.res = null;
        }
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
        const r = { cp, mate, bestmove: bm, pv: info.pv };
        this.res(r);
        this.res = null;
      }
    }
  }
  evaluate(fen, dep) {
    return new Promise((resolve) => {
      this.res = resolve;
      this.bestInfo = null;
      // time cap: stop the search after 600ms so analysis stays fast
      this.stopTimer = setTimeout(() => {
        this.worker.postMessage("stop");
      }, 600);
      // watchdog: never hang on a single position
      setTimeout(() => {
        if (this.res === resolve) {
          const info = this.bestInfo;
          this.res = null;
          if (info) {
            let cp, mate = null;
            if (info.kind === "mate") {
              mate = info.val;
              cp = info.val > 0 ? 10000 - info.val * 10 : -10000 - info.val * 10;
            } else cp = info.val;
            resolve({ cp, mate, bestmove: "", pv: info.pv });
          } else {
            resolve({ cp: 0, mate: null, bestmove: "", pv: "" });
          }
        }
      }, dep * 2000 + 30000);
      this.worker.postMessage("position fen " + fen);
      this.worker.postMessage("go depth " + dep);
    });
  }
}
let engine = null;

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
  renderArrow();
  renderEval();
  renderMoveList();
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
  const cls = classes[currentPly - 1];
  if (!cls || cls === "best") return;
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
  span.textContent = sans[ply];
  btn.appendChild(span);
  if (analyzed && classes[ply]) {
    const b = document.createElement("span");
    b.className = "badge " + classes[ply];
    b.title = clsName(classes[ply]);
    b.textContent = CLS_LABEL[classes[ply]];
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
  return { best: "أفضل نقلة", excellent: "ممتازة", good: "كويسة", inaccuracy: "عدم دقة", mistake: "خطأ", blunder: "غلطة فادحة" }[cls] || "";
}

// ---------- coach ----------
function setCoach(text) { $("coach-bubble").textContent = text; }

function updateCoach() {
  if (!analyzed) return;
  if (currentPly === 0) { setCoach("دي بداية الماتش. دوس قدام عشان تمشي في النقلات."); return; }
  const ply = currentPly - 1;
  const cls = classes[ply];
  if (!cls) return;
  let bestSan = "";
  try {
    const c = new Chess(positions[ply]);
    const u = bests[ply];
    if (u && u.length >= 4 && u !== "(none)") {
      bestSan = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" }).san;
    }
  } catch (e) { bestSan = ""; }
  setCoach(coachLine(cls, ply, sans[ply], bestSan) + " (" + clsName(cls) + ")");
}

// ---------- analysis ----------
function classify(ply) {
  const before = evalsStm[ply].cp;
  const after = -evalsStm[ply + 1].cp;
  let loss = before - after;
  if (loss < 0) loss = 0;
  if (ucis[ply] === bests[ply]) return "best";
  if (loss <= 10) return "excellent";
  if (loss <= 30) return "good";
  if (loss <= 80) return "inaccuracy";
  if (loss <= 200) return "mistake";
  return "blunder";
}

function computeAccuracy() {
  for (const side of [true, false]) { // true = white
    let sum = 0, count = 0;
    for (let i = 0; i < sans.length; i++) {
      if (stmWhite(positions[i]) !== side) continue;
      const moverWpBefore = side ? winPercentWhite(clampCp(evalsStm[i].cp)) : 100 - winPercentWhite(clampCp(evalsStm[i].cp));
      const moverWpAfter = side ? winPercentWhite(clampCp(evalsStm[i + 1].cp)) : 100 - winPercentWhite(clampCp(evalsStm[i + 1].cp));
      sum += Math.max(0, moverWpBefore - moverWpAfter);
      count++;
    }
    const avg = count ? sum / count : 0;
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * avg) - 3.1669));
    $(side ? "white-acc" : "black-acc").textContent = count ? "دقة " + acc.toFixed(1) + "%" : "";
  }
}

async function analyze() {
  if (analyzing) { abortAnalysis = true; return; }
  if (analyzed) { setCoach(coachLine("done", 0)); return; }
  if (!engine) engine = new Engine();
  analyzing = true;
  abortAnalysis = false;
  const btn = $("analyze-btn");
  btn.textContent = "وقف التحليل";
  $("progress-wrap").classList.remove("hidden");
  setCoach(COACH_PHRASES.working[Math.floor(Math.random() * COACH_PHRASES.working.length)]);
  const n = positions.length;
  evalsStm = new Array(n);
  bests = new Array(n);
  for (let i = 0; i < n; i++) {
    if (abortAnalysis) break;
    const r = await engine.evaluate(positions[i], depth);
    evalsStm[i] = { cp: r.cp, mate: r.mate };
    bests[i] = r.bestmove;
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
  analyzed = true;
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
    setCoach("رقعة حرة: العب أي نقلات قانونية وانت مرتاح. لما تخلص دوس \"ارجع للماتش\".");
  } else {
    $("free-toggle").textContent = "رقعة حرة";
    updateCoach();
  }
  render();
}

function onBoardClick(e) {
  if (!freeMode) return;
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
    freeGame.move({ from: freeSelected, to: sq, promotion: "q" });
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

function clearFree() { freeSelected = null; }

// ---------- navigation ----------
function goTo(ply) {
  if (freeMode) return;
  currentPly = Math.max(0, Math.min(sans.length, ply));
  render();
  updateCoach();
}

// ---------- load ----------
function loadGame() {
  const demo = params.get("demo");
  let raw = null;
  if (demo) {
    meta = { white: "الأبيض", black: "الأسود", whiteElo: "", blackElo: "", result: "1-0", site: "demo" };
    raw = DEMO_PGN;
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
  setCoach("رقعة حرة: دوس على أي قطعة وحركها. النقلات كلها قانونية.");
}
render();

$("nav-start").addEventListener("click", () => goTo(0));
$("nav-prev").addEventListener("click", () => goTo(currentPly - 1));
$("nav-next").addEventListener("click", () => goTo(currentPly + 1));
$("nav-end").addEventListener("click", () => goTo(sans.length));
$("flip-btn").addEventListener("click", () => { orientation = orientation === "w" ? "b" : "w"; render(); });
$("free-toggle").addEventListener("click", toggleFree);
$("analyze-btn").addEventListener("click", analyze);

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
