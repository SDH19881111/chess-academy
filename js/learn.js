// 배우기: 수준별 레슨 + 퍼즐
import { Chess } from '../vendor/chess.js';
import { Board } from './board.js';
import { uciToMove, moveKo, fig } from './coach.js';

const $ = (id) => document.getElementById(id);
const PROG_KEY = 'chess-academy.progress';
const CAT_KO = { tactic: '전술', strategy: '전략', endgame: '엔드게임', opening: '오프닝', checkmate: '체크메이트' };

let DATA = null;
let board;
const P = { lesson: null, idx: 0, step: 0, chess: null, mistakes: 0, done: false, hint: 0, locked: false };
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__learn = { P, onMove: (...a) => onMove(...a), loadPuzzle: (i) => loadPuzzle(i), data: () => DATA };
let curLevel = localStorage.getItem('chess-academy.level') || 'L1';

export function progress() { return JSON.parse(localStorage.getItem(PROG_KEY) || '{}'); }
function saveStars(lessonId, idx, stars) {
  const p = progress();
  p[lessonId] = p[lessonId] || {};
  p[lessonId][idx] = Math.max(p[lessonId][idx] || 0, stars);
  localStorage.setItem(PROG_KEY, JSON.stringify(p));
}

export async function loadLessons() {
  if (DATA) return DATA;
  const res = await fetch('content/lessons.json');
  DATA = await res.json();
  return DATA;
}

export function initLearn() {
  board = new Board($('lesson-board'), {
    getMoves: (sq) => (canMove() ? P.chess.moves({ square: sq, verbose: true }) : []),
    canPick: (sq) => canMove() && P.chess.get(sq)?.color === P.chess.turn(),
    onMove: (from, to, promo) => onMove(from, to, promo),
  });
  $('btn-back').onclick = () => { location.hash = '#learn'; };
  $('pz-hint').onclick = hint;
  $('pz-show').onclick = showAnswer;
  $('pz-reset').onclick = () => loadPuzzle(P.idx);
  $('pz-next').onclick = nextPuzzle;
}

function canMove() { return P.chess && !P.done && !P.locked; }

export async function enterLearn(lessonId) {
  clearTimeout(P.timer);
  P.locked = false;
  await loadLessons();
  if (lessonId) {
    const l = DATA.lessons.find((x) => x.id === lessonId);
    if (l) { openLesson(l); return; }
  }
  $('learn-list').classList.remove('hidden');
  $('lesson-view').classList.add('hidden');
  renderList();
}

function renderList() {
  const tabs = $('level-tabs');
  tabs.innerHTML = DATA.levels.map((lv) => `<button data-id="${lv.id}" class="${lv.id === curLevel ? 'on' : ''}">${lv.name}</button>`).join('');
  tabs.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    curLevel = b.dataset.id; localStorage.setItem('chess-academy.level', curLevel); renderList();
  };
  const lv = DATA.levels.find((x) => x.id === curLevel);
  $('level-desc').textContent = lv ? `${lv.name}: ${lv.desc}` : '';
  const prog = progress();
  $('lesson-grid').innerHTML = DATA.lessons.filter((l) => l.level === curLevel).map((l) => {
    const n = l.puzzles.length;
    const got = Object.values(prog[l.id] || {}).reduce((a, b) => a + b, 0);
    const stars = n ? Math.round((got / (n * 3)) * 3) : 0;
    return `<a class="card lesson-tile" href="#learn/${l.id}" style="text-decoration:none">
      <span><span class="tag">${CAT_KO[l.category] || l.category}</span></span>
      <h3>${l.title}</h3><p>${l.summary}</p>
      <span class="stars">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span> <span class="muted" style="font-size:12px;letter-spacing:0">퍼즐 ${n}개</span></span>
    </a>`;
  }).join('');
}

function openLesson(l) {
  P.lesson = l;
  $('learn-list').classList.add('hidden');
  $('lesson-view').classList.remove('hidden');
  $('ls-cat').textContent = `${DATA.levels.find((x) => x.id === l.level)?.name || ''} · ${CAT_KO[l.category] || l.category}`;
  $('ls-title').textContent = l.title;
  $('ls-body').innerHTML = l.body.map((p) => `<p>${p}</p>`).join('');
  $('ls-key').textContent = l.keyIdea;
  window.scrollTo(0, 0);
  loadPuzzle(0);
}

function loadPuzzle(i) {
  const l = P.lesson;
  const pz = l.puzzles[i];
  clearTimeout(P.timer);
  P.idx = i; P.shown = false; P.step = 0; P.mistakes = 0; P.done = false; P.hint = 0; P.locked = false;
  P.chess = new Chess(pz.fen);
  P.side = P.chess.turn();
  board.setOrientation(P.side);
  board.setPosition(P.chess);
  board.setLastMove(null);
  board.setArrows([]);
  board.setMarks([]);
  board.setCheck(P.chess.inCheck() ? kingSq(P.chess, P.side) : null);
  $('pz-count').textContent = `퍼즐 ${i + 1} / ${l.puzzles.length}`;
  $('pz-turn').textContent = `${P.side === 'w' ? '백' : '흑'} 차례`;
  $('pz-goal').textContent = pz.goal;
  $('pz-explain').innerHTML = '';
  feedback('', '🎯 ' + pz.goal);
  $('pz-next').classList.add('hidden');
}

function kingSq(c, color) {
  for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
  return null;
}

function refresh(m) {
  board.setPosition(P.chess);
  board.setLastMove(m ? m.from : null, m ? m.to : null);
  board.setCheck(P.chess.inCheck() ? kingSq(P.chess, P.chess.turn()) : null);
}

function onMove(from, to, promo) {
  if (!canMove()) return;
  const pz = P.lesson.puzzles[P.idx];
  const want = pz.solution[P.step];
  let m;
  try { m = P.chess.move({ from, to, promotion: promo || 'q' }); } catch { return; }
  const uci = m.from + m.to + (m.promotion || '');
  const alts = (pz.alts && pz.alts[P.step]) || [];
  const ok = uci === want || alts.some((a) => a.slice(0, 4) === uci.slice(0, 4)) || (want && uci.slice(0, 4) === want.slice(0, 4) && !want[4]) || P.chess.isCheckmate();
  refresh(m);
  board.setMarks([]);
  board.setArrows([]);
  if (!ok) {
    P.mistakes++;
    P.locked = true;
    feedback('no', '음… 그 수는 아니에요. 다시 생각해 봐요!');
    $('lesson-board').classList.add('shake');
    P.timer = setTimeout(() => {
      $('lesson-board').classList.remove('shake');
      P.chess.undo();
      refresh(lastMove());
      P.locked = false;
    }, 700);
    return;
  }
  P.step++;
  if (P.chess.isCheckmate() || P.step >= pz.solution.length) { solved(); return; }
  feedback('ok', '좋아요! 계속해 봐요.');
  P.locked = true;
  P.timer = setTimeout(() => {
    const reply = pz.solution[P.step];
    const r = P.chess.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] || 'q' });
    P.step++;
    refresh(r);
    P.locked = false;
    feedback('', `상대: ${fig(r.san)} (${moveKo(r)}). 이제 당신 차례!`);
  }, 600);
}

function lastMove() {
  const h = P.chess.history({ verbose: true });
  return h[h.length - 1];
}

function solved() {
  P.done = true;
  const stars = P.mistakes === 0 && P.hint === 0 ? 3 : P.mistakes <= 1 && P.hint <= 1 ? 2 : 1;
  const shown = P.shown;
  if (!shown) saveStars(P.lesson.id, P.idx, stars);
  P.shown = false;
  feedback('ok', P.chess.isCheckmate() ? '체크메이트! 정답이에요 🎉' : '정답이에요! 🎉');
  $('pz-explain').innerHTML = `${shown ? '<p class="muted">정답을 보고 풀었어요 — 별은 다음에 혼자 풀면 받을 수 있어요.</p>' : `<p class="stars">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span></p>`}<p>${P.lesson.puzzles[P.idx].explain}</p>`;
  $('pz-next').classList.remove('hidden');
  $('pz-next').textContent = P.idx + 1 < P.lesson.puzzles.length ? '다음 퍼즐 →' : '레슨 완료! 목록으로';
}

function nextPuzzle() {
  if (P.idx + 1 < P.lesson.puzzles.length) loadPuzzle(P.idx + 1);
  else {
    // 같은 수준의 다음 레슨 추천
    const same = DATA.lessons.filter((l) => l.level === P.lesson.level);
    const k = same.indexOf(P.lesson);
    location.hash = same[k + 1] ? `#learn/${same[k + 1].id}` : '#learn';
  }
}

function hint() {
  if (!P.chess || P.done || P.locked) return;
  const pz = P.lesson.puzzles[P.idx];
  P.hint++;
  if (P.hint === 1) { feedback('', '💡 ' + pz.hint); return; }
  const m = uciToMove(P.chess.fen(), pz.solution[P.step]);
  if (m) board.setMarks([{ sq: m.from, cls: 'hint' }]);
  feedback('', `💡 ${pz.hint} — 반짝이는 기물을 움직여 보세요.`);
}

function showAnswer() {
  if (!P.chess || P.done || P.locked) return;
  const pz = P.lesson.puzzles[P.idx];
  const m = uciToMove(P.chess.fen(), pz.solution[P.step]);
  if (!m) return;
  P.hint = 9;
  P.shown = true;
  board.setMarks([{ sq: m.from, cls: 'hint' }]);
  board.setArrows([{ from: m.from, to: m.to, color: 'blue' }]);
  feedback('', `정답: ${fig(m.san)} (${moveKo(m)}) — 직접 둬 보세요.`);
}

function feedback(cls, text) {
  const el = $('pz-feedback');
  el.className = 'puzzle-feedback ' + (cls || '');
  el.textContent = text;
}
