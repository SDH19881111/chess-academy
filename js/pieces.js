// 기물 안내: 기물별 이름·이동 방식 + 직접 움직여 보는 연습판
import { Chess } from '../vendor/chess.js';
import { Board } from './board.js';
import { iga, eulreul } from './coach.js';

const $ = (id) => document.getElementById(id);

// scenes: hero = 움직여 볼 기물이 있는 칸 (킹이 없는 연습판이라 FEN 검증은 건너뛴다)
export const PIECES = [
  {
    id: 'pawn', t: 'p', name: '폰', en: 'Pawn', mean: '보병', value: '1점', count: '8개', letter: '없음 (e4처럼 칸만 써요)',
    start: '백은 2번 줄, 흑은 7번 줄 전체', short: '앞으로 한 칸',
    how: ['앞으로 한 칸씩만 가요. 뒤로는 갈 수 없어요.', '한 번도 안 움직인 폰은 두 칸을 갈 수도 있어요.', '잡을 때만 대각선 앞으로 한 칸 가요. 바로 앞이 막히면 전진할 수 없어요.'],
    tip: '약해 보여도 끝줄까지 가면 퀸이 될 수 있어요. 함부로 버리지 마세요.',
    scenes: [
      { name: '움직이기', fen: '8/8/8/8/8/8/4P3/8 w - - 0 1', hero: 'e2', text: '첫 수라서 한 칸이나 두 칸을 갈 수 있어요. 한 번 움직인 다음에는 어떻게 바뀌는지 보세요.' },
      { name: '잡기', fen: '8/8/8/3ppn2/4P3/8/8/8 w - - 0 1', hero: 'e4', text: '바로 앞은 막혀서 못 가지만, 대각선 앞에 있는 상대는 잡을 수 있어요.' },
      { name: '승격', fen: '8/4P3/8/8/8/8/8/8 w - - 0 1', hero: 'e7', text: '끝줄에 닿으면 퀸·룩·비숍·나이트 중 하나로 바뀌어요. 보통 퀸을 골라요.' },
      { name: '앙파상', fen: '8/8/8/3pP3/8/8/8/8 w - d6 0 1', hero: 'e5', last: ['d7', 'd5'], text: '상대 폰이 방금 두 칸을 움직여 내 폰 바로 옆에 섰어요. 바로 다음 수에만, 한 칸 온 것처럼 대각선으로 잡을 수 있어요.' },
    ],
  },
  {
    id: 'knight', t: 'n', name: '나이트', en: 'Knight', mean: '기사', value: '3점', count: '2개', letter: 'N',
    start: 'b줄과 g줄 (룩 옆)', short: 'ㄱ자로 뛰기',
    how: ['한 방향으로 두 칸, 옆으로 꺾어 한 칸 가요. ㄱ자 모양이에요.', '다른 기물을 뛰어넘을 수 있는 유일한 기물이에요.', '움직일 때마다 밟는 칸의 색이 바뀌어요.'],
    tip: '가운데에 있으면 8칸, 구석에 있으면 2칸만 갈 수 있어요. 가운데 쪽에 두세요.',
    scenes: [
      { name: '움직이기', fen: '8/8/8/8/3N4/8/8/8 w - - 0 1', hero: 'd4', text: '가운데에서는 8칸을 갈 수 있어요. 구석으로 보내면 몇 칸으로 줄어드는지 보세요.' },
      { name: '뛰어넘기', fen: '8/8/4p3/1pPPP3/2PNP3/2PPP3/8/8 w - - 0 1', hero: 'd4', text: '사방이 막혀도 뛰어넘어요. 도착한 칸에 있는 상대만 잡아요.' },
    ],
  },
  {
    id: 'bishop', t: 'b', name: '비숍', en: 'Bishop', mean: '주교', value: '3점', count: '2개', letter: 'B',
    start: 'c줄과 f줄 (나이트 옆)', short: '대각선으로 쭉',
    how: ['대각선으로 원하는 만큼 가요.', '다른 기물을 뛰어넘을 수 없어요.', '처음 선 칸과 같은 색 칸만 다녀요. 그래서 하나는 밝은 칸, 하나는 어두운 칸을 맡아요.'],
    tip: '앞의 폰이 길을 막기 쉬워요. 가운데 폰을 움직여 길을 열어 주세요.',
    scenes: [
      { name: '움직이기', fen: '8/8/8/8/3B4/8/8/8 w - - 0 1', hero: 'd4', text: '대각선 네 방향으로 쭉 갈 수 있어요. 아무리 움직여도 칸 색이 그대로예요.' },
      { name: '막힘과 잡기', fen: '8/8/1p3P2/8/3B4/8/8/8 w - - 0 1', hero: 'd4', text: '내 폰(f6) 앞에서는 멈추고, 상대 폰(b6)은 잡을 수 있어요. 그 너머로는 못 가요.' },
    ],
  },
  {
    id: 'rook', t: 'r', name: '룩', en: 'Rook', mean: '성', value: '5점', count: '2개', letter: 'R',
    start: 'a줄과 h줄 (네 구석)', short: '가로·세로로 쭉',
    how: ['가로나 세로로 원하는 만큼 가요.', '다른 기물을 뛰어넘을 수 없어요.', '킹과 함께 캐슬링을 할 수 있어요.'],
    tip: '폰이 없는 열린 줄에 두면 힘이 세져요.',
    scenes: [
      { name: '움직이기', fen: '8/8/8/8/3R4/8/8/8 w - - 0 1', hero: 'd4', text: '빈 판에서는 어디에 있어도 항상 14칸을 갈 수 있어요.' },
      { name: '막힘과 잡기', fen: '8/8/3P4/8/3R2n1/8/8/8 w - - 0 1', hero: 'd4', text: '내 폰(d6) 앞에서는 멈추고, 상대 나이트(g4)는 잡을 수 있어요.' },
    ],
  },
  {
    id: 'queen', t: 'q', name: '퀸', en: 'Queen', mean: '여왕', value: '9점', count: '1개', letter: 'Q',
    start: 'd줄 (백 퀸은 밝은 칸, 흑 퀸은 어두운 칸)', short: '여덟 방향으로 쭉',
    how: ['가로·세로·대각선 어디로든 원하는 만큼 가요.', '룩과 비숍을 합친 것과 같아요.', '다른 기물을 뛰어넘을 수는 없어요.'],
    tip: '가장 센 기물이라 잃으면 손해가 커요. 너무 일찍 꺼내지 마세요.',
    scenes: [
      { name: '움직이기', fen: '8/8/8/8/3Q4/8/8/8 w - - 0 1', hero: 'd4', text: '가운데에서는 27칸이나 갈 수 있어요.' },
      { name: '막힘과 잡기', fen: '8/8/1p1P4/8/3Q2n1/8/8/8 w - - 0 1', hero: 'd4', text: '내 폰(d6)에게는 막히고, 상대 폰(b6)이나 나이트(g4)는 잡을 수 있어요.' },
    ],
  },
  {
    id: 'king', t: 'k', name: '킹', en: 'King', mean: '왕', value: '점수 없음 (잃으면 져요)', count: '1개', letter: 'K',
    start: 'e줄 (퀸 옆)', short: '모든 방향 한 칸',
    how: ['모든 방향으로 한 칸씩 가요.', '상대가 공격하는 칸으로는 갈 수 없어요.', '공격받으면 "체크"예요. 바로 피해야 해요. 피할 방법이 없으면 "체크메이트"로 져요.'],
    tip: '초반에는 캐슬링으로 안전하게 숨기고, 기물이 줄어든 끝판에는 직접 싸우게 하세요.',
    scenes: [
      { name: '움직이기', fen: '8/8/8/8/3K4/8/8/8 w - - 0 1', hero: 'd4', text: '바로 옆의 8칸으로 한 칸씩 갈 수 있어요.' },
      { name: '못 가는 칸', fen: '4r3/8/8/8/3K4/8/8/8 w - - 0 1', hero: 'd4', attacked: true, text: '빨간 칸은 상대 룩이 공격하는 칸이라 갈 수 없어요.' },
      { name: '캐슬링', fen: '8/8/8/8/8/8/8/R3K2R w KQ - 0 1', hero: 'e1', text: '킹을 룩 쪽으로 두 칸 옮기면 룩이 킹을 넘어 옆에 서요. 둘 다 처음 움직이고, 사이가 비어 있고, 킹이 체크이거나 공격받는 칸을 지나지 않아야 해요.' },
    ],
  },
];
const KO = Object.fromEntries(PIECES.map((p) => [p.t, p.name]));
const CSS_NAME = Object.fromEntries(PIECES.map((p) => [p.t, p.id]));

let board, chess, hero, piece, scene;

const heroMoves = () => chess.moves({ square: hero, verbose: true });

export function initPieces() {
  $('piece-picker').innerHTML = PIECES.map((p) => `<a class="piece-tile" href="#pieces/${p.id}" data-id="${p.id}">
    <span class="cg-wrap piece-pic"><piece class="${p.id} white"></piece></span><b>${p.name}</b><span>${p.short}</span></a>`).join('');
  board = new Board($('piece-board'), {
    getMoves: (sq) => (chess && sq === hero ? heroMoves() : []),
    canPick: (sq) => sq === hero,
    onMove,
  });
  // 갈 수 없는 칸을 눌러 선택이 풀려도 갈 수 있는 칸 표시는 남긴다
  window.addEventListener('pointerup', keepSelected);
  $('piece-board').addEventListener('click', keepSelected);
  $('pc-scenes').onclick = (e) => { const b = e.target.closest('button'); if (b) loadScene(+b.dataset.i); };
  $('pc-reset').onclick = () => loadScene(piece.scenes.indexOf(scene));
}

function keepSelected() {
  if (!chess || board.selected || !board.promo.classList.contains('hidden')) return;
  board.selected = hero;
  board.render();
}

export function enterPieces(id) {
  piece = PIECES.find((p) => p.id === id) || PIECES[0];
  document.querySelectorAll('.piece-tile').forEach((a) => {
    const on = a.dataset.id === piece.id;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  $('pc-pic').innerHTML = `<piece class="${CSS_NAME[piece.t]} white"></piece><piece class="${CSS_NAME[piece.t]} black"></piece>`;
  $('pc-name').textContent = piece.name;
  $('pc-en').textContent = `${piece.en} · ${piece.mean}`;
  $('pc-facts').innerHTML = [['점수', piece.value], ['개수', piece.count], ['처음 자리', piece.start], ['기보 글자', piece.letter]]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('pc-how').innerHTML = piece.how.map((h) => `<li>${h}</li>`).join('');
  $('pc-tip').textContent = piece.tip;
  $('pc-scenes').innerHTML = piece.scenes.map((s, i) => `<button data-i="${i}">${s.name}</button>`).join('');
  loadScene(0);
}

function loadScene(i) {
  scene = piece.scenes[i];
  [...$('pc-scenes').children].forEach((b, k) => b.classList.toggle('on', k === i));
  chess = new Chess(scene.fen, { skipValidation: true });
  hero = scene.hero;
  show(scene.last);
  $('pc-text').textContent = scene.text;
}

function show(last) {
  board.setPosition(chess);
  board.setLastMove(last ? last[0] : null, last ? last[1] : null);
  board.setMarks(scene.attacked ? attackedAround() : []);
  board.selected = hero; // 갈 수 있는 칸을 늘 보여 준다
  board.render();
}

// 킹 옆에서 상대가 공격 중인 칸
function attackedAround() {
  const f = hero.charCodeAt(0), r = +hero[1], out = [];
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
    const nf = f + df, nr = r + dr;
    if ((!df && !dr) || nf < 97 || nf > 104 || nr < 1 || nr > 8) continue;
    const sq = String.fromCharCode(nf) + nr;
    if (!heroMoves().some((m) => m.to === sq)) out.push({ sq, cls: 'bad' });
  }
  return out;
}

function onMove(from, to, promo) {
  const m = chess.move({ from, to, promotion: promo || 'q' });
  hero = m.to;
  // 상대 차례 없이 같은 기물을 계속 움직이게 한다
  const f = chess.fen().split(' ');
  f[1] = 'w'; f[3] = '-';
  chess = new Chess(f.join(' '), { skipValidation: true });
  show([m.from, m.to]);
  const n = heroMoves().length;
  let t;
  if (m.promotion) t = `승격! 폰이 ${iga(KO[m.promotion])} 됐어요.`;
  else if (m.flags.includes('e')) t = '앙파상! 옆에 있던 상대 폰을 잡았어요.';
  else if (m.flags.includes('k') || m.flags.includes('q')) t = '캐슬링! 킹은 안전해지고 룩도 가운데로 나왔어요.';
  else if (m.captured) t = `${m.to}에 있던 상대 ${eulreul(KO[m.captured])} 잡고 그 자리에 섰어요.`;
  else t = `${m.from}에서 ${m.to}로 움직였어요.`;
  $('pc-text').textContent = `${t} ${n ? `이제 ${n}칸을 갈 수 있어요.` : '더 갈 곳이 없어요. "처음부터"를 눌러 보세요.'}`;
}
