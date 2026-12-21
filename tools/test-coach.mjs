import './node-shim.mjs';
import { Chess } from '../vendor/chess.js';
import { engine } from '../js/engine.js';
import { review } from '../js/coach.js';

// [이름, 시작 수순(SAN), 검사할 내 수(SAN), 기대 등급 목록, 설명에 있어야 할 말]
const cases = [
  ['메이트 허용(g4)', ['f3', 'e5'], 'g4', ['blunder'], '체크메이트'],
  ['공짜 비숍', ['e4', 'e5'], 'Ba6', ['blunder', 'mistake'], '잡힐'],
  ['퀸을 공짜로', ['e4', 'd5'], 'Qg4', ['blunder'], '잡힐'],
  ['좋은 수 e4', [], 'e4', ['book', 'best', 'good'], null],
  ['한 수 메이트 놓침', ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6'], 'Qe2', ['blunder', 'mistake'], '체크메이트'],
  ['교환 손해', ['e4', 'e5', 'Nf3', 'Nc6'], 'Nxe5', ['blunder', 'mistake', 'inaccuracy'], '손해'],
  ['퀸 잡기 놓침', ['e4', 'e5', 'Nf3', 'Qg5'], 'd4', ['blunder'], '잡을 수 있었'],
  ['포크 놓침', { fen: 'r3k3/8/8/1N6/8/8/PP6/4K3 w - - 0 1' }, 'Kd2', ['blunder', 'mistake'], '포크'],
  ['캐슬링 칭찬', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], 'O-O', ['book', 'best', 'good'], '캐슬링'],
];
let fail = 0;
for (const [name, pre, mySan, grades, must] of cases) {
  const c = new Chess(pre.fen || undefined);
  if (Array.isArray(pre)) for (const m of pre) c.move(m);
  const fenBefore = c.fen();
  const before = await engine.analyze(fenBefore, { depth: 12, multipv: 3 });
  const m = c.move(mySan);
  const after = c.isGameOver() ? null : await engine.analyze(m.after, { depth: 12, multipv: 1 });
  const r = review(fenBefore, m, before, after, Array.isArray(pre) ? pre.length : 40);
  let ok = true;
  if (grades && !grades.includes(r.grade)) ok = false;
  const text = [r.title, ...r.lines, r.tip || ''].join(' ');
  if (must && !text.includes(must)) ok = false;
  if (/undefined|null|NaN/.test(text)) ok = false;
  if (!ok) fail++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} [${name}] ${mySan} → ${r.grade} (drop ${r.drop.toFixed(1)})\n     ${r.lines.join('\n     ')}${r.tip ? '\n     팁: ' + r.tip : ''}`);
}
console.log(fail ? `실패 ${fail}` : '모두 통과');
process.exit(fail ? 1 : 0);
