# 화면 작업 인수인계 (런 밖 여정 스레드용)

작성: 2026-11-11 · 쓴 곳: 전투 결과·상점·런 화면 스레드 · 읽는 곳: 나머지 유저 여정 화면을 기획·디자인·구현할 새 스레드

전투 결과와 상점을 시안에서 코드까지 옮기면서 배운 것을 모았어요. `CLIENT_HANDOFF.md`(전투 화면·렌더링 디테일)와 겹치는 내용은 다시 적지 않고 가리키기만 해요. 이 문서의 화면 나눔과 순서는 제안이에요. Lucy가 정해요.

## 1. 일 나눔

| 스레드 | 맡는 화면 | 지금 상태 |
|---|---|---|
| 런 안 (기존) | 전투, 전투 결과, 상점, 런 결과, 휴식, 이벤트, 탐험 중 정령 보기, 덱 보기·카드 빼기 | 전투 결과와 상점은 런에 연결됨(레거시 `RewardScene`·`ShopScene` 삭제). 나머지는 시안 `0046` |
| 런 밖 (새 스레드) | 타이틀, 첫 시작(온보딩), 정원 허브, 출전 준비, 갈래 고르기·진화 연출 연결, 일시정지·포기, 설정, 도감·기록, 해금 알림 | 묶음 B 정리안 `0047`이 **페르소나 컨펌, Lucy 확인 대기**. 구현은 정령 관리(`src/presentation/spirits`)만 있음 |

- 지도는 정본(0005)이 있지만 새 격자(0050)로 다시 맞춰야 하고 두 여정이 만나는 곳이라, 어느 쪽이 맡을지 Lucy에게 물어요.
- 두 스레드가 같이 쓰는 것: `src/presentation/run/`(정령 세 줄·골드·배경·카드 말풍선), `card/`, `style/`, `spirits/views/parts.ts`, 토큰, `design/concepts/LEDGER.md`. 공용 코드를 바꾸면 상대 스레드에 알려요.
- 결정 번호는 겹치기 쉬워요. 다음 빈 번호는 `0052`예요. 쓰기 직전에 `docs/design-decisions/`를 다시 보고 번호를 잡아요.

## 2. 새 스레드가 작업 전에 할 것 (Lucy 지시 2026-11-11)

시안이나 코드를 시작하기 전에 컨텍스트를 충분히 확보해요. 세 가지를 먼저 끝내고, 결과를 노트 한 장으로 남긴 뒤 Lucy에게 보여 줘요.

### 2-1. 안에 있는 문서 읽기
순서대로 읽어요.
1. `CLAUDE.md`, `design/concepts/LEDGER.md`, `design/concepts/LUCY_CRITERIA.md` (Lucy가 고르고 버린 것에서 뽑은 기준. 가장 중요해요)
2. `docs/handoff/DECISIONS.md`와 `docs/handoff/decisions/screens.md` 전체, 그리고 `docs/design-decisions/` 중 `0012`(성장·런 결과), `0026`~`0034`(필러·진화 나무·호칭·세계·성격), `0037`(진화 컷신), `0044`~`0047`, `0050`, `0051`
3. `design/concepts/screen-flow.md` (10/29 전체 화면 목록·흐름 리서치. 그 뒤 결정으로 낡은 곳이 있어요: 재료·성격 다시 뽑기 삭제, 보상 구조 변경, 묶음 A·B)
4. `docs/handoff/01_기획서_v0.2.md`, `03_화면별_정보·행동_목록_미검토.md`, `04_Lucy_결정_대기.md`
5. `docs/design/01-vision.md`, `02-pillars.md`, `05-world.md`, `design/BRAND_BRIEF.md`, `design/DESIGN_SYSTEM.md`
6. `design/canon/`(정본: spirit-r4v5, battle-r5, text/TEXT_RULES.md, naming), `design/concepts/BRIEF.md`(브리프 형식과 "# 묶음 B"), `design/concepts/LINKS.md`(시안 링크 전부)
7. 연구 문서: `docs/archive/research/core-design/`(R1~R6: 워크플로·서사·장르 훅과 경쟁작·네이밍·효과문·UI 글), `design/archive/card-research/`(R1~R3), 공유 폴더 `/mnt/project-files/research/`
8. 코드: `docs/architecture/0001-client-architecture.md`, `docs/handoff/CLIENT_HANDOFF.md`, 이 문서 4절

### 2-2. 레퍼런스 게임 연구
런 밖 여정(타이틀 → 첫 실행 → 거점 → 출전 준비 → 런 → 런 종료 → 해금 → 거점)을 레퍼런스 게임이 어떻게 푸는지 화면 단위로 조사해요.
- 덱빌더·로그라이트: Slay the Spire(1·2), Monster Train(1·2), Balatro, Inscryption, Wildfrost, Cobalt Core, Across the Obelisk
- 키우는 대상이 있는 거점형: Hades(1·2), Darkest Dungeon, Cult of the Lamb, Loop Hero, Dave the Diver
- 수집·육성: 포켓몬, Cassette Beasts, Monster Sanctuary, Ooblets
- 화면마다 볼 것: 첫 실행에서 첫 전투까지 걸음 수, 타이틀과 거점을 나누는지, 거점에서 할 일을 어떻게 알리는지, 출전 준비에서 고르는 것과 확인만 하는 것, 일시정지 메뉴 항목과 포기 확인, 설정 구성(접근성 포함), 도감이 무엇을 세고 무엇을 숨기는지, 해금을 언제 어디서 알리는지

### 2-3. 업계 표준·성공 사례
- 스팀 PC 표준: 설정 항목(화면·소리·언어·조작·접근성), 컨트롤러·스팀덱 대응, 저장·이어하기 관행
- 접근성 지침: Game Accessibility Guidelines, Xbox Accessibility Guidelines
- 온보딩 성공 사례와 실패 사례(튜토리얼을 첫 판에 섞는 방식), 첫 10분 이탈을 다룬 GDC 발표·포스트모템
- 메타 진행(해금) 설계 사례: 무엇을 런 밖에 남기는지, 알림 피로를 어떻게 줄이는지

### 2-4. 연구 노트 형식
- `screen-flow.md`와 같은 표기를 써요: 링크로 확인한 것은 **[출처]**, 플레이 경험·통념은 **[미검증]**.
- Lucy는 슬더슬을 하지 않았어요. 관례를 근거로 들 땐 "어떤 상황에서 나오는 어떤 결정인지"를 풀어 써요.
- 레이아웃·색·글꼴·이름은 제안하지 않고, 정보 구조와 흐름, 우리 결정과 부딪히는 곳, Lucy에게 물을 질문만 적어요.
- 웹 조사 에이전트는 Lucy 설정대로 Opus LTS로 돌려요.
- 노트는 `design/concepts/`에 두고, 끝나면 `screen-flow.md`의 낡은 표를 고쳐요.

## 3. 디자인 라운드에서 배운 것

- **브리프보다 장부가 먼저예요.** 시안이 Lucy가 고른 조각을 말없이 빼면 그 라운드는 버려져요. 시안 머리에 "장부와 달라진 점"을 적게 해요.
- **한 아티팩트에 여러 화면, 꽉 찬 상황까지.** 화면 하나씩 정하면 일관성(같은 정보는 같은 자리)이 깨져요. 묶음 A·B처럼 여정 순서로 묶어요.
- **Lucy가 버린 것** (다시 내지 않아요): 화면 제목("승리"), 아래에서 올라오는 넓은 판, 웹서비스 같은 라벨·설명 문장, 의미색 채움(표지로만), 한쪽 두꺼운 테두리, 억지 장식 도형, 기호 타일 배지, 화면 안 제작 메모, 줄 맞춤 보상(E2), 사물과 진열(V2).
- **Lucy가 고른 것**: 정령 세 줄이 뼈대, 늘 보이는 글자는 이름·숫자·버튼 동사, 설명은 호버, 크기는 관심사와 여정 순서, 결과 숫자보다 원인(능력치), a→b 미리보기, 정본 기호 세트와 큰 숫자.
- **페르소나 컨펌은 Lucy 확인이 아니에요.** `design-director-proxy`가 고른 것은 ⏳로 남기고, Lucy가 보면 ✅로 바꿔요. `0047`이 지금 이 상태예요.
- **시안 값은 임시예요.** 구현할 때 `tokens.provisional`에 넣고, Lucy가 고른 뒤에만 정식 토큰으로 올려요. 없는 값은 `TODO_TOKEN`, 없는 기호는 `TODO_ICON`, 없는 이름은 `TODO_NAME`.
- **규칙이 화면보다 먼저 흔들려요.** 전투 결과는 보상 규칙(0049)이 바뀌어 두 번 다시 그렸어요. 화면이 기대는 규칙이 열려 있으면 먼저 Lucy에게 묻고, 규칙 구현은 따로 맡겨요(UI 작업은 `src/core`·`src/data`를 건드리지 않아요).
- **낱말은 따로 확인받아요.** `층`, `카드 빼기`, `떠나기`, `탐험 포기`, `갈래 · 자람 · 결과`는 아직 임시예요.
- 답은 짧게, 선택지는 2~3개에 추천 하나, 근거 한 줄. 캡처를 붙이면 Lucy가 빨리 골라요.

## 4. 구현에서 배운 것

### 4-1. 화면 하나의 뼈대
`src/presentation/result/`, `shop/`이 본보기예요. 화면마다 같은 파일을 둬요.

| 파일 | 일 |
|---|---|
| `viewmodel.ts` | 화면이 그리는 값만 담은 VM. core 타입을 넣지 않아요 |
| `fixtures.ts` | 고정 장면. `?screen=이름&scene=장면`으로 열어요. 시안의 프레임마다 하나 |
| `from*.ts` | 세션 → VM 변환 |
| `layout.ts` | 자리·크기(토큰 조합). 리터럴은 여기서도 못 써요(`design/strict-paths.txt`) |
| `copy.ts` | 화면 글자 |
| `*Scene.ts` | 상태(hover·held·taken)와 입력. 그리기는 `views/` |

- **다시 그리기 방식**: 상태가 바뀌면 `dirty = true`, `update()`에서 전부 지우고 다시 그려요. 입력은 `this.input.setPollAlways()`. 화면이 작아서 충분히 빠르고, 상태별 캡처가 쉬워요.
- **세션**: `src/session/`에 화면마다 하나(`RewardSession`, `ShopSession`). 명령을 받아 `Run`을 바꾸고, 화면은 세션만 알아요. 세션 없이 고정 장면으로도 열려야 해요.
- **런 연결**: 판은 `src/session/game.ts`(`GameSession`: 정원 + 판 + 저장)와 `src/session/run.ts`(`RunSession`: 판의 자리 `phase`와 명령)가 들고, 화면 사이 이동은 `src/presentation/flow.ts`(`GameFlow`)만 해요. 모든 `phase`는 `GameFlow.resume()`이 새 씬으로 열어요(임시 장면은 지웠어요). 자동 점검은 registry의 `gameFlow`(`GAME_FLOW`)로 칸에 들어갈 수 있어요. 저장은 칸에 들어간 직후와 칸을 마친 뒤에만 해요(전투 중간에 끄면 그 전투 처음부터, 0047). 못 읽는 저장은 `GameSession.load`가 복구해요(정원은 직전 저장 → 새 정원, 판은 버림, 파일은 `.broken`으로 치움). 저장 형식을 바꾸면 버전을 올리고 `src/session/migrate.ts` 방식으로 올리기 함수와 옛 저장 고정 파일(`src/session/saves/`)을 더해요.
- **공용 뼈대** `src/presentation/run/`: `drawLane`(정령 줄: 얼굴 링·HP·능력치·카드 칸, 상태는 `LaneState`), `drawGold`, `drawBackdrop`, `cardWithFace`, `drawCardTip`, `fromCore.ts`(`cardVM`, `lane`, `statOf`). 런 밖 화면에서 정령 줄이 필요하면 이것부터 봐요.
- **재사용 먼저**: 카드는 `createHandCard`(`scale` 옵션은 글자·기호를 다시 또렷하게 구워요), 얼굴은 `faceTexture`·`ringTexture`, 유리판·배지는 `spirits/views/parts.ts`, 배치는 `style/flex.ts`. 시안 HTML을 옮기지 않아요(Lucy 2026-11-09).

### 4-2. 자주 걸린 곳
- 토큰을 맨 문자열로 넣으면 생성되지 않아요. `{ "$value": … }` 꼴로 넣고 `pnpm tokens`.
- 카드를 확대하면 흐려져요. `scale` 옵션과 미리 구운 얼굴 텍스처를 써요.
- 씬을 연 직후(preload 중)의 클릭은 먹지 않아요. 자동 확인에서는 잠깐 기다린 뒤 눌러요.
- 이름이 없는 것(바람 재료 등)이 화면에 `TODO_NAME`으로 그대로 찍혔어요. 빈 값은 그리기 전에 걸러요.
- 시간 값은 지어내지 않아요. 그래서 전투 결과는 고르면 바로 지도로 넘어가요. 머무는 시간·전환은 Lucy가 정할 값이에요.
- 카드 id는 `src/data`에서 찾아 써요(추측하면 틀려요).
- 글자·도형·묶음의 Phaser 4 렌더링 디테일은 `CLIENT_HANDOFF.md` 6절에 있어요.

### 4-3. 눈으로 확인하기
- `pnpm dev:web --port 5199` 뒤 Playwright로 `canvas` 요소를 찍어요(페이지 전체를 찍으면 개발 창 틀 때문에 어긋나요). 1280×800으로 잘라 시안 프레임과 겹쳐 봐요.
- 스크립트: `/mnt/project-files/handoff/screen-tools/` (`shot.cjs` 상태별 캡처, `flow.cjs` 클릭 흐름, `legacy.cjs` 레거시 게임 안에서 새 씬 열어 런 값 확인, `dump.cjs` 시안 HTML에서 프레임의 자리·크기 뽑기).
- 공용 컴포넌트를 바꿨으면 전투·정령 관리 화면도 다시 찍어 비교해요.
- PR 전에 `pnpm check`. Lucy에게는 캡처를 `/mnt/project-files/design/<화면>-impl/`에 두고 보여 줘요.

## 5. 런 밖 화면별 출발점

| 화면 | 있는 것 | 먼저 풀 것 |
|---|---|---|
| 정원 허브 | 정본 R4 v5, 코드 `src/presentation/spirits` | 유대 탭·요약 카드·숫자 배지 확인, 정원 저장(`GardenSession.snapshot/restore`) 연결, `탐험 떠나기` 입구 |
| 갈래 고르기·성장 창 | `0047`, `0012`, 진화 컷신 `0037`(게임 화면 연결 전) | 가운데 유리 틀 공용 컴포넌트(`parts.glass`를 올려 두 등급), 열린 질문 1·2·8 |
| 출전 준비 | `03` 목록, 정원 띠 왼쪽 편성 버튼 | 편성 바꾸기와 겹치는지(`0047` 질문 7), MVP는 3종이라 고를 것이 앞열·시작 덱 확인뿐 |
| 첫 시작 | `0047`(셋이 한 화면) | 시작 문장, 등장 연출, 튜토리얼을 첫 판에 섞는 방식(연구 2-3) |
| 타이틀 | 없음. 게임 이름 미정 | 브랜딩 결정이 먼저(`BRAND_BRIEF.md`). 타이틀과 거점을 나눌지 |
| 일시정지·포기 | `0047` | `저장 후 종료` 뒤 이어지는 곳(질문 3), 런 결과 문장 재사용 |
| 설정 | `0047`, 0005의 "턴 종료 확인 끄기" 약속 | 항목 목록(연구 2-3), 음량 등 값 |
| 도감·기록 | `0047` | 무엇을 세는지, 안 간 갈래 카드 칸(질문 4). 정령 도감 빈칸은 기각 |
| 해금 알림 | 없음. 0032(보스를 가라앉히면 정령 줄이 정원에 깃듦) | 언제 어디서 알릴지(런 결과 / 정원 진입) |

## 6. 런 안 스레드에 남은 일 (참고)
- 전투 결과: 고른 뒤 머무는 시간·전환(Lucy), 정예 장비 줄(장비 데이터가 생기면), 경험 링·문턱 표식(정산이 런에 연결되면)
- 상점: 런에 연결됨(빼기 포함, 레거시 `ShopScene` 삭제). 남은 것은 카드 6장(데이터가 바뀌면)
- 런 결과, 휴식, 이벤트, 탐험 중 정령 보기, 덱 보기: `0046` 시안 → 구현
