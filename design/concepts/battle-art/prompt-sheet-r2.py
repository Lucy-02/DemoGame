"""전투용 SD 정령 r2: r1(32장)에서 빗나간 것을 고쳐 다시. 정령 2 × 단계 2 × 비율 2 × 방향 2 × 시드 2 = 32장.
  jjal에서: python3 tools/build_battle_sd_r2.py → experiments/spirit/battle-sd-r2-20261130.json
r1에서 본 것 → 고친 것:
  - 고양이가 화면의 40%로 작고 픽셀아트로 쏠림 → wide shot · 여백 문구를 빼고 "화면 높이를 채운다"로, flat color 뺌, UC에 픽셀 계열 강조
  - 시드에 따라 흰 배경 · 스티커 테 · 색 테 → 회색 배경 강조, UC에 흰 배경 · 색 테
  - side가 거의 정면 → from side + 몸과 발이 오른쪽을 향한다는 문장
  - h2가 3~4등신 → 비율을 문장으로 풀어 씀
  - 나방 날개가 잘림 → 가로 캔버스 1216×832 + 날개까지 들어온다는 문장
목적(제안 문서 https://claude.ai/artifact/Ws7xgMweasHiZs4AhQqHHp):
  1) SD판이 원래 성체 · 각성체와 같은 정령으로 보이는가  2) 비율 · 방향 고르기  3) 리그에 넣을 수 있는 자세인가
규칙:
  - 그림체 블록과 정체성 태그는 확정 일러스트의 프롬프트(assets/provenance.jsonl)에서 그대로 가져와요.
  - 뺀 것: 안개 · 가루 · 흐림 같은 몸 밖 이펙트, 연출 포즈(눕기 · 치마 잡기 · 춤). 이펙트는 화면이 그려요(0145 초안 3번).
  - 리그용 자세: 똑바로 서기, 팔을 몸에서 떼기, 다리 벌리기, 날개 펴기, 손에 든 것 없음, 바닥 · 그림자 없음.
  - 색 · 비율 · 방향은 후보예요. Lucy가 고르기 전에는 어느 것도 확정이 아니에요.
"""
import copy, json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
base = json.load(open(ROOT / "runs/enemy-concept-r1-20261112-20261111T205227Z/experiment.json"))
STYLE = "0.8::scottie_(phantom2) ::, 1.4::sushispin::, 1.1::tokkyu::, year 2024, year 2025"
TAIL = "very aesthetic, masterpiece, no text"
NEG = ("nsfw, lowres, artistic error, worst quality, bad quality, jpeg artifacts, very displeasing, multiple views, reference sheet, "
       "text, logo, watermark, signature, scenery, detailed background, cropped, out of frame, bad anatomy, realistic, child, loli, "
       "cast shadow, drop shadow, ground, sticker, white outline, holding, crossed arms, arms behind back, hands on hips, crossed legs, "
       "sitting, lying, motion blur, particles, glow, fog, mist, sparkle, dark background, sketch, thin outline, 2::pixel art::, 8-bit, dithering, 3d, "
       "white background, colored outline, glowing outline, aura, two heads, extra antennae")
RIG = ("standing, arms apart, arms away from body, legs apart, empty hands, "
       "cel shading, 1.3::thick outline::, 1.4::grey background::, simple background, full body")
FILL = "The character fills most of the image height and the whole body including the feet fits inside the image."
RATIO = {
 "h2": "1.4::chibi::, super deformed, big head, mini person. A super deformed chibi only two heads tall: the head is as large as the rest of the body, with a tiny torso and very short arms and legs. " + FILL,
 "h3": "chibi, big head. A chibi three heads tall: a big head on a small body with short legs. " + FILL,
}
VIEW = {
 "front": "facing viewer, looking at viewer, eye level",
 "side": "from side, three-quarter view, facing right, looking to the right, eye level. The character's body and feet are turned toward the right side of the image.",
}
WINGS = " Both wings are spread and fit inside the image with a small margin on every side."
SIZE = {"mist-cat": (832, 1216), "shadow-moth": (1216, 832)}
CAT = "1girl, solo, cat ears, cat tail, pale blue-grey hair, grey-blue eyes, half-closed eyes, water drop mark on forehead, muted colors"
MOTH = ("1girl, solo, moth girl, moth antennae, 1.2::large black and grey moth wings::, spread wings, silver eyespots on wings, black hair, "
        "grey inner hair, tareme, pale skin, mole under eye, hair over one eye, violet eyes, crescent facial mark, forehead mark, silver fur collar")
SPIRITS = [
 ("mist-cat", "adult", CAT + ", long hair, translucent veil over head, oversized sleeves, sleeves past fingers, pale grey clothes, barefoot, sleepy smile",
  ", black clothes, pink hair, shoes, vivid colors"),
 ("mist-cat", "awakened", CAT + ", very long hair, long veil, translucent layered gown, pale blue and silver clothes, long skirt, mischievous smile",
  ", black clothes, pink hair, vivid colors"),
 ("shadow-moth", "adult", MOTH + ", medium hair, elegant black gothic dress, black velvet, black lace, silver trim, pearl necklace, high heels, gentle smile",
  ", blonde hair, purple clothes, purple wings, purple hair, butterfly wings, bat wings, demon wings"),
 ("shadow-moth", "awakened", MOTH + ", very long hair, black and grey layered gown, long skirt, black velvet, black lace, silver trim, pearl necklace, glowing eyes, smile",
  ", blonde hair, purple clothes, purple wings, purple hair, butterfly wings, bat wings, demon wings"),
]
SEEDS = (7201, 7202)
cases = []
for sid, stage, tags, negx in SPIRITS:
    for rk, ratio in RATIO.items():
        for vk, view in VIEW.items():
            for s in SEEDS:
                cases.append({"case_id": f"{sid}-{stage}-{rk}-{vk}-s{s}",
                              "prompt": f"{STYLE}, {tags}, {RIG}, {view.split('. ')[0]}, {TAIL}, {ratio}" + (" " + view.split('. ', 1)[1] if '. ' in view else "") + (WINGS if sid == "shadow-moth" else ""),
                              "uc": NEG + negx, "seed": s, "scale": 5, "cfg_rescale": 0, "skip_cfg_above_sigma": None,
                              "width": SIZE[sid][0], "height": SIZE[sid][1]})
exp = copy.deepcopy(base); exp["name"] = "battle-sd-r2-20261130"; exp["cases"] = cases
exp["request"]["parameters"]["width"] = "${width}"; exp["request"]["parameters"]["height"] = "${height}"
out = ROOT / "experiments/spirit/battle-sd-r2-20261130.json"; out.parent.mkdir(parents=True, exist_ok=True)
json.dump(exp, open(out, "w"), indent=1, ensure_ascii=False)
print(len(cases)); print(cases[0]["prompt"]); print(cases[-1]["prompt"])
