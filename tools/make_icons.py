"""홈 화면 아이콘 만들기: icons/icon-180.png, 192, 512
사용법: py -I tools/make_icons.py [동물 id, 기본 lion]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
aid = sys.argv[1] if len(sys.argv) > 1 else "lion"
st = Image.open(ROOT / "images" / f"{aid}.webp").convert("RGBA")
(ROOT / "icons").mkdir(exist_ok=True)
for size in (180, 192, 512):
    S = size * 4
    bg = Image.new("RGBA", (S, S), (255, 216, 77, 255))
    d = ImageDraw.Draw(bg)
    d.ellipse((S * 0.08, S * 0.08, S * 0.92, S * 0.92), fill=(255, 241, 168, 255))
    s = st.copy()
    s.thumbnail((int(S * 0.8), int(S * 0.8)), Image.LANCZOS)
    bg.alpha_composite(s, ((S - s.width) // 2, (S - s.height) // 2))
    bg.resize((size, size), Image.LANCZOS).convert("RGB").save(ROOT / "icons" / f"icon-{size}.png", optimize=True)
print("icons ok")
