# 문서 길잡이

무엇을 하려는지에 따라 먼저 읽을 문서예요. 작업 규칙은 루트 `CLAUDE.md`가 먼저예요.

## 하려는 일 → 읽을 문서

| 하려는 일 | 먼저 읽기 | 그다음 |
| --- | --- | --- |
| 지금까지 정해진 것 훑기 | `docs/handoff/DECISIONS.md` (요약 한 장) → `docs/handoff/decisions/` (영역별 자세히) | `docs/design-decisions/README.md` (색인) → 해당 번호 |
| 게임 방향·규칙 이해 | `docs/design/` (비전·필러·세계) | `docs/handoff/01_기획서_v0.2.md` (규칙 상세. 낡은 문장은 결정 기록이 우선) |
| 화면 시안 만들기 | `design/concepts/LEDGER.md` (장부), `LUCY_CRITERIA.md` | `BRIEF.md` (브리프 형식), `LINKS.md` (시안 링크), `design/canon/` (정본) |
| 화면 구현 | `docs/handoff/CLIENT_HANDOFF.md` | `docs/architecture/0001-client-architecture.md`, `design/DESIGN_SYSTEM.md` |
| 전투 규칙·카드 엔진 | `docs/architecture/0003-battle-engine.md` | `docs/handoff/CARD_ENGINE_HANDOFF.md`, `src/data/README.md` |
| 정령·카드 설계 | `design/canon/spirits/` (풀 표·시트·설계 노하우) | `design/canon/BALANCE_BASELINE.md`, `design/canon/naming/` |
| 게임 안 문구 | `design/canon/text/TEXT_RULES.md` | `src/core/text.ts`, `src/core/korean.ts` |
| 데모 공개 · 스팀 · 플레이테스트 | `docs/release/README.md` (지금 단계, Lucy 몫) | `STEAM.md`, `PLAYTEST.md`, `AI_DISCLOSURE.md`, `PITCH.md` |
| 새 기획 · 조사 시작 | `docs/research/README.md` (조사 노트 색인) | 해당 주제의 결정 기록 |
| 카드·정령 그림 | `design/card/art/PIPELINE.md` | `assets/PROVENANCE.md`, `docs/architecture/0002-spirit-puppet.md` |

## 폴더마다 맡는 일

| 폴더 | 맡는 일 | 고치는 법 |
| --- | --- | --- |
| `docs/design-decisions/` | 결정의 정본. 번호 하나에 결정 하나 | 수락된 기록은 고치지 않고, 바꿀 때 새 번호를 써요. 색인은 같은 폴더 `README.md` |
| `docs/handoff/DECISIONS.md` + `decisions/` | 지금 유효한 결정. 요약 한 장 + 영역별 파일 다섯 (이력은 결정 기록) | 결정 기록을 쓸 때 영역별 파일의 해당 줄을 고쳐 쓰고, 요약이 달라질 때만 요약을 고쳐요 (문서 안 "정리하는 법") |
| `docs/design/` | 살아 있는 기획 문서 (짧게, 근거는 결정 기록에) | 결정이 바뀌면 같이 고쳐요 |
| `docs/architecture/` | 코드 구조 결정 | 구조가 바뀌면 고쳐요 |
| `docs/handoff/` | 스레드 인수인계, 기획서, 열린 질문(`OPEN_QUESTIONS.md`) | 인수인계는 일을 넘길 때 써요. 질문은 정해지면 지워요 |
| `design/canon/` | Lucy가 확정한 시안 원본과 정본 표 | 시안 원본은 고치지 않아요 |
| `design/concepts/` | 장부, 브리프, 시안 링크, 연구 노트 | 장부는 Lucy가 고른 조각을 빠짐없이 |
| `docs/release/` | 출시 준비: 단계표, 스팀 순서, 플레이테스트, AI 공개 근거, 피치 뼈대 | 단계나 숫자가 바뀌면 고쳐요 |
| `docs/archive/`, `design/archive/` | 끝난 조사·리뷰·대체된 문서 | 읽지 않아도 작업할 수 있어요. 새 근거 없이 다시 제안하지 않아요 |

- 레포에 넣지 않는 파일(이미지 묶음, 영상, 음원, 시안 캡처)은 프로젝트 공유 폴더에 있고, 그 폴더의 `README.md`가 안내해요.
- `pnpm check:docs`가 결정 번호 겹침과 색인 누락, 현행 문서의 없는 경로를 알려 줘요.

## 명령과 점검

- 큰 모니터에서는 배수만큼 촘촘히 그려요(0136). 화면 코드는 1280×800 좌표만 쓰고, 글자 · 구운 캔버스 · 포인터 자리는 `style/resolution.ts`의 길(`textStyle` · `createCanvas` · `pointerAt`)로. `pnpm check:contrast`: 글자 대비 재기(보고만).
- `pnpm fuzz [시드 수]`: 아무렇게나 놓는 봇으로 모든 조우를 돌며 미리보기가 전투를 안 바꾸는지, 상태가 말이 되는지, 운 없는 턴의 받을 피해가 실제와 같은지 봐요(`tools/fuzz.ts`, 테스트는 12시드). `pnpm fuzz:run [판 수]`: 세션 명령(지도 · 전투 · 보상 · 상점 · 이벤트 · 휴식 · 키우기)을 아무렇게나 보내며 판을 끝까지 돌고, 걸음마다 골드 · HP · 덱 · 장비 약속과 저장 복원을 봐요(`tools/sessionFuzz.ts`). `pnpm fuzz:game [플레이어 수]`: 한 플레이어가 판을 다섯 번 떠나고 돌아오며 깃들기 · 포기 · 메인으로 · 껐다 켜기 · 저장 실패를 섞고, 정원과 판 저장이 맞는지 봐요(`tools/gameFuzz.ts`).
- `pnpm check:design`: 리터럴 값 검사. `design/strict-paths.txt`에 적힌 경로는 위반 시 실패해요.
- `pnpm check`: 타입·의존 규칙·테스트·리터럴·문서·에셋 출처 기록을 한 번에. 출시 준비(단계표 · 스팀 순서 · 플레이테스트)는 `docs/release/`. `pnpm test:e2e`: Electron 스모크(창 크기 · 전체화면 포함, `DEMOGAME_EXE`로 패키지된 앱). `pnpm dist`(`--mac` · `--win`): `release/`에 패키징, `pnpm dist:demo`: 데모 빌드(0101). `pnpm test:run`: 봇이 화면으로 막을 넘긴 한 판을 끝까지 돌고, 같은 버튼을 빠르게 다시 눌러도 같은 판인지 봐요(`tools/screenBot.ts`, 약 10분, CI는 별도 잡 `screen-run`. 깔린 크로미움을 쓰려면 `PW_CHROMIUM`).
