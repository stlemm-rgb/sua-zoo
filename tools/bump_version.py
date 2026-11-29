"""올리기(push) 전에 버전 번호를 새로 매긴다.
사용법: py -I tools/bump_version.py

index.html의 CSS·JS 주소 끝(?v=...)과 js/animals.js의 version을 같은 새 번호(날짜시각)로 바꾼다.
번호가 바뀌면 아이패드가 기억해 둔 옛 파일 대신 새 파일을 한꺼번에 받는다.
"""
import re, sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding="utf-8")
v = datetime.now().strftime("%Y%m%d%H%M")

html = ROOT / "index.html"
t = html.read_text(encoding="utf-8")
t, n = re.subn(r'(\.(?:css|js))\?v=[0-9A-Za-z_-]+', rf'\1?v={v}', t)
html.write_text(t, encoding="utf-8", newline="\n")

js = ROOT / "js" / "animals.js"
s = js.read_text(encoding="utf-8")
s, m = re.subn(r'version:\s*"[^"]*"', f'version: "{v}"', s, count=1)
js.write_text(s, encoding="utf-8", newline="\n")

print(f"버전 {v}: index.html {n}곳, animals.js {m}곳")
