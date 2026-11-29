"""올리기 전 점검. 사용법: py -I tools/check.py   (마지막 줄이 CHECK OK면 통과)
- animals.js의 모든 동물에 그림(images/<id>.webp)이 있는가
- 그림에 위치 정보 등 메타데이터가 없는가, 너무 크지 않은가
- 원본 사진 폴더(photos/)가 .gitignore에 들어 있는가
- JS 파일 문법 (node가 있으면)
"""
import re, shutil, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
errors = []
sys.stdout.reconfigure(encoding="utf-8")

src = (ROOT / "js" / "animals.js").read_text(encoding="utf-8")
ids = re.findall(r'\{\s*id:\s*"([a-z0-9_-]+)"', src)
zones = set(re.findall(r'\{\s*id:\s*"([a-z0-9_-]+)",\s*name:\s*"[^"]+",\s*color', src))
ids = [i for i in ids if i not in zones]
if not ids:
    errors.append("animals.js에서 동물을 찾지 못함")
for z in re.findall(r'zone:\s*"([^"]+)"', src):
    if z not in zones:
        errors.append(f"없는 구역 이름: {z}")

for i in ids:
    p = ROOT / "images" / f"{i}.webp"
    if not p.exists():
        errors.append(f"그림 없음: images/{i}.webp")
        continue
    im = Image.open(p)
    if im.getexif() or "exif" in im.info or "xmp" in im.info:
        errors.append(f"메타데이터(위치 정보 가능성) 남아 있음: {p.name}")
    if p.stat().st_size > 400 * 1024:
        errors.append(f"그림이 너무 큼(400KB 넘음): {p.name}")

gi = (ROOT / ".gitignore").read_text(encoding="utf-8") if (ROOT / ".gitignore").exists() else ""
if "photos/" not in gi:
    errors.append(".gitignore에 photos/ 가 없음 (원본 사진이 공개될 수 있음)")

for icon in ("icon-180.png", "icon-192.png", "icon-512.png"):
    if not (ROOT / "icons" / icon).exists():
        errors.append(f"아이콘 없음: icons/{icon}")

# 버전 번호: index.html의 CSS·JS 주소와 animals.js의 version이 모두 같아야 한다
html = (ROOT / "index.html").read_text(encoding="utf-8")
local = re.findall(r'(?:href|src)="((?:css|js)/[^"]+)"', html)
vers = set()
for ref in local:
    mm = re.search(r'\?v=([0-9A-Za-z_-]+)$', ref)
    if not mm:
        errors.append(f"버전 번호 없음: {ref}")
    else:
        vers.add(mm.group(1))
jv = re.search(r'version:\s*"([^"]*)"', src)
if jv:
    vers.add(jv.group(1))
else:
    errors.append("animals.js에 version이 없음")
if len(vers) > 1:
    errors.append(f"버전 번호가 서로 다름: {sorted(vers)} → py -I tools/bump_version.py")

node = shutil.which("node")
if node:
    for js in sorted((ROOT / "js").glob("*.js")):
        r = subprocess.run([node, "--check", str(js)], capture_output=True, text=True)
        if r.returncode:
            errors.append(f"JS 문법 오류: {js.name}\n{r.stderr.strip()}")

print(f"동물 {len(ids)}마리: {', '.join(ids)}")
for e in errors:
    print("  ✗", e)
print("CHECK FAIL" if errors else "CHECK OK")
sys.exit(1 if errors else 0)
