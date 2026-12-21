// 레슨 퍼즐을 Stockfish로 검증한다.
// 사용: node tools/verify-puzzles.mjs <lessons.json> [보고서.json]
import './node-shim.mjs';
import fs from 'fs';
import { Chess, validateFen } from '../vendor/chess.js';
import { engine, winPercent } from '../js/engine.js';

const [, , inPath, outPath] = process.argv;
const data = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const DEPTH = 16;
const report = [];
let bad = 0, total = 0;

const wp = (line) => winPercent(line.cp);

for (const lesson of data.lessons) {
  for (let i = 0; i < lesson.puzzles.length; i++) {
    const pz = lesson.puzzles[i];
    total++;
    const issues = [];
    const v = validateFen(pz.fen);
    if (!v.ok) { issues.push(`FEN 오류: ${v.error}`); }
    let c = null;
    if (v.ok) { try { c = new Chess(pz.fen); } catch (e) { issues.push(`FEN 읽기 실패: ${e.message}`); } }
    if (c && c.isGameOver()) issues.push('시작 포지션이 이미 게임 종료 상태');
    if (c && !issues.length) {
      if (!Array.isArray(pz.solution) || !pz.solution.length || pz.solution.length % 2 === 0) issues.push('solution 길이는 홀수(학습자 수로 끝)여야 함');
      for (let k = 0; k < (pz.solution || []).length && !issues.length; k++) {
        const u = pz.solution[k];
        const fen = c.fen();
        const learner = k % 2 === 0;
        const a = await engine.analyze(fen, { depth: DEPTH, multipv: 4 });
        let m;
        try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); } catch { m = null; }
        if (!m) { issues.push(`${k + 1}번째 수 ${u}가 합법적인 수가 아님 (포지션 ${fen})`); break; }
        const mate = c.isCheckmate();
        const best = a.lines[0];
        const second = a.lines[1];
        const isBest = best.move.slice(0, 4) === u.slice(0, 4);
        if (learner) {
          if (mate) continue; // 메이트는 항상 정답으로 인정
          if (!isBest) {
            // 같은 메이트 수 / 거의 같은 평가면 허용
            const pl = a.lines.find((l) => l.move.slice(0, 4) === u.slice(0, 4));
            if (!pl || wp(best) - wp(pl) > 3) {
              const bm = new Chess(fen).move({ from: best.move.slice(0, 2), to: best.move.slice(2, 4), promotion: best.move[4] || 'q' });
              issues.push(`${k + 1}번째 학습자 수 ${m.san}는 최선이 아님. 엔진 최선은 ${bm.san} (${best.mate ? 'mate ' + best.mate : best.cp + 'cp'}) 포지션 ${fen}`);
              break;
            }
          }
          const last = k === pz.solution.length - 1;
          const near = a.lines.filter((l) => l.move.slice(0, 4) !== u.slice(0, 4) && (wp(best) - wp(l) < 6 || (best.mate > 0 && l.mate > 0)));
          if (near.length) {
            if (last) {
              // 마지막 수는 거의 같은 수도 정답으로 인정
              pz.alts = pz.alts || {};
              pz.alts[k] = near.map((l) => l.move);
            } else {
              const sm = new Chess(fen).move({ from: near[0].move.slice(0, 2), to: near[0].move.slice(2, 4), promotion: near[0].move[4] || 'q' });
              issues.push(`${k + 1}번째 수가 유일하지 않음: ${sm.san}도 거의 같음 포지션 ${fen}`);
            }
          }
        } else if (!isBest) {
          const pl = a.lines.find((l) => l.move.slice(0, 4) === u.slice(0, 4));
          if (!pl || wp(best) - wp(pl) > 8) {
            const bm = new Chess(fen).move({ from: best.move.slice(0, 2), to: best.move.slice(2, 4), promotion: best.move[4] || 'q' });
            issues.push(`${k + 1}번째 상대 응수 ${m.san}는 최선 방어가 아님. 상대 최선은 ${bm.san} 포지션 ${fen}`);
            break;
          }
        }
      }
      if (!issues.length && !c.isCheckmate()) {
        const end = await engine.analyze(c.fen(), { depth: DEPTH, multipv: 1 });
        const learnerWin = 100 - wp(end.lines[0]);
        const soft = ['opening', 'strategy'].includes(lesson.category);
        if (pz.result === 'draw') { if (learnerWin < 35) issues.push(`무승부 퍼즐인데 정답 뒤 학습자가 불리함 (승률 ${learnerWin.toFixed(0)}%)`); }
        else if (learnerWin < (soft ? 45 : 70) && !c.isDraw()) issues.push(`정답 뒤에도 학습자 우세가 뚜렷하지 않음 (승률 ${learnerWin.toFixed(0)}%) 최종 포지션 ${c.fen()}`);
      }
    }
    if (issues.length) bad++;
    report.push({ lesson: lesson.id, index: i, fen: pz.fen, solution: pz.solution, ok: !issues.length, issues });
    process.stdout.write(`${issues.length ? 'X' : '.'}`);
  }
}
console.log(`\n퍼즐 ${total}개 중 문제 ${bad}개`);
for (const r of report.filter((r) => !r.ok)) console.log(`- ${r.lesson}#${r.index + 1}: ${r.issues.join(' / ')}`);
if (outPath) fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
const goodPath = process.argv[4];
if (goodPath) {
  const okSet = new Set(report.filter((r) => r.ok).map((r) => r.lesson + '#' + r.index));
  const out = { ...data, lessons: data.lessons.map((l) => ({ ...l, puzzles: l.puzzles.filter((_, i) => okSet.has(l.id + '#' + i)) })) };
  fs.writeFileSync(goodPath, JSON.stringify(out, null, 1));
}
process.exit(0);
