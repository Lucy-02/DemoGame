"""전투 전용 일러스트 r1(선 자세): 안개 고양이 · 그림자 나방 × 성체 · 각성체 × 시드 넷 = 16장.
  jjal에서: python3 tools/build_battle_stand_r1.py → experiments/spirit/battle-stand-r1-20261202.json
Lucy(12/2): SD는 접음("역시 안되겠다") → 전용 일러스트("괜찮네 좋다": 원본 등신 그대로, 선 자세만 새로, 칸 150px 안팎).
규칙:
  - 확정 일러스트의 프롬프트(assets/provenance.jsonl)를 그대로 쓰고 포즈 · 소품 · 몸 밖 이펙트 문구만 바꿔요. 그림체 블록 · UC · 설정 · 캔버스는 원본과 같아요.
  - 자세는 불여우 s8105와 같은 틀: a-pose, standing, facing right, three-quarter view (아군은 왼쪽에 서서 오른쪽의 적을 봐요).
  - 시드 첫 칸은 원본 확정 시드예요(같은 시드가 생김새를 가장 가깝게 잡는지 보려고).
  - 후보예요. Lucy가 고르기 전에는 어느 것도 확정이 아니에요.
"""
import copy, json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
base = json.load(open(ROOT / "runs/enemy-concept-r1-20261112-20261111T205227Z/experiment.json"))
STYLE = "0.8::scottie_(phantom2) ::, 1.4::sushispin::, 1.1::tokkyu::, year 2024, year 2025"
VIEW = "a-pose, standing, arms at sides, empty hands, white background, simple background, full body, facing right, three-quarter view, very aesthetic, masterpiece, no text"
NEG = ("nsfw, lowres, artistic error, worst quality, bad quality, jpeg artifacts, very displeasing, multiple views, reference sheet, text, logo, "
       "watermark, signature, scenery, detailed background, cropped, out of frame, bad anatomy, realistic, child, loli, petite, "
       "chibi, sitting, lying, floating, dynamic pose, holding, cast shadow, particles, motion blur")
CAT = ("1girl, solo, cat ears, cat tail, tail dissolving into mist, pale blue-grey hair, hair ends dissolving into mist, grey-blue eyes, half-closed eyes, "
       "water drop mark on forehead, muted colors, cel shading, thick outline")
CAT_NEG = ", black clothes, pink hair, shoes, rain, umbrella, ice, snow, jellyfish, glossy, liquid, water splash, vivid colors, fog, mist around body, pillow"
MOTH = ("1girl, solo, moth girl, moth antennae, 1.2::large black and grey moth wings::, silver eyespots on wings, faint violet glowing spots on wings, black hair, "
        "grey inner hair, tareme, pale skin, mole under eye, long eyelashes, eyeshadow, hair over one eye, yandere, glowing eyes, violet eyes, shaded face, "
        "crescent facial mark, forehead mark, cel shading, thick outline")
MOTH_NEG = (", multiple girls, large breasts, huge breasts, blonde hair, yellow theme, purple clothes, purple wings, purple hair, green, poison, star (symbol), "
            "starry sky, moon, butterfly wings, bat wings, demon wings, lantern, dark background, scale dust, sparkle, skirt hold, curtsey, dancing")
SPIRITS = [
 ("mist-cat", "adult", CAT + ", young adult, slender, barefoot, translucent veil over head, oversized sleeves, sleeves past fingers, pale grey clothes, sleepy smile", CAT_NEG, (2411, 8201, 8202, 8203)),
 ("mist-cat", "awakened", CAT + ", mature female, tall, adult, very long hair, glowing eyes, mischievous smile, long veil, translucent layered gown, pale blue and silver clothes", CAT_NEG, (2413, 8201, 8202, 8203)),
 ("shadow-moth", "adult", MOTH + ", young adult, adult, slender, small breasts, medium hair, elegant black gothic dress, black velvet, black lace, silver trim, pearl necklace, silver fur collar, gentle smile, empty eyes, wings spread behind her", MOTH_NEG, (8201, 8202, 8203, 8204)),
 ("shadow-moth", "awakened", MOTH + ", mature female, tall, adult, slender, long legs, medium breasts, very long hair, spread wings, black and grey layered gown, black velvet, black lace, silver trim, pearl necklace, silver fur collar, wings spread behind her", MOTH_NEG, (8201, 8202, 8203, 8204)),
]
cases = []
for sid, stage, tags, negx, seeds in SPIRITS:
    for s in seeds:
        cases.append({"case_id": f"{sid}-{stage}-stand-s{s}", "prompt": f"{STYLE}, {tags}, {VIEW}", "uc": NEG + negx, "seed": s,
                      "scale": 5, "cfg_rescale": 0, "skip_cfg_above_sigma": None, "width": 832, "height": 1216})
exp = copy.deepcopy(base); exp["name"] = "battle-stand-r1-20261202"; exp["cases"] = cases
exp["request"]["parameters"]["width"] = "${width}"; exp["request"]["parameters"]["height"] = "${height}"
out = ROOT / "experiments/spirit/battle-stand-r1-20261202.json"; out.parent.mkdir(parents=True, exist_ok=True)
json.dump(exp, open(out, "w"), indent=1, ensure_ascii=False)
print(len(cases)); print(cases[0]["prompt"])
