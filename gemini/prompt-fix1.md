너는 체스 학습 앱의 퍼즐 작성자(Gemini)다. 네가 만든 퍼즐 75개 중 64개는 Stockfish(깊이 16) 검증을 통과했고, 아래 11개가 걸렸다. 각각을 고쳐라.

**도구(파일 쓰기·명령 실행)를 쓰지 말고** JSON 하나만 출력해라 ({ 로 시작, } 로 끝, 코드펜스·설명 금지):
{"fixes":[{"lesson":"레슨id","index":번호,"puzzle":{"fen":"...","goal":"...","solution":["uci",...],"hint":"...","explain":"..."}}]}

검증 규칙(이걸 통과해야 한다):
- 학습자 수(solution의 0,2,4…번째)는 엔진 최선이거나 메이트여야 한다. 마지막 수가 아닌데 거의 같은 대안 수가 있으면 실패.
- 상대 응수(1,3…번째)는 상대의 최선 방어여야 한다.
- 정답을 다 둔 뒤 학습자 승률이 70% 이상(확실한 우세)이어야 한다. 단, 오프닝·전략 레슨은 45% 이상.
- **수비해서 비기는 것이 목표인 퍼즐**(오퍼지션으로 막기, 필리도르 방어 등)은 puzzle에 "result":"draw"를 넣어라. 그러면 정답 뒤 학습자가 불리하지만 않으면(승률 35% 이상) 통과한다. 이때 goal도 "비기세요/막으세요"로 쓴다.
- 엔진 피드백에 "엔진 최선은 X"라고 나오면, 그 포지션이 네 의도와 다르게 더 좋은 수가 있다는 뜻이다. 의도한 전술만 통하도록 포지션 자체를 바꾸거나(예: 공짜로 잡히는 기물을 없애기), 엔진 최선 수를 정답으로 바꾸고 설명을 고쳐라.
- 레슨 주제(lessonTitle)에 맞는 퍼즐이어야 한다. UCI 표기, FEN 6필드, 한국어는 쉽게.

고칠 퍼즐들:
[
 {
  "lesson": "free-pieces",
  "lessonTitle": "공짜 기물 잡기·지키기",
  "category": "tactic",
  "level": "L1",
  "index": 0,
  "puzzle": {
   "fen": "3q1rk1/pppb1ppp/8/8/5n2/8/PPPQ1PPP/5RK1 w - - 0 1",
   "goal": "백이 두고 공짜 기물을 잡으세요",
   "solution": [
    "d2f4"
   ],
   "hint": "퀸이 잡을 수 있는 두 기물 중 아무도 지켜주지 않는 기물을 찾으세요.",
   "explain": "d7 비숍은 d8 퀸이 지켜주고 있지만, f4 나이트는 아무도 지켜주지 않아요. 퀸으로 공짜 나이트를 잡으세요."
  },
  "engineFeedback": [
   "정답 뒤에도 학습자 우세가 뚜렷하지 않음 (승률 11%) 최종 포지션 3q1rk1/pppb1ppp/8/8/5Q2/8/PPP2PPP/5RK1 b - - 0 1"
  ]
 },
 {
  "lesson": "check-and-checkmate",
  "lessonTitle": "체크와 체크메이트",
  "category": "checkmate",
  "level": "L1",
  "index": 0,
  "puzzle": {
   "fen": "6k1/pp3ppp/8/8/8/P6P/RP3PP1/4r1K1 w - - 0 1",
   "goal": "백이 두고 체크에서 벗어나세요",
   "solution": [
    "g1h2"
   ],
   "hint": "룩을 잡거나 막을 수 없어요. 킹이 피할 수 있는 안전한 칸을 찾으세요.",
   "explain": "f1과 h1은 룩이 공격하고 있어서 갈 수 없어요. 킹이 h2 칸으로 피하는 것이 유일하게 체크를 푸는 수예요."
  },
  "engineFeedback": [
   "정답 뒤에도 학습자 우세가 뚜렷하지 않음 (승률 39%) 최종 포지션 6k1/pp3ppp/8/8/8/P6P/RP3PPK/4r3 b - - 1 1"
  ]
 },
 {
  "lesson": "deflection",
  "lessonTitle": "디플렉션(수비 기물 끌어내기)",
  "category": "tactic",
  "level": "L3",
  "index": 0,
  "puzzle": {
   "fen": "3r3k/pp3ppp/8/3q4/2Q5/7P/PP3PP1/4R1K1 w - - 0 1",
   "goal": "백이 두고 흑 퀸을 따내세요",
   "solution": [
    "e1e8",
    "d8e8",
    "c4d5"
   ],
   "hint": "흑 d5 퀸을 지키고 있는 d8 룩을 체크로 끌어내 보세요.",
   "explain": "Re8+로 체크를 걸면 흑은 8랭크를 지키는 d8 룩으로 Rxe8을 둘 수밖에 없습니다. 수비수가 사라진 d5 퀸을 Qxd5로 잡아 큰 이득을 얻습니다."
  },
  "engineFeedback": [
   "1번째 학습자 수 Re8+는 최선이 아님. 엔진 최선은 Qxd5 (1209cp) 포지션 3r3k/pp3ppp/8/3q4/2Q5/7P/PP3PP1/4R1K1 w - - 0 1"
  ]
 },
 {
  "lesson": "deflection",
  "lessonTitle": "디플렉션(수비 기물 끌어내기)",
  "category": "tactic",
  "level": "L3",
  "index": 2,
  "puzzle": {
   "fen": "4r1k1/pp3pp1/7p/2q5/3Q4/8/PP3PPP/3R3K b - - 0 1",
   "goal": "흑이 두고 백 퀸을 따내세요",
   "solution": [
    "e8e1",
    "d1e1",
    "c5d4"
   ],
   "hint": "백 d4 퀸을 지키는 d1 룩을 1랭크 체크로 끌어내 보세요.",
   "explain": "Re1+ 체크에 백은 Rxe1로 막는 수밖에 없습니다. d1 룩이 자리를 비운 틈에 Qxd4로 백 퀸을 잡아냅니다."
  },
  "engineFeedback": [
   "1번째 학습자 수 Re1+는 최선이 아님. 엔진 최선은 Qxd4 (1174cp) 포지션 4r1k1/pp3pp1/7p/2q5/3Q4/8/PP3PPP/3R3K b - - 0 1"
  ]
 },
 {
  "lesson": "mate-in-two-patterns",
  "lessonTitle": "2수 메이트 패턴",
  "category": "checkmate",
  "level": "L3",
  "index": 2,
  "puzzle": {
   "fen": "6k1/pp3ppp/8/4n3/8/6P1/PP2r3/5RK1 b - - 0 1",
   "goal": "흑이 두고 2수 만에 아라비안 메이트",
   "solution": [
    "e5f3",
    "g1h1",
    "e2h2"
   ],
   "hint": "나이트로 체크를 걸어 백 킹을 구석(h1)으로 몰아넣어 보세요.",
   "explain": "Nf3+로 백 킹을 h1 구석으로 몰아넣은 뒤, 나이트의 보호를 받으며 Rh2#으로 끝내는 아라비안 메이트입니다."
  },
  "engineFeedback": [
   "1번째 학습자 수 Nf3+는 최선이 아님. 엔진 최선은 Rxb2 (762cp) 포지션 6k1/pp3ppp/8/4n3/8/6P1/PP2r3/5RK1 b - - 0 1"
  ]
 },
 {
  "lesson": "pawn-promotion-endgame",
  "lessonTitle": "폰 승격 엔드게임(정사각형 규칙·오퍼지션)",
  "category": "endgame",
  "level": "L3",
  "index": 1,
  "puzzle": {
   "fen": "8/3k4/8/4K3/4P3/8/8/8 b - - 0 1",
   "goal": "흑이 두고 오퍼지션을 잡아 무승부를 만드세요",
   "solution": [
    "d7e7"
   ],
   "hint": "백 킹과 한 칸을 사이에 두고 정면으로 마주 보는 칸으로 이동하세요.",
   "explain": "Ke7! 백 킹(e5)과 정면으로 마주 보는 오퍼지션을 차지해 d6·e6·f6 핵심 칸을 모두 막았습니다. 다른 칸으로 가면 백 킹이 6랭크로 침투해 백이 이깁니다."
  },
  "engineFeedback": [
   "정답 뒤에도 학습자 우세가 뚜렷하지 않음 (승률 50%) 최종 포지션 8/4k3/8/4K3/4P3/8/8/8 w - - 1 2"
  ]
 },
 {
  "lesson": "pawn-structure",
  "lessonTitle": "폰 구조(고립·중첩·통과 폰)",
  "category": "strategy",
  "level": "L4",
  "index": 1,
  "puzzle": {
   "fen": "8/pp3pkp/5np1/3p2B1/8/2N5/PP3PPP/6K1 w - - 0 1",
   "goal": "백이 두고 흑의 고립 폰(d5)을 따내세요",
   "solution": [
    "g5f6",
    "g7f6",
    "c3d5"
   ],
   "hint": "d5 폰을 지키고 있는 유일한 기물을 먼저 없애 보세요.",
   "explain": "Bxf6+로 d5 고립 폰을 지키던 나이트를 체크로 제거한 뒤 Nxd5+로 고립 폰을 안전하게 따냅니다."
  },
  "engineFeedback": [
   "1번째 학습자 수 Bxf6+는 최선이 아님. 엔진 최선은 Be3 (529cp) 포지션 8/pp3pkp/5np1/3p2B1/8/2N5/PP3PPP/6K1 w - - 0 1"
  ]
 },
 {
  "lesson": "weak-squares-and-outposts",
  "lessonTitle": "약한 칸과 아웃포스트",
  "category": "strategy",
  "level": "L4",
  "index": 2,
  "puzzle": {
   "fen": "8/1p2kpp1/1r3n2/2p1p1B1/8/2N5/PP3PPP/1R4K1 w - - 0 1",
   "goal": "백이 두고 d5 아웃포스트를 지키는 상대 기물을 제거해 큰 이득을 보세요",
   "solution": [
    "g5f6"
   ],
   "hint": "d5 칸에 나이트가 들어가면 킹과 룩을 포크할 수 있습니다. 먼저 d5를 지키는 기물을 없애세요.",
   "explain": "Bxf6+!로 d5를 지키던 흑 나이트를 체크로 제거합니다. 흑이 비숍을 되잡으면 Nd5+로 아웃포스트에 들어가 킹과 b6 룩을 포크합니다."
  },
  "engineFeedback": [
   "1번째 학습자 수 Bxf6+는 최선이 아님. 엔진 최선은 Nd5+ (724cp) 포지션 8/1p2kpp1/1r3n2/2p1p1B1/8/2N5/PP3PPP/1R4K1 w - - 0 1"
  ]
 },
 {
  "lesson": "rook-endgame-basics",
  "lessonTitle": "룩 엔드게임 기본(루세나·필리도르)",
  "category": "endgame",
  "level": "L4",
  "index": 1,
  "puzzle": {
   "fen": "4k3/R7/8/3KP3/8/8/8/1r6 b - - 0 1",
   "goal": "흑이 두고 필리도르 방어법으로 무승부를 지키세요",
   "solution": [
    "b1b6"
   ],
   "hint": "백 킹이 6랭크로 올라오지 못하도록 룩으로 가로줄을 막아 보세요.",
   "explain": "Rb6!가 필리도르 포지션의 핵심 방어수입니다. 백 킹이 6랭크에 못 들어오게 막고, 백이 e6을 밀면 흑 룩이 뒤로 내려가 연속 체크로 비길 수 있습니다."
  },
  "engineFeedback": [
   "정답 뒤에도 학습자 우세가 뚜렷하지 않음 (승률 49%) 최종 포지션 4k3/R7/1r6/3KP3/8/8/8/8 w - - 1 2"
  ]
 },
 {
  "lesson": "rook-endgame-basics",
  "lessonTitle": "룩 엔드게임 기본(루세나·필리도르)",
  "category": "endgame",
  "level": "L4",
  "index": 2,
  "puzzle": {
   "fen": "2k5/P7/1K6/8/8/8/r7/7R w - - 0 1",
   "goal": "백이 두고 체크로 흑 킹을 밀어낸 뒤 폰을 승격해 룩을 따내세요",
   "solution": [
    "h1h8",
    "c8d7",
    "a7a8q"
   ],
   "hint": "8랭크에서 체크를 걸면 흑 킹이 승격 칸에서 멀어지고 백 룩이 승격 칸을 지켜 줍니다.",
   "explain": "Rh8+!로 흑 킹을 d7으로 쫓아낸 뒤 a8=Q로 승격합니다. 흑이 Rxa8로 잡아도 Rxa8로 백이 룩 하나를 완전히 이깁니다."
  },
  "engineFeedback": [
   "1번째 수가 유일하지 않음: a8=Q+도 거의 같음 포지션 2k5/P7/1K6/8/8/8/r7/7R w - - 0 1"
  ]
 },
 {
  "lesson": "making-a-plan",
  "lessonTitle": "계획 세우기(불균형 찾기)",
  "category": "strategy",
  "level": "L4",
  "index": 1,
  "puzzle": {
   "fen": "8/5pp1/p5k1/8/PP6/8/5PP1/6K1 w - - 0 1",
   "goal": "백이 두고 퀸사이드 폰 다수(2 대 1)를 살려 막을 수 없는 통과 폰을 만드세요",
   "solution": [
    "b4b5",
    "a6b5",
    "a4b5"
   ],
   "hint": "상대 킹이 멀리 떨어져 있을 때 폰이 더 많은 쪽에서 먼저 돌파하세요.",
   "explain": "b5! axb5 axb5로 돌파하면 흑 킹(g6)이 b5 통과 폰을 도저히 따라잡을 수 없어 백이 그대로 승격합니다."
  },
  "engineFeedback": [
   "1번째 수가 유일하지 않음: a5도 거의 같음 포지션 8/5pp1/p5k1/8/PP6/8/5PP1/6K1 w - - 0 1"
  ]
 }
]
