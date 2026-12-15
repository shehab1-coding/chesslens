// js/sound.js — the tiny WebAudio kit: move, capture, check, game-over and the brilliant sparkle.
// Browsers only allow audio after a user gesture, so nothing plays until ensureAudio() has run.

let audioCtx = null;

export function ensureAudio() {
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

export function playSound(kind) {
  if (!audioCtx || audioCtx.state !== "running") return;
  if (kind === "capture") { tone(150, 0, 0.12, 0.22); tone(90, 0.02, 0.1, 0.15); }
  else if (kind === "check") { tone(540, 0, 0.12, 0.16); tone(680, 0.07, 0.14, 0.14); }
  else if (kind === "end") { tone(330, 0, 0.22, 0.2); tone(262, 0.16, 0.3, 0.18); tone(196, 0.32, 0.4, 0.16); }
  else { tone(230, 0, 0.07, 0.13); } // normal move
}

export function playBrilliantSting() {
  // subtle three-note sparkle for brilliant moves (no voice)
  if (audioCtx && audioCtx.state === "running") {
    tone(523, 0, 0.12, 0.12); tone(659, 0.09, 0.12, 0.12); tone(784, 0.18, 0.22, 0.14);
  }
}

export function soundForSan(san) {
  if (/#/.test(san)) return "end";
  if (/\+/.test(san)) return "check";
  if (/x/.test(san)) return "capture";
  return "move";
}
