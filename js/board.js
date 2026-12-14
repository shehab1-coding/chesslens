// js/board.js — everything the player sees: the board, eval bar, eval graph, move list, coach bubble,
// ply navigation, the free board and drag & drop. Reads/writes state, never decides what a move is worth.
import { Chess } from "../lib/chess.js";
import { state, $, PIECE_IMG, CLS_LABEL, SAN_GLYPH, BOARD_GLYPH, CLS_NAME } from "./state.js";
import { coachLine } from "./coach.js";
import { stmWhite, winPercentWhite, clampCp } from "./analysis.js";
import { ensureAudio, playSound, playBrilliantSting, soundForSan } from "./sound.js";

const squareDivs = [];

function squareToXY(sq) {
  const f = sq.charCodeAt(0) - 97;
  const r = parseInt(sq[1], 10);
  if (state.orientation === "w") return { x: f + 0.5, y: 8 - r + 0.5 };
  return { x: 7 - f + 0.5, y: r - 0.5 };
}

// ---------- board ----------
export function buildBoard() {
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
  if (state.orientation === "w") return String.fromCharCode(97 + col) + (8 - row);
  return String.fromCharCode(97 + 7 - col) + (row + 1);
}

export function render() {
  const fen = state.freeMode ? state.freeGame.fen() : state.positions[state.currentPly];
  const pos = new Chess(fen).board();
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const div = squareDivs[row * 8 + col];
      const sqName = squareNameAt(row, col);
      div.dataset.square = sqName;
      const bRow = state.orientation === "w" ? row : 7 - row;
      const bCol = state.orientation === "w" ? col : 7 - col;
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
      const bottomRow = state.orientation === "w" ? 7 : 0;
      const leftCol = state.orientation === "w" ? 0 : 7;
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
  if (!state.freeMode && state.currentPly > 0) {
    const u = state.ucis[state.currentPly - 1];
    markSquare(u.slice(0, 2), "last-move");
    markSquare(u.slice(2, 4), "last-move");
  }
  if (state.freeMode && state.freeSelected) markSquare(state.freeSelected, "selected");
  // classification badge on the destination square of the current move (chess.com style)
  if (state.analyzed && !state.freeMode && state.currentPly > 0 && state.classes[state.currentPly - 1]) {
    const toSq = state.ucis[state.currentPly - 1].slice(2, 4);
    const div = squareDivs.find((d) => d.dataset.square === toSq);
    if (div) {
      const c = state.classes[state.currentPly - 1];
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
  $("board").classList.toggle("free-drag", state.freeMode);
}

// ---------- eval graph ----------
function whiteWpAt(i) {
  if (!state.evalsStm[i]) return null;
  const cp = stmWhite(state.positions[i]) ? state.evalsStm[i].cp : -state.evalsStm[i].cp;
  return winPercentWhite(clampCp(cp));
}

export function drawGraph() {
  const card = $("graph-card");
  if (!card) return;
  if (!state.analyzed || state.freeMode || !state.evalsStm.length) { card.classList.add("hidden"); return; }
  card.classList.remove("hidden");
  const cv = $("eval-graph");
  const ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  const n = state.evalsStm.length;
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
  if (state.currentPly > 0 && n > 1) {
    const x = (state.currentPly / (n - 1)) * W;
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
  if (state.freeMode || !state.analyzed || state.currentPly === 0) return;
  const c = state.classes[state.currentPly - 1];
  if (!c || c.cls === "best") return;
  const u = state.bests[state.currentPly - 1];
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

export function renderEval() {
  const fill = $("eval-fill");
  const num = $("eval-num");
  if (!state.analyzed || state.freeMode) {
    fill.style.height = "50%";
    num.textContent = "0.0";
    return;
  }
  const ev = state.evalsStm[state.currentPly];
  if (!ev) return;
  const whiteCp = stmWhite(state.positions[state.currentPly]) ? ev.cp : -ev.cp;
  const wp = winPercentWhite(clampCp(whiteCp));
  fill.style.height = wp + "%";
  if (ev.mate !== null && ev.mate !== undefined) {
    if (ev.mate === 0) {
      num.textContent = stmWhite(state.positions[state.currentPly]) ? "0-1" : "1-0";
      return;
    }
    const m = stmWhite(state.positions[state.currentPly]) ? ev.mate : -ev.mate;
    num.textContent = (m > 0 ? "M" : "-M") + Math.abs(m);
  } else {
    num.textContent = (whiteCp / 100).toFixed(1);
  }
}

function renderMoveList() {
  const list = $("moves-list");
  list.innerHTML = "";
  for (let i = 0; i < state.sans.length; i += 2) {
    const row = document.createElement("div");
    row.className = "move-row";
    const num = document.createElement("span");
    num.className = "move-num";
    num.textContent = (i / 2 + 1) + ".";
    row.appendChild(num);
    for (let j = i; j < Math.min(i + 2, state.sans.length); j++) {
      row.appendChild(moveButton(j));
    }
    if (i + 1 >= state.sans.length) row.appendChild(document.createElement("span"));
    list.appendChild(row);
  }
}

function moveButton(ply) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "mv" + (state.currentPly === ply + 1 && !state.freeMode ? " current" : "");
  const span = document.createElement("span");
  const glyph = state.analyzed && state.classes[ply] ? SAN_GLYPH[state.classes[ply].cls] : "";
  span.textContent = state.sans[ply] + glyph;
  btn.appendChild(span);
  if (state.analyzed && state.classes[ply]) {
    const b = document.createElement("span");
    b.className = "badge " + state.classes[ply].cls;
    b.title = CLS_NAME[state.classes[ply].cls] || "";
    b.textContent = CLS_LABEL[state.classes[ply].cls];
    btn.appendChild(b);
  }
  btn.addEventListener("click", () => {
    if (state.freeMode) return;
    state.currentPly = ply + 1;
    render();
    updateCoach();
  });
  return btn;
}

// ---------- coach ----------
export function setCoach(text) { $("coach-bubble").textContent = text; }

export function updateCoach() {
  if (!state.analyzed) { const el = $("best-line"); if (el) el.classList.add("hidden"); return; }
  if (state.currentPly === 0) { setCoach("دي بداية الماتش. دوس قدام عشان تمشي في النقلات."); const el = $("best-line"); if (el) el.classList.add("hidden"); return; }
  const ply = state.currentPly - 1;
  const c = state.classes[ply];
  if (!c) return;
  let bestSan = "";
  try {
    const ch = new Chess(state.positions[ply]);
    const u = state.bests[ply];
    if (u && u.length >= 4 && u !== "(none)") {
      bestSan = ch.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" }).san;
    }
  } catch (e) { bestSan = ""; }
  const key = c.tag || c.cls;
  setCoach(coachLine(key, ply, state.sans[ply], bestSan) + " (" + (CLS_NAME[c.cls] || "") + ")");
  updateBestLine(ply, c);
}

function updateBestLine(ply, c) {
  const el = $("best-line");
  if (!el) return;
  if (!c || c.cls === "best" || c.cls === "brilliant" || !state.pvs[ply]) { el.classList.add("hidden"); return; }
  try {
    const ch = new Chess(state.positions[ply]);
    const moves = state.pvs[ply].split(" ").filter(Boolean).slice(0, 4);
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

// ---------- accuracy ----------
// Takes the plain data computeAccuracy() returns and writes it into the players card.
export function renderAccuracy(res) {
  for (const side of ["white", "black"]) {
    const r = res[side];
    $(side + "-acc").textContent = r.count ? "دقة " + r.accuracy.toFixed(1) + "%" : "";
    $(side + "-report").textContent = r.parts ? (side === "white" ? "الأبيض: " : "الأسود: ") + r.parts : "";
  }
}

// ---------- navigation ----------
export function goTo(ply) {
  if (state.freeMode) return;
  const next = Math.max(0, Math.min(state.sans.length, ply));
  if (next !== state.currentPly && next > 0 && state.sans[next - 1]) {
    const c = state.analyzed && state.classes[next - 1];
    if (c && c.cls === "brilliant") playBrilliantSting();
    else playSound(soundForSan(state.sans[next - 1]));
  }
  state.currentPly = next;
  render();
  updateCoach();
}

// ---------- free mode ----------
export function toggleFree() {
  state.freeMode = !state.freeMode;
  if (state.freeMode) {
    state.freeGame = new Chess();
    state.freeSelected = null;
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
  if (!state.freeMode) return;
  if (state.suppressClick) return;
  const div = e.target.closest(".square");
  if (!div) return;
  const sq = div.dataset.square;
  const turn = state.freeGame.turn();
  if (!state.freeSelected) {
    const piece = state.freeGame.get(sq);
    if (piece && piece.color === turn) selectFree(sq);
    return;
  }
  if (sq === state.freeSelected) { clearFree(); render(); return; }
  const targets = state.freeGame.moves({ square: state.freeSelected, verbose: true });
  const t = targets.find((m) => m.to === sq);
  if (t) {
    ensureAudio();
    const mv = state.freeGame.move({ from: state.freeSelected, to: sq, promotion: "q" });
    playSound(soundForSan(mv.san || ""));
    clearFree();
    render();
    return;
  }
  const piece = state.freeGame.get(sq);
  if (piece && piece.color === turn) selectFree(sq);
  else { clearFree(); render(); }
}

function selectFree(sq) {
  clearFree();
  state.freeSelected = sq;
  render();
  const targets = state.freeGame.moves({ square: sq, verbose: true });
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
export function initDrag() {
  const board = $("board");
  board.addEventListener("pointerdown", (e) => {
    const div = e.target.closest(".square");
    if (!div) return;
    const sq = div.dataset.square;
    if (state.freeMode && state.freeGame) {
      const piece = state.freeGame.get(sq);
      if (!piece || piece.color !== state.freeGame.turn()) return;
      state.dragInfo = { from: sq, x0: e.clientX, y0: e.clientY, moved: false, img: null };
      return;
    }
    // analysis board: dragging a piece switches into free play from the shown position
    if (state.freeMode || !state.positions.length) return;
    const ch = new Chess(state.positions[state.currentPly]);
    const piece = ch.get(sq);
    if (!piece || piece.color !== ch.turn()) return;
    state.dragInfo = { from: sq, x0: e.clientX, y0: e.clientY, moved: false, img: null, fromAnalysis: true };
  });
  document.addEventListener("pointermove", (e) => {
    if (!state.dragInfo) return;
    if (!state.dragInfo.moved) {
      if (Math.hypot(e.clientX - state.dragInfo.x0, e.clientY - state.dragInfo.y0) < 6) return;
      state.dragInfo.moved = true;
      if (state.dragInfo.fromAnalysis && !state.freeMode) enterFreeFromCurrent();
      const src = squareDivs.find((d) => d.dataset.square === state.dragInfo.from);
      const pieceImg = src && src.querySelector(".piece");
      if (pieceImg) {
        const ghost = pieceImg.cloneNode();
        ghost.classList.add("drag-ghost");
        document.body.appendChild(ghost);
        state.dragInfo.img = ghost;
        pieceImg.style.opacity = "0.25";
        state.dragInfo.orig = pieceImg;
      }
    }
    if (state.dragInfo.img) {
      const rect = $("board").getBoundingClientRect();
      const size = rect.width / 8;
      state.dragInfo.img.style.width = size + "px";
      state.dragInfo.img.style.height = size + "px";
      state.dragInfo.img.style.left = (e.clientX - size / 2) + "px";
      state.dragInfo.img.style.top = (e.clientY - size / 2) + "px";
    }
  });
  document.addEventListener("pointerup", (e) => {
    if (!state.dragInfo) return;
    const d = state.dragInfo;
    state.dragInfo = null;
    if (d.img) d.img.remove();
    if (d.orig) d.orig.style.opacity = "";
    if (!d.moved) return; // plain click: the board click handler owns selection
    state.suppressClick = true;
    setTimeout(() => { state.suppressClick = false; }, 80);
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const div = el && el.closest ? el.closest(".square") : null;
    const to = div && div.dataset.square ? div.dataset.square : null;
    if (to && to !== d.from) {
      ensureAudio();
      const targets = state.freeGame.moves({ square: d.from, verbose: true });
      const t = targets.find((m) => m.to === to);
      if (t) {
        const mv = state.freeGame.move({ from: d.from, to, promotion: "q" });
        playSound(soundForSan(mv.san || ""));
      }
    }
    clearFree();
    render();
  });
}

export function enterFreeFromCurrent() {
  state.freeMode = true;
  state.freeGame = new Chess(state.positions[state.currentPly]);
  state.freeSelected = null;
  $("free-toggle").textContent = "ارجع للماتش";
  $("analyze-btn").classList.add("hidden");
  setCoach("دلوقتي بتلعب حر من الوضع ده. جرّب أي نقلة، ولما تخلص دوس \"ارجع للماتش\".");
  render();
}

function clearFree() { state.freeSelected = null; }
