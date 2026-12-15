// js/state.js — shared mutable state, DOM helper and the labels/constants every module needs.
// No DOM reads at import time except the URL query string, so this module is the single owner of "what is true right now".

export const $ = (id) => document.getElementById(id);

export const PIECE_IMG = { p: "P", n: "N", b: "B", r: "R", q: "Q", k: "K" };
export const CLS_LABEL = { brilliant: "عبقرية", best: "أفضل", excellent: "ممتازة", good: "كويسة", inaccuracy: "عدم دقة", mistake: "خطأ", blunder: "فادحة" };
export const SAN_GLYPH = { brilliant: "!!", best: "★", excellent: "!", good: "", inaccuracy: "?!", mistake: "?", blunder: "??" };
export const BOARD_GLYPH = { brilliant: "!!", best: "★", excellent: "!", good: "👍", inaccuracy: "?!", mistake: "?", blunder: "??" };
export const CLS_NAME = { brilliant: "نقلة عبقرية", best: "أفضل نقلة", excellent: "ممتازة", good: "كويسة", inaccuracy: "عدم دقة", mistake: "خطأ", blunder: "غلطة فادحة" };
export const CLS_ORDER = ["brilliant", "best", "excellent", "good", "inaccuracy", "mistake", "blunder"];
export const CLS_REPORT_NAME = { brilliant: "عبقرية", best: "أفضل نقلة", excellent: "ممتازة", good: "كويسة", inaccuracy: "عدم دقة", mistake: "خطأ", blunder: "غلطة فادحة" };

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const DEMO_PGN = '[Event "ماتش تجريبي"]\n[White "الأبيض"]\n[Black "الأسود"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0';
export const DEMO2_PGN = '[Event "ماتش تجريبي 2"]\n[White "الأبيض"]\n[Black "الأسود"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. a3 Bc5 5. Qxf7# 1-0';
export const DEMO3_PGN = '[Event "ماتش تجريبي 3"]\n[White "الأبيض"]\n[Black "الأسود"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Ncb4 1-0';

export const params = new URLSearchParams(location.search);

// ---------- state ----------
export const state = {
  meta: null,
  positions: [],      // fens, index 0 = start
  sans: [],           // SAN per move
  ucis: [],           // UCI per move
  currentPly: 0,
  orientation: "w",
  analyzed: false,
  analyzing: false,
  abortAnalysis: false,
  evalsStm: [],       // per position: {cp, mate} from side-to-move perspective
  bests: [],          // best move UCI per position
  srcs: [],           // per position: which evaluator produced it (terminal/cloud/engine@depth)
  pvs: [],            // per position: engine principal variation (UCI moves)
  classes: [],        // per move: {cls, tag} - tag: missed_mate | mate_delivered | doomed | only_move | best_bad | null
  freeMode: false,
  freeGame: null,
  freeSelected: null,
  dragInfo: null,
  suppressClick: false,
  depth: 20,
};

if (params.get("depth")) state.depth = parseInt(params.get("depth"), 10) || 20;
