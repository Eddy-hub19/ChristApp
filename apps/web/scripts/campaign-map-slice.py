#!/usr/bin/env python3
"""Нарезка мастер-холста карты сюжета на тайлы территорий (WebP, с перекрытием).

Запуск (из apps/web):  python3 scripts/campaign-map-slice.py

Параметры сетки и имена файлов должны совпадать с campaignConfig.ts (TILE, col/row, artFile).
Правила (см. docs/kingdom-campaign-map/ASSET_SPEC.md):
  - тайл = (W + 2·bleed) × (H + 2·bleed) px, разрешение мастера не меняется (1 мю = 1 px мастера);
  - на внутренних краях содержимое соседних тайлов идентично, альфа = 1 (швов нет);
  - на внешних краях мастера пустое перекрытие достраивается отражением и плавно уходит в прозрачность.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
MASTER = os.path.join(HERE, "../../../docs/kingdom-campaign-map/source/campaign-master-ch1-6.png")
OUT = os.path.join(HERE, "../public/campaign-map/territories")
W, H, BLEED = 594, 442, 36
COLS, ROWS = 2, 3
QUALITY = 86
TILES = {  # (col, row) -> файл
    (0, 0): "t01-forest-start.webp",
    (1, 0): "t02-forest-settlement.webp",
    (1, 1): "t03-fertile-fields.webp",
    (0, 1): "t04-stone-valley.webp",
    (0, 2): "t05-wolf-threat.webp",
    (1, 2): "t06-flock-castle.webp",
}


def pad_reflect(img, b):
    """Достраивает перекрытие b px вокруг изображения отражением краёв (без numpy)."""
    w, h = img.size
    out = Image.new("RGB", (w + 2 * b, h + 2 * b))
    out.paste(img, (b, b))
    out.paste(ImageOps.mirror(img.crop((0, 0, b, h))), (0, b))
    out.paste(ImageOps.mirror(img.crop((w - b, 0, w, h))), (w + b, b))
    out.paste(ImageOps.flip(img.crop((0, 0, w, b))), (b, 0))
    out.paste(ImageOps.flip(img.crop((0, h - b, w, h))), (b, h + b))
    for cx, cy, sx, sy in ((0, 0, 0, 0), (w - b, 0, w + b, 0), (0, h - b, 0, h + b), (w - b, h - b, w + b, h + b)):
        out.paste(img.crop((cx, cy, cx + b, cy + b)).rotate(180), (sx, sy))
    return out


def feather_mask(size, left, right, top, bottom):
    """Альфа: 255 внутри, плавный спад до 0 на внешних краях (внутренние края не трогаем)."""
    w, h = size
    m = Image.new("L", size, 255)
    d = ImageDraw.Draw(m)
    for i in range(BLEED):
        v = round(255 * i / (BLEED - 1))
        if left:
            d.line([(i, 0), (i, h)], fill=v)
        if right:
            d.line([(w - 1 - i, 0), (w - 1 - i, h)], fill=v)
        if top:
            d.line([(0, i), (w, i)], fill=v)
        if bottom:
            d.line([(0, h - 1 - i), (w, h - 1 - i)], fill=v)
    # углы: минимум из двух направлений уже даёт d.line последним проходом; пересчитаем честно
    px = m.load()
    for y in range(h):
        for x in range(w):
            vals = [255]
            if left and x < BLEED:
                vals.append(round(255 * x / (BLEED - 1)))
            if right and x >= w - BLEED:
                vals.append(round(255 * (w - 1 - x) / (BLEED - 1)))
            if top and y < BLEED:
                vals.append(round(255 * y / (BLEED - 1)))
            if bottom and y >= h - BLEED:
                vals.append(round(255 * (h - 1 - y) / (BLEED - 1)))
            px[x, y] = min(vals)
    return m


def main():
    src = Image.open(MASTER).convert("RGB")
    w, h = src.size
    full_w, full_h = COLS * W, ROWS * H
    if w > full_w or h > full_h:
        sys.exit(f"мастер {w}x{h} больше сетки {full_w}x{full_h}")
    # досадить недостающие пиксели повтором края, чтобы сетка делилась без остатка
    master = Image.new("RGB", (full_w, full_h))
    master.paste(src, (0, 0))
    if w < full_w:
        master.paste(src.crop((w - 1, 0, w, h)).resize((full_w - w, h)), (w, 0))
    if h < full_h:
        master.paste(master.crop((0, h - 1, full_w, h)).resize((full_w, full_h - h)), (0, h))
    padded = pad_reflect(master, BLEED)
    os.makedirs(OUT, exist_ok=True)
    for (c, r), name in TILES.items():
        x0, y0 = c * W, r * H
        tile = padded.crop((x0, y0, x0 + W + 2 * BLEED, y0 + H + 2 * BLEED)).convert("RGBA")
        tile.putalpha(feather_mask(tile.size, c == 0, c == COLS - 1, r == 0, r == ROWS - 1))
        path = os.path.join(OUT, name)
        tile.save(path, "WEBP", quality=QUALITY, method=6)
        print(f"{name}: {tile.size[0]}x{tile.size[1]}  {os.path.getsize(path) // 1024} KB")


if __name__ == "__main__":
    main()
