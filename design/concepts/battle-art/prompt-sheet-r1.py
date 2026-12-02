"""전투용 SD 정령 r1: 안개 고양이 · 그림자 나방 × 성체 · 각성체 × 비율 둘 × 방향 둘 × 시드 둘 = 64장.
  jjal에서: python3 tools/build_battle_sd_r1.py → experiments/spirit/battle-sd-r1-20261130.json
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
       "sitting, lying, motion blur, particles, glow, fog, mist, sparkle, dark background, sketch, thin outline, pixel art, 3d")
RIG = ("standing, straight-on body, arms apart, arms away from body, legs apart, empty hands, "
       "cel shading, flat color, 1.3::thick outline::, grey background, simple background, 2::full body::, wide shot")
RATIO = {
 "h2": "1.3::chibi::, super deformed, 2 heads tall, big head, tiny body, short limbs. A two-heads-tall chibi with a very big head and a tiny body, the whole body fits inside the image with empty space around it",
 "h3": "chibi, 3 heads tall, small body, short legs. A three-heads-tall chibi with a big head and a small body, the whole body fits inside the image with empty space around it",
}
VIEW = {
 "front": "facing viewer, looking at viewer, eye level",
 "side": "three-quarter view, facing right, looking to the side, eye level",
}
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
SEEDS = (7101, 7102)
cases = []
for sid, stage, tags, negx in SPIRITS:
    for rk, ratio in RATIO.items():
        for vk, view in VIEW.items():
            for s in SEEDS:
                cases.append({"case_id": f"{sid}-{stage}-{rk}-{vk}-s{s}",
                              "prompt": f"{STYLE}, {tags}, {RIG}, {view}, {TAIL}, {ratio}",
                              "uc": NEG + negx, "seed": s, "scale": 5, "cfg_rescale": 0, "skip_cfg_above_sigma": None,
                              "width": 1024, "height": 1024})
exp = copy.deepcopy(base); exp["name"] = "battle-sd-r1-20261130"; exp["cases"] = cases
exp["request"]["parameters"]["width"] = "${width}"; exp["request"]["parameters"]["height"] = "${height}"
out = ROOT / "experiments/spirit/battle-sd-r1-20261130.json"; out.parent.mkdir(parents=True, exist_ok=True)
json.dump(exp, open(out, "w"), indent=1, ensure_ascii=False)
print(len(cases)); print(cases[0]["prompt"]); print(cases[-1]["prompt"])
