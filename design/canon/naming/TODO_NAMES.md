# 이름 할 일 시트

`TODO_NAME`으로 남아 있는 자리와 후보예요. 규칙은 `CARD_NAMING.md`(카드)이고, 정령·적·해방 이름은 같은 말씨(쉬운 고유어 → 올라갈수록 고유명사, 억지 조어 금지 · 0040)를 빌려요.
- **Lucy 규칙**: 정령은 스피릿이에요. 적·보스·성체 갈래 이름은 **자명한 명사형 추상개념**(현상·상태·기운: 들불, 그을음, 시듦, 서리)으로 지어요. **동물·괴물·사람 이름 금지**(쥐·이리·도깨비·마녀 같은 것). 정령 줄 이름(불여우 등)은 Lucy의 풀 그대로예요. **전부 후보이고 Lucy가 골라요.** 고르면 `src/data/*.json`과 시트를 같이 바꿔요(적 이름은 골든 스냅샷의 보스 로그에 들어가니 PR에 이유를 적어요).

## 0. 보스 (0032: 막 보스 = 그 지역의 큰 정령, 가라앉히면 정령 줄이 깃듦)
1막 보스 `grimbark`는 "시든 정원을 지키던 고목 정령"이고 기술이 가지 내리치기·뿌리 휘감기·뿌리 꿰뚫기·수액 흡수예요. 이름은 **상태·현상**으로:
| | 1안 | 2안 | 3안 | 메모 |
| --- | --- | --- | --- | --- |
| 1막 보스 (숲의 큰 정령) | **시듦** | 고사(枯死) | 묵은 그늘 | 데이터 그대로(고목). 가라앉히면 숲 정령 줄 하나가 깃듦 — 어느 줄인지는 Lucy(풀의 숲 줄: 숲 사슴 / 호박 다람쥐 / 부엉이 / 꿀벌 / 카멜레온 / 서낭 신목) |
| 최종 보스 (근원) | **근원** | 태초 | 고요 | 데이터 없음 |
추천 1안. "시듦"을 가라앉히면 정원이 "시들지 않는 정원"이 되는 그림.

## 1. 해방 이름 (3) — 희귀 카드와 같은 격(우아·장엄), 정령 어휘 허용
| 정령 | 효과 | 1안 | 2안 | 3안 | 영어 |
| --- | --- | --- | --- | --- | --- |
| 불여우 | 피해 +50%, 화상 2배 | 여우불 | 꼬리 불꽃 | 요화(妖火) | Foxfire / Tail Blaze |
| 유리 도롱뇽 | 단일 공격을 도맡고 방어도 유지 | 유리 성벽 | 불변의 비늘 | 달군 유리 | Glass Wall / Unbreaking Scale |
| 안개 고양이 | 냉기 2배 | 흰 안개 | 서리 안개 | 안개 속 눈 | White Mist / Frost Haze |
| 산양 | 휘청 2배 (0181) | 지진 뿔 | 용암 돌진 | 땅울림 | Quake Horn / Groundswell |
| 별 정령 | 아군이 새기는 별 2배 (0181) | 별비 | 은하 | 별자리 | Starfall / Constellation |
| 진주조개 | 품기 장 수 2배 (0181) | 깊은 품 | 물때 | 진주 바다 | Deep Embrace / Tidecall |
| 카멜레온 | 턴 끝까지 숨음 (0181) | 무지갯빛 | 보호색 | 빛 숨김 | Prism Veil / Camouflage |
- 넷은 0181(작업 가정)로 효과를 넣으며 후보를 더했어요. 추천은 1안이에요.
- 메모: 해방 이름과 성체 희귀 카드 이름(불사의 숨결·유리 성채·만년설)은 같은 세계관 어휘에서 나오면 좋아요. 세계관(S3) 시안을 고른 뒤 같이 확정하는 걸 추천해요.

## 2. 적 이름 (14, 1막) — 정함 (0076 7번, 디렉터 판단 · Lucy 위임 2026-11-16)
일반 적 · 정예는 아키타입 이름, 보스만 현상 명사예요 (Lucy 2026-11-12, 0062). Lucy가 번호로 뒤집을 수 있어요.

| id | 속성·등급 | 이름 | 전 이름 (음차) |
| --- | --- | --- | --- |
| moss_slime | 숲 일반 | 이끼 슬라임 | 모스 슬라임 |
| bramble_rat | 숲 일반 | 가시쥐 | 브램블 랫 |
| wisp | 불 일반 | 깜부기 | 위스프 |
| rubble_shell | 무속성 일반 | 돌집게 | 러블 셸 |
| tempest_crow | 바람 일반 | 바람새 | 템페스트 크로우 |
| whirl | 바람 일반 | 돌개바람 | 회오리 |
| rust_golem | 불 일반 | 녹슨 골렘 | 러스트 골렘 |
| bog_witch | 숲 정예 | 늪 두꺼비 | 보그 위치 |
| frostfang | 바람 정예 | 칼바람 늑대 | 프로스트팡 |
| frost_pup | 바람 미니언 | 칼바람 늑대 새끼 | 프로스트팡 새끼 |
| cinder_imp | 불 정예 | 그을음 도깨비 | 신더 임프 |
| grimbark | 숲 보스 | 시듦 | 그림바크 |
| wildfire | 불 보스 | 들불 | 들불 |
| gale | 바람 보스 | 높새 | 큰바람 |
- "들불"은 보스 이름이라 불여우 갈래 이름 후보에서 빼요.
- 거친 특성 이름(타오르는 · 단단한 · 재빠른 · 묵직한)은 아직 임시예요.
- 기술 이름(도깨비불 등)은 그대로예요.

### 2막 적 이름 (13) — 임시 (0083, Lucy 확인 전)
설계안의 임시 이름을 그대로 넣었어요. 기술 이름도 임시예요.

| id | 속성·등급 | 임시 이름 |
| --- | --- | --- |
| rock_pile | 땅 일반 | 돌무더기 |
| mole | 땅 일반 | 두더지 |
| spark_bug | 전기 일반 | 찌릿벌레 |
| lightning_rod | 전기 일반 | 피뢰침 |
| firefly_swarm | 빛 일반 | 반딧불 떼 |
| mirror_shard | 빛 일반 | 거울 조각 |
| wandering_armor | 무속성 일반 | 떠돌이 갑옷 |
| quake_turtle | 땅 정예 | 지진 거북 |
| thunder_bird | 전기 정예 | 번개 새 |
| lantern_keeper | 빛 정예 | 등불지기 |
| landslide | 땅 보스 | 산사태 |
| thunderstorm | 전기 보스 | 뇌우 |
| high_noon | 빛 보스 | 한낮 |

### 3 ~ 5막 적 이름 (39) — 임시 (0085, Lucy 확인 전)
보스는 현상 명사(한파 · 밀물 · 월식 · 태풍 · 백야 · 그믐), 나머지는 아키타입 이름으로 임시로 지었어요. 기술 이름도 임시예요.

| 막 | id | 속성·등급 | 임시 이름 |
| --- | --- | --- | --- |
| 3 | snowball | 얼음 일반 | 눈덩이 |
| 3 | dusk | 그림자 일반 | 어스름 |
| 3 | droplet | 물 일반 | 물방울 |
| 3 | ice_rock | 얼음 일반 | 얼음 바위 |
| 3 | rapids | 물 일반 | 급류 |
| 3 | hollow_armor | 무속성 일반 | 빈 갑주 |
| 3 | shade | 그림자 일반 | 그림자 |
| 3 | small_shade | 그림자 미니언 | 작은 그림자 |
| 3 | ice_warden | 얼음 정예 | 빙벽지기 |
| 3 | tidal_serpent | 물 정예 | 해일뱀 |
| 3 | twin_shade | 그림자 정예 | 쌍둥이 그림자 |
| 3 | cold_snap | 얼음 보스 | 한파 |
| 3 | flood_tide | 물 보스 | 밀물 |
| 3 | eclipse | 그림자 보스 | 월식 |
| 4 | sand_gust | 바람 일반 | 모래바람 |
| 4 | pinwheel | 바람 일반 | 바람개비 |
| 4 | halo | 빛 일반 | 빛무리 |
| 4 | glass_mole | 빛 일반 | 유리 두더지 |
| 4 | gloam | 그림자 일반 | 땅거미 |
| 4 | shade_claw | 그림자 일반 | 그늘 발톱 |
| 4 | old_statue | 무속성 일반 | 낡은 석상 |
| 4 | storm_hawk | 바람 정예 | 폭풍 매 |
| 4 | mirror_knight | 빛 정예 | 거울 기사 |
| 4 | gloom_twin_a | 그림자 정예 | 쌍둥이 그늘 |
| 4 | gloom_twin_b | 그림자 정예 | 쌍둥이 그늘 |
| 4 | typhoon | 바람 보스 | 태풍 |
| 4 | white_night | 빛 보스 | 백야 |
| 4 | dark_moon | 그림자 보스 | 그믐 |
| 5 | ember_shard | 불 일반 | 불 조각 |
| 5 | tide_shard | 물 일반 | 물 조각 |
| 5 | stone_shard | 땅 일반 | 땅 조각 |
| 5 | spark_shard | 전기 일반 | 전기 조각 |
| 5 | gate_keeper | 무속성 정예 | 문지기 |
| 5 | echo | 무속성 정예 | 메아리 |
| 5 | origin | 무속성 보스 | 근원 |

- "쌍둥이 그늘"은 둘이 번갈아 숨어서 id가 둘이에요.
- 지역 모티프(2 ~ 5막)는 `docs/design/05-world.md` 표에 `TODO`로 남아 있어요.

## 3. 성체 갈래 이름 (MVP 6)
0027로 줄마다 성체가 둘이에요. 갈래 이름도 **명사형 추상개념** 하나로 짓고, 화면에는 "화염 · 불여우 성체"처럼 줄 이름 옆에 붙여요. 해방 이름과 한 묶음으로.
| 정령 | 갈래 A (뜻) | A 1안 / 2안 | 갈래 B (뜻) | B 1안 / 2안 |
| --- | --- | --- | --- | --- |
| 불여우 | 폭딜(불 공격 카드를 많이 배움) | 화염 (들불은 보스 이름이라 뺌, 0076) | 연타·콤보(바람·무속성을 많이 배움) | 불장난 / 불꽃놀이 |
| 유리 도롱뇽 | 받아내기(수호 카드) | 유리벽 / 담금질 | 되돌리기(공격 카드, 가시·방어도 피해) | 파편 / 균열 |
| 안개 고양이 | 얼리기(교란 카드) | 서리 / 살얼음 | 지키기(보조 카드) | 이슬 / 물안개 |
- 카드 "유리 파편"·"담금질 유리"와 어휘가 겹치는 건 같은 줄 전용이라 허용(0018 §2).

## 4. 희귀 카드 고유명 (3)
세계관에 지명·전설이 없기로 해서(0031) 지금 가안 **불사의 숨결 / 유리 성채 / 만년설**을 그대로 확정하는 걸 추천해요. 해방 이름과 격만 맞추면 돼요.

## 5. 정령 어원·모티프 칸 (`spirits.json` `etym`, `motif`)
Lucy의 아트·모티프 메모 자리예요. 비워 둬요.

## 6. 영어 용어 (`src/data/locales/en/terms.json`, 55 + 게임 이름)
영어 효과문(`textEn.ts`)이 이 낱말을 써요. 아직 `TODO_NAME`이라 영어 화면에는 `[burn]`처럼 보여요. 장르에서 흔한 일반 낱말을 1안으로 두고, 세계관 말씨를 2안으로 두었어요. **추천은 1안**(처음 하는 사람이 바로 알아요). 게임 이름(`gameTitle`)은 브랜딩이라 여기 넣지 않았어요.

| id | 뜻 (한국어 화면 낱말이 있으면 그것) | 1안 | 2안 |
| --- | --- | --- | --- |
| burn | 화상 | Burn | Scorch |
| chill | 냉기 | Chill | Frost |
| freeze | 빙결 | Freeze | Frostbind |
| vuln | 취약 | Vulnerable | Exposed |
| weak | 약화 | Weak | Sapped |
| thorns | 반격 | Thorns | Retort |
| taunt | 도발 | Taunt | Draw Fire |
| empower | 기세 | Momentum | Vigor |
| block | 방어도 | Block | Guard Points |
| wall | 벽 | Wall | Bulwark |
| exhaust | 소멸 | Exhaust | Vanish |
| persist | 지속 | Lasting | Persist |
| hold | 품기 | Hold | Cradle |
| fall | 낙하 | Starfall | Fall |
| charge | 차징 | Charge | Wind-up |
| break | 브레이크 | Break | Interrupt |
| opening | 허점 | Opening | Gap |
| gap | 틈 | Breach | Lull |
| weakness | 약점 | Weakness | Weak Spot |
| front | 앞열 | Front | Vanguard |
| release | 해방 | Unleash | Release |
| downed | 쓰러짐 | Downed | Fainted |
| star | 별 | Star | Starmark |
| stagger | 휘청 | Stagger | Reel |
| ready | 받아치기 | Counter | Riposte |
| combo | 연계 | Combo | Chain |
| mana | 마력 | Mana | Energy |
| power | 파워 | Power | Might |
| guard | 가드 | Guard | Ward |
| focus | 포커스 | Focus | Spirit |
| garden | 정원 | Garden | Grove |
| spirit | 정령 | Spirit | Sprite |
| personality | 성격 | Temperament | Nature |
| resonance | 공명 | Resonance | Attunement |
| branch | 갈래 | Path | Branch |
| exp | 경험 | EXP | Growth |
| codex | 도감 | Bestiary | Codex |
| glossary | 용어 모음 | Glossary | Terms |
| discharge | 방전 | Discharge | Static Field |
| expedition | 탐험 | Expedition | Journey |
| element.fire / water / forest / wind | 불 · 물 · 숲 · 바람 | Fire · Water · Forest · Wind | Flame · Tide · Wood · Gale |
| element.light / earth / electric / ice | 빛 · 땅 · 전기 · 얼음 | Light · Earth · Lightning · Ice | Radiance · Stone · Spark · Frost |
| element.shadow / none | 그림자 · 무속성 | Shadow · Neutral | Shade · Plain |
| stage.baby / adult / awakened | 유체 · 성체 · 각성체 | Young · Grown · Awakened | Sprout · Mature · Ascended |
| trait.reflect / haste | 거친 특성 둘 | Reflecting · Hasty | Mirrored · Swift |

- `mana`는 한국어 화면이 칸(슬롯)으로 보여요. 영어도 기호만 쓰면 낱말이 거의 안 나와요.
- 2안 `focus = Spirit`는 정령(spirit)과 겹쳐서 1안을 추천해요.
- 고르면 `terms.json`을 바꾸고 `pnpm test`(영어 효과문 스냅샷)를 다시 찍어요.

## 7. 새 이벤트 제목 (5, 0182) — 1안으로 정함 (Lucy 2026-12-15)
데이터의 1안 그대로예요. 상황 글(해요체 한 문장)과 선택지 이름도 1안 그대로예요. 제목은 장소 · 현상 명사구, 화자 없음(0031).

| id | 메커닉 | 1안 (지금 데이터) | 2안 | 3안 |
| --- | --- | --- | --- | --- |
| ev_resonance | 장비 공명 +1 / 골드 | 울리는 바위 | 공명석 | 쇳소리 나는 샘 |
| ev_clearing | 경험 (앞열 / 모두) | 고요한 빈터 | 별빛 웅덩이 | 따뜻한 바위 |
| ev_footprints | 갈래 카드 2장 중 1장 / 골드 | 두 갈래 발자국 | 엇갈린 자국 | 갈라진 뿌리 |
| ev_signpost | 다음 층 칸 → 휴식 / 정예 | 무너진 이정표 | 갈림목 돌무더기 | 바람에 쓸린 길 |
| ev_still_pool | 보스전 첫 턴 방어도 / 회복 | 기운이 고인 웅덩이 | 잠든 바람 굴 | 미지근한 재 |
