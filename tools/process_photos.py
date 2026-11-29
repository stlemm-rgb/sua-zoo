"""아이 그림 사진 → 스티커 그림(images/<id>.webp).

사용법:  py -I tools/process_photos.py            (photos.json의 모든 항목)
         py -I tools/process_photos.py lion cat   (일부만)
결과 확인용 비교 그림: tools/_preview.jpg (원본과 결과를 나란히)

하는 일
1. 사진 방향 바로잡기(아이폰 회전 정보)
2. 종이 그림자·회색 끼를 하얗게 (배경 밝기를 추정해서 나눔)
3. 종이보다 어둡거나 색이 있는 부분 = 그림. 구멍 메우고, 테두리에 닿은 것·멀리 떨어진 낙서는 버림
4. 흰 테두리를 두른 스티커 모양으로 잘라 투명 배경 WebP로 저장 (위치 정보 등 메타데이터 없음)
"""
import json, sys
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageOps, ImageEnhance
import pillow_heif

pillow_heif.register_heif_opener()
ROOT = Path(__file__).resolve().parent.parent
PHOTOS, OUT = ROOT / "photos", ROOT / "images"
WORK = 1600      # 처리할 때 긴 변 길이
FINAL = 900      # 저장할 때 긴 변 길이


def load(path, crop=None):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if crop:
        W, H = im.size
        x, y, w, h = crop
        im = im.crop((int(x * W), int(y * H), int((x + w) * W), int((y + h) * H)))
    im.thumbnail((WORK, WORK), Image.LANCZOS)
    return np.asarray(im).astype(np.float32)


def flatten_paper(rgb):
    """종이 밝기를 크게 흐려 추정하고 나눠서 종이를 흰색으로."""
    h, w = rgb.shape[:2]
    k = max(h, w) // 12 | 1
    bg = np.empty_like(rgb)
    for c in range(3):
        ch = rgb[..., c]
        m = cv2.morphologyEx(ch, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k // 3 | 1, k // 3 | 1)))
        bg[..., c] = cv2.GaussianBlur(m, (k, k), 0)
    out = rgb / np.maximum(bg, 1) * 255.0
    # 위 추정은 종이 결의 밝은 쪽을 잡으므로, 가장 흔한 값(=종이)이 거의 흰색이 되게 다시 맞춘다
    for c in range(3):
        out[..., c] *= 250.0 / max(np.median(out[..., c]), 1)
    return np.clip(out, 0, 255)


def drawing_mask(flat):
    hsv = cv2.cvtColor(flat.astype(np.uint8), cv2.COLOR_RGB2HSV)
    dark = cv2.medianBlur((255 - flat.min(axis=2)).astype(np.uint8), 5)   # 종이보다 어두운 정도
    sat = cv2.medianBlur(hsv[..., 1], 5)
    m = ((dark > 55) | (sat > 55)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    return m


def pick_components(m):
    h, w = m.shape
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if n <= 1:
        return m
    edge = 6
    cand = []
    for i in range(1, n):
        x, y, bw, bh, a = st[i]
        touches = x <= edge or y <= edge or x + bw >= w - edge or y + bh >= h - edge
        cand.append((a, i, touches))
    inner = [c for c in cand if not c[2]] or cand
    main_a, main_i, _ = max(inner)
    mx, my, mw, mh, _ = st[main_i]
    pad = 0.12
    bx0, by0 = mx - mw * pad, my - mh * pad
    bx1, by1 = mx + mw * (1 + pad), my + mh * (1 + pad)
    keep = np.zeros_like(m)
    for a, i, touches in cand:
        x, y, bw, bh, _ = st[i]
        cx, cy = x + bw / 2, y + bh / 2
        inside = bx0 <= cx <= bx1 and by0 <= cy <= by1
        if i == main_i or (not touches and inside and a > main_a * 0.004):
            keep[lab == i] = 255
    return keep


def fill_holes(m):
    h, w = m.shape
    ff = m.copy()
    mask = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 255)
    return m | cv2.bitwise_not(ff)


def make_sticker(rgb_path, crop=None):
    rgb = load(rgb_path, crop)
    flat = flatten_paper(rgb)
    m = fill_holes(pick_components(drawing_mask(flat)))
    # 흰 테두리: 그림 영역을 넓혀서 알파로
    r = max(m.shape) // 90
    border = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
    border = cv2.morphologyEx(border, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * r + 1, 4 * r + 1)))
    border = fill_holes(border)
    alpha = cv2.GaussianBlur(border, (5, 5), 0)
    # 그림 안쪽은 원래 색, 테두리 띠와 종이 부분은 흰색 쪽으로
    col = flat.copy()
    paperish = (255 - col.min(axis=2)) < 18
    col[paperish] = 255
    img = Image.fromarray(col.astype(np.uint8))
    img = ImageEnhance.Color(img).enhance(1.25)
    img = ImageEnhance.Contrast(img).enhance(1.08)
    rgba = np.dstack([np.asarray(img), alpha])
    ys, xs = np.where(alpha > 0)
    pad = r + 4
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, alpha.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, alpha.shape[1])
    out = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")
    out.thumbnail((FINAL, FINAL), Image.LANCZOS)
    return Image.fromarray(rgb.astype(np.uint8)), out


def preview(pairs, path):
    th = 420
    tiles = []
    for name, src, st in pairs:
        a = src.copy(); a.thumbnail((th, th))
        checker = Image.new("RGB", st.size, (190, 225, 245))
        checker.paste(st, mask=st.split()[3])
        b = checker; b.thumbnail((th, th))
        tile = Image.new("RGB", (th * 2 + 30, th + 10), (255, 255, 255))
        tile.paste(a, (5, 5)); tile.paste(b, (th + 25, 5))
        tiles.append(tile)
    cols = 2
    rows = (len(tiles) + cols - 1) // cols
    W, H = tiles[0].size
    sheet = Image.new("RGB", (W * cols, H * rows), (255, 255, 255))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % cols) * W, (i // cols) * H))
    sheet.save(path, quality=85)


def main():
    cfg = json.loads((ROOT / "tools" / "photos.json").read_text(encoding="utf-8"))
    want = set(sys.argv[1:])
    pairs = []
    for it in cfg["items"]:
        if want and it["id"] not in want:
            continue
        src, st = make_sticker(PHOTOS / it["file"], it.get("crop"))
        dst = OUT / f"{it['id']}.webp"
        st.save(dst, "WEBP", quality=88, method=6)   # 메타데이터를 넣지 않음 → 위치 정보 없음
        print(f"{it['id']:10s} {st.size} {dst.stat().st_size // 1024}KB")
        pairs.append((it["id"], src, st))
    if pairs:
        preview(pairs, ROOT / "tools" / "_preview.jpg")


if __name__ == "__main__":
    main()
