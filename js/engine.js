// js/engine.js — the Stockfish bridge. Owns the Web Worker, serializes searches and rebuilds a wedged worker.
// Nothing in here touches the DOM.

export class Engine {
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
export async function createEngine() {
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

// engine access with rebuild-on-stuck: a wedged worker is replaced and the position retried once
export async function evalWithEngine(fen, dep, capMs) {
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
