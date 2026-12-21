// AI 대전 + 티칭
import { Chess } from '../vendor/chess.js';
import { Board } from './board.js';
import { engine, winPercent } from './engine.js';
import { review, findThreats, GRADES, PIECE_KO, VALUE, iga, eulreul, euro, uciToMove, moveKo, fig } from './coach.js';

export const LEVELS = [
  { name: '새싹', desc: '막 배운 친구', depth: 2, mpv: 10, temp: 600, random: 0.3 },
  { name: '병아리', desc: '규칙을 아는 친구', depth: 3, mpv: 8, temp: 350, random: 0.15 },
  { name: '초보', desc: '한 판을 둘 줄 알아요', depth: 4, mpv: 7, temp: 200, random: 0.06 },
  { name: '도전자', desc: '기본 전술을 써요', depth: 6, mpv: 6, temp: 120, random: 0 },
  { name: '실력자', desc: '실수를 잘 놓치지 않아요', depth: 8, mpv: 4, temp: 60, random: 0 },
  { name: '고수', desc: '동네 고수', depth: 10, mpv: 3, temp: 30, random: 0 },
  { name: '달인', desc: '대회 선수급', depth: 13, mpv: 2, temp: 10, random: 0 },
  { name: '챔피언', desc: '전력 승부', depth: 16, mpv: 1, temp: 0, random: 0 },
];
const COACH_DEPTH = 12;
const SAVE_KEY = 'chess-academy.game';
const $ = (id) => document.getElementById(id);

const S = {
  chess: new Chess(),
  me: 'w',
  level: 2,
  coach: 'every',
  threat: true,
  retry: true,
  reviews: [], // index = ply, 내 수만 채움
  pre: null, // 내 차례 포지션의 분석 {fen, data}
  token: 0,
  busy: false,
  hintStep: 0,
  showEval: false,
  paused: false,
  over: false,
  viewPly: null,
  danger: true,
  replaying: false,
  pauseActions: null,
};
let board;
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__play = { S, onUserMove: (...a) => onUserMove(...a) };

export function initPlay() {
  // 설정 화면
  const lp = $('level-picker');
  lp.innerHTML = LEVELS.map((l, i) => `<button data-i="${i}"><b>${i + 1}. ${l.name}</b><span>${l.desc}</span></button>`).join('');
  const prefs = JSON.parse(localStorage.getItem('chess-academy.prefs') || '{}');
  if (prefs.level != null) S.level = prefs.level;
  if (prefs.coach) S.coach = prefs.coach;
  if (prefs.threat != null) S.threat = prefs.threat;
  if (prefs.retry != null) S.retry = prefs.retry;
  if (prefs.danger != null) S.danger = prefs.danger;
  $('opt-danger').checked = S.danger;
  $('opt-threat').checked = S.threat;
  $('opt-retry').checked = S.retry;
  const mark = () => {
    [...lp.children].forEach((b, i) => b.classList.toggle('on', i === S.level));
    [...$('coach-picker').children].forEach((b) => b.classList.toggle('on', b.dataset.v === S.coach));
  };
  mark();
  lp.onclick = (e) => { const b = e.target.closest('button'); if (b) { S.level = +b.dataset.i; mark(); } };
  let colorChoice = prefs.color || 'w';
  [...$('color-picker').children].forEach((b) => b.classList.toggle('on', b.dataset.v === colorChoice));
  $('color-picker').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    colorChoice = b.dataset.v;
    [...$('color-picker').children].forEach((x) => x.classList.toggle('on', x === b));
  };
  $('coach-picker').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.coach = b.dataset.v; mark(); } };
  $('btn-start').onclick = () => {
    S.threat = $('opt-threat').checked;
    S.retry = $('opt-retry').checked;
    S.danger = $('opt-danger').checked;
    localStorage.setItem('chess-academy.prefs', JSON.stringify({ level: S.level, coach: S.coach, threat: S.threat, retry: S.retry, danger: S.danger, color: colorChoice }));
    const me = colorChoice === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;
    startGame(me);
  };
  $('btn-resume').onclick = () => resumeGame();

  board = new Board($('play-board'), {
    getMoves: (sq) => (canMove() ? S.chess.moves({ square: sq, verbose: true }) : []),
    canPick: (sq) => canMove() && S.chess.get(sq)?.color === S.me,
    onMove: (from, to, promo) => onUserMove(from, to, promo),
    isDanger: (from, to) => S.danger && S.coach !== 'end' && isDangerMove(from, to),
  });

  $('btn-hint').onclick = hint;
  $('btn-undo').onclick = undo;
  $('btn-flip').onclick = () => { board.setOrientation(board.orientation === 'w' ? 'b' : 'w'); updateTags(); updateEvalBar(); };
  $('btn-eval').onclick = () => { S.showEval = !S.showEval; updateEvalBar(); };
  $('btn-resign').onclick = () => {
    if (!S.over && S.chess.history().length > 0) {
      if (!confirm('이 대국을 그만두고 새 대국을 시작할까요?')) return;
      if (S.chess.history().length >= 6) { finishGame('resign'); return; }
    }
    showSetup();
  };
}

export function enterPlay() {
  if (!$('play-game').classList.contains('hidden')) return;
  showSetup();
}

function showSetup() {
  engine.cancelAll();
  S.token++;
  $('play-setup').classList.remove('hidden');
  $('play-game').classList.add('hidden');
  const saved = localStorage.getItem(SAVE_KEY);
  $('btn-resume').classList.toggle('hidden', !saved);
}

function canMove() {
  return !S.busy && !S.over && !S.paused && !S.replaying && S.viewPly == null && S.chess.turn() === S.me;
}

function save() {
  if (S.over) { localStorage.removeItem(SAVE_KEY); return; }
  localStorage.setItem(SAVE_KEY, JSON.stringify({ pgn: S.chess.pgn(), me: S.me, level: S.level, coach: S.coach, threat: S.threat, retry: S.retry, reviews: S.reviews }));
}

function resetState(me) {
  engine.cancelAll();
  S.token++;
  S.chess = new Chess();
  S.me = me;
  S.reviews = [];
  S.pre = null;
  S.prePromise = null;
  S.busy = false;
  S.paused = false;
  S.over = false;
  S.viewPly = null;
  S.hintStep = 0;
  $('play-setup').classList.add('hidden');
  $('play-game').classList.remove('hidden');
  board.setOrientation(me);
  board.setArrows([]);
  board.setMarks([]);
}

function startGame(me) {
  resetState(me);
  refresh();
  say(`<p>${LEVELS[S.level].name} AI와 대국을 시작해요. 당신은 <b>${me === 'w' ? '백' : '흑'}</b>이에요.</p>` +
    (me === 'w' ? '<p>처음엔 가운데 폰(e·d 폰)을 두 칸 밀거나, 나이트를 꺼내는 게 좋아요.</p>' : '<p>AI가 먼저 둬요.</p>') +
    (S.danger ? '<p class="line">기물을 누르면 갈 수 있는 칸이 초록 점으로, 옮기면 바로 잡힐 수 있는 칸은 <b style="color:var(--mistake)">주황 점</b>으로 보여요.</p>' : ''));
  next();
}

function resumeGame() {
  const g = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (!g) return;
  S.level = g.level; S.coach = g.coach; S.threat = g.threat; S.retry = g.retry;
  resetState(g.me);
  S.chess.loadPgn(g.pgn);
  S.reviews = g.reviews || [];
  refresh();
  say('<p>지난 대국을 이어서 둬요.</p>');
  next();
}

/** 다음 차례 진행 */
function next() {
  save();
  if (checkGameOver()) return;
  if (S.chess.turn() !== S.me) aiMove();
  else prepareMyTurn();
}

async function prepareMyTurn() {
  const token = S.token;
  const fen = S.chess.fen();
  S.hintStep = 0;
  // 위협 알림은 바로 (엔진 없이)
  if (S.threat && S.coach !== 'end') {
    const threats = findThreats(fen, S.me);
    if (threats.length) {
      const t = threats[0];
      const msg = `⚠ 상대 ${iga(PIECE_KO[t.byPiece])} ${t.square}의 내 ${eulreul(PIECE_KO[t.piece])} 노리고 있어요${t.defended ? ' (지켜 주고 있지만 더 싼 기물이 공격해요)' : ' — 지켜 주는 기물이 없어요'}.`;
      appendCoach(`<p class="warn">${msg}</p>`);
      board.setMarks([{ sq: t.square, cls: 'target' }]);
    }
  }
  const data = await preAnalysis(fen);
  if (token !== S.token || !data) return;
  S.pre = { fen, data };
  updateEvalBar();
}

/** 같은 포지션 분석을 두 번 요청하지 않도록 진행 중인 분석을 공유 */
function preAnalysis(fen) {
  if (S.pre && S.pre.fen === fen) return Promise.resolve(S.pre.data);
  if (S.prePromise && S.prePromise.fen === fen) return S.prePromise.p;
  const p = engine.analyze(fen, { depth: COACH_DEPTH, multipv: 3 });
  S.prePromise = { fen, p };
  return p;
}

async function onUserMove(from, to, promo) {
  if (!canMove()) return;
  const fenBefore = S.chess.fen();
  const ply = S.chess.history().length;
  let m;
  try { m = S.chess.move({ from, to, promotion: promo || 'q' }); } catch { return; }
  S.busy = true;
  setActions([]);
  $('coach').classList.remove('attention');
  board.setMarks([]);
  board.setArrows([]);
  refresh();
  const token = S.token;
  setStatus('수를 살펴보는 중…');
  // 두기 전 분석이 아직 없으면 지금 한다
  const pre = await preAnalysis(fenBefore);
  if (token !== S.token || !pre) return;
  const over = S.chess.isGameOver();
  const after = over ? null : await engine.analyze(m.after, { depth: COACH_DEPTH, multipv: 1 });
  if (token !== S.token) return;
  const r = review(fenBefore, m, pre, after, ply);
  r.fenBefore = fenBefore;
  r.fenAfter = m.after;
  r.evalWhite = whiteWin(after, m.after);
  S.reviews[ply] = r;
  S.lastEvalWhite = r.evalWhite;
  setStatus('');
  renderMoves();
  updateEvalBar();

  const bad = r.grade === 'mistake' || r.grade === 'blunder';
  const show = S.coach === 'every' || (S.coach === 'mistake' && (bad || r.grade === 'inaccuracy'));
  if (show) {
    showReview(r);
    board.setArrows(r.arrows);
    if (!(S.retry && r.grade === 'blunder')) setActions(replayActions(r));
  } else {
    say('');
  }
  // 큰 실수면 다시 둘 기회
  if (S.retry && S.coach !== 'end' && r.grade === 'blunder' && !over) {
    S.paused = true;
    S.busy = false;
    S.pauseActions = [
      ['↶ 무르고 다시 생각하기', () => { S.paused = false; setActions([]); takeBack(1); say('<p>다시 생각해 봐요. 상대 기물이 어디를 노리는지, 내 기물이 안전한지 살펴보세요.</p>'); prepareMyTurn(); }, 'primary'],
      ['그냥 진행', () => { S.paused = false; setActions([]); board.setArrows([]); next(); }],
      ...replayActions(r),
    ];
    setActions(S.pauseActions);
    $('coach').classList.add('attention');
    return;
  }
  S.busy = false;
  next();
}

function whiteWin(after, fenAfter) {
  const c = new Chess(fenAfter);
  if (c.isCheckmate()) return c.turn() === 'w' ? 0 : 100;
  if (!after || c.isDraw()) return 50;
  const w = winPercent(after.lines[0].cp);
  return c.turn() === 'w' ? w : 100 - w;
}

async function aiMove() {
  S.busy = true;
  const token = S.token;
  updateTags(true);
  const L = LEVELS[S.level];
  const fen = S.chess.fen();
  const t0 = performance.now();
  let uci;
  const legal = S.chess.moves({ verbose: true });
  if (L.random && Math.random() < L.random) {
    const m = legal[Math.floor(Math.random() * legal.length)];
    uci = m.from + m.to + (m.promotion || '');
  } else {
    const data = await engine.analyze(fen, { depth: L.depth, multipv: Math.min(L.mpv, legal.length) });
    if (token !== S.token || !data) return;
    uci = pickMove(data, L.temp);
  }
  // 너무 빨리 두면 정신없으니 조금 기다림
  const wait = Math.max(0, 450 - (performance.now() - t0));
  await new Promise((r) => setTimeout(r, wait));
  if (token !== S.token) return;
  const m = S.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  S.busy = false;
  if (S.viewPly != null) { S.viewPly = null; setActions([]); }
  updateTags(false);
  refresh();
  board.setArrows([]);
  renderMoves();
  if (S.coach === 'every' && !S.chess.isGameOver()) {
    const keep = $('coach-body').innerHTML;
    if (!keep.includes('grade')) say(`<p>AI: <b>${fig(m.san)}</b> (${moveKo(m)})</p>`);
    else appendCoach(`<p class="line">AI는 <b>${fig(m.san)}</b>(${moveKo(m)}) 수로 응수했어요.</p>`);
  }
  next();
}

function pickMove(data, temp) {
  const lines = data.lines.filter(Boolean);
  if (!lines.length) return data.best;
  if (!temp) return lines[0].move;
  const top = Math.max(-1500, Math.min(1500, lines[0].cp));
  const ws = lines.map((l) => Math.exp(-(top - Math.max(-1500, Math.min(1500, l.cp))) / temp));
  const sum = ws.reduce((a, b) => a + b, 0);
  let x = Math.random() * sum;
  for (let i = 0; i < lines.length; i++) { x -= ws[i]; if (x <= 0) return lines[i].move; }
  return lines[0].move;
}

function checkGameOver() {
  const c = S.chess;
  if (!c.isGameOver()) return false;
  if (c.isCheckmate()) finishGame(c.turn() === S.me ? 'lose' : 'win');
  else finishGame('draw');
  return true;
}

function finishGame(result) {
  S.over = true;
  engine.cancelAll();
  S.token++;
  save();
  updateTags(false);
  const mine = S.reviews.filter(Boolean);
  const acc = mine.length ? Math.round(mine.reduce((a, r) => a + r.accuracy, 0) / mine.length) : 0;
  const count = (g) => mine.filter((r) => r.grade === g || (g === 'good' && r.grade === 'book')).length;
  const c = S.chess;
  let title = { win: '이겼어요! 🎉', lose: '아쉽게 졌어요', draw: '무승부', resign: '대국 종료' }[result];
  let why = '';
  if (result === 'draw') why = c.isStalemate() ? '스테일메이트: 둘 수 있는 수가 없지만 체크도 아니라 무승부예요.' : c.isThreefoldRepetition() ? '같은 포지션이 세 번 나와 무승부예요.' : c.isInsufficientMaterial() ? '양쪽 모두 메이트할 기물이 부족해요.' : '50수 규칙으로 무승부예요.';
  const moments = S.reviews.map((r, i) => ({ r, i })).filter(({ r }) => r && (r.grade === 'blunder' || r.grade === 'mistake')).slice(0, 6);
  const best = S.reviews.map((r, i) => ({ r, i })).filter(({ r }) => r && r.grade === 'best' && r.lines.some((l) => /포크|메이트|잡/.test(l))).slice(0, 3);
  openModal(`
    <h2>${title}</h2>
    ${why ? `<p class="muted">${why}</p>` : ''}
    <p>내 정확도 <b style="font-size:28px">${acc}%</b> <span class="muted">(${LEVELS[S.level].name} AI 상대)</span></p>
    <div class="summary-grid">
      <div><b style="color:var(--best)">${count('best')}</b>최고</div>
      <div><b style="color:var(--good)">${count('good')}</b>좋음</div>
      <div><b style="color:var(--inacc)">${count('inaccuracy')}</b>아쉬움</div>
      <div><b style="color:var(--mistake)">${count('mistake')}</b>실수</div>
      <div><b style="color:var(--blunder)">${count('blunder')}</b>큰 실수</div>
    </div>
    ${moments.length ? `<h3>다시 볼 장면</h3><div class="moments">${moments.map(({ r, i }) => `<button data-ply="${i}"><span class="gi ${GRADES[r.grade].cls}">${GRADES[r.grade].icon}</span> ${Math.floor(i / 2) + 1}수 ${fig(r.playedSan)} → 더 좋은 수 <b>${fig(r.bestSan)}</b></button>`).join('')}</div>` : ''}
    ${best.length ? `<h3>잘한 장면</h3><div class="moments">${best.map(({ r, i }) => `<button data-ply="${i}"><span class="gi best">★</span> ${Math.floor(i / 2) + 1}수 ${fig(r.playedSan)}</button>`).join('')}</div>` : ''}
    <p class="muted">기보의 수를 누르면 그때 코치 설명을 다시 볼 수 있어요.</p>
    <div class="controls"><button class="btn primary" data-act="again">같은 설정으로 한 판 더</button><button class="btn" data-act="setup">설정 바꾸기</button><button class="btn" data-act="close">기보 보기</button></div>
  `, (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ply) { closeModal(); viewPly(+b.dataset.ply); }
    else if (b.dataset.act === 'again') { closeModal(); startGame(S.me); }
    else if (b.dataset.act === 'setup') { closeModal(); showSetup(); }
    else if (b.dataset.act === 'close') closeModal();
  });
  say(`<p><b>${title}</b> 정확도 ${acc}%. 기보의 수를 눌러 복기해 보세요.</p>`);
  setActions([['한 판 더', () => startGame(S.me), 'primary'], ['설정 바꾸기', showSetup]]);
}

// ── 힌트·무르기 ─────────────────────────────
async function hint() {
  if (!canMove()) return;
  const fen = S.chess.fen();
  setStatus('힌트 찾는 중…');
  const data = await preAnalysis(fen);
  setStatus('');
  if (!data || S.chess.fen() !== fen || !canMove()) return;
  const m = uciToMove(fen, data.lines[0].move);
  if (!m) return;
  S.hintStep++;
  if (S.hintStep === 1) {
    board.setMarks([{ sq: m.from, cls: 'hint' }]);
    let extra = '';
    if (data.lines[0].mate > 0) extra = ' 체크메이트로 가는 길이 있어요!';
    else if (m.captured) extra = ' 잡을 수 있는 기물이 있는지 살펴보세요.';
    else if (m.san.includes('+')) extra = ' 체크를 생각해 보세요.';
    say(`<p>💡 반짝이는 <b>${eulreul(PIECE_KO[m.piece])}</b> 움직여 보세요.${extra}</p><p class="muted">한 번 더 누르면 정답 화살표를 보여 줘요.</p>`);
  } else {
    board.setMarks([{ sq: m.from, cls: 'hint' }]);
    board.setArrows([{ from: m.from, to: m.to, color: 'blue' }]);
    say(`<p>💡 <b>${fig(m.san)}</b> — ${moveKo(m)}</p>`);
  }
}

function takeBack(n) {
  for (let i = 0; i < n; i++) {
    const m = S.chess.undo();
    if (!m) break;
    S.reviews.length = S.chess.history().length;
  }
  S.over = false;
  board.setArrows([]);
  board.setMarks([]);
  $('coach').classList.remove('attention');
  refresh();
  renderMoves();
  save();
}

function undo() {
  if (S.busy && !S.paused) return;
  engine.cancelAll();
  S.token++;
  S.busy = false;
  S.paused = false;
  setActions([]);
  if (S.viewPly != null) { S.viewPly = null; }
  const h = S.chess.history().length;
  if (!h) return;
  // 내 차례면 (AI 수 + 내 수) 두 개, 아니면 하나
  takeBack(S.chess.turn() === S.me ? Math.min(2, h) : 1);
  if (S.chess.turn() !== S.me) { takeBack(1); }
  say('<p>무르기 했어요. 다시 둬 보세요.</p>');
  next();
}

// ── 화면 ────────────────────────────────────
function refresh() {
  const c = S.chess;
  board.setPosition(c);
  const h = c.history({ verbose: true });
  const last = h[h.length - 1];
  board.setLastMove(last ? last.from : null, last ? last.to : null);
  board.setCheck(c.inCheck() ? findKing(c, c.turn()) : null);
  updateTags();
}

function findKing(c, color) {
  for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
  return null;
}

function updateTags(thinking) {
  const ai = S.me === 'w' ? 'b' : 'w';
  const tag = (color) => {
    const isMe = color === S.me;
    const dot = `<span class="dot" style="background:${color === 'w' ? '#fff' : '#222'}"></span>`;
    const name = isMe ? '나' : `AI · ${LEVELS[S.level].name}`;
    const th = !isMe && thinking ? '<span class="thinking">생각 중…</span>' : '';
    return dot + name + capturedHtml(color) + th;
  };
  const bottom = board.orientation;
  $('tag-bottom').innerHTML = tag(bottom);
  $('tag-top').innerHTML = tag(bottom === 'w' ? 'b' : 'w');
  void ai;
}

function updateEvalBar() {
  const bar = $('evalbar');
  bar.classList.toggle('hidden', !S.showEval);
  bar.classList.toggle('flip', board.orientation === 'b');
  let w = S.lastEvalWhite ?? 50;
  if (S.pre && S.pre.fen === S.chess.fen()) {
    const x = winPercent(S.pre.data.lines[0].cp);
    w = S.chess.turn() === 'w' ? x : 100 - x;
  }
  bar.querySelector('.evalbar-fill').style.height = w + '%';
  bar.querySelector('.evalbar-num').textContent = Math.round(w);
  bar.title = `백 승률 약 ${Math.round(w)}%`;
}

function renderMoves() {
  const h = S.chess.history({ verbose: true });
  let html = '';
  for (let i = 0; i < h.length; i += 2) {
    html += `<div class="row"><span class="no">${i / 2 + 1}.</span>${cell(h[i], i)}${h[i + 1] ? cell(h[i + 1], i + 1) : '<span></span>'}</div>`;
  }
  const el = $('movelist');
  el.innerHTML = html || '<span class="muted">기보가 여기에 적혀요.</span>';
  el.scrollTop = el.scrollHeight;
  el.onclick = (e) => { const b = e.target.closest('.mv'); if (b) viewPly(+b.dataset.ply); };
  function cell(m, i) {
    const r = S.reviews[i];
    const g = r ? `<span class="gi ${GRADES[r.grade].cls}">${r.grade === 'book' ? '' : GRADES[r.grade].icon}</span>` : '';
    return `<span class="mv ${S.viewPly === i ? 'cur' : ''}" data-ply="${i}">${fig(m.san)}${g}</span>`;
  }
}

/** 기보의 수를 눌러 그 장면 보기 (대국 중엔 잠깐 보기) */
function viewPly(i) {
  const h = S.chess.history({ verbose: true });
  if (i >= h.length) return;
  if (S.viewPly === i || (!S.over && i === h.length - 1 && S.viewPly != null)) { backToLive(); return; }
  S.viewPly = i;
  const r = S.reviews[i];
  const c = new Chess();
  for (let k = 0; k <= i; k++) c.move(h[k].san);
  board.setPosition(c);
  board.setLastMove(h[i].from, h[i].to);
  board.setCheck(null);
  board.setMarks([]);
  board.setArrows(r ? r.arrows : []);
  if (r) showReview(r, true);
  else say(`<p>${Math.floor(i / 2) + 1}수 AI: <b>${fig(h[i].san)}</b> (${moveKo(h[i])})</p>`);
  setActions([['현재 장면으로 돌아가기', backToLive, 'primary'], ...(r ? replayActions(r) : [])]);
  renderMoves();
}

function backToLive() {
  S.viewPly = null;
  if (S.paused && S.pauseActions) { refresh(); renderMoves(); setActions(S.pauseActions); say('<p>큰 실수를 한 장면이에요. 무를지, 그냥 진행할지 골라 주세요.</p>'); return; }
  setActions(S.over ? [['한 판 더', () => startGame(S.me), 'primary'], ['설정 바꾸기', showSetup]] : []);
  refresh();
  board.setArrows([]);
  renderMoves();
  say(S.over ? '<p>대국이 끝났어요. 기보의 수를 눌러 복기해 보세요.</p>' : '<p>현재 장면이에요. 둘 차례예요.</p>');
}

function showReview(r, past) {
  const g = GRADES[r.grade];
  let html = `<p class="grade ${g.cls}"><span class="ic">${g.icon}</span>${past ? `${fig(r.playedSan)} · ` : ''}${r.title}</p>`;
  for (const l of r.lines) html += `<p>${l}</p>`;
  if (r.line && r.grade !== 'best' && r.grade !== 'good' && r.grade !== 'book') html += `<p class="line">예상 진행: ${r.line}</p>`;
  if (r.tip) html += `<p class="tip">${r.tip}</p>`;
  say(html);
  $('coach').classList.toggle('attention', r.grade === 'blunder' || r.grade === 'mistake');
}

/** 상대 기물을 잡은 목록과 점수 차이 */
function capturedHtml(color) {
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const enemy = color === 'w' ? 'b' : 'w';
  const left = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const row of S.chess.board()) for (const p of row) if (p && p.type !== 'k') left[p.color][p.type]++;
  let html = '';
  for (const t of ['q', 'r', 'b', 'n', 'p']) {
    const n = Math.max(0, start[t] - left[enemy][t]);
    for (let i = 0; i < n; i++) html += `<piece class="${NAME[t]} ${enemy === 'w' ? 'white' : 'black'}"></piece>`;
  }
  const mat = (c) => Object.entries(left[c]).reduce((a, [t, n]) => a + VALUE[t] * n, 0);
  const adv = mat(color) - mat(enemy);
  return `<span class="captured cg-wrap">${html}${adv > 0 ? `<span class="adv">+${adv}</span>` : ''}</span>`;
}

/** 이 칸으로 옮기면 그 기물이 바로 잡힐 위험이 있나 (초보용 표시) */
function isDangerMove(from, to) {
  const c = new Chess(S.chess.fen());
  let m;
  try { m = c.move({ from, to, promotion: 'q' }); } catch { return false; }
  if (m.piece === 'k') return false;
  const enemy = S.me === 'w' ? 'b' : 'w';
  const atk = c.attackers(to, enemy);
  if (!atk.length) return false;
  const val = VALUE[m.promotion || m.piece];
  const cheapest = Math.min(...atk.map((s) => VALUE[c.get(s).type]));
  const defenders = c.attackers(to, S.me).length;
  const gain = m.captured ? VALUE[m.captured] : 0;
  if (!defenders) return val > gain;
  return cheapest < val && val - cheapest > gain;
}

/** 코치 카드의 '보기' 버튼: 수순을 판 위에서 천천히 보여 주고 되돌린다 */
function replayActions(r) {
  const out = [];
  if (r.oppPv && r.oppPv.length && r.grade !== 'best' && r.grade !== 'good' && r.grade !== 'book') {
    out.push(['▶ 왜 위험한지 보기', () => replay(r.fenAfter, r.oppPv, 'red')]);
  }
  if (r.pv && r.pv.length) out.push(['▶ 더 좋은 수 보기', () => replay(r.fenBefore, r.pv, 'green')]);
  return out;
}

async function replay(fen, pv, color) {
  if (S.replaying) return;
  S.replaying = true;
  const c = new Chess(fen);
  board.setMarks([]);
  board.setPosition(c);
  for (const u of pv) {
    await new Promise((res) => setTimeout(res, 700));
    let m;
    try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch { break; }
    board.setPosition(c);
    board.setLastMove(m.from, m.to);
    board.setArrows([{ from: m.from, to: m.to, color }]);
    $('coach-status').textContent = `재생: ${fig(m.san)}`;
  }
  await new Promise((res) => setTimeout(res, 1300));
  S.replaying = false;
  $('coach-status').textContent = '';
  if (S.viewPly != null) { const i = S.viewPly; S.viewPly = null; viewPly(i); } else { refresh(); board.setArrows([]); }
}

function say(html) { $('coach-body').innerHTML = html; }
function appendCoach(html) { $('coach-body').insertAdjacentHTML('beforeend', html); }
function setStatus(t) { $('coach-status').textContent = t; }
function setActions(list) {
  const el = $('coach-actions');
  el.innerHTML = '';
  for (const [label, fn, cls] of list) {
    const b = document.createElement('button');
    b.className = 'btn ' + (cls || '');
    b.textContent = label;
    b.onclick = fn;
    el.appendChild(b);
  }
}

export function openModal(html, onClick) {
  $('modal-box').innerHTML = html;
  $('modal').classList.remove('hidden');
  $('modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); else onClick && onClick(e); };
}
export function closeModal() { $('modal').classList.add('hidden'); }
