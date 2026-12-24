import { Chess } from '../vendor/chess.js';
import { Board } from './board.js';
import { initPlay, enterPlay } from './play.js';
import { initPieces, enterPieces } from './pieces.js';
import { initLearn, enterLearn, loadLessons, progress } from './learn.js';

const $ = (id) => document.getElementById(id);

// 홈 화면 장식 보드: 이탈리안 오프닝 + 코치 화살표
const hero = new Board($('hero-board'), { getMoves: () => [], canPick: () => false, onMove: () => {} });
hero.setInteractive(false);
const demo = new Chess();
['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'].forEach((m) => demo.move(m));
hero.setPosition(demo);
hero.setLastMove('g8', 'f6');
hero.setArrows([{ from: 'f3', to: 'g5', color: 'green' }, { from: 'c4', to: 'f7', color: 'orange' }]);

initPlay();
initLearn();
initPieces();

async function renderHome() {
  try {
    const data = await loadLessons();
    const prog = progress();
    const totalPz = data.lessons.reduce((a, l) => a + l.puzzles.length, 0);
    let solved = 0, stars = 0;
    for (const l of data.lessons) for (const v of Object.values(prog[l.id] || {})) { solved++; stars += v; }
    $('home-progress').innerHTML = `
      <div class="card"><span class="muted">푼 퍼즐</span><b>${solved} / ${totalPz}</b></div>
      <div class="card"><span class="muted">모은 별</span><b>★ ${stars}</b></div>
      <div class="card"><span class="muted">레슨</span><b>${data.lessons.length}개 · 4단계</b></div>`;
  } catch { $('home-progress').innerHTML = ''; }
}

function route() {
  const h = location.hash.replace('#', '') || 'home';
  const [page, arg] = h.split('/');
  for (const v of ['home', 'play', 'pieces', 'learn']) $('view-' + v).classList.toggle('hidden', v !== page);
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === page));
  if (page === 'play') enterPlay();
  else if (page === 'pieces') enterPieces(arg);
  else if (page === 'learn') enterLearn(arg);
  else { $('view-home').classList.remove('hidden'); renderHome(); }
}
window.addEventListener('hashchange', route);
route();
