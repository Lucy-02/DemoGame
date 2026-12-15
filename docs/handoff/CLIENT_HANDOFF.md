# 클라이언트 인수인계

정본 시안을 Phaser 4 화면으로 옮기는 관행과 렌더링 디테일이에요. 다음 세션은 `CLAUDE.md` → 이 문서 → `design/canon/README.md` → `docs/architecture/0001-client-architecture.md` 순서로 읽으면 돼요.

---

## 1. Lucy와 일하는 원칙

### Lucy가 직접 준 지시
- "정본에 충실하게. 비율·배치·정렬을 시각 검증하며 따라가." 감으로 맞추지 않고, 정본 CSS 수치를 옮긴 다음 `pnpm visual`로 겹쳐 봐요.
- "단계별로 바로바로 머지하면서 진행." 한 단계가 끝나면 PR을 올리고, CI가 초록이면 머지해요.
- "미확정 값과 그림은 임시 구역으로 분리하고 플레이스홀더로." → 4절.
- 메타 고민(예: "이게 게임 UI 같냐")은 지금 하지 않아요. 시각 스킨 방향은 Lucy가 꺼낼 때 다뤄요.
- Lucy가 자기 PC에서 에이전트를 직접 돌려요. 원격에서 대신 조작하지 않아요.
- "디자인 시안을 갖다 쓸 때 리팩터링이나 재사용 가능한 기존 컴포넌트가 있다면 활용하고 실 코드에 맞게 갖다써야 한다" (2026-11-09). 시안 HTML을 그대로 옮기지 않아요. 먼저 같은 일을 하는 부품(카드 `HandCard`, 말풍선 `tooltip/`, 얼굴 링, HP 막대, `spirits/views/parts.ts` 등)을 찾아 쓰고, 화면 하나에 묶여 있으면 공용으로 올린 뒤 써요. 예시 목록: `docs/design-decisions/0044-battle-result-screen.md` "구현 원칙".

### 지켜야 하는 것
- **정본 값은 확정 토큰이 아니에요.** "정본을 따른다"와 "그 값을 확정한다"는 다른 일이라, 정본 값은 `provisional` 구역에만 둬요.
- **정본 CSS는 실제로 적용되는 값만 옮겨요.** 정의 안 된 변수, 덮어쓰기, 무효 선언은 브라우저에서 그려지지 않아요(예: `.calc`의 `border-top`은 `--me`가 없어 선이 없음). 판단 기준은 CSS 원문이 아니라 정본 캡처(frame-*.png)예요.
- 개발 서버 기본 화면은 저장에 이어진 게임(메인 화면)이에요. 새 전투 화면 고정 장면은 `?screen=battle`, 정원·저장 없는 시험 판은 `?screen=legacy`.
- 1280×800으로 그리고 창에 맞춰 비율을 지키며 늘여요(0084 4번 · 0090). 브라우저에서는 개발용 창 틀(제목줄·전체 화면·닫기)을 1280×800으로 씌워요.

### 결정이 필요한 것은 묻기
- 새 레이아웃, 새 색, 새 모션 값, 새 그림, 네이밍은 만들지 않고 2~3개 선택지와 근거를 들고 Lucy에게 물어요. 결정 카드 하나에 추천 하나.
- 정해지지 않은 값은 `TODO_TOKEN`. 정본에도 없는 값(예: 정본 스크립트에 "시안 값"이라고 적힌 수치)은 `provisional`에 두고 주석에 출처를 적어요.

---

## 2. 정본 (canon)

- 위치: `design/canon/battle-r5/` (전투 R5 "판단 동선", 1280×800). 원본 아티팩트: https://claude.ai/artifact/Kqa9pCZnjAs6juuboj1wRh
  - `page.html`, `frame-old.css`, `r5.css`, `page-base.css`, `img/`: 시안 소스 그대로. 수정 금지.
  - `frame-rest.png`, `frame-h1.png`, `frame-h2.png`, `frame-h3.png`, `frame-gimmick.png`: 상태별 캡처.
- 상태 프레임과 구현 현황

| 프레임 | 내용 | 구현 |
| --- | --- | --- |
| rest | 쉬는 상태 전체 | ✅ (차이 3.75%, 대부분 플레이스홀더 그림) |
| H1 | 손패 호버: 0161부터 가리킨 카드가 큰 얼굴로 펼쳐져요 (정본 H1의 들기 · 밀림 · 말풍선은 대체됨) | 0161 |
| H2 | 카드 집기·끌어 대기·대상 강조와 결과 미리보기 (0013, 조준선 없음) | ✅ |
| H3 | (정본 프레임 참고) | ❌ |
| gimmick | 기믹·차징 상태 | ❌ |

- 정본 H1 캡처의 drops 카드는 held/aim 상태가 섞여 있어요. 그 부분은 H2 범위라서 H1 비교는 `claw`로 해요.
- 관련 결정: `docs/design-decisions/0006`(팔레트·글꼴), `0007`(전투 R5), `0008~0011`(카드), 장부 `design/concepts/LEDGER.md` §2.

---

## 3. 정본 → 코드 옮기는 방식 (관행)

1. **수치는 정본 CSS에서 그대로.** `src/presentation/<화면>/layout.ts`에 모으고, 주석에 출처 선택자와 원문을 적어요.
   - 예: `/** .mana left 22 top 672 80×80, inset 1.5 테, padding-top 16 · .ml bottom 13 */`
   - 화면 파일 안에 숫자를 직접 쓰지 않아요. `pnpm check:design`이 `design/strict-paths.txt` 경로에서 리터럴을 잡아요.
2. **색·글자 크기·재질·모션은 토큰에서.** `tokens.provisional.palette / text / pattern / motion`. `layout.ts`에는 색을 두지 않아요.
3. **CSS 의미를 그대로 재현.**
   - 글자 상자 = 브라우저 인라인 상자(글꼴 ascent+descent). 줄 높이 = 크기 × line-height. 기준선 맞춤. → `style/text.ts`
   - flex(gap, padding, align, space-between, grow, margin-left:auto) → `style/flex.ts`
   - `inset box-shadow` 테두리, 바깥 `box-shadow`, 그라데이션, 반복 무늬 → `style/draw.ts`, `shadow.ts`, `gradient.ts`
   - `cubic-bezier`, `160ms` → `style/ease.ts`
   - CSS `opacity`(겹친 자식이 한 덩어리로 흐려짐) → 컨테이너 alpha가 아니라 ColorMatrix 필터 alpha (6절)
4. **겹쳐 보고 고치기.** `pnpm visual` → `test-results/visual/side.png`, `overlay.png`, `diff.png`, 필요하면 `--crop x,y,w,h`(3배 확대). 남는 차이는 원인을 설명할 수 있어야 해요(플레이스홀더 그림, 글꼴 래스터 차이 정도).
5. **정본 데이터는 fixture로.** `src/presentation/battle/fixtures/canonRest.ts`는 정본 스크립트의 CARDS·적·정령 데이터를 옮긴 고정 장면이에요. 아직 `src/core`와 연결되어 있지 않아요.

---

## 4. 값과 그림의 자리

### 토큰
- 원본: `design/tokens/tokens.json` (DTCG). `pnpm tokens` → `src/design/tokens.ts`. 생성 파일은 손으로 고치지 않아요.
- **확정 구역** `color · font · size · motion · screen`: Lucy가 고른 값만 넣어요. 지금은 글꼴만 확정이에요(Pretendard 단일, 결정 0068. 정본 HTML은 아직 Orbit이라 `pnpm visual`이 정본 글꼴을 Pretendard로 바꿔 찍어요). 나머지 53개는 `TODO_TOKEN`이에요.
- **임시 구역** `provisional`: 정본에서 옮긴 값.
  - `palette`: 정본 CSS 변수 그대로. 별칭은 `{provisional.palette.x}`로 써요.
  - `text.battle`: 정본 글자 크기.
  - `motion.hover`: `160ms`, `cubic-bezier(.2,.7,.2,1)`. 정본 스크립트에서도 TODO로 표시된 "시안 값"이에요.
- Lucy가 값을 고르면 `provisional`에서 확정 구역으로 옮기고, 코드는 확정 토큰을 보게 바꿔요.

### 그림
- 미확정 그림(아군 실루엣 sil-*, 적 도형 en-*, 일러스트가 없는 카드의 그림 자리)은 `style/placeholder.ts`의 `placeholderArt`(X 상자)로 비워 둬요. 자리와 크기만 맞아요.
- 카드 일러스트(0042): `design/card/art/picks.json`에 카드를 적고 `python3 tools/art/import_card_art.py <원본 PNG + meta.json 폴더>`를 돌리면 `public/assets/cards/<id>.webp`와 provenance 줄이 생겨요. 코드에서는 `card/art.ts`의 `CARD_ART_IDS`에 id를 더하고 `CardVM.illustration`으로 가리켜요. 그림 창 텍스처(`windowTexture`)가 창 모양으로 잘라 덮어 그려요.
- 기능 기호(수치·상태·시스템)는 정본 `<symbol>`을 `tools/canon/extract-icons.ts`로 꺼낸 SVG(`public/assets/ui/icons`)를 써요. 한 색 기호는 흰색으로 저장돼 있고, 틴트로 칠해요(`style/icons.ts`).
- 정령 얼굴은 `public/assets/ui/faces/<face>-face.webp`(TTI 결과물, provenance 기록됨)예요. `src/presentation/faces.ts`의 `FACES`.
- 모든 SVG는 `assets/provenance.jsonl`에 placeholder로 기록돼 있어요(37개). `pnpm check:assets --release`는 출시 전에 이걸 잡아요. 새 TTI 에셋은 반드시 기록해요(`assets/PROVENANCE.md`).

### 언어 (영어 대응)
- 화면 문구: 화면마다 `copy.ts`에서 `localized("이름", 한국어 표, { en: 영어 표 })`로 만들어요(`src/presentation/l10n.ts`). 부르는 쪽은 `COPY.endTurn` 그대로이고, 읽는 순간의 언어로 골라요. 영어 표에 없는 칸은 한국어로 보여요. 그래서 문구를 모듈 맨 위에서 상수로 붙잡지 말고 읽을 때 꺼내요(다른 표의 문구를 빌릴 때는 getter).
- 새 문구를 더하면 영어 칸도 더해요. `l10n.test.ts`가 한글이 든 칸의 영어가 빠졌는지 봐요. 영어 문구는 초안이에요(Lucy 확인 전).
- 효과문: 한국어는 `battle/effects.ts`의 describe, 영어는 `src/core/textEn.ts`(카드 · 지속 · 장비 · 대표 카드 바뀜)예요. 같은 수치 계산을 받아요. 효과를 더하면 두 곳 다 써요(타입이 영어 칸 빠짐을 잡아요).
- 이름(게임 이름 · 용어 · 속성 · 단계 · 특성)은 Lucy가 정해요. 영어 용어는 `src/data/locales/en/terms.json`에 `TODO_NAME`으로 두고, 화면에는 `[burn]`처럼 보여요. 카드 · 장비 이름은 `locales/<lang>/cards.json` · `equipment.json`.
- 개발 판에서 `?locale=en`으로 봐요. 아직 영어로 안 옮긴 것: 적 행동 이름(풀이 문장은 `enemy-actions.ts`의 `textEn`, 용어 풀이는 `glossary/terms.ts`의 `EN`), 정령 · 성격 이름, `copy.ts` 밖에 남은 몇 줄, 언어 고르기 설정.

---

## 5. 코드 지도

```
src/app/main.ts                기본 = 저장에 이어진 게임(GameSession.load), ?screen=battle 등 = 고정 장면, ?screen=legacy = 시험 판, ?hover=<cardKey>
                               브라우저면 개발용 창 틀(index.html #dev-window, body.dev-window)을 켬
src/presentation/game.ts       Phaser.Game (WEBGL, 1280×800, Scale.FIT). 글꼴 로드 후 시작, postBoot에서 BattleScene 추가
src/presentation/faces.ts      IconId, FaceId, FACES, faceKey, preloadFaces (battle↔card 순환을 끊으려고 여기 둠)
src/presentation/battle/
  BattleScene.ts               init({vm?, hover?}) → create()에서 views를 순서대로 그림
  layout.ts                    FRAME BG FLOOR SYS ORDER ALLY ENEMY GROUND INFO TIP INTENT BAND MANA HAND END HOVER
  viewmodel.ts, copy.ts        BattleVM 타입, 화면 문구
  fixtures/canonRest.ts        정본 고정 장면
  ../stage.ts                  막마다 까는 배경 그림 (0103, 0110~0113). 전투와 이벤트 · 휴식(0119)이 함께 써요. public/assets/stages/act<N>/far.webp · ground.webp, 만들기 tools/art/stage-bg.py, 보기 ?screen=battle&stage=1. 장소 그림(상점, 0122)은 한 장: public/assets/stages/shop.webp, 만들기 tools/art/place-bg.py. 그림 파일은 화면의 2배(0149, --scale 2)라서 stageImage()로 화면 너비에 맞춰 놓아요
  views/backdrop.ts            배경: 막의 그림이 있으면 그걸, 없으면 방사 그라데이션 + 바닥
  views/topbar.ts, order.ts    위치·시스템 버튼, 행동 순서 띠
  views/units.ts               아군·적(그림 자리, 그림자, 발밑 정보 묶음 "캡슐 막대 V1": HP 막대 + 기호 칩 줄, 의도 알약). drawAlly/drawEnemy → { bounds, info, marks, bottom, intent? }. 가리키면 drawUnitTip(유닛 풀이)·drawMarkTip(기호 한 줄 풀이)·drawAllyPulse(깎일 구간 깜빡임)·drawIntent(이어진 의도 밝게)
  body/                        아군 정령 몸 그림 층. layer.ts = 약속(preload · draw, 없으면 빈 상자), illustration.ts = 지금 층(일러스트, 0109), index.ts = 쓰는 층 고르기. 그림 방식(Spine 등)이 정해지면 새 층을 만들어 index.ts만 바꿔요. 그림자 · 정보 묶음 · 재생 모션은 units.ts · unitMotion.ts 몫이라 그대로예요
  guide.ts, views/guide.ts     첫 판 안내 (0088): 첫 판의 첫 전투에서 카드 놓기 → 차징 → 턴 종료를 테 하나로 한 번씩 짚어요. flow.ts가 phase.first일 때 guide를 넘겨요
  views/hand.ts                손패: 묶음·카드·얼굴, 호버 상호작용. createHand(scene, hand, onHover?) → { setHover(key|null, instant?) }
src/presentation/card/
  HandCard.ts                  작은 얼굴 (0161). createHandCard → { root(원점=아래 가운데), setLifted(on), setHeld(on), opacity }. 몸(그림 + 띠 · 수치 · 이름)에만 회색 필터, 비용 동전 · 표지는 그 위에
  BigCard.ts                   큰 얼굴. createBigCard(scene, vm, x, y, { scale, values, why, shadow }) → { root, setHeld(on), opacity }. 그림이 아래로 어두워지는 띠(artTexture band.stops) 위에 이름 줄 · 효과문 · 기호 줄
  peek.ts                      cardPeek(큰 얼굴 띄우기 + 머물면 곁쪽지), cardNote(곁쪽지만)
  artTexture.ts, parts.ts      카드 모양으로 구운 그림(키운 배율로 구움) · 두 얼굴이 같이 쓰는 조각(비용 동전, 수치 줄, 바깥 테)
  cardTip.ts                   곁쪽지 내용 → tooltip/ (스킨 NOTE)
  layout.ts                    HAND_CARD(90×126), BIG_CARD(172×248, peek)
  viewmodel.ts                 CardVM(key, illustration?, off?, upgraded?, detail…), CardDetailVM {text, calc?, why?, owner, upgrade?}, RichText
  art.ts                       CARD_ART_IDS, CardArtId, cardArtKey, preloadCardArt (public/assets/cards/<id>.webp)
src/presentation/tooltip/      툴팁 공용(Tooltip.ts 그리기·배치·paragraph, skins.ts GLASS · NOTE(카드 곁쪽지), content.ts 문단)
src/presentation/spirits/      정령 관리 (?screen=spirits, 정본 design/canon/spirit-r4v5, 탭 내용 0021)
  SpiritsScene.ts              정원 세션 상태 → spiritsVM → 통째로 다시 그리기 (입력 중엔 다음 update에서)
  roster.ts                    정령 화면이 읽는 정령들: 정원(유체, 보기만) · 판(키우기) · 고정 장면
  fromGarden.ts                Roster → SpiritsVM (규칙 판단은 core/growth 함수만 씀)
  layout.ts, copy.ts           정본 수치(선택자 주석), 문구
  fixtures.ts                  고정 정원 GARDENS (mixed 기본, fresh)
  views/                       backdrop·topbar·idCard·strip·panel·rail(접힘 레일+요약 카드)·parts(유리·배지·막대·버튼)
src/presentation/run/          런 화면 공용 뼈대 (0046: 왼쪽 열 + 오른쪽 정령 세 줄, 0050 격자). 전투 결과 · 휴식 · 이벤트가 함께 씀. 상점은 부품만 빌려 써요(0163)
  layout.ts                    FRAME GRID BG GOLD CARD_FOCUS LANE RING INFO SOCKET (E1·P1 시안에서 잰 임시 값)
  lanes.ts                     drawLane(scene, LaneVM, i, LaneState): 링·얼굴·이름·HP·능력치·카드 칸. 상태(hot·stat·card·open·deckTo·heal·on)는 화면이 줌
  gold.ts, backdrop.ts         위 띠 골드(a→b, +n), 배경 (막을 주면 그 막의 전투 배경, "shop"을 주면 상점 그림 + scrim 덮개, 0119 · 0122)
  cards.ts                     cardWithFace(큰 얼굴의 주인 얼굴 굽기), drawCardTip · drawCardTipBeside(작은 얼굴 위 · 옆에 큰 얼굴), drawCardNote(큰 얼굴 옆 곁쪽지)
  fromCore.ts                  cardVM(cardId, owner?), deckCardVM(DeckCard), lane(RunSpirit), statOf(카드가 쓰는 능력치), valuesOf(수치, 인쇄값보다 오르면 up = 숫자 색)
  deckPick.ts                  drawDeckPick: 덱 보기 창 틀(얼굴 머리 + 카드 줄)에서 고르기 → 확인 (상점 빼기 · 휴식 강화 · 이벤트 빼기·강화·복제, 0082). drawQuietButton
  panel.ts                     drawStoryPanel: 이벤트 · 휴식 왼쪽 판(이름 줄 · 상황 글 · 선택지), 가운데 높이
  slimLane.ts                  얇은 정령 줄(지도 · 이벤트 · 휴식 · 상점), 미리보기 SlimState(HP a→b · 최대 HP · 밝은 테 · 점선 테 · 능력치 하나), drawSlimParty
  topbar.ts                    판 안 위 띠: 골드 왼쪽 위 + 덱 · 기록 · 설정 오른쪽 위
  choices.ts                   drawChoices: 선택지 판(이름 + 칩: HP는 정령 얼굴 + a→b, 나머지는 기호 + 짧은 명사구)
src/presentation/result/       전투 결과 (?screen=result, 0044·0051·0069). 전투 위에 뜨는 창, 게임 흐름(flow.ts)이 전투 위에 띄움. 고정 장면 RESULTS
src/presentation/home/         타이틀 겸 메인 화면 (0054). 기본 진입점, 정원·판 저장에 연결(fromGame.ts). 고정 장면 ?screen=home&scene=first|full|running
src/presentation/map/          지도 (?screen=map&scene=start|mid|boss, &select=<정령 id>, Lucy 2026-11-17). 한 막 전체 지도 + 오른쪽 위 얇은 정령 줄(run/slimLane.ts), 줄을 누르면 정령 줄로 펼침
src/presentation/shop/         상점 (?screen=shop&scene=normal|poor, &hover=<카드 id>|heal|remove[:카드], 0163 · 0082). 가운데 창 하나: 위 정령 칸(두 칸 폭씩, 집은 카드를 배울 칸은 점선 테 + 능력치 하나) · 큰 얼굴 카드 여섯 칸 · 아래 떠나기 · 빼기 · 치료. 선은 layout.ts의 colX · span 한 벌. 빼기 = 눌린 상점 창 위 덱 고르기 창
src/presentation/rest/         휴식 (?screen=rest&scene=normal|full, &hover=rest|upgrade[:카드], 0046 · 0080). 쉬기 · 카드 강화 중 꼭 하나
src/presentation/event/        이벤트 (?screen=event&scene=<이벤트 id>, &hover=<번호>|pick:<번호>). 이름 줄 + 상황 글 + 선택지, 올리면 대가 미리보기
src/presentation/runEnd/       판 결과 (?screen=runEnd&scene=victory|first|defeat). RunRecord(정원 전·후)에서 VM, 라벨 없이 부품으로
src/session/rest.ts, event.ts  휴식 · 이벤트 세션. 이벤트 결과 적용과 미리보기(판을 복제해 적용)는 세션이 맡음
src/session/shop.ts            상점 세션: buy·heal·remove 명령 → Run, onChange. 진열·값·치료량은 constants.json shop
src/session/garden.ts          정원 세션: 명령 → core/garden → onChange. snapshot/restore
src/session/run.ts             판 세션: 판의 자리(phase) + enter·leave·finishBattle·finishReward. 칸 사이 저장 save/restore
src/session/game.ts            게임 세션: 정원 + 판 + platform 저장. 판 떠나기·경험(grantBattle)·판 닫기(endRun)
src/presentation/flow.ts       게임 흐름: phase를 보고 그 칸을 맡은 화면을 열어요
src/core/garden.ts             정원에 남는 것: 줄 · 성격 · 완주로 연 성격 · 다시 뽑기 (0157)
src/core/growth.ts             판 안 성장 규칙 (0157), 수치는 src/data/growth.json
src/presentation/menu/         판 안 메뉴 · 포기 확인(MenuScene) · 설정 창(SettingsScene), 0090. hooks.ts: 톱니 · Esc로 메뉴 열기(openRunMenu · bindMenuKey), settingsOf(scene), playbackScale. 고정 장면 ?screen=menu|settings
src/presentation/notice/       저장 복구 · 오류 알림 (0178, ?screen=notice&scene=backup|reset|dropped|resetDropped|save|fatal). 흐름(flow.ts)이 켤 때 recovery · 저장 실패(onSaveError)를 NoticeQueue로 하나씩 띄우고, 치명 오류는 app의 watchFatal → showFatal(화면 전체)
src/session/settings.ts        설정 값(볼륨 셋 · 전체화면 · 속도 · 흔들림)과 저장(키 settings). SettingsSession: state · set(patch) · onChange
src/presentation/style/        CSS 재현 도우미 (6절). flex 노드에 onClick(클릭 영역)·wrap(줄바꿈 글자)
src/core, src/data             게임 로직·데이터. UI 작업에서 건드리지 않음. 바꾸면 골든 스냅샷 이유를 PR에
src/platform, electron/        저장·창. 렌더러는 Electron을 직접 import하지 않음(window.platformBridge)
tools/visual/compare.ts        pnpm visual
tools/canon/extract-icons.ts   정본 기호 꺼내기
scripts/                       build-tokens, check-literals, check-assets
```

의존 방향은 `pnpm lint:deps`(dependency-cruiser, 순환 금지 포함)가 강제해요. presentation 안에서 battle과 card가 서로를 import하면 순환으로 걸려요. 공용 타입은 `faces.ts` 같은 상위 파일로 빼요.

---

## 6. 렌더링 디테일 (Phaser 4에서 CSS를 맞추며 배운 것)

### 글자
- 글꼴이 준비된 뒤에 Phaser를 시작해야 폭이 맞아요(`loadFonts()` → `new Phaser.Game`).
- `textStyle()`은 `metrics`에 브라우저와 같은 `fontBoundingBoxAscent/Descent`를 넣어요. 안 넣으면 Phaser가 자체 측정해서 세로 위치가 1~2px 어긋나요.
- 한 줄에 크기가 다른 조각 → `inlineLine(scene, x, top, strut, spans, lineHeight)`. strut = 부모 글자 크기(CSS 기본 16px 포함), 반-leading까지 계산해요.
- Phaser Text 너비는 정수로 올림돼서, 다음 조각의 위치는 canvas `measureText` 폭으로 계산해요. letter-spacing은 마지막 글자 뒤에도 붙어요(CSS와 같음).
- 줄바꿈 `wrapSpans`: 브라우저 기본처럼 공백과 **한글 음절 사이**에서 끊고, 줄 끝 공백은 버려요. 끊은 뒤 같은 모양의 이웃 조각은 다시 합쳐요(자간이 브라우저와 같아지게).
- 점선 밑줄 `Span.dotted`: 1px 점을 2px 간격으로(Chrome dotted와 같은 결), offset은 `text-underline-offset`.

### 도형
- WebGL에서는 선에 안티에일리어싱이 없어서, 얇은 테(1~1.5px)나 둥근 테는 **canvas에 구워서** 텍스처로 써요(적 호버 링, 원형 얼굴 자르기, 그림자).
- `fillRoundedRect`에 반지름 0을 주면 일부만 그려져요. `draw.box`는 r=0이면 `fillRect`를 써요(밴드 1px 선이 사라졌던 원인).
- `fillPoints`는 타입 문제가 있어서 마름모(말풍선 꼬리)는 `fillTriangle` 두 번으로 그려요.
- 그리는 순서 = 겹침 순서. 같은 Graphics에 그린 것은 그 뒤에 올린 이미지 아래로 가요. 카드의 비용 동전·홈은 창 그림 위에 오도록 별도 "top" Graphics에 그려요.
- CSS `transparent`로 그라데이션을 끝내면 검정이 섞여 탁해져요. `transparentOf(color)`(같은 색 alpha 0)를 써요.
- 바깥 그림자 `shadowTexture(scene, w, h, radius, {y, blur, color})`: canvas `shadowBlur` = CSS blur 반경. 돌려준 margin만큼 빼서 놓아요.

### 묶음과 움직임
- `gather(scene, x, y, draw)`: draw 안에서 장면에 바로 올린 객체를 Container로 옮겨요. 기존 그리기 코드를 고치지 않고 통째로 움직이거나 키울 때 써요(카드, 묶음, 툴팁).
- CSS `opacity`는 자식들을 한 장으로 합친 뒤 흐리게 해요. 컨테이너 `alpha`는 자식마다 따로 흐려서 겹친 부분이 탁해져요. → `root.enableFilters().filters.internal.addColorMatrix()`로 행렬 alpha를 써요(`HandCardView.opacity`).
- CSS `filter: grayscale() contrast() brightness()` + `opacity`는 `style/opacity.ts`의 `adjustColor(container, {grayscale, contrast, brightness, opacity})` 하나로 걸어요(행렬은 `colorMatrix`, 덧셈 열은 0~255). 못 내는 카드는 몸 컨테이너에만 걸고, 흐리면 안 되는 것은 그 컨테이너 밖에 그려요.
- 손패에서 카드를 가리킬 때 (0161, `HOVER` · `BIG_CARD.peek`)
  - 가리킨 카드: 그 자리에서 큰 얼굴 1.2배, 아래 끝은 화면 아래에서 6, 가로는 화면 안으로 맞춤. 이름 줄 끝 최종 수치, 못 내는 사유 표지. 머물면 오른쪽(없으면 왼쪽)에 곁쪽지.
  - 집은 카드: 작은 얼굴 그대로 30 떠오르고 그림자 + 바깥 테.
  - 카드 사이를 옮겨 다닐 때 깜빡이지 않게 pointerout은 1ms 늦게 처리해요.
  - 카드에 호버하는 동안 가리킨 유닛의 풀이·가리킴 효과를 숨겨요.
  - 트윈 길이와 곡선은 `tokens.provisional.motion.hover`.
- 말풍선 문단: 본문 13px/1.5(강조 14.5, 용어 점선 밑줄 offset 3), 계산 12px(강조 13, padding-top 5, **선 없음**), 이유 12.5px, 주인 12px.

### 뷰포트
- 화면 좌표는 1280×800이고 `Scale.FIT`으로 부모(#game)에 맞춰 늘여요. 가운데 정렬은 Phaser autoCenter를 쓰지 않고 `index.html`의 flex가 맡아요(둘 다 쓰면 두 번 밀려요).
- Electron 창은 1280×800(useContentSize)으로 열리고 16:10으로만 늘어나요(최소 960×600: 12px 글자가 9px).
- **그리는 배수 (0136, `style/resolution.ts`)**: 큰 모니터에서는 캔버스를 배수(1 · 2 · 3)만큼 키우고 카메라가 그만큼 키워 그려요. 화면 코드는 1280×800 좌표만 써요. 지킬 것 넷:
  - 글자는 `textStyle()`로 만들어요(배수만큼 촘촘한 캔버스). 직접 스타일을 쓰면 `resolution: RES()`를 넣어요.
  - 구워 두는 캔버스는 `scene.textures.createCanvas` 대신 `createCanvas(scene, key, w, h)`(또는 `canvasTexture`)로. 그리는 좌표와 놓는 크기는 w×h 그대로예요. 안에서 중간 캔버스를 쓰면 그것도 `RES()`배로 만들어요.
  - 포인터 자리는 `p.x` 대신 `pointerAt(p).x`. 카메라는 `cameras.add(x, y, w, h)`에 화면 좌표를 그대로 넘겨요(안에서 배수를 곱해요).
  - `?res=2`로 2배를 고정해 보고, `?res=1`과 배치가 같은지 봐요.

---

## 7. 실행·검증

```
pnpm install
pnpm dev:web                    # http://localhost:5173 (개발용 창 틀 포함). ?hover=claw 처럼 호버 상태로 시작 가능 (유닛: ?hover=unit:enemy:2, 기호: ?hover=unit:ally:2:3)
pnpm dev                        # Electron
pnpm check                      # 타입 + 의존 규칙 + 단위 테스트 + 리터럴 (CI와 같음)
pnpm test:e2e                   # Electron 스모크 (리눅스 무화면 환경은 xvfb-run -a)
pnpm tokens                     # tokens.json → tokens.ts
pnpm visual [--crop x,y,w,h]    # 쉬는 상태 정본 비교
pnpm visual --hover <cardKey>   # H1 비교 (다른 .fig는 숨기고 카드에 mouseenter)
pnpm visual --screen spirits [--frame s-f1..s-f5] [--select <정령>] [--tab overview|growth|bond] [--closed]   # 정령 관리
```

- 처음 한 번 `pnpm exec playwright install chromium`. 이미 깔린 크로미움은 `CHROMIUM_PATH=<경로>`.
- 결과 기준치: rest 3.75%, `--hover claw` 3.85% (0043 이후 못 내는 카드 두 장이 정본과 달라 약 1.8%p 더 나와요). 이보다 크게 늘면 무언가 어긋난 거예요.
- CI(`.github/workflows`): Node 22, `pnpm install --frozen-lockfile` → typecheck → lint:deps → test → check:design → xvfb e2e.

### luddal-win(Windows) 주의
- 사용자 경로에 한글(`C:\Users\지석`)이 있어서 전역 pnpm 10이 pnpm 12로 넘겨주는 과정이 깨져요. `npm i -g pnpm@12.16.1`로 맞추거나, `%LOCALAPPDATA%\pnpm\.tools\pnpm\12.16.1\node_modules\@pnpm\exe.win32-x64\pnpm.exe`를 직접 실행해요.
- Electron postinstall이 돌지 않았을 수 있어요. `pnpm dev`가 Electron 바이너리를 못 찾으면 `pnpm rebuild electron`.
- pnpm이 "phaser" 에이전트 스킬 승인을 물었는데 승인하지 않았어요.
- `C:\tmp\DemoGame\.claude\settings.json`에 JSON이 깨진 권한 블록(여분의 `{`)이 들어가 있어요. 이 파일은 커밋되는 파일이에요. 권한은 `.claude/settings.local.json`으로 옮기고 settings.json은 `git checkout`으로 되돌려요.
- `src/core/__snapshots__/*.snap`이 CRLF 때문에 수정됨으로 보이면 내용 변경이 아니니 커밋하지 마세요(`git config core.autocrlf false`).

---

## 8. Git·PR 관행

- 기능마다 브랜치 → PR → CI 초록 → 머지(merge commit). force-push, amend, rebase로 히스토리를 고치지 않아요.
- PR 본문: 바뀐 점 / 확인(실행한 검사와 visual 차이 %) 형식. 규칙을 바꿔 골든 스냅샷이 바뀌면 이유를 적어요.
- 커밋 메시지는 한국어로, 무엇을 왜 했는지 한 줄 + 필요하면 본문.
- Lucy에게 보여 줄 스크린샷은 정본과 나란히(side) 붙여요.

---

런 밖 여정 화면(타이틀·정원 허브·출전 준비·설정·도감 등)을 맡는 스레드는 `SCREEN_HANDOFF.md`를 먼저 읽어요.

## 9. 다음 할 일 (순서는 Lucy에게 확인)

전투
1. **session 층**: `src/session`에서 `src/core` 전투 상태 → `BattleVM` 변환, 카드 사용·턴 종료 명령. fixture 대신 실제 상태로 그리기. 의존 방향은 아키텍처 문서를 따라요.
2. **모션 디테일**: 공통 값은 `style/motion.ts`(FAST · MOVE · 창 뜸 · 차례로 나타남), 화면 전환은 `veil.ts`, 전투 재생 반응은 `battle/views/unitMotion.ts`예요 (0077 · 0086, 모두 `provisional.motion` 임시 값). 남은 빈 곳은 0086 "남은 빈 곳"에 순서대로 있어요. `?slow=4`로 느리게 봐요.
3. 기믹·차징(`frame-gimmick.png`), H3.
5. **순서표(0074)**: 토큰은 `battle/views/order.ts` 한 규칙(얼굴 → 테 → 배지)으로 그리고, Lucy가 고른 값은 `provisional.order` 토큰에 있어요. 상태 모음은 `?screen=battle&scene=order-plan|order-play`. 턴 재생은 `battle/playback.ts`가 턴 종료 이벤트를 턴 종료 직전 VM에 입혀 행동마다 한 장면을 만들고, 장면마다 다시 그려요(행동 하나 450ms, `provisional.motion.playback.step`). 남은 것: 재생 연출(타격·쓰러짐·상태 변화·늦춰진 행동의 자리 옮김), 말풍선의 아군 결과 값·썸네일·꼬리, 적 효과문을 문구 규칙 문장 틀로.

정령 관리·정원
- 정원 저장: `GardenSession.snapshot/restore`를 platform 저장에 연결, 새 판(`Run`)에 `garden`을 넘기기
- 자람 조건은 이긴 전투의 이벤트에서 세요(`session/deeds.ts`: 카드로 준 피해 · 방어도와 벽으로 막은 피해 · 카드로 건 빙결). 판 결과 화면에서 키우기는 아직이에요
- 성장 길 카드를 카드 몸체(`card/HandCard`)로, 이야기 문안(S3 뒤)
- 정렬·필터·편성 바꾸기는 모양만 있어요 (출전 준비 화면과 함께)

예전 임시 UI(placeholder 폴더)는 모든 칸을 새 화면이 맡게 되어 지웠어요(2026-12). `?screen=legacy` 시험 판은 새 화면으로 돌아요.
