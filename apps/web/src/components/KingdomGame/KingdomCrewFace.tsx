import type { ReactNode } from "react";
import type { Speaker } from "./kingdomCrew";

/** Голова овечки: шерсть, мордочка, уши и глаза; поверх - приметы персонажа. */
const sheep = (face: string, children: ReactNode) => (
  <>
    {[[24, 58, 8], [40, 62, 9], [20, 44, 8], [44, 46, 8], [32, 60, 10]].map(([cx, cy, r]) => (
      <circle key={`n${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#f4efe4" />
    ))}
    <ellipse cx="13" cy="33" rx="9" ry="5" fill={face} transform="rotate(24 13 33)" />
    <ellipse cx="51" cy="33" rx="9" ry="5" fill={face} transform="rotate(-24 51 33)" />
    <ellipse cx="32" cy="35" rx="16" ry="19" fill={face} />
    {[[20, 21, 8], [32, 17, 10], [44, 21, 8]].map(([cx, cy, r]) => (
      <circle key={`w${cx}`} cx={cx} cy={cy} r={r} fill="#fbf7ee" />
    ))}
    {[25, 39].map((cx) => (
      <g key={cx}>
        <circle cx={cx} cy="32" r="4" fill="#fff" />
        <circle cx={cx + 0.6} cy="32.6" r="2.3" fill="#1d1612" />
        <circle cx={cx + 1.4} cy="31.6" r="0.8" fill="#fff" />
      </g>
    ))}
    <ellipse cx="32" cy="45" rx="9" ry="6.5" fill="#d9b9a2" />
    <path d="M28.5 43.5l2 1.6M35.5 43.5l-2 1.6M32 45.5v3M28.5 49q3.5 2.4 7 0" stroke="#4a3226" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    {children}
  </>
);

const FACES: Record<Speaker, ReactNode> = {
  // боцман: фуражка с якорем, густые брови, борода из шерсти и красный платок
  bosun: sheep(
    "#4a3b32",
    <>
      <path d="M19 25l12 3M45 25l-12 3" stroke="#efe8da" strokeWidth="3" strokeLinecap="round" />
      {[[20, 47, 5], [24, 53, 6], [32, 55, 7], [40, 53, 6], [44, 47, 5]].map(([cx, cy, r]) => (
        <circle key={`b${cx}`} cx={cx} cy={cy} r={r} fill="#d9d3c6" />
      ))}
      <path d="M22 58l10 8 10-8z" fill="#c0392b" />
      <path d="M14 18q18-15 36 0l-2 5H16z" fill="#23395d" />
      <path d="M15 22q17 6 34 0v3q-17 6-34 0z" fill="#141f33" />
      <path d="M32 9v10M28 12h8M27 16q5 6 10 0" stroke="#e8c35a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>,
  ),
  // юнга: синяя шапочка с помпоном и тельняшка
  boy: sheep(
    "#6a5446",
    <>
      <path d="M15 66q2-12 17-12t17 12z" fill="#f4efe4" />
      <path d="M18 60h28M16 64h32" stroke="#2e6da4" strokeWidth="2.6" />
      <path d="M17 20q15-18 30 0z" fill="#2e6da4" />
      <path d="M16 20h32" stroke="#f4efe4" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="32" cy="7" r="4.5" fill="#e5483d" />
      {[19, 45].map((cx) => (
        <circle key={cx} cx={cx} cy="41" r="2.6" fill="#e89a8c" opacity="0.75" />
      ))}
    </>,
  ),
  // кок: колпак, усы и платок
  cook: sheep(
    "#54423a",
    <>
      <path d="M32 47q-7-5-13 1 7 1 13-1 6 2 13 1-6-6-13-1z" fill="#2c1f18" />
      <path d="M21 56l11 9 11-9z" fill="#d99a2b" />
      <path d="M19 22v-7q-8-1-6-8 3-6 11-3 3-6 9-4 7-1 8 5 9-3 11 3 1 7-7 7v7z" fill="#fff" stroke="#cfc8ba" strokeWidth="1.2" />
      <path d="M19 19h26" stroke="#cfc8ba" strokeWidth="1.4" />
    </>,
  ),
  parrot: (
    <>
      <path d="M14 66q-2-30 14-34t22 34z" fill="#2f9e58" />
      <path d="M40 46q14 6 10 20H36z" fill="#247a44" />
      <circle cx="31" cy="30" r="18" fill="#d9362f" />
      <path d="M28 13q4-12 14-10-6 3-5 11" fill="#e8b32f" />
      <circle cx="36" cy="27" r="7" fill="#fbf7ee" />
      <circle cx="37" cy="27.5" r="3" fill="#1d1612" />
      <path d="M43 30q14 0 11 16-3-7-12-6z" fill="#f0c24a" />
      <path d="M43 39q7 1 8 5-5 3-9-1z" fill="#3b2f28" />
    </>
  ),
};

/** Портрет говорящего в субтитрах экипажа. */
export default function KingdomCrewFace({ who, className }: { who: Speaker; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 66" aria-hidden focusable="false">
      {FACES[who]}
    </svg>
  );
}
