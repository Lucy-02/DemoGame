"""전투용 SD 정령 r3: 정령 여섯을 더, 일관성 시험. 정령 8 × 단계 2 × 시드 2 = 32장(A 묶음).
  jjal에서: python3 tools/build_battle_sd_r3.py → experiments/spirit/battle-sd-r3-20261202.json
Lucy(12/2): "여러 정령 임의로 몇 개 더 테스트", "크기 등 일관성이 떨어지는 것 같다".
r2에서 흔들린 것 → r3에서 고정한 것:
  - 정령마다 원본 그림체 블록이 셋으로 달랐음 → SD는 그림체 블록 하나(STYLE)로 통일
  - 비율 · 방향을 둘씩 돌림 → 비율 문장 하나, 정면 하나, 캔버스 하나(832×1216)
  - 정령마다 포즈 · 소품 · 이펙트가 다름 → 같은 자세 문장, 손에 든 것 없음, 몸 밖 이펙트 없음
B 묶음(같은 케이스를 공통 바탕 그림에서 img2img)은 러너 쪽에서 A의 케이스에 바탕 그림만 더해 만들어요.
색 · 비율 · 방향은 후보예요. Lucy가 고르기 전에는 어느 것도 확정이 아니에요.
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
       "white background, colored outline, glowing outline, aura, two heads, dynamic pose, dutch angle, from above, from below, from side")
POSE = ("standing, arms apart, arms away from body, legs apart, empty hands, cel shading, 1.3::thick outline::, 1.4::grey background::, "
        "simple background, full body, straight-on, facing viewer, looking at viewer, eye level")
RATIO = ("1.4::chibi::, super deformed, big head, mini person. A super deformed chibi two and a half heads tall: a very big head on a tiny body "
         "with very short arms and legs, standing upright in the exact center of the image, seen straight from the front. "
         "The top of the head is near the top edge and the feet are near the bottom edge, and the whole body including the feet fits inside the image.")
G = "1girl, solo, "
SPIRITS = [
 ("mist-cat", "adult", G + "cat ears, cat tail, pale blue-grey hair, grey-blue eyes, half-closed eyes, water drop mark on forehead, muted colors, long hair, translucent veil over head, oversized sleeves, sleeves past fingers, pale grey clothes, barefoot, sleepy smile", "black clothes, pink hair, shoes, vivid colors"),
 ("mist-cat", "awakened", G + "cat ears, cat tail, pale blue-grey hair, grey-blue eyes, half-closed eyes, water drop mark on forehead, muted colors, very long hair, long veil, translucent layered gown, pale blue and silver clothes, long skirt, mischievous smile", "black clothes, pink hair, vivid colors"),
 ("shadow-moth", "adult", G + "moth girl, moth antennae, 1.2::black and grey moth wings::, spread wings, silver eyespots on wings, black hair, grey inner hair, tareme, pale skin, mole under eye, hair over one eye, violet eyes, crescent facial mark, forehead mark, silver fur collar, medium hair, elegant black gothic dress, black lace, silver trim, pearl necklace, high heels, gentle smile", "blonde hair, purple clothes, purple wings, purple hair, butterfly wings, bat wings"),
 ("shadow-moth", "awakened", G + "moth girl, moth antennae, 1.2::black and grey moth wings::, spread wings, silver eyespots on wings, black hair, grey inner hair, tareme, pale skin, mole under eye, hair over one eye, violet eyes, crescent facial mark, forehead mark, silver fur collar, very long hair, black and grey layered gown, long skirt, black lace, silver trim, pearl necklace, smile", "blonde hair, purple clothes, purple wings, purple hair, butterfly wings, bat wings"),
 ("glass-salamander", "adult", G + "glass head fins, 1.3::long lizard tail made of clear red glass::, red hair, crystal hair, gradient hair, red eyes, flame mark on forehead, medium hair, red glass shoulder armor, white and crimson short dress, glass bead belt, v-shaped eyebrows, open mouth", "orange hair, blonde hair, fur, animal ears, fox ears, crystal wings, staff, wand, kimono"),
 ("glass-salamander", "awakened", G + "glass head fins, 1.3::long lizard tail made of clear red glass::, red hair, crystal hair, gradient hair, red eyes, flame mark on forehead, very long hair, crimson and white armored dress, glass shoulder armor, tsurime, slit pupils, red eyeliner, v-shaped eyebrows, glaring", "orange hair, blonde hair, fur, animal ears, fox ears, crystal wings, staff, wand, kimono"),
 ("magma-ibex", "adult", G + "goat girl, goat ears, dark grey hair, orange hair tips, colored tips, crown braid, long hair, flame mark on forehead, yellow eyes, horizontal pupils, serious, closed mouth, goat horns, 1.2::large ridged ibex horns curving backward, dark basalt horns with molten cracks::, ash grey wool mantle with orange lining, hexagonal basalt pauldrons, basalt greaves, dark charcoal tunic", "sheep horns, helmet, shield"),
 ("magma-ibex", "awakened", G + "goat girl, goat ears, dark grey hair, orange hair tips, colored tips, crown braid, long hair, flame mark on forehead, yellow eyes, horizontal pupils, serious, closed mouth, goat horns, 1.3::enormous ridged ibex horns with molten cracks::, long ash wool cape with orange hem, layered basalt armor plates with orange molten seams", "sheep horns, helmet, shield"),
 ("prism-chameleon", "adult", G + "dark teal hair, streaked hair, lime and coral streaks, long wavy hair, leaf mark on forehead, ringed eyes, green eyes, green scales on cheeks, 1.2::long chameleon tail curled into a spiral::, sly smile, wrap dress of overlapping leaves in teal, lime and coral bands, vine-wrapped forearms, leaf shawl", "hood"),
 ("prism-chameleon", "awakened", G + "dark teal hair, streaked hair, lime and coral streaks, long wavy hair, ringed eyes, green eyes, green scales on cheeks, 1.2::long chameleon tail curled into a spiral::, sly smile, layered gown of leaf scales in rainbow color bands, high collar, leaf shawl, jewelry", "hood, forehead mark"),
 ("fire-fox", "adult", G + "fox ears, ash white hair, light grey hair, 1.2::gradient hair, hair ends ember orange::, flame mark on forehead, charcoal grey ear tips, amber eyes, round eyes, 1.5::two tails::, 1.3::two fluffy ash white fox tails::, 1.2::tail tips ember orange::, charcoal and ember orange clothes, hem shaped like flames, talisman cords, short dress, 1.2::asymmetrical one-shoulder short cape::, gentle smile", "blue fire, blue hair, blue eyes, cat, single tail, one tail, three tails"),
 ("fire-fox", "awakened", G + "fox ears, ash white hair, light grey hair, 1.2::gradient hair, hair ends ember orange::, flame mark on forehead, charcoal grey ear tips, amber eyes, gentle eyes, 1.4::three tails::, 1.2::three ash white fox tails with ember orange tips::, charcoal and ember orange clothes, layered ember cloth, long skirt, confident", "blue fire, blue hair, blue eyes, cat, nine tails, kyuubi, wings"),
 ("pearl-oyster", "adult", G + "pink hair, iridescent hair, very long hair, twin drills, pearl-white star facial mark, forehead mark, mole under mouth, shell hair ornament, closed eyes, ^_^, smile, pearl necklace, pearl earrings, pearl-white sea silk dress, nacre corset, scalloped hem, white elbow gloves", "mermaid, shell bikini, gold trim, crown, fan"),
 ("pearl-oyster", "awakened", G + "pink hair, iridescent hair, very long hair, twin drills, pearl-white star facial mark, forehead mark, mole under mouth, shell hair ornament, gradient eyes, pink and aqua eyes, ornate ball gown of layered nacre, pearl-encrusted corset, cascading pearl strands, pearl veil, 1.2::two oyster shell halves open behind her back::", "mermaid, shell bikini, gold trim, crown, fan"),
 ("night-owl", "adult", "1boy, solo, male focus, owl ears, feather hair, dark brown hair, streaked hair, cream streaks, messy hair, leaf mark on forehead, orange eyes, tareme, monocle, monocle chain, medium hair, light smile, long dark green coat, layered brown feather capelet with cream bars, cream shirt, leaf-embroidered vest", "1girl, female, breasts, hood, book, quill"),
 ("night-owl", "awakened", "1boy, solo, male focus, owl ears, feather hair, dark brown hair, streaked hair, cream streaks, messy hair, leaf mark on forehead, orange eyes, tareme, monocle, monocle chain, long hair, calm smile, 1.2::owl wings with brown and cream barred feathers::, spread wings, long dark green robe coat with leaf embroidery, feather mantle", "1girl, female, breasts, hood, book, quill"),
]
SEEDS = (7301, 7302)
cases = []
for sid, stage, tags, negx in SPIRITS:
    for s in SEEDS:
        cases.append({"case_id": f"{sid}-{stage}-A-s{s}", "prompt": f"{STYLE}, {tags}, {POSE}, {TAIL}, {RATIO}",
                      "uc": NEG + ", " + negx, "seed": s, "scale": 5, "cfg_rescale": 0, "skip_cfg_above_sigma": None,
                      "width": 832, "height": 1216})
exp = copy.deepcopy(base); exp["name"] = "battle-sd-r3-20261202"; exp["cases"] = cases
exp["request"]["parameters"]["width"] = "${width}"; exp["request"]["parameters"]["height"] = "${height}"
out = ROOT / "experiments/spirit/battle-sd-r3-20261202.json"; out.parent.mkdir(parents=True, exist_ok=True)
json.dump(exp, open(out, "w"), indent=1, ensure_ascii=False)
print(len(cases)); print(cases[8]["prompt"])
