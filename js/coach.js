// 코치: 엔진 분석 두 개(두기 전/둔 뒤)를 비교해 수를 평가하고, 쉬운 말로 이유를 설명한다.
import { Chess } from '../vendor/chess.js';
import { winPercent } from './engine.js';

export const PIECE_KO = { p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹' };
export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

// ── 한국어 조사 ──────────────────────────────
function lastBatchim(word) {
  const w = String(word).replace(/[\s)\]+#!?=♔♕♖♗♘]+$/, '').replace(/[QRBN]$/, '');
  const ch = w.slice(-1);
  const digits = { 0: 'ㅇ', 1: 'ㄹ', 2: '', 3: 'ㅁ', 4: '', 5: '', 6: 'ㄱ', 7: 'ㄹ', 8: 'ㄹ', 9: '' };
  if (ch in digits) return digits[ch];
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return '';
  const jong = code % 28;
  return jong === 0 ? '' : jong === 8 ? 'ㄹ' : 'x';
}
export const iga = (w) => w + (lastBatchim(w) ? '이' : '가');
export const eulreul = (w) => w + (lastBatchim(w) ? '을' : '를');
export const euro = (w) => { const b = lastBatchim(w); return w + (b && b !== 'ㄹ' ? '으로' : '로'); };
export const joinWa = (arr) => arr.map((w, i) => (i < arr.length - 1 ? w + (lastBatchim(w) ? '과' : '와') : w)).join(' ');
export const ieyo = (w) => w + (lastBatchim(w) ? '이에요' : '예요');
export const eunneun = (w) => w + (lastBatchim(w) ? '은' : '는');

// ── 수 설명 도우미 ────────────────────────────
export function uciToMove(fen, uci) {
  const c = new Chess(fen);
  try {
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  } catch { return null; }
}

const FIG = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' };
/** 영문 SAN(Nf3)을 그림 기호(♘f3)로 — 아이들이 읽기 쉽게 */
export function fig(san) {
  if (!san) return '';
  if (san.startsWith('O-O-O')) return '0-0-0' + san.slice(5);
  if (san.startsWith('O-O')) return '0-0' + san.slice(3);
  return san.replace(/^[KQRBN]/, (c) => FIG[c]).replace(/=([QRBN])/, (_, c) => '=' + FIG[c]);
}

export function moveKo(m) {
  if (!m) return '';
  if (m.san.startsWith('O-O-O')) return '퀸 쪽 캐슬링';
  if (m.san.startsWith('O-O')) return '킹 쪽 캐슬링';
  let s = `${PIECE_KO[m.piece]} ${m.from}→${m.to}`;
  if (m.captured) s += ` (${PIECE_KO[m.captured]} 잡기)`;
  if (m.promotion) s += ` (${PIECE_KO[m.promotion]} 승격)`;
  return s;
}

/** 수 m 을 둔 뒤 그 기물이 공격하는 상대 기물들 */
function attackedTargets(fenAfter, sq, color) {
  const c = new Chess(fenAfter);
  const out = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color === color) continue;
    if (c.attackers(p.square, color).includes(sq)) out.push(p);
  }
  return out;
}

function isDefended(chess, sq, color) {
  return chess.attackers(sq, color).length > 0;
}

/** 차례인 쪽(color)의 기물 중 위험한 것: 지킴 없이 공격받거나, 더 싼 기물에게 공격받음 */
export function findThreats(fen, color) {
  const c = new Chess(fen);
  const enemy = color === 'w' ? 'b' : 'w';
  const out = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color !== color || p.type === 'k') continue;
    const atk = c.attackers(p.square, enemy);
    if (!atk.length) continue;
    const cheapest = Math.min(...atk.map((s) => VALUE[c.get(s).type]));
    const defenders = c.attackers(p.square, color).length;
    const defended = defenders > 0;
    if (!defended || cheapest < VALUE[p.type] || (atk.length > defenders && cheapest <= VALUE[p.type])) {
      const by = atk.find((s) => VALUE[c.get(s).type] === cheapest);
      out.push({ square: p.square, piece: p.type, by, byPiece: c.get(by).type, defended });
    }
  }
  return out.sort((a, b) => VALUE[b.piece] - VALUE[a.piece]);
}

// ── 평가 ─────────────────────────────────────
export const GRADES = {
  best: { label: '최고의 수', icon: '★', cls: 'best' },
  good: { label: '좋은 수', icon: '✓', cls: 'good' },
  inaccuracy: { label: '아쉬운 수', icon: '?!', cls: 'inacc' },
  mistake: { label: '실수', icon: '?', cls: 'mistake' },
  blunder: { label: '큰 실수', icon: '??', cls: 'blunder' },
  book: { label: '기본 수', icon: '📖', cls: 'good' },
};

function gradeFromDrop(drop) {
  if (drop < 2) return 'best';
  if (drop < 6) return 'good';
  if (drop < 12) return 'inaccuracy';
  if (drop < 22) return 'mistake';
  return 'blunder';
}

export function moveAccuracy(drop) {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
}

/**
 * @param {string} fenBefore 두기 전 포지션
 * @param {object} played chess.js 의 verbose move
 * @param {object} before 두기 전 분석 (multipv ≥ 1)
 * @param {object|null} after 둔 뒤 분석 (상대 차례 기준). 게임이 끝났으면 null
 * @param {number} ply 지금까지 둔 반수(이 수 포함 전)
 */
export function review(fenBefore, played, before, after, ply) {
  const me = played.color;
  const uci = played.from + played.to + (played.promotion || '');
  const best = before.lines[0];
  const bestWin = winPercent(best.cp);
  const afterBoard = new Chess(played.after);
  let playedWin;
  if (afterBoard.isCheckmate()) playedWin = 100;
  else if (afterBoard.isDraw() || !after) playedWin = 50;
  else playedWin = 100 - winPercent(after.lines[0].cp);
  const isBest = uci === best.move;
  let drop = isBest ? 0 : Math.max(0, bestWin - playedWin);
  // 이미 크게 이기고 있으면 조금 덜 정확해도 괜찮다
  let grade = gradeFromDrop(drop);
  if (!isBest && grade === 'best') grade = 'good'; // 최고의 수 표시는 엔진 1순위에만
  if (!isBest && playedWin > 97) grade = 'good';
  // 이미 진 판에서도 큰 기물을 그냥 주는 수는 '좋은 수'라고 하지 않는다 (승률 차이가 작아 보여도)
  if (!isBest && after && !afterBoard.isCheckmate() && best.mate == null && after.lines[0].mate == null) {
    const clamp = (x) => Math.max(-2000, Math.min(2000, x));
    const cpLoss = clamp(best.cp) - clamp(-after.lines[0].cp);
    const order = ['best', 'good', 'inaccuracy', 'mistake', 'blunder'];
    const floor = cpLoss >= 500 ? 'mistake' : cpLoss >= 250 ? 'inaccuracy' : null;
    if (floor && order.indexOf(grade) < order.indexOf(floor)) grade = floor;
  }
  if (isBest && ply < 8) grade = 'book';
  const bestMove = uciToMove(fenBefore, best.move);

  const res = {
    grade, drop, accuracy: moveAccuracy(drop), isBest,
    bestUci: best.move, bestSan: bestMove ? bestMove.san : '', bestKo: moveKo(bestMove),
    playedSan: played.san, playedFig: fig(played.san), bestFig: bestMove ? fig(bestMove.san) : '',
    evalAfter: playedWin, // 내 기준 승률
    title: '', lines: [], arrows: [], tip: null,
  };

  const opp = after && after.lines[0];
  const oppMove = opp ? uciToMove(played.after, opp.move) : null;

  // 1) 좋은 수 칭찬
  if (grade === 'best' || grade === 'good' || grade === 'book') {
    res.title = GRADES[grade].label + '!';
    if (afterBoard.isCheckmate()) res.lines.push('체크메이트! 상대 킹이 도망갈 곳이 없어요. 🎉');
    else if (played.san.startsWith('O-O')) res.lines.push('캐슬링으로 킹을 안전한 곳에 숨기고 룩도 꺼냈어요.');
    else if (played.captured) res.lines.push(`상대 ${eulreul(PIECE_KO[played.captured])} 잡았어요.`);
    else if (played.san.includes('+')) res.lines.push('체크로 상대를 몰아붙였어요.');
    const forks = attackedTargets(played.after, played.to, me).filter((p) => p.type === 'k' || VALUE[p.type] > VALUE[played.piece]);
    if (forks.length >= 2) res.lines.push(`포크! ${iga(PIECE_KO[played.piece])} ${eulreul(joinWa(forks.map((p) => PIECE_KO[p.type])))} 동시에 노려요.`);
    if (!res.lines.length) { const w = positionalWhy(played, ply); if (!w.startsWith('엔진')) res.lines.push(w); }
    if (!isBest && grade === 'good' && bestMove) res.lines.push(`${fig(bestMove.san)}(${moveKo(bestMove)})도 아주 좋은 수였어요.`);
    res.tip = openingTip(fenBefore, played, ply, true);
    return res;
  }

  // 2) 아쉬운 수 / 실수 설명
  res.title = GRADES[grade].label;
  if (bestMove) res.arrows.push({ from: bestMove.from, to: bestMove.to, color: 'green' });

  // 2-1) 메이트를 놓침
  if (best.mate && best.mate > 0) {
    if (best.mate === 1) res.lines.push(`${fig(bestMove.san)}! 한 수 만에 체크메이트할 수 있었어요.`);
    else res.lines.push(`${best.mate}수 만에 체크메이트하는 길이 있었어요. 첫 수는 ${fig(bestMove.san)}(${ieyo(moveKo(bestMove))}).`);
  }
  // 2-2) 상대에게 메이트를 허용
  if (opp && opp.mate && opp.mate > 0) {
    res.lines.push(`조심! 이 수 다음 상대가 ${opp.mate}수 만에 체크메이트할 수 있어요${oppMove ? ` (${fig(oppMove.san)}부터)` : ''}.`);
    if (oppMove) res.arrows.push({ from: oppMove.from, to: oppMove.to, color: 'red' });
  } else if (oppMove && oppMove.captured && !(best.mate > 0)) {
    // 2-3) 기물을 공짜로 줌
    const lostSq = oppMove.to;
    const lostPiece = PIECE_KO[oppMove.captured];
    const trade = played.captured && lostSq === played.to;
    // 내가 다시 되잡을 수 있으면(2단계 교환) 단순 손해로 말하지 않는다
    const reRecapture = opp.pv[1] && opp.pv[1].slice(2, 4) === lostSq;
    if (trade && (VALUE[played.captured] >= VALUE[played.piece] || reRecapture)) {
      res.lines.push(`${eulreul(PIECE_KO[played.captured])} 잡는 교환 자체는 괜찮지만, 더 좋은 수가 있었어요.`);
    } else if (trade) {
      res.lines.push(`${eulreul(PIECE_KO[played.captured])} 잡았지만 ${euro(fig(oppMove.san))} 되잡히면 ${VALUE[played.piece]}점짜리 ${eulreul(PIECE_KO[played.piece])} 주고 ${VALUE[played.captured]}점짜리 ${PIECE_KO[played.captured]}만 얻어 손해예요.`);
    } else if (lostSq === played.to) {
      res.lines.push(`방금 옮긴 ${iga(PIECE_KO[played.piece])} ${oppMove.from}의 상대 ${PIECE_KO[oppMove.piece]}에게 잡힐 수 있어요. 옮기기 전에 "그 칸을 상대가 공격하나?"를 먼저 살펴보세요.`);
    } else {
      const wasThreat = findThreats(fenBefore, me).find((t) => t.square === lostSq);
      if (wasThreat) res.lines.push(`${lostSq}의 ${iga(lostPiece)} 공격받고 있었는데 그대로 두었어요. 상대 수를 보고 "무엇을 노리나?"부터 생각해 보세요.`);
      else res.lines.push(`이 수로 ${lostSq}의 ${iga(lostPiece)} 위험해졌어요. 상대가 ${euro(fig(oppMove.san))} 잡을 수 있어요.`);
    }
    res.arrows.push({ from: oppMove.from, to: oppMove.to, color: 'red' });
  } else if (oppMove && !(best.mate > 0)) {
    // 2-3b) 잡히진 않지만 상대에게 좋은 수를 줌
    const hit = attackedTargets(oppMove.after, oppMove.to, oppMove.color).filter((p) => p.type !== 'p');
    let what = '';
    if (oppMove.san.includes('+')) what = ' 체크를 당해요.';
    else if (hit.length >= 2) what = ` 그러면 상대 ${iga(PIECE_KO[oppMove.piece])} 내 ${eulreul(joinWa(hit.map((p) => PIECE_KO[p.type])))} 동시에 노려요.`;
    else if (hit.length === 1) what = ` 그러면 내 ${iga(PIECE_KO[hit[0].type])} 공격받아요.`;
    if (what || grade !== 'inaccuracy') {
      res.lines.push(`이 수 다음 상대는 ${fig(oppMove.san)}(${moveKo(oppMove)}) 수를 둘 수 있어요.${what}`);
      res.arrows.push({ from: oppMove.from, to: oppMove.to, color: 'red' });
    }
  }
  // 킹 앞 폰을 민 경우
  if (played.piece === 'p' && ply < 30) {
    const ks = findKingSq(fenBefore, me);
    const home = me === 'w' ? '2' : '7';
    const kingSide = ks && 'efgh'.includes(ks[0]) ? 'fgh' : ks && 'abc'.includes(ks[0]) ? 'abc' : '';
    if (ks && played.from[1] === home && kingSide.includes(played.from[0]) && Math.abs(ks.charCodeAt(0) - played.from.charCodeAt(0)) <= 2) {
      res.lines.push(`킹 앞의 폰(${kingSide.split('').join('·')} 폰)을 밀면 킹을 지키는 벽에 구멍이 생겨요. 특히 대각선으로 퀸·비숍이 킹을 노릴 수 있어요.`);
    }
  }
  if (opp && oppMove) res.oppPv = opp.pv.slice(0, 4);
  // 2-4) 더 좋은 수의 이유
  if (bestMove && !(best.mate > 0)) {
    let why = '';
    const targets = attackedTargets(bestMove.after, bestMove.to, me).filter((p) => p.type === 'k' || VALUE[p.type] > VALUE[bestMove.piece] || !isDefended(new Chess(bestMove.after), p.square, p.color));
    if (bestMove.captured) why = `상대 ${eulreul(PIECE_KO[bestMove.captured])} 잡을 수 있었어요.`;
    else if (targets.length >= 2) why = `포크! ${iga(PIECE_KO[bestMove.piece])} ${eulreul(joinWa(targets.map((p) => PIECE_KO[p.type])))} 동시에 공격해요.`;
    else if (bestMove.san.includes('+')) why = '체크로 상대를 바쁘게 만들 수 있었어요.';
    else {
      const threatsNow = findThreats(fenBefore, me);
      const saved = threatsNow.find((t) => t.square === bestMove.from);
      if (saved) why = `위험한 ${eulreul(PIECE_KO[saved.piece])} 안전한 곳으로 피할 수 있었어요.`;
      else why = positionalWhy(bestMove, ply);
    }
    res.lines.push(`더 좋은 수: ${fig(bestMove.san)} — ${moveKo(bestMove)}. ${why}`.trim());
    if (best.pv.length >= 3) {
      const c = new Chess(fenBefore);
      const sans = [];
      for (const u of best.pv.slice(0, 5)) {
        try { sans.push(fig(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san)); } catch { break; }
      }
      res.line = sans.join(' ');
      res.pv = best.pv.slice(0, 5);
    }
  }
  res.tip = openingTip(fenBefore, played, ply, false);
  return res;
}

function findKingSq(fen, color) {
  for (const row of new Chess(fen).board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return p.square;
  return null;
}

/** 전술이 없을 때 좋은 수의 일반적인 이유 */
function positionalWhy(m, ply) {
  const center = ['d4', 'e4', 'd5', 'e5'];
  const back = m.color === 'w' ? '1' : '8';
  if (m.san.startsWith('O-O')) return '캐슬링으로 킹을 안전하게 하고 룩을 꺼낼 수 있어요.';
  if (m.piece === 'p' && center.includes(m.to)) return '폰으로 가운데를 차지해서 내 기물이 활동할 공간을 넓혀요.';
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === back) return `${eulreul(PIECE_KO[m.piece])} 꺼내(전개) 싸움에 참여시켜요.`;
  if (m.piece === 'p' && (m.to[1] === '7' || m.to[1] === '2') && ply > 30) return '폰을 승격 쪽으로 밀어 상대를 압박해요.';
  if (m.piece === 'r' && ply > 16 && m.from[0] !== m.to[0]) {
    const c = new Chess(m.after);
    let pawns = 0;
    for (let r = 1; r <= 8; r++) { const q = c.get(m.to[0] + r); if (q && q.type === 'p') pawns++; }
    if (pawns === 0) return '룩을 열린 줄(폰이 없는 세로줄)로 옮겨 힘을 키워요.';
  }
  if (m.piece === 'k' && ply > 40) return '엔드게임에서는 킹도 앞으로 나와 싸우는 게 좋아요.';
  return '엔진 계산으로 이 수가 더 유리해요.';
}

function hasCastling(fen, color) {
  const rights = fen.split(' ')[2];
  return color === 'w' ? /[KQ]/.test(rights) : /[kq]/.test(rights);
}

/** 오프닝 원칙 팁 (처음 12수 정도) */
function openingTip(fenBefore, m, ply, good) {
  if (ply > 24) return null;
  if (m.san.startsWith('O-O')) return good ? '원칙: 캐슬링은 일찍 하는 게 좋아요. 잘했어요!' : null;
  if (m.piece === 'q' && ply < 10 && !m.captured) return '원칙: 퀸을 너무 일찍 꺼내면 상대 나이트·비숍에게 쫓기며 시간을 잃어요. 먼저 나이트와 비숍을 꺼내요.';
  if (m.piece === 'n' && (m.to[0] === 'a' || m.to[0] === 'h') && !m.captured) return '원칙: "가장자리 나이트는 힘이 약하다" — 나이트는 가운데에 있을 때 갈 수 있는 칸이 가장 많아요.';
  if (m.piece === 'k' && hasCastling(fenBefore, m.color)) return '원칙: 캐슬링 전에 킹을 움직이면 캐슬링을 할 수 없게 돼요.';
  if (m.piece === 'p' && 'abgh'.includes(m.from[0]) && ply < 12 && !m.captured) return '원칙: 처음에는 가장자리 폰보다 가운데 폰(d·e 폰)과 나이트·비숍을 먼저 움직여요.';
  if (!good && (m.piece === 'n' || m.piece === 'b') && ply < 14) {
    const back = m.color === 'w' ? '1' : '8';
    if (m.from[1] !== back) return '원칙: 오프닝에서는 한 기물을 여러 번 움직이기보다 아직 안 나온 기물을 꺼내는 게 좋아요.';
  }
  return null;
}
