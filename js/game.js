// js/game.js — the analysis page controller: loads the game, runs the analysis pipeline, wires the buttons.
// Drawing lives in board.js, grading in analysis.js, the engine in engine.js.
import { Chess } from "../lib/chess.js";
import { state, $, params, START_FEN, DEMO_PGN, DEMO2_PGN, DEMO3_PGN } from "./state.js";
import { COACH_PHRASES, coachLine } from "./coach.js";
import { classify, computeAccuracy, terminalEval, cloudEval, isLegalBest } from "./analysis.js";
import { evalWithEngine } from "./engine.js";
import { buildBoard, initDrag, render, renderEval, updateCoach, setCoach, goTo, toggleFree, renderAccuracy } from "./board.js";
import { ensureAudio } from "./sound.js";

function progress(i, n) {
  $("progress-fill").style.width = ((i + 1) / n * 100) + "%";
  $("progress-text").textContent = "بيحلل... " + (i + 1) + " من " + n;
}

// ---------- analysis ----------
async function analyze() {
  if (state.analyzing) { state.abortAnalysis = true; return; }
  if (state.analyzed) { setCoach(coachLine("done", 0)); return; }
  state.analyzing = true;
  state.abortAnalysis = false;
  const btn = $("analyze-btn");
  btn.textContent = "وقف التحليل";
  $("progress-wrap").classList.remove("hidden");
  setCoach(COACH_PHRASES.working[Math.floor(Math.random() * COACH_PHRASES.working.length)]);
  const n = state.positions.length;
  state.evalsStm = new Array(n);
  state.bests = new Array(n);
  state.srcs = new Array(n);
  state.pvs = new Array(n);
  for (let i = 0; i < n; i++) {
    if (state.abortAnalysis) break;
    let r = terminalEval(state.positions[i]);
    if (r) r.src = "terminal";
    if (!r) { r = await cloudEval(state.positions[i]); if (r) r.src = "cloud"; }
    if (!r) {
      r = await evalWithEngine(state.positions[i], state.depth, 2500);
      if (r) r.src = "engine";
    }
    if (!r) {
      state.evalsStm[i] = null;
      state.bests[i] = "";
      state.pvs[i] = "";
      state.srcs[i] = "bad";
      progress(i, n);
      continue;
    }
    state.evalsStm[i] = { cp: r.cp, mate: r.mate };
    state.bests[i] = r.bestmove;
    state.pvs[i] = r.pv || "";
    state.srcs[i] = r.src + (r.depth ? "@" + r.depth : "");
    progress(i, n);
    if (i === state.currentPly) renderEval();
  }
  state.analyzing = false;
  btn.textContent = "حلل الماتش";
  if (state.abortAnalysis) {
    $("progress-text").textContent = "التحليل اتوقف عند نقلة " + state.evalsStm.filter(Boolean).length + " من " + n;
    setCoach("وقفت التحليل في النص. دوس \"حلل الماتش\" يكمل من الأول.");
    state.evalsStm = [];
    state.bests = [];
    return;
  }
  state.classes = [];
  for (let i = 0; i < state.sans.length; i++) state.classes.push(classify(state, i));
  // integrity sweep: an engine-graded position whose best move is ILLEGAL in that position means
  // eval/bestmove data got crossed between positions - never show it; re-grade those positions.
  const bad = [];
  for (let i = 0; i < state.positions.length; i++) {
    if (!(state.srcs[i] || "").startsWith("engine")) continue;
    if (!isLegalBest(state.positions[i], state.bests[i])) bad.push(i);
  }
  if (bad.length && !state.abortAnalysis) {
    $("progress-wrap").classList.remove("hidden");
    for (let k = 0; k < bad.length; k++) {
      if (state.abortAnalysis) break;
      const j = bad[k];
      $("progress-text").textContent = "بيراجع " + (k + 1) + " من " + bad.length;
      $("progress-fill").style.width = ((k + 1) / bad.length * 100) + "%";
      const r = await evalWithEngine(state.positions[j], state.depth + 6, 5000);
      if (r && isLegalBest(state.positions[j], r.bestmove)) {
        state.evalsStm[j] = { cp: r.cp, mate: r.mate };
        state.bests[j] = r.bestmove;
        state.pvs[j] = r.pv || "";
        state.srcs[j] = "engine@" + (r.depth || 0) + "!";
      } else {
        state.evalsStm[j] = null;
        state.bests[j] = "";
        state.pvs[j] = "";
        state.srcs[j] = "bad";
      }
    }
    state.classes = [];
    for (let i = 0; i < state.sans.length; i++) state.classes.push(classify(state, i));
  }
  // second pass: re-verify critical moves (mistakes, blunders, brilliants) deeper when the LOCAL engine graded them
  const crit = [];
  for (let i = 0; i < state.sans.length; i++) {
    const c = state.classes[i];
    if (c && (c.cls === "mistake" || c.cls === "blunder" || c.cls === "brilliant") &&
        ((state.srcs[i] || "").startsWith("engine") || (state.srcs[i + 1] || "").startsWith("engine"))) crit.push(i);
  }
  if (crit.length && !state.abortAnalysis) {
    const todo = crit.slice(0, 12);
    $("progress-wrap").classList.remove("hidden");
    for (let k = 0; k < todo.length; k++) {
      if (state.abortAnalysis) break;
      const i = todo[k];
      $("progress-text").textContent = "بيدقق النقلات الحرجة... " + (k + 1) + " من " + todo.length;
      $("progress-fill").style.width = ((k + 1) / todo.length * 100) + "%";
      for (const j of [i, i + 1]) {
        if (j >= state.positions.length || !(state.srcs[j] || "").startsWith("engine")) continue;
        const r = await evalWithEngine(state.positions[j], state.depth + 6, 4000);
        if (r && isLegalBest(state.positions[j], r.bestmove)) {
          state.evalsStm[j] = { cp: r.cp, mate: r.mate };
          state.bests[j] = r.bestmove;
          state.pvs[j] = r.pv || "";
          state.srcs[j] = "engine@" + (r.depth || 0) + "+";
        }
      }
    }
    state.classes = [];
    for (let i = 0; i < state.sans.length; i++) state.classes.push(classify(state, i));
  }
  state.analyzed = true;
  window.__dbg = { sans: state.sans, ucis: state.ucis, bests: state.bests, evalsStm: state.evalsStm, classes: state.classes, srcs: state.srcs };
  renderAccuracy(computeAccuracy(state));
  $("progress-wrap").classList.add("hidden");
  render();
  setCoach(coachLine("done", 0));
  updateCoach();
}

// ---------- load ----------
function loadGame() {
  const demo = params.get("demo");
  let raw = null;
  if (demo) {
    state.meta = { white: "الأبيض", black: "الأسود", whiteElo: "", blackElo: "", result: "1-0", site: "demo" };
    raw = demo === "2" ? DEMO2_PGN : demo === "3" ? DEMO3_PGN : DEMO_PGN;
  } else {
    try { raw = sessionStorage.getItem("chesslens.game"); } catch (e) { raw = null; }
    if (raw) { state.meta = JSON.parse(raw); raw = state.meta.pgn; }
  }
  if (!raw) {
    setCoach("مفيش ماتش محمل. ارجع للصفحة الرئيسية واختار ماتش أو الصق PGN.");
    $("analyze-btn").disabled = true;
    state.positions = [START_FEN];
    return;
  }
  const chess = new Chess();
  try { chess.loadPgn(raw); } catch (e) {
    setCoach("الـ PGN ده مش شغال. ارجع وجرب واحد تاني.");
    $("analyze-btn").disabled = true;
    state.positions = [START_FEN];
    return;
  }
  state.sans = chess.history();
  state.ucis = chess.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || ""));
  const replay = new Chess();
  state.positions = [replay.fen()];
  for (const san of state.sans) { replay.move(san); state.positions.push(replay.fen()); }
  // orient the board toward the user: if they played black, black goes at the bottom
  if (state.meta.user && state.meta.black && String(state.meta.black).toLowerCase() === String(state.meta.user).toLowerCase()) {
    state.orientation = "b";
  }
  $("game-title").textContent = (state.meta.white || "الأبيض") + " ضد " + (state.meta.black || "الأسود");
  $("white-name").textContent = state.meta.whiteElo ? state.meta.white + " (" + state.meta.whiteElo + ")" : (state.meta.white || "الأبيض");
  $("black-name").textContent = state.meta.blackElo ? state.meta.black + " (" + state.meta.blackElo + ")" : (state.meta.black || "الأسود");
  if (state.sans.length === 0) {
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
  state.positions = [START_FEN];
  state.sans = [];
  state.ucis = [];
  $("game-title").textContent = "رقعة حرة";
  state.freeMode = true;
  state.freeGame = new Chess();
  state.freeSelected = null;
  $("free-toggle").classList.add("hidden");
  $("analyze-btn").classList.add("hidden");
  document.querySelector(".nav-btns").classList.add("hidden");
  setCoach("دي رقعة حرة: دوس على أي قطعة عشان تشوف نقلاتها الممكنة، وبعدين دوس على المربع اللي عايز تحطها فيه. جرّب براحتك، مفيش غلط هنا.");
}
render();

$("nav-start").addEventListener("click", () => goTo(0));
$("nav-prev").addEventListener("click", () => goTo(state.currentPly - 1));
$("nav-next").addEventListener("click", () => goTo(state.currentPly + 1));
$("nav-end").addEventListener("click", () => goTo(state.sans.length));
$("flip-btn").addEventListener("click", () => { state.orientation = state.orientation === "w" ? "b" : "w"; render(); });
$("free-toggle").addEventListener("click", toggleFree);
$("analyze-btn").addEventListener("click", analyze);
$("eval-graph").addEventListener("click", (e) => {
  if (!state.analyzed || !state.evalsStm.length) return;
  const r = e.target.getBoundingClientRect();
  const frac = (e.clientX - r.left) / r.width;
  goTo(Math.max(0, Math.min(state.sans.length, Math.round(frac * (state.evalsStm.length - 1)))));
});

document.addEventListener("pointerdown", ensureAudio);
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
  if (e.key === "ArrowRight") goTo(state.currentPly - 1);
  else if (e.key === "ArrowLeft") goTo(state.currentPly + 1);
  else if (e.key === "Home") goTo(0);
  else if (e.key === "End") goTo(state.sans.length);
});

if (params.get("auto")) {
  setTimeout(() => { analyze(); }, 300);
}
