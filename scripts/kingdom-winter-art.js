/**
 * Зимние картинки лобби Sheep Kingdom из летних: трава и листва по цвету становятся снегом, поверх рисуются
 * снег на крышах, северное сияние, гирлянды, ёлка и меховая кайма мантий. Летние файлы не меняются.
 * Запуск из корня репозитория: node scripts/kingdom-winter-art.js
 */
const path = require("node:path");
const sharp = require("sharp");

const PUB = path.join(__dirname, "../apps/web/public");
const OUT = path.join(PUB, "kingdom-winter");

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

const RAMP = [[0, [14, 26, 52]], [0.18, [38, 60, 100]], [0.38, [96, 128, 176]], [0.6, [176, 200, 232]], [0.8, [226, 237, 252]], [1, [252, 253, 255]]];
function ramp(stops, l) {
  let i = 1;
  while (i < stops.length - 1 && stops[i][0] < l) i++;
  const [a, ca] = stops[i - 1], [b, cb] = stops[i];
  const t = clamp((l - a) / (b - a));
  return [mix(ca[0], cb[0], t), mix(ca[1], cb[1], t), mix(ca[2], cb[2], t)];
}

const pts = (p) => p.map((q) => q.join(",")).join(" ");
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);

/** Маска из многоугольников (координаты в пространстве `space`), размытая по краям. */
async function mask(w, h, k, polys, blur = 2) {
  if (!polys.length) return null;
  const body = `<rect width="100%" height="100%" fill="#000"/><g transform="scale(${k})">${polys.map((p) => `<polygon points="${pts(p)}" fill="#fff"/>`).join("")}</g>`;
  return sharp(svg(w, h, body)).blur(Math.max(0.4, blur * k)).extractChannel(0).raw().toBuffer();
}

/**
 * opts: keep - не трогать вовсе; roofs - снег на крышах (верх плотнее); ground - засыпать целиком;
 * sky - где красить вечернее небо; hue - с какого оттенка начинается «зелень».
 */
async function winterize(src, o) {
  const { data, info } = await sharp(path.join(PUB, src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const k = w / o.space;
  const [keep, ground, sky] = await Promise.all([mask(w, h, k, o.keep ?? []), mask(w, h, k, o.ground ?? [], 4), mask(w, h, k, o.sky ?? [], 8)]);
  // крыши: своя вертикальная растушёвка на каждый многоугольник
  let roofs = null;
  if (o.roofs?.length) {
    const body = `<rect width="100%" height="100%" fill="#000"/><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="0.6" stop-color="#ddd"/><stop offset="1" stop-color="#666"/></linearGradient></defs><g transform="scale(${k})">${o.roofs.map((p) => `<polygon points="${pts(p)}" fill="url(#g)"/>`).join("")}</g>`;
    roofs = await sharp(svg(w, h, body)).blur(Math.max(0.4, 1.4 * k)).extractChannel(0).raw().toBuffer();
  }
  const hueFrom = o.hue ?? 40;
  for (let i = 0, p = 0; p < w * h; p++, i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let hue = 0;
    if (d) hue = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    const sat = max ? d / max : 0;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const free = keep ? 1 - keep[p] / 255 : 1;
    const skyW = sky ? (sky[p] / 255) * free : 0;
    let cr = r, cg = g, cb = b;

    // зелень -> снег
    let snow = smooth(hueFrom - 6, hueFrom + 12, hue) * (1 - smooth(165, 188, hue)) * smooth(0.12, 0.3, sat) * free * (1 - skyW);
    if (ground) snow = Math.max(snow, (ground[p] / 255) * free * 0.88);
    if (roofs) snow = Math.max(snow, (roofs[p] / 255) * free * 0.93);
    if (snow > 0) {
      const sc = ramp(RAMP, clamp(Math.pow(lum, 0.72) * 1.12 - 0.02));
      cr = mix(cr, sc[0] / 255, snow); cg = mix(cg, sc[1] / 255, snow); cb = mix(cb, sc[2] / 255, snow);
    }
    // вечерний холод; тёплый свет окон и огней остаётся золотым
    const warm = smooth(0.62, 0.88, max) * smooth(0.35, 0.65, sat) * (hue < 55 ? 1 : 0);
    const cool = (1 - warm) * free * (o.cool ?? 0.75);
    cr *= 1 - 0.17 * cool; cg *= 1 - 0.07 * cool; cb = clamp(cb * (1 + 0.07 * cool));
    // небо: от глубокой синевы сверху к розовому зареву у горизонта
    if (skyW > 0) {
      const y = p / w / (h * (o.horizon ?? 0.5));
      const night = ramp([[0, [10, 20, 56]], [0.45, [28, 48, 102]], [0.75, [78, 84, 146]], [1, [190, 138, 160]]], clamp(y));
      const t = skyW * 0.8 * (1 - smooth(0.9, 1, lum) * 0.6);
      const detail = 0.75 + lum * 0.55;
      cr = mix(cr, clamp((night[0] / 255) * detail), t); cg = mix(cg, clamp((night[1] / 255) * detail), t); cb = mix(cb, clamp((night[2] / 255) * detail), t);
    }
    data[i] = Math.round(clamp(cr) * 255); data[i + 1] = Math.round(clamp(cg) * 255); data[i + 2] = Math.round(clamp(cb) * 255);
  }
  return { buf: data, w, h, k, sky, keep };
}

// ---------- рисованные украшения (координаты в пространстве `space`) ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const n = (v) => v.toFixed(1);

const DEFS = `<defs>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd978" stop-opacity="0.85"/><stop offset="1" stop-color="#ffb23c" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
<linearGradient id="fir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f8a6a"/><stop offset="0.55" stop-color="#1f5a4a"/><stop offset="1" stop-color="#0e3036"/></linearGradient>
<linearGradient id="aur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a6bff" stop-opacity="0"/><stop offset="0.5" stop-color="#38e0c0" stop-opacity="0.75"/><stop offset="1" stop-color="#8affb4" stop-opacity="0"/></linearGradient>
</defs>`;

const glow = (x, y, r, a = 1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#glow)" opacity="${a}"/>`;

/** Гирлянда: провисающий шнур от точки к точке и огоньки. */
function garland(points, { r = 2.2, sag = 7, step = 9 } = {}) {
  const colors = ["#ffd76a", "#ffd76a", "#ff6b5e", "#ffd76a", "#8fd8ff"];
  let out = "", c = 0;
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1], [x2, y2] = points[i];
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag * 2;
    out += `<path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="#1d3326" stroke-width="${n(r * 0.7)}" opacity="0.9"/>`;
    const count = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / step));
    for (let j = 0; j <= count; j++) {
      const t = j / count, u = 1 - t;
      const x = u * u * x1 + 2 * u * t * mx + t * t * x2, y = u * u * y1 + 2 * u * t * my + t * t * y2;
      const col = colors[c++ % colors.length];
      out += glow(x, y + r, r * 3.4, 0.7) + `<circle cx="${n(x)}" cy="${n(y + r)}" r="${n(r)}" fill="${col}"/><circle cx="${n(x - r * 0.3)}" cy="${n(y + r * 0.6)}" r="${n(r * 0.35)}" fill="#fff"/>`;
    }
  }
  return out;
}

/** Украшенная ёлка: ярусы с неровным краем, снег, шары, огни и звезда. */
function tree(x, base, h) {
  const w = h * 0.62;
  let out = `<ellipse cx="${x}" cy="${base}" rx="${n(w * 0.62)}" ry="${n(h * 0.06)}" fill="#1c3358" opacity="0.45"/>` + glow(x, base - h * 0.45, h * 0.62, 0.55);
  out += `<rect x="${n(x - h * 0.04)}" y="${n(base - h * 0.12)}" width="${n(h * 0.08)}" height="${n(h * 0.12)}" fill="#5a3a22"/>`;
  const tiers = 5, deco = [];
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const bottom = base - h * 0.08 - h * 0.76 * t, top = bottom - h * (0.3 - 0.1 * t), half = (w / 2) * (1 - 0.74 * t);
    let edge = `M${n(x)} ${n(top)}Q${n(x + half * 0.35)} ${n(bottom - (bottom - top) * 0.35)} ${n(x + half)} ${n(bottom)}`;
    for (let j = 1; j <= 6; j++) edge += `Q${n(x + half - ((j - 0.5) * half) / 3)} ${n(bottom - h * 0.035)} ${n(x + half - (j * half) / 3)} ${n(bottom + (j % 2 ? h * 0.012 : 0))}`;
    edge += `Q${n(x - half * 0.35)} ${n(bottom - (bottom - top) * 0.35)} ${n(x)} ${n(top)}Z`;
    out += `<path d="${edge}" fill="url(#fir)" stroke="#0b2730" stroke-width="${n(h * 0.008)}"/>`;
    out += `<path d="M${n(x - half * 0.86)} ${n(bottom - h * 0.02)}Q${n(x - half * 0.3)} ${n(bottom - (bottom - top) * 0.4)} ${n(x)} ${n(top + h * 0.01)}Q${n(x + half * 0.2)} ${n(bottom - (bottom - top) * 0.5)} ${n(x + half * 0.5)} ${n(bottom - h * 0.075)}" fill="none" stroke="#eef6ff" stroke-width="${n(h * 0.022)}" stroke-linecap="round" opacity="0.9"/>`;
    deco.push(garland([[x - half * 0.82, bottom - h * 0.075], [x + half * 0.85, bottom - h * 0.02]], { r: h * 0.011, sag: h * 0.012, step: h * 0.055 }));
    for (let j = 0; j < 4 - Math.floor(i / 2); j++) {
      const bx = x + (rnd() - 0.5) * half * 1.3, by = bottom - h * (0.02 + rnd() * 0.06);
      deco.push(`<circle cx="${n(bx)}" cy="${n(by)}" r="${n(h * 0.02)}" fill="${["#e2384a", "#f4b83c", "#4aa3ff"][(i + j) % 3]}"/><circle cx="${n(bx - h * 0.006)}" cy="${n(by - h * 0.007)}" r="${n(h * 0.006)}" fill="#fff" opacity="0.9"/>`);
    }
  }
  out += deco.join("");
  const sy = base - h * 0.99, s = h * 0.085;
  const star = Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * i) / 5 - Math.PI / 2, q = i % 2 ? s * 0.45 : s; return [n(x + Math.cos(a) * q), n(sy + Math.sin(a) * q)]; });
  out += glow(x, sy, s * 3.4) + `<polygon points="${pts(star)}" fill="#ffe27a" stroke="#c78a1c" stroke-width="${n(h * 0.008)}"/>`;
  return out;
}

/** Меховая (горностаевая) кайма вдоль края мантии. */
function fur(line, r) {
  let out = "";
  const tail = [];
  for (let i = 1; i < line.length; i++) {
    const [x1, y1] = line[i - 1], [x2, y2] = line[i];
    const count = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (r * 0.16));
    for (let j = 0; j <= count; j++) {
      const x = mix(x1, x2, j / count), y = mix(y1, y2, j / count);
      // ворсинки: мелкие мазки вразнобой, снизу холодная тень
      const dy = rnd() - 0.5;
      out += `<ellipse cx="${n(x + (rnd() - 0.5) * r * 0.7)}" cy="${n(y + dy * r * 1.2)}" rx="${n(r * (0.18 + rnd() * 0.2))}" ry="${n(r * (0.3 + rnd() * 0.3))}" fill="${dy > 0.2 ? "#bcc6dc" : rnd() > 0.4 ? "#f7f4ee" : "#e6e4e6"}"/>`;
      if (j % 22 === 11) tail.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * 0.14)}" ry="${n(r * 0.36)}" fill="#3a2e3c"/>`);
    }
  }
  return out + tail.join("");
}

/** Ленты северного сияния. */
function aurora(w, h) {
  const band = (y, amp, tall, op) => {
    let top = "", bottom = "";
    for (let i = 0; i <= 8; i++) {
      const x = (w * i) / 8, dy = Math.sin(i * 1.25 + y) * amp;
      top += `${i ? "L" : "M"}${n(x)} ${n(y + dy)}`;
      bottom = `L${n(x)} ${n(y + dy + tall * (0.7 + 0.5 * Math.abs(Math.sin(i * 2.1))))}` + bottom;
    }
    let rays = "";
    for (let x = 0; x < w; x += w / 70) {
      const dy = Math.sin((x / w) * 10 + y) * amp;
      rays += `<rect x="${n(x + rnd() * 6)}" y="${n(y + dy - rnd() * tall * 0.4)}" width="${n(1 + rnd() * 3)}" height="${n(tall * (0.6 + rnd()))}" fill="url(#aur)" opacity="${n(0.15 + rnd() * 0.35)}"/>`;
    }
    return `<path d="${top}${bottom}Z" fill="url(#aur)" opacity="${op}"/>${rays}`;
  };
  return band(h * 0.06, h * 0.035, h * 0.16, 0.8) + band(h * 0.15, h * 0.05, h * 0.11, 0.55);
}

const flakes = (w, h, count, r) => Array.from({ length: count }, () => `<circle cx="${n(rnd() * w)}" cy="${n(rnd() * h)}" r="${n(r * (0.3 + rnd()))}" fill="#fff" opacity="${n(0.3 + rnd() * 0.5)}"/>`).join("");

/** Накладывает на переработанную картинку небо (сияние и звёзды только там, где небо) и украшения. */
async function compose(img, o, decor) {
  const { buf, w, h, k, sky, keep } = img;
  const layers = [];
  if (sky) {
    const sp = o.space, sh = (h / w) * sp;
    const stars = Array.from({ length: 90 }, () => `<circle cx="${n(rnd() * sp)}" cy="${n(rnd() * sh * 0.3)}" r="${n(0.4 + rnd())}" fill="#fff" opacity="${n(0.4 + rnd() * 0.6)}"/>`).join("");
    const layer = await sharp(svg(w, h, `${DEFS}<g transform="scale(${k})"><g filter="url(#soft)">${aurora(sp, sh)}</g>${stars}</g>`)).ensureAlpha().raw().toBuffer();
    for (let p = 0; p < w * h; p++) layer[p * 4 + 3] = Math.round(layer[p * 4 + 3] * (sky[p] / 255) * (keep ? 1 - keep[p] / 255 : 1));
    layers.push({ input: layer, raw: { width: w, height: h, channels: 4 }, blend: "screen" });
  }
  layers.push({ input: svg(w, h, `${DEFS}<g transform="scale(${k})">${decor}</g>`) });
  // свой альфа-канал оригинала (скруглённые углы, прозрачный фон свитка) сохраняется
  const alpha = Buffer.alloc(w * h);
  for (let p = 0; p < w * h; p++) alpha[p] = buf[p * 4 + 3];
  const flat = await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).composite(layers).raw().toBuffer();
  for (let p = 0; p < w * h; p++) flat[p * 4 + 3] = alpha[p];
  return sharp(flat, { raw: { width: w, height: h, channels: 4 } });
}

const save = (img, name, quality = 80) => img.webp({ quality, effort: 6, alphaQuality: 90 }).toFile(path.join(OUT, `${name}.webp`));

// ---------- сцены ----------
const SHEEP = [[190, 558], [222, 505], [262, 450], [284, 420], [282, 345], [300, 318], [345, 305], [392, 308], [420, 372], [432, 392], [462, 366], [528, 366], [568, 408], [574, 450], [600, 478], [642, 556], [566, 585], [420, 592], [270, 580]];
const SIGN = [[208, 106], [256, 72], [262, 48], [318, 36], [336, 16], [350, 20], [358, 80], [386, 58], [388, 36], [430, 34], [462, 44], [468, 8], [496, 20], [510, 0], [524, 20], [550, 8], [553, 44], [590, 34], [634, 40], [632, 60], [662, 78], [672, 18], [692, 18], [702, 38], [755, 50], [762, 74], [815, 108], [762, 104], [736, 130], [762, 222], [690, 252], [560, 240], [510, 262], [455, 240], [330, 252], [256, 222], [258, 130], [270, 112]];
const SHEEPFOLD = [[36, 500], [66, 500], [68, 530], [36, 532]];

const banner = {
  space: 1014,
  keep: [SHEEP, SIGN, SHEEPFOLD],
  horizon: 0.55,
  sky: [[[0, 0], [1014, 0], [1014, 190], [985, 190], [940, 150], [915, 190], [892, 118], [862, 190], [820, 208], [780, 232], [745, 240], [715, 300], [640, 292], [590, 318], [520, 300], [430, 322], [380, 296], [300, 300], [230, 270], [130, 232], [60, 250], [0, 240]]],
  roofs: [
    // замок
    [[891, 130], [914, 192], [866, 192]], [[853, 184], [878, 236], [828, 236]], [[806, 214], [827, 250], [784, 250]], [[952, 188], [986, 248], [926, 248]],
    [[750, 244], [770, 274], [732, 274]], [[996, 250], [1014, 290], [976, 290]], [[896, 258], [950, 260], [958, 282], [890, 282]], [[836, 242], [880, 242], [884, 260], [830, 260]],
    // деревня и мельница
    [[0, 436], [38, 390], [112, 396], [160, 452], [120, 456], [84, 420], [42, 418], [8, 458]], [[74, 388], [100, 366], [128, 392]], [[136, 394], [160, 370], [190, 394]], [[180, 394], [208, 362], [242, 396]], [[22, 386], [48, 362], [74, 386]], [[70, 312], [96, 284], [126, 316]],
    // дом у воды и мост
    [[888, 444], [930, 390], [1008, 418], [1014, 448], [978, 446], [940, 410], [908, 448]], [[668, 478], [740, 458], [850, 462], [850, 472], [745, 470], [670, 490]],
    // горы
    [[0, 244], [50, 228], [72, 250], [110, 226], [150, 262], [96, 256], [62, 272], [36, 254]], [[152, 268], [200, 250], [250, 292], [200, 280]], [[590, 318], [640, 290], [690, 312], [712, 300], [700, 330], [650, 312]],
    // камень под овечками
    [[150, 590], [200, 570], [270, 584], [210, 596]], [[600, 570], [650, 566], [700, 596], [640, 590]],
  ],
};

const bannerDecor = () => [
  // мех на мантиях
  fur([[200, 548], [232, 562], [286, 570], [352, 566], [404, 556], [424, 546]], 5.2),
  fur([[440, 550], [480, 562], [544, 560], [600, 554], [632, 540]], 5),
  fur([[296, 434], [330, 446], [368, 448], [398, 438]], 5), fur([[446, 462], [480, 470], [520, 468], [548, 452]], 4.6),
  // окна
  [[96, 462], [58, 458], [952, 452], [998, 450], [880, 318], [848, 308], [822, 282], [902, 222], [964, 270], [745, 300], [790, 330], [208, 410], [160, 408]].map(([x, y]) => glow(x, y, 17, 0.75)).join(""),
  // гирлянды
  garland([[682, 318], [736, 326], [790, 318], [850, 334], [920, 318], [1000, 322]], { r: 2, sag: 5 }),
  garland([[6, 452], [62, 420], [116, 452], [158, 456]], { r: 2.2, sag: 4 }),
  garland([[892, 448], [934, 416], [976, 448], [1012, 446]], { r: 2.2, sag: 3 }),
  garland([[668, 478], [722, 466], [786, 462], [848, 466]], { r: 2, sag: 5 }),
  garland([[0, 112], [46, 96], [92, 62], [150, 24]], { r: 2.8, sag: 9, step: 12 }),
  garland([[862, 10], [918, 42], [966, 38], [1014, 92]], { r: 2.8, sag: 8, step: 12 }),
  // ёлка между овечками и замком
  tree(662, 505, 178),
  flakes(1014, 616, 240, 1.3),
].join("");

const card = {
  early: {
    space: 726, cool: 0.6,
    ground: [[[150, 420], [260, 370], [420, 350], [520, 372], [640, 392], [600, 470], [420, 520], [240, 450]]],
    keep: [[[240, 372], [300, 322], [420, 370], [428, 440], [372, 470], [250, 420]]],
    roofs: [[[88, 236], [272, 172], [322, 236], [140, 250]], [[368, 198], [506, 142], [682, 236], [628, 244], [510, 168], [430, 236], [392, 250]], [[378, 244], [470, 180], [548, 270], [520, 280], [468, 214], [404, 262]], [[396, 114], [458, 108], [456, 140], [398, 142]], [[596, 316], [660, 302], [700, 336], [620, 348]], [[20, 454], [70, 434], [100, 462], [50, 470]], [[648, 420], [700, 398], [722, 448], [672, 446]]],
    decor: () => [garland([[92, 244], [180, 250], [318, 240]], { r: 4, sag: 6, step: 22 }), garland([[386, 262], [462, 200], [540, 272]], { r: 4, sag: 4, step: 22 }), garland([[552, 262], [620, 244], [680, 238]], { r: 4, sag: 6, step: 22 }), glow(455, 292, 42), glow(596, 284, 42), tree(318, 340, 120), flakes(726, 554, 130, 2.4)].join(""),
  },
  middle: {
    space: 752, cool: 0.6,
    ground: [[[78, 312], [180, 290], [420, 340], [424, 392], [250, 420], [92, 374]], [[10, 420], [80, 384], [270, 480], [160, 540], [12, 470]], [[330, 440], [430, 390], [540, 420], [500, 500], [380, 520]]],
    roofs: [[[222, 172], [300, 96], [366, 116], [436, 190], [420, 204], [352, 134], [300, 220], [270, 214]], [[510, 70], [560, 36], [604, 92], [540, 96]], [[470, 272], [520, 250], [700, 262], [722, 292], [660, 290], [646, 262], [520, 262]], [[540, 214], [620, 196], [690, 250], [560, 248]], [[660, 358], [724, 352], [736, 372], [668, 378]], [[274, 90], [312, 88], [312, 106], [276, 108]]],
    decor: () => [garland([[228, 190], [296, 132], [350, 130]], { r: 4, sag: 4, step: 22 }), garland([[350, 132], [392, 176], [432, 202]], { r: 4, sag: 4, step: 22 }), garland([[478, 290], [560, 296], [650, 306], [712, 298]], { r: 4, sag: 5, step: 22 }), glow(562, 362, 80), glow(256, 238, 30), glow(318, 244, 30), tree(440, 350, 130), flakes(752, 554, 130, 2.4)].join(""),
  },
  advanced: {
    space: 734, cool: 0.45, horizon: 0.34,
    sky: [[[0, 0], [734, 0], [734, 165], [690, 130], [650, 160], [590, 60], [540, 130], [480, 110], [418, 20], [372, 105], [320, 35], [270, 135], [230, 190], [160, 175], [100, 210], [0, 200]]],
    ground: [[[180, 430], [320, 370], [420, 380], [330, 450], [240, 480], [170, 470]]],
    roofs: [[[262, 140], [304, 36], [346, 140]], [[376, 110], [414, 20], [456, 112]], [[544, 134], [592, 56], [640, 138]], [[640, 190], [674, 118], [712, 194]], [[340, 162], [362, 122], [392, 164]], [[420, 132], [530, 128], [552, 176], [418, 178]], [[478, 204], [520, 190], [590, 228], [480, 232]], [[180, 262], [204, 224], [232, 264]], [[64, 372], [130, 306], [232, 350], [218, 388], [150, 336], [96, 392]], [[222, 362], [262, 340], [282, 392], [238, 388]], [[66, 214], [96, 196], [126, 232], [80, 236]], [[130, 176], [240, 190], [190, 120], [110, 130]]],
    decor: () => [garland([[232, 322], [300, 320], [360, 334], [420, 300]], { r: 3.6, sag: 7, step: 20 }), garland([[420, 300], [500, 310], [590, 300], [690, 270]], { r: 3.6, sag: 8, step: 20 }), garland([[70, 376], [146, 322], [228, 366]], { r: 3.6, sag: 4, step: 18 }), glow(354, 362, 46), glow(196, 420, 42), glow(132, 424, 30), glow(400, 250, 60, 0.6), tree(462, 402, 126), flakes(734, 554, 130, 2.4)].join(""),
  },
};

async function main() {
  const bImg = await winterize("kingdom-lobby/lobby-banner.webp", banner);
  const big = await (await compose(bImg, banner, bannerDecor())).png().toBuffer();
  await save(sharp(big), "lobby-banner");
  await save(sharp(big).resize(680), "lobby-banner-sm", 78);

  for (const [id, scene] of Object.entries(card)) {
    const img = await winterize(`kingdom-lobby/kingdom-${id}.webp`, scene);
    await save(await compose(img, scene, scene.decor()), `kingdom-${id}`);
  }

  const scroll = { space: 504, cool: 0.35, hue: 55, roofs: [[[236, 100], [270, 34], [306, 100]], [[196, 88], [222, 68], [236, 100]], [[300, 108], [318, 72], [340, 110]], [[334, 96], [350, 72], [364, 100]]] };
  await save(await compose(await winterize("kingdom-lobby/new-kingdom.webp", scroll), scroll, garland([[196, 112], [250, 110], [304, 118], [358, 110]], { r: 2.4, sag: 4, step: 12 }) + tree(154, 176, 72)), "new-kingdom", 82);

  // широкий баннер без нарисованного текста: овечки слева, нарядное королевство вдали справа (заголовок кладёт HTML)
  const hero = {
    space: 1092, horizon: 0.42,
    sky: [[[0, 0], [1092, 0], [1092, 130], [960, 100], [830, 165], [700, 190], [600, 160], [480, 150], [300, 125], [180, 150], [0, 110]]],
    keep: [[[190, 415], [300, 320], [325, 262], [306, 215], [318, 165], [352, 130], [325, 95], [345, 84], [376, 102], [388, 78], [410, 96], [440, 62], [456, 90], [488, 92], [480, 135], [515, 160], [552, 195], [545, 225], [520, 245], [535, 300], [565, 320], [580, 290], [556, 240], [566, 205], [598, 190], [640, 146], [695, 146], [745, 180], [768, 232], [738, 270], [740, 305], [868, 398], [840, 440], [660, 455], [500, 440], [260, 445]]],
    roofs: [[[0, 215], [40, 150], [120, 205], [60, 220]]],
  };
  const hImg = await winterize("kingdom-concept/banner.webp", { ...hero, space: 546, sky: hero.sky.map((p) => p.map(([x, y]) => [x / 2, y / 2])), keep: hero.keep.map((p) => p.map(([x, y]) => [x / 2, y / 2])), roofs: hero.roofs.map((p) => p.map(([x, y]) => [x / 2, y / 2])) });
  const heroArt = await (await compose(hImg, { space: 1092 }, [
    fur([[205, 410], [262, 432], [330, 438], [420, 436], [494, 428]], 6.5), fur([[632, 432], [700, 442], [780, 430], [858, 402]], 6.2),
    fur([[345, 262], [400, 280], [450, 280], [505, 268]], 6.6), fur([[590, 280], [640, 292], [700, 284], [735, 262]], 5.6),
    glow(60, 290, 22), glow(96, 300, 18), flakes(1092, 482, 160, 2),
  ].join(""))).png().toBuffer();
  const W = 1092, H = 300, artW = 820;
  const left = await sharp(heroArt).resize(artW, H, { fit: "cover", position: "centre" }).png().toBuffer();
  // нарядный замок вдали: зимняя картинка крепости с мягким левым краем
  const castle = await sharp(path.join(OUT, "kingdom-advanced.webp")).resize(460).extract({ left: 0, top: 12, width: 460, height: H }).ensureAlpha().raw().toBuffer();
  for (let y = 0; y < H; y++) for (let x = 0; x < 460; x++) {
    const i = (y * 460 + x) * 4 + 3;
    castle[i] = Math.round(castle[i] * smooth(0, 170, x));
  }
  const wide = await sharp({ create: { width: W, height: H, channels: 4, background: "#0b1b38" } })
    .composite([{ input: left, left: 0, top: 0 }, { input: castle, raw: { width: 460, height: H, channels: 4 }, left: W - 460, top: 0 }, { input: svg(W, H, DEFS + tree(668, 278, 118) + garland([[0, 6], [180, 16], [360, 4], [540, 18], [720, 6], [900, 18], [1092, 6]], { r: 2.6, sag: 7, step: 16 })) }])
    .png().toBuffer();
  await save(sharp(wide), "banner", 82);
}

main().catch((e) => { console.error(e); process.exit(1); });
