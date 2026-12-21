// 체스판 화면: 클릭·드래그 이동, 마지막 수/체크/가능한 칸 표시, 화살표, 승격 선택
const FILES = 'abcdefgh';
let UID = 0;
const TYPE_NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

export class Board {
  /**
   * @param {HTMLElement} el
   * @param {{ getMoves:(sq:string)=>Array<{to:string,promotion?:string}>, canPick:(sq:string)=>boolean, onMove:(from:string,to:string,promo?:string)=>void }} opts
   */
  constructor(el, opts) {
    this.el = el;
    this.uid = ++UID;
    this.opts = opts;
    this.orientation = 'w';
    this.position = {}; // sq -> {type,color}
    this.selected = null;
    this.interactive = true;
    this.lastMove = null;
    this.checkSq = null;
    this.marks = []; // {sq, cls}
    this.arrows = [];
    this._build();
  }

  _build() {
    this.el.classList.add('board', 'cg-wrap');
    this.el.innerHTML = '';
    this.grid = document.createElement('div');
    this.grid.className = 'board-grid';
    this.el.appendChild(this.grid);
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('viewBox', '0 0 8 8');
    this.svg.classList.add('board-arrows');
    this.el.appendChild(this.svg);
    this.promo = document.createElement('div');
    this.promo.className = 'promo hidden';
    this.el.appendChild(this.promo);
    this.squares = {};
    for (let i = 0; i < 64; i++) {
      const d = document.createElement('div');
      d.className = 'sq';
      this.grid.appendChild(d);
    }
    this.grid.addEventListener('pointerdown', (e) => this._down(e));
    window.addEventListener('pointermove', (e) => this._move(e));
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('pointercancel', () => this._cancelDrag());
    this._layout();
  }

  _layout() {
    const cells = this.grid.children;
    this.squares = {};
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const file = this.orientation === 'w' ? f : 7 - f;
        const rank = this.orientation === 'w' ? 7 - r : r;
        const sq = FILES[file] + (rank + 1);
        const d = cells[r * 8 + f];
        d.dataset.sq = sq;
        d.className = 'sq ' + ((file + rank) % 2 ? 'light' : 'dark');
        d.innerHTML = '';
        if (f === 0) d.insertAdjacentHTML('beforeend', `<span class="coord rank">${rank + 1}</span>`);
        if (r === 7) d.insertAdjacentHTML('beforeend', `<span class="coord file">${FILES[file]}</span>`);
        this.squares[sq] = d;
      }
    }
    this.render();
  }

  setOrientation(color) { this.orientation = color; this._layout(); }

  /** chess.js 의 board() 배열 또는 fen 으로 설정 */
  setPosition(chess) {
    this.position = {};
    for (const row of chess.board()) for (const p of row) if (p) this.position[p.square] = { type: p.type, color: p.color };
    this.selected = null;
    this._cancelDrag();
    this.promo.classList.add('hidden');
    this.render();
  }

  setLastMove(from, to) { this.lastMove = from ? [from, to] : null; this.render(); }
  setCheck(sq) { this.checkSq = sq; this.render(); }
  setMarks(marks) { this.marks = marks || []; this.render(); }
  setArrows(arrows) { this.arrows = arrows || []; this._drawArrows(); }
  setInteractive(v) { this.interactive = v; if (!v) { this.selected = null; this.render(); } }

  render() {
    const dests = this.selected ? this.opts.getMoves(this.selected).map((m) => m.to) : [];
    for (const [sq, d] of Object.entries(this.squares)) {
      d.classList.remove('danger', 'last', 'check', 'selected', 'dest', 'capture-dest', 'mark-good', 'mark-bad', 'mark-hint', 'mark-target');
      const old = d.querySelector('piece');
      if (old) old.remove();
      const p = this.position[sq];
      if (p) {
        const el = document.createElement('piece');
        el.className = `${TYPE_NAME[p.type]} ${p.color === 'w' ? 'white' : 'black'}`;
        if (this.drag && this.drag.from === sq && this.drag.active) el.classList.add('ghosted');
        d.appendChild(el);
      }
      if (this.lastMove && this.lastMove.includes(sq)) d.classList.add('last');
      if (this.checkSq === sq) d.classList.add('check');
      if (this.selected === sq) d.classList.add('selected');
      if (dests.includes(sq)) {
        d.classList.add(p ? 'capture-dest' : 'dest');
        if (this.opts.isDanger && this.opts.isDanger(this.selected, sq)) d.classList.add('danger');
      }
    }
    for (const m of this.marks) if (this.squares[m.sq]) this.squares[m.sq].classList.add('mark-' + m.cls);
    this._drawArrows();
  }

  _xy(sq) {
    const f = FILES.indexOf(sq[0]);
    const r = +sq[1] - 1;
    return this.orientation === 'w' ? [f + 0.5, 7 - r + 0.5] : [7 - f + 0.5, r + 0.5];
  }

  _drawArrows() {
    const colors = { green: '#2e9d4d', red: '#d6453d', blue: '#2f74c0', orange: '#e08a1e' };
    let html = '<defs>';
    for (const [k, c] of Object.entries(colors)) {
      html += `<marker id="ah${this.uid}-${k}" markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L4,2 L0,4 z" fill="${c}"/></marker>`;
    }
    html += '</defs>';
    for (const a of this.arrows) {
      const [x1, y1] = this._xy(a.from);
      const [x2, y2] = this._xy(a.to);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      const ex = x2 - (dx / len) * 0.38, ey = y2 - (dy / len) * 0.38;
      const c = a.color || 'green';
      html += `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${colors[c]}" stroke-width="0.16" stroke-linecap="round" opacity="0.85" marker-end="url(#ah${this.uid}-${c})"/>`;
    }
    this.svg.innerHTML = html;
  }

  _sqAt(x, y) {
    const r = this.grid.getBoundingClientRect();
    if (x < r.left || y < r.top || x >= r.right || y >= r.bottom) return null;
    const f = Math.floor(((x - r.left) / r.width) * 8);
    const row = Math.floor(((y - r.top) / r.height) * 8);
    return this.grid.children[row * 8 + f].dataset.sq;
  }

  _down(e) {
    if (!this.interactive || e.button > 0) return;
    const sq = this._sqAt(e.clientX, e.clientY);
    if (!sq) return;
    e.preventDefault();
    // 이미 선택한 기물이 있고 그 기물의 갈 수 있는 칸을 누르면 이동
    if (this.selected && this.selected !== sq) {
      const moves = this.opts.getMoves(this.selected).filter((m) => m.to === sq);
      if (moves.length) { this._tryMove(this.selected, sq, moves); return; }
    }
    if (this.position[sq] && this.opts.canPick(sq)) {
      const wasSelected = this.selected === sq;
      this.selected = sq;
      this.drag = { from: sq, x: e.clientX, y: e.clientY, active: false, wasSelected };
      this.render();
    } else {
      this.selected = null;
      this.render();
    }
  }

  _move(e) {
    if (!this.drag) return;
    if (!this.drag.active && Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) > 6) {
      this.drag.active = true;
      const p = this.position[this.drag.from];
      const ghost = document.createElement('piece');
      ghost.className = `${TYPE_NAME[p.type]} ${p.color === 'w' ? 'white' : 'black'} dragging`;
      const size = this.grid.getBoundingClientRect().width / 8;
      ghost.style.width = ghost.style.height = size + 'px';
      this.el.appendChild(ghost);
      this.drag.ghost = ghost;
      this.drag.size = size;
      this.render();
    }
    if (this.drag.active) {
      const r = this.el.getBoundingClientRect();
      this.drag.ghost.style.transform = `translate(${e.clientX - r.left - this.drag.size / 2}px, ${e.clientY - r.top - this.drag.size / 2}px)`;
      for (const d of Object.values(this.squares)) d.classList.remove('hover');
      const sq = this._sqAt(e.clientX, e.clientY);
      if (sq) this.squares[sq].classList.add('hover');
    }
  }

  _cancelDrag() {
    if (!this.drag) return;
    if (this.drag.ghost) this.drag.ghost.remove();
    this.drag = null;
    for (const d of Object.values(this.squares)) d.classList.remove('hover');
    this.render();
  }

  _up(e) {
    if (!this.drag) return;
    const drag = this.drag;
    this.drag = null;
    for (const d of Object.values(this.squares)) d.classList.remove('hover');
    if (drag.ghost) drag.ghost.remove();
    if (drag.active) {
      const sq = this._sqAt(e.clientX, e.clientY);
      const moves = sq ? this.opts.getMoves(drag.from).filter((m) => m.to === sq) : [];
      if (moves.length) { this._tryMove(drag.from, sq, moves); return; }
      this.render();
    } else if (drag.wasSelected) {
      // 같은 기물을 다시 누르면 선택 해제
      this.selected = null;
      this.render();
    }
  }

  _tryMove(from, to, moves) {
    this.selected = null;
    if (moves.some((m) => m.promotion)) {
      this._askPromotion(from, to);
      return;
    }
    // 화면에 바로 반영(낙관적) 후 콜백
    this.opts.onMove(from, to);
  }

  _askPromotion(from, to) {
    const color = this.position[from].color === 'w' ? 'white' : 'black';
    this.promo.innerHTML = '<div class="promo-box">' +
      ['q', 'r', 'b', 'n'].map((t) => `<button data-t="${t}"><piece class="${TYPE_NAME[t]} ${color}"></piece></button>`).join('') +
      '<button class="promo-cancel" data-t="x">✕</button></div>';
    this.promo.classList.remove('hidden');
    this.promo.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      this.promo.classList.add('hidden');
      this.render();
      if (b.dataset.t !== 'x') this.opts.onMove(from, to, b.dataset.t);
    };
  }
}
