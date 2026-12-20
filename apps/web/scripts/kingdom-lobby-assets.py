#!/usr/bin/env python3
"""Готовит иллюстрации лобби «Королевство отары» из исходной папки (kingdom-lobby-assets).

  python3 apps/web/scripts/kingdom-lobby-assets.py ~/Downloads/kingdom-lobby-assets

Баннер: срезает запечённые тёмные скруглённые углы и делает облегчённую копию для телефонов.
Стадии королевств: копируются как есть.
new-kingdom: убирает тёмный фон (заливка от краёв), мягкое свечение сохраняется как частичная прозрачность.
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

src = Path(sys.argv[1]).expanduser()
out = Path(__file__).resolve().parent.parent / "public" / "kingdom-lobby"
out.mkdir(parents=True, exist_ok=True)
CROP = 12  # px от края: в исходнике тёмные скруглённые углы

b = Image.open(src / "lobby-banner.webp").convert("RGB")
b = b.crop((CROP, CROP, b.width - CROP, b.height - CROP))
b.save(out / "lobby-banner.webp", "WEBP", quality=86, method=6)
sm = b.resize((680, round(680 * b.height / b.width)), Image.LANCZOS)
sm.save(out / "lobby-banner-sm.webp", "WEBP", quality=84, method=6)

for name in ("kingdom-early", "kingdom-middle", "kingdom-advanced"):
    Image.open(src / f"{name}.webp").convert("RGB").save(out / f"{name}.webp", "WEBP", quality=86, method=6)

n = Image.open(src / "new-kingdom.webp").convert("RGB")
r, g, bl = n.split()
mx = ImageChops.lighter(ImageChops.lighter(r, g), bl)
dark = mx.point(lambda v: 255 if v < 62 else 0)
for seed in ((0, 0), (n.width - 1, 0), (0, n.height - 1), (n.width - 1, n.height - 1), (n.width // 2, 2), (n.width // 2, n.height - 3)):
    if dark.getpixel(seed) == 255:
        ImageDraw.floodfill(dark, seed, 128)
region = dark.point(lambda v: 255 if v == 128 else 0)
# тёмное синевато-серое «гало» внутри контура (за замком) тоже фон, даже если не связано с краем
cool = ImageChops.subtract(bl, r, 1, 0).point(lambda v: 255 if v >= 0 else 0)
inner = ImageChops.multiply(mx.point(lambda v: 255 if v < 75 else 0), ImageChops.subtract(bl.point(lambda v: v + 4), r).point(lambda v: 255 if v > 4 else 0))
region = ImageChops.lighter(region, inner)
soft = mx.point(lambda v: max(0, min(255, (v - 78) * 3)))
alpha = Image.composite(soft, Image.new("L", n.size, 255), region)
rgba = n.convert("RGBA")
rgba.putalpha(alpha)
bbox = alpha.point(lambda v: 255 if v > 12 else 0).getbbox()
if bbox:
    rgba = rgba.crop(bbox)
rgba.save(out / "new-kingdom.webp", "WEBP", quality=88, method=6, exact=True)
for f in sorted(out.iterdir()):
    print(f.name, Image.open(f).size, f.stat().st_size // 1024, "KB")
