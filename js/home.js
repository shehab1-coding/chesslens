import { Chess } from "../lib/chess.js";

const $ = (id) => document.getElementById(id);
let site = "chesscom";

$("site-chesscom").addEventListener("click", () => setSite("chesscom"));
$("site-lichess").addEventListener("click", () => setSite("lichess"));
$("fetch-games").addEventListener("click", fetchGames);
$("open-pgn").addEventListener("click", openPgn);
$("username").addEventListener("keydown", (e) => { if (e.key === "Enter") fetchGames(); });

function setSite(s) {
  site = s;
  $("site-chesscom").classList.toggle("active", s === "chesscom");
  $("site-lichess").classList.toggle("active", s === "lichess");
}

function showError(el, msg) {
  el.textContent = msg;
  el.classList.remove("hidden");
}
function clearError(el) { el.classList.add("hidden"); }

function openGame(game) {
  sessionStorage.setItem("chesslens.game", JSON.stringify(game));
  location.href = "game.html";
}

function openPgn() {
  clearError($("pgn-error"));
  const pgn = $("pgn-input").value.trim();
  if (!pgn) { showError($("pgn-error"), "الصق نص الماتش الأول."); return; }
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch (e) {
    showError($("pgn-error"), "النص ده مش PGN صحيح. اتأكد إنك نسخته كامل.");
    return;
  }
  if (chess.history().length === 0) {
    showError($("pgn-error"), "مفيش نقلات في النص ده. اتأكد إنك نسخت الماتش كامل.");
    return;
  }
  const h = chess.header();
  openGame({
    pgn,
    white: h.White || "الأبيض",
    black: h.Black || "الأسود",
    whiteElo: h.WhiteElo || "",
    blackElo: h.BlackElo || "",
    result: h.Result || "*",
    date: h.Date || "",
    site: "pgn",
  });
}

async function fetchGames() {
  clearError($("home-error"));
  const user = $("username").value.trim();
  if (!user) { showError($("home-error"), "اكتب اسم المستخدم الأول."); return; }
  const btn = $("fetch-games");
  btn.disabled = true;
  btn.textContent = "بيجيب...";
  try {
    const games = site === "chesscom" ? await fetchChesscom(user) : await fetchLichess(user);
    if (games.length === 0) { showError($("home-error"), "مفيش ماتشات عامة للاعب ده."); return; }
    renderGames(games);
  } catch (e) {
    showError($("home-error"), e.message || "حصلت مشكلة في الاتصال. جرب تاني.");
  } finally {
    btn.disabled = false;
    btn.textContent = "هات آخر 10 ماتشات";
  }
}

async function fetchChesscom(user) {
  const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`);
  if (r.status === 404) throw new Error("مفيش لاعب بالاسم ده على Chess.com.");
  if (!r.ok) throw new Error("Chess.com مش بيرد دلوقتي. جرب بعد شوية.");
  const { archives } = await r.json();
  if (!archives || archives.length === 0) return [];
  for (let i = archives.length - 1; i >= 0; i--) {
    const g = await fetch(archives[i]);
    if (!g.ok) continue;
    const { games } = await g.json();
    if (games && games.length > 0) {
      return games.slice(-10).reverse().map((x) => ({
        pgn: x.pgn,
        white: x.white.username,
        black: x.black.username,
        whiteElo: x.white.rating,
        blackElo: x.black.rating,
        result: resultFromPgn(x.pgn),
        date: new Date(x.end_time * 1000).toLocaleDateString("en-GB"),
        site: "chesscom",
        timeClass: x.time_class,
        user,
      }));
    }
  }
  return [];
}

async function fetchLichess(user) {
  const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=10`, {
    headers: { Accept: "application/x-chess-pgn" },
  });
  if (r.status === 404) throw new Error("مفيش لاعب بالاسم ده على Lichess.");
  if (!r.ok) throw new Error("Lichess مش بيرد دلوقتي. جرب بعد شوية.");
  const text = await r.text();
  return splitPgns(text).map((pgn) => {
    const h = pgnHeaders(pgn);
    return {
      pgn,
      white: h.White || "الأبيض",
      black: h.Black || "الأسود",
      whiteElo: h.WhiteElo || "",
      blackElo: h.BlackElo || "",
      result: h.Result || "*",
      date: h.Date || "",
      site: "lichess",
      timeClass: h.Event || "",
      user,
    };
  });
}

function splitPgns(text) {
  return text.split(/\r?\n\r?\n(?=\[)/).map((s) => s.trim()).filter((s) => s.startsWith("["));
}

function pgnHeaders(pgn) {
  const h = {};
  for (const m of pgn.matchAll(/^\[(\w+)\s+"([^"]*)"\]/gm)) h[m[1]] = m[2];
  return h;
}

function resultFromPgn(pgn) {
  const m = pgn.match(/(1-0|0-1|1\/2-1\/2)\s*$/);
  return m ? m[1] : "*";
}

function resultLabel(g) {
  if (g.result === "1-0") return "1 - 0";
  if (g.result === "0-1") return "0 - 1";
  if (g.result === "1/2-1/2") return "½ - ½";
  return "*";
}

function renderGames(games) {
  $("games-section").classList.remove("hidden");
  const list = $("games-list");
  list.innerHTML = "";
  for (const g of games) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "game-row";
    const eloW = g.whiteElo ? ` (${g.whiteElo})` : "";
    const eloB = g.blackElo ? ` (${g.blackElo})` : "";
    row.innerHTML =
      `<span class="players"><span class="names">${esc(g.white)}${eloW} ضد ${esc(g.black)}${eloB}</span>` +
      `<span class="meta">${esc(g.date || "")}</span></span>` +
      `<span class="result-chip">${resultLabel(g)}</span>`;
    row.title = `${g.white} ضد ${g.black}`;
    row.addEventListener("click", () => openGame(g));
    list.appendChild(row);
  }
  $("games-section").scrollIntoView({ behavior: "smooth" });
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
