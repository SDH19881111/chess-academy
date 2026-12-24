# 체스 아카데미

두면서 배우는 체스 웹앱 (정적 사이트, 빌드 없음). Claude(앱·코치) × Gemini(레슨·퍼즐·코드 검토) 협업.

- **AI 대전**: Stockfish 19 lite(WASM) 8단계 수준. 코치가 수마다 평가(최고/좋음/아쉬움/실수/큰 실수)와 이유, 더 좋은 수, "▶ 왜 위험한지 보기" 재생, 위협 알림, 위험한 칸 표시, 2단계 힌트, 큰 실수 무르기, 대국 후 복기.
- **기물 안내**: 기물 6종의 이름·점수·이동 방식과 직접 움직여 보는 연습판(승격·앙파상·캐슬링 포함). 내용은 `js/pieces.js`.
- **배우기**: 입문~고급 25개 레슨, 퍼즐 75개(전부 Stockfish 깊이 16 검증), 별점.

## 실행
`python -m http.server 8797 --directory .` 후 http://127.0.0.1:8797 (file:// 로는 웹워커가 안 돎)

## 콘텐츠 작업 흐름
1. `gemini/prompt-L*.md`로 Gemini(agy)가 레슨 작성 → `gemini/L*.json`
2. `node tools/verify-puzzles.mjs gemini/L1.json 보고서.json gemini/good-L1.json` — 엔진 검증, 통과분만 good
3. 실패분은 엔진 피드백과 함께 Gemini에게 다시 (`prompt-fix*.md`)
4. `python tools/merge-lessons.py` → `content/lessons.json`
- 코치 설명 회귀 검사: `node tools/test-coach.mjs` (`npm i` 필요)

라이선스: Stockfish.js GPLv3, chess.js BSD-2, 기물 그림 cburnett CC BY-SA 3.0.
