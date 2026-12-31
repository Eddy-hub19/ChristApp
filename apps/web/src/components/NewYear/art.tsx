/* Художественные объекты события - собственные векторные рисунки. Все игрушки в квадрате -50…50. */

const Cap = () => (
  <>
    <circle cy="-37" r="5" fill="none" stroke="url(#ny-gold)" strokeWidth="3" />
    <rect x="-9" y="-33" width="18" height="10" rx="3" fill="url(#ny-gold)" />
  </>
);

const Ball = ({ fill }: { fill: string }) => (
  <>
    <Cap />
    <circle cy="6" r="32" fill={`url(#${fill})`} />
    <path d="M-29 4Q0 18 29 4" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="4" />
    <path d="M-26 14Q0 28 26 14" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="2" />
    <ellipse cx="-12" cy="-8" rx="9" ry="6" fill="#fff" opacity=".65" transform="rotate(-35 -12 -8)" />
  </>
);

const Gift = ({ fill, ribbon }: { fill: string; ribbon: string }) => (
  <>
    <rect x="-34" y="-10" width="68" height="48" rx="4" fill={`url(#${fill})`} />
    <rect x="-39" y="-22" width="78" height="17" rx="4" fill={`url(#${fill})`} />
    <rect x="-39" y="-22" width="78" height="17" rx="4" fill="#fff" opacity=".14" />
    <rect x="-7" y="-22" width="14" height="60" fill={ribbon} />
    <path d="M0 -23C-26 -48 -36 -24 0 -23C36 -24 26 -48 0 -23Z" fill={ribbon} stroke="#000" strokeOpacity=".15" />
    <circle cy="-23" r="6" fill={ribbon} stroke="#000" strokeOpacity=".2" />
  </>
);

const Garland = ({ children, wire = "#1d3b2a" }: { children: React.ReactNode; wire?: string }) => (
  <>
    <path d="M-48 -12Q0 30 48 -12" fill="none" stroke={wire} strokeWidth="2.5" />
    {children}
  </>
);
const BEADS = [-42, -28, -14, 0, 14, 28, 42];
const sag = (x: number) => -12 + 21 * (1 - (x / 48) ** 2);

const BALL_COLORS: [string, string, string][] = [
  ["ny-red", "#ff8f86", "#a40f23"],
  ["ny-gold", "#fff0b0", "#b07a12"],
  ["ny-blue", "#8fc4ff", "#163f9e"],
  ["ny-silver", "#ffffff", "#8b9bb4"],
  ["ny-green", "#8fe3a8", "#126337"],
  ["ny-purple", "#cfa6f5", "#532a92"],
  ["ny-wood", "#e6b77c", "#86522a"],
];

/** Один раз на сцену: градиенты и все украшения как <symbol>. */
export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden focusable="false">
      <defs>
        {BALL_COLORS.map(([id, light, dark]) => (
          <radialGradient key={id} id={id} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor={light} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
        ))}
        <radialGradient id="ny-glow">
          <stop offset="0" stopColor="#ffe6a3" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffe6a3" stopOpacity="0" />
        </radialGradient>
      </defs>
      <symbol id="ny-ball-red" viewBox="-50 -50 100 100"><Ball fill="ny-red" /></symbol>
      <symbol id="ny-ball-gold" viewBox="-50 -50 100 100"><Ball fill="ny-gold" /></symbol>
      <symbol id="ny-ball-blue" viewBox="-50 -50 100 100"><Ball fill="ny-blue" /></symbol>
      <symbol id="ny-ball-silver" viewBox="-50 -50 100 100"><Ball fill="ny-silver" /></symbol>
      <symbol id="ny-snowflake" viewBox="-50 -50 100 100">
        <g stroke="#e8f6ff" strokeWidth="5" strokeLinecap="round" fill="none">
          {[0, 60, 120].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0 -38V38M-10 -32L0 -22L10 -32M-10 32L0 22L10 32" />
          ))}
        </g>
        <circle r="7" fill="url(#ny-silver)" />
      </symbol>
      <symbol id="ny-star" viewBox="-50 -50 100 100">
        <path d="M0 -40L11 -13L40 -11L18 8L25 37L0 21L-25 37L-18 8L-40 -11L-11 -13Z" fill="url(#ny-gold)" stroke="#fff3c4" strokeWidth="3" strokeLinejoin="round" />
      </symbol>
      <symbol id="ny-angel" viewBox="-50 -50 100 100">
        <path d="M-8 -2C-46 -30 -48 20 -12 18ZM8 -2C46 -30 48 20 12 18Z" fill="url(#ny-silver)" />
        <path d="M0 -10L22 38H-22Z" fill="#fdf6e8" stroke="url(#ny-gold)" strokeWidth="3" strokeLinejoin="round" />
        <circle cy="-19" r="11" fill="#f4cfa8" />
        <path d="M-11 -21Q0 -37 11 -21Q0 -27 -11 -21Z" fill="url(#ny-wood)" />
        <ellipse cy="-36" rx="11" ry="3.5" fill="none" stroke="url(#ny-gold)" strokeWidth="3" />
      </symbol>
      <symbol id="ny-bell" viewBox="-50 -50 100 100">
        <circle cy="-36" r="5" fill="none" stroke="url(#ny-gold)" strokeWidth="3" />
        <path d="M0 -30C-24 -28 -18 6 -34 24H34C18 6 24 -28 0 -30Z" fill="url(#ny-gold)" />
        <rect x="-37" y="22" width="74" height="7" rx="3.5" fill="url(#ny-gold)" />
        <circle cy="35" r="7" fill="url(#ny-wood)" />
        <path d="M0 -28C-22 -44 -30 -18 0 -28C30 -18 22 -44 0 -28Z" fill="url(#ny-red)" />
      </symbol>
      <symbol id="ny-bible" viewBox="-50 -50 100 100">
        <rect x="-27" y="-34" width="56" height="70" rx="5" fill="url(#ny-wood)" />
        <rect x="-22" y="30" width="48" height="6" fill="#f7eeda" />
        <rect x="-31" y="-36" width="54" height="68" rx="5" fill="url(#ny-red)" />
        <path d="M-4 -24V14M-15 -13H7" stroke="url(#ny-gold)" strokeWidth="7" strokeLinecap="round" />
      </symbol>
      <symbol id="ny-cross" viewBox="-50 -50 100 100">
        <circle cy="-39" r="5" fill="none" stroke="url(#ny-gold)" strokeWidth="3" />
        <path d="M-8 -32H8V-12H28V4H8V40H-8V4H-28V-12H-8Z" fill="url(#ny-gold)" stroke="#fff3c4" strokeWidth="2" strokeLinejoin="round" />
        <circle cy="-4" r="5" fill="url(#ny-red)" />
      </symbol>
      <symbol id="ny-sheep" viewBox="-50 -50 100 100">
        <path d="M-18 22V36M14 22V36" stroke="#4a3b33" strokeWidth="7" strokeLinecap="round" />
        <g fill="#fbf7ee">
          {[[-24, 4, 14], [-12, -12, 17], [8, -12, 16], [20, 4, 14], [4, 14, 18], [-16, 16, 14]].map(([x, y, r]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
        <ellipse cx="17" cy="4" rx="17" ry="15" fill="#5c4a40" />
        <circle cx="12" cy="1" r="3" fill="#fff" />
        <circle cx="24" cy="1" r="3" fill="#fff" />
        <ellipse cx="18" cy="11" rx="4" ry="2.5" fill="#f2b5ad" />
        <path d="M-2 -26L4 -36L10 -26Z" fill="url(#ny-red)" />
        <circle cx="4" cy="-37" r="3.5" fill="#fff" />
      </symbol>
      <symbol id="ny-crown" viewBox="-50 -50 100 100">
        <path d="M-34 24L-38 -20L-17 -2L0 -30L17 -2L38 -20L34 24Z" fill="url(#ny-gold)" stroke="#fff3c4" strokeWidth="2" strokeLinejoin="round" />
        <rect x="-34" y="22" width="68" height="12" rx="4" fill="url(#ny-gold)" />
        <circle cy="28" r="4.5" fill="url(#ny-red)" />
        <circle cx="-20" cy="28" r="3.5" fill="url(#ny-blue)" />
        <circle cx="20" cy="28" r="3.5" fill="url(#ny-green)" />
        {[[-38, -22], [0, -32], [38, -22]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="5" fill="url(#ny-silver)" />
        ))}
      </symbol>
      <symbol id="ny-horse" viewBox="-50 -50 100 100">
        <path d="M-40 32Q0 46 40 30" fill="none" stroke="url(#ny-red)" strokeWidth="6" strokeLinecap="round" />
        <path d="M-20 14L-28 34M12 14L22 33" stroke="url(#ny-wood)" strokeWidth="8" strokeLinecap="round" />
        <path d="M-30 -2Q-28 18 -6 16H14Q24 14 22 -2L30 -18L40 -14L42 -26L26 -38L16 -30L8 -8H-20Q-34 -12 -40 4Z" fill="url(#ny-wood)" />
        <path d="M24 -36Q12 -30 8 -10" fill="none" stroke="#5a3318" strokeWidth="5" strokeLinecap="round" />
        <circle cx="28" cy="-27" r="2.5" fill="#2b1a0e" />
      </symbol>
      <symbol id="ny-house" viewBox="-50 -50 100 100">
        <rect x="-28" y="-4" width="56" height="42" rx="3" fill="url(#ny-wood)" />
        <path d="M-37 0L0 -36L37 0Z" fill="url(#ny-wood)" />
        <path d="M-37 0L0 -36L37 0Q28 -2 24 -7Q18 0 10 -20Q4 -20 0 -28Q-8 -18 -14 -16Q-20 2 -26 -6Q-30 2 -37 0Z" fill="#fff" />
        <rect x="-8" y="14" width="16" height="24" rx="8" fill="#6b3a1c" stroke="#fff" strokeWidth="2.5" />
        {[-19, 19].map((x) => (
          <rect key={x} x={x - 6} y="8" width="12" height="12" rx="2" fill="#ffd97a" stroke="#fff" strokeWidth="2.5" />
        ))}
      </symbol>
      <symbol id="ny-bow" viewBox="-50 -50 100 100">
        <path d="M0 0L-22 38L-8 32L0 40L4 8ZM0 0L22 38L8 32L0 40L-4 8Z" fill="url(#ny-red)" />
        <path d="M0 0C-40 -34 -52 22 0 0C52 22 40 -34 0 0Z" fill="url(#ny-red)" stroke="#ffb3ad" strokeWidth="2" />
        <circle r="9" fill="url(#ny-gold)" />
      </symbol>
      <symbol id="ny-gift-red" viewBox="-50 -50 100 100"><Gift fill="ny-red" ribbon="#ffd873" /></symbol>
      <symbol id="ny-gift-blue" viewBox="-50 -50 100 100"><Gift fill="ny-blue" ribbon="#eef4ff" /></symbol>
      <symbol id="ny-gift-green" viewBox="-50 -50 100 100"><Gift fill="ny-green" ribbon="#e2455a" /></symbol>
      <symbol id="ny-gift-gold" viewBox="-50 -50 100 100"><Gift fill="ny-gold" ribbon="#b3122c" /></symbol>
      <symbol id="ny-gift-purple" viewBox="-50 -50 100 100"><Gift fill="ny-purple" ribbon="#ffd873" /></symbol>
      <symbol id="ny-gift-white" viewBox="-50 -50 100 100"><Gift fill="ny-silver" ribbon="#c4263c" /></symbol>
      <symbol id="ny-lights-warm" viewBox="-50 -50 100 100">
        <Garland>
          {BEADS.map((x) => (
            <g key={x}>
              <circle cx={x} cy={sag(x) + 7} r="11" fill="url(#ny-glow)" />
              <ellipse cx={x} cy={sag(x) + 7} rx="4" ry="6" fill="#ffe08a" />
            </g>
          ))}
        </Garland>
      </symbol>
      <symbol id="ny-lights-color" viewBox="-50 -50 100 100">
        <Garland>
          {BEADS.map((x, i) => (
            <ellipse key={x} cx={x} cy={sag(x) + 7} rx="5" ry="7" fill={["#ff5a6e", "#ffd54a", "#4fd6a0", "#4fa8ff"][i % 4]} />
          ))}
        </Garland>
      </symbol>
      <symbol id="ny-beads-gold" viewBox="-50 -50 100 100">
        <Garland wire="#8a6516">
          {[...BEADS, -35, -21, -7, 7, 21, 35].map((x) => (
            <circle key={x} cx={x} cy={sag(x)} r="5.5" fill="url(#ny-gold)" />
          ))}
        </Garland>
      </symbol>
      <symbol id="ny-tinsel-silver" viewBox="-50 -50 100 100">
        <path d="M-48 -12Q0 30 48 -12" fill="none" stroke="#dbe6f5" strokeWidth="9" strokeDasharray="2 3" />
        <path d="M-48 -12Q0 30 48 -12" fill="none" stroke="#fff" strokeWidth="3" />
      </symbol>
    </svg>
  );
}

/** Крона: ярусы снизу вверх, каждый со снегом по краю. */
function tier(top: number, bottom: number, half: number) {
  const points = 7;
  let hem = "";
  for (let i = 0; i <= points; i++) {
    const x = 500 + half - (2 * half * i) / points;
    const y = bottom - (i === 0 || i === points ? 26 : 0);
    hem += i === 0 ? `L${x} ${y}` : `Q${x + half / points} ${bottom + 30} ${x} ${y}`;
  }
  return `M500 ${top}Q${500 + half * 0.35} ${(top + bottom) / 2} ${500 + half} ${bottom - 26}${hem.slice(hem.indexOf("Q"))}Q${500 - half * 0.35} ${(top + bottom) / 2} 500 ${top}Z`;
}

const TIERS: [number, number, number][] = [
  [560, 945, 400],
  [420, 780, 330],
  [300, 620, 260],
  [200, 470, 190],
  [128, 330, 118],
];

const TWINKLES = Array.from({ length: 46 }, (_, i) => {
  const y = 230 + ((i * 149) % 690);
  const half = (370 * (y - 130)) / 810 - 20;
  return { x: 500 + ((((i * 73) % 100) / 100) * 2 - 1) * half, y, delay: (i % 9) * 0.3 };
});

export function TreeArt({ lit, twinkleClass, starClass }: { lit: boolean; twinkleClass: string; starClass: string }) {
  return (
    <g>
      <ellipse cx="500" cy="1020" rx="470" ry="150" fill="#dfeaff" opacity=".9" />
      <ellipse cx="500" cy="1060" rx="500" ry="140" fill="#f4f8ff" />
      <rect x="462" y="925" width="76" height="75" rx="10" fill="#4b2e1c" />
      {TIERS.map(([top, bottom, half]) => (
        <g key={top}>
          <path d={tier(top, bottom, half)} fill="#0f4a33" />
          <path d={tier(top + 12, bottom - 20, half * 0.82)} fill="#16633f" opacity=".85" />
          <path d={`M${500 - half + 18} ${bottom - 24}Q${500 - half * 0.5} ${bottom + 6} ${500 - half * 0.2} ${bottom - 8}Q500 ${bottom + 14} ${500 + half * 0.2} ${bottom - 8}Q${500 + half * 0.5} ${bottom + 6} ${500 + half - 18} ${bottom - 24}`} fill="none" stroke="#eef6ff" strokeWidth="11" strokeLinecap="round" opacity=".85" />
        </g>
      ))}
      {TWINKLES.map((t, i) => (
        <circle key={i} className={twinkleClass} cx={t.x} cy={t.y} r={lit ? 9 : 5} fill={["#ffe08a", "#ffd0d6", "#cfeaff"][i % 3]} style={{ animationDelay: `${t.delay}s` }} />
      ))}
      <g className={starClass} data-lit={lit || undefined}>
        <circle cx="500" cy="118" r={lit ? 120 : 62} fill="url(#ny-glow)" />
        <use href="#ny-star" x="440" y="58" width="120" height="120" />
      </g>
    </g>
  );
}

/** Ночная деревня за ёлкой: небо, звёзды, холмы, дома с тёплыми окнами и фонари. */
export function VillageArt({ className }: { className: string }) {
  const house = (x: number, y: number, w: number, color: string) => (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      <rect width={w} height={w * 0.7} fill={color} />
      <path d={`M${-w * 0.14} 4L${w / 2} ${-w * 0.45}L${w * 1.14} 4Z`} fill="#2a1d33" />
      <path d={`M${-w * 0.14} 4L${w / 2} ${-w * 0.45}L${w * 1.14} 4Q${w * 0.8} -8 ${w / 2} ${-w * 0.3}Q${w * 0.2} -8 ${-w * 0.14} 4Z`} fill="#eef5ff" />
      {[0.18, 0.62].map((p) => (
        <g key={p}>
          <rect x={w * p - 6} y={w * 0.16} width={w * 0.2 + 12} height={w * 0.2 + 12} fill="#ffcc66" opacity=".22" rx="8" />
          <rect x={w * p} y={w * 0.16 + 6} width={w * 0.2} height={w * 0.2} rx="3" fill="#ffd473" />
        </g>
      ))}
    </g>
  );
  return (
    <svg className={className} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="ny-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#060b24" />
          <stop offset=".6" stopColor="#12235a" />
          <stop offset="1" stopColor="#2c3f7c" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#ny-sky)" />
      {Array.from({ length: 90 }, (_, i) => (
        <circle key={i} cx={(i * 389) % 1600} cy={(i * 157) % 520} r={1 + (i % 3) * 0.6} fill="#fff" opacity={0.35 + (i % 5) * 0.13} />
      ))}
      <circle cx="1340" cy="120" r="46" fill="#fdf3cf" />
      <circle cx="1362" cy="106" r="42" fill="#0e1a47" />
      <path d="M0 620Q260 500 560 610T1100 590T1600 560V900H0Z" fill="#8fa6d8" opacity=".5" />
      {house(70, 640, 150, "#6b4252")}
      {house(280, 690, 110, "#4d3b63")}
      {house(450, 650, 90, "#5b4a3c")}
      {house(1060, 655, 95, "#4a4a6e")}
      {house(1220, 690, 120, "#5d3f48")}
      {house(1420, 635, 145, "#4f4165")}
      <path d="M0 790Q300 720 700 800T1600 760V900H0Z" fill="#dbe7ff" />
      {[230, 610, 990, 1390].map((x) => (
        <g key={x}>
          <rect x={x - 4} y="690" width="8" height="120" fill="#1b1626" />
          <circle cx={x} cy="680" r="46" fill="#ffd27a" opacity=".18" />
          <rect x={x - 11} y="664" width="22" height="30" rx="5" fill="#ffd873" stroke="#1b1626" strokeWidth="4" />
        </g>
      ))}
      <path d="M0 850Q400 810 800 855T1600 830V900H0Z" fill="#f5f8ff" />
    </svg>
  );
}
