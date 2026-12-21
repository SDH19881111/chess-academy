// Stockfish(WASM, 단일 스레드) 래퍼 — 요청은 하나씩 줄 세워 처리한다.
const ENGINE_URL = new URL('../vendor/stockfish/stockfish-19-lite-single.js', import.meta.url).href;

export class Engine {
  constructor() {
    this.worker = null;
    this.queue = [];
    this.busy = false;
    this.listener = null;
    this.ready = null; // 처음 쓸 때 켠다
  }

  async _boot() {
    this.worker = new Worker(ENGINE_URL);
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data);
      if (this.listener) this.listener(line);
    };
    await this._waitFor('uci', (l) => l === 'uciok');
    this.worker.postMessage('setoption name Hash value 16');
    await this._waitFor('isready', (l) => l === 'readyok');
  }

  _waitFor(cmd, done) {
    return new Promise((resolve) => {
      this.listener = (l) => { if (done(l)) { this.listener = null; resolve(); } };
      this.worker.postMessage(cmd);
    });
  }

  /**
   * 포지션 분석. 점수는 "차례인 쪽" 기준.
   * @returns {Promise<{best:string, lines:Array<{move:string, pv:string[], cp:number, mate:number|null}>}>}
   */
  analyze(fen, { depth = 12, multipv = 1, movetime = 0 } = {}) {
    return new Promise((resolve) => {
      this.queue.push({ fen, depth, multipv, movetime, resolve });
      this._next();
    });
  }

  /** 대기 중인 요청을 버린다(새 게임 등). 진행 중인 탐색은 stop. */
  cancelAll() {
    for (const job of this.queue) job.resolve(null);
    this.queue = [];
    if (this.busy && this.current) { this.current.cancelled = true; this.worker.postMessage('stop'); }
  }

  async _next() {
    if (this.busy || !this.queue.length) return;
    this.busy = true;
    if (!this.ready) this.ready = this._boot();
    await this.ready;
    const job = this.queue.shift();
    if (!job) { this.busy = false; return; }
    this.current = job;
    const lines = new Map();
    const result = await new Promise((resolve) => {
      this.listener = (l) => {
        if (l.startsWith('info ') && l.includes(' pv ')) {
          const m = l.match(/ multipv (\d+)/);
          const idx = m ? +m[1] : 1;
          const mate = l.match(/ score mate (-?\d+)/);
          const cp = l.match(/ score cp (-?\d+)/);
          const pv = l.split(' pv ')[1].trim().split(/\s+/);
          if (l.includes(' lowerbound') || l.includes(' upperbound')) return;
          lines.set(idx, {
            move: pv[0], pv,
            mate: mate ? +mate[1] : null,
            cp: mate ? (+mate[1] > 0 ? 100000 - Math.abs(+mate[1]) * 100 : -100000 + Math.abs(+mate[1]) * 100) : +cp[1],
          });
        } else if (l.startsWith('bestmove')) {
          this.listener = null;
          const best = l.split(/\s+/)[1];
          const arr = [...lines.keys()].sort((a, b) => a - b).map((k) => lines.get(k));
          resolve({ best: best === '(none)' ? null : best, lines: arr });
        }
      };
      const w = this.worker;
      w.postMessage(`setoption name MultiPV value ${job.multipv}`);
      w.postMessage(`position fen ${job.fen}`);
      w.postMessage(job.movetime ? `go depth ${job.depth} movetime ${job.movetime}` : `go depth ${job.depth}`);
    });
    this.current = null;
    // 취소됐거나 분석 줄이 없으면 null (호출하는 쪽은 null을 '없음'으로 처리)
    job.resolve(job.cancelled || !result.lines.length ? null : result);
    this.busy = false;
    this._next();
  }
}

/** 센티폰 → 승률(0~100), 차례인 쪽 기준 (lichess 공식) */
export function winPercent(cp) {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

export const engine = new Engine();
