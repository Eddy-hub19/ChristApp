import { useId } from "react";
import type { Portrait as Spec } from "@/content/biblePeople/types";

const GOLD = "#ffd978";

function Emblem({ kind }: { kind: Spec["emblem"] }) {
  switch (kind) {
    case "stars":
      return (
        <g fill={GOLD}>
          {[[26, 30, 3.4], [48, 16, 2], [164, 24, 2.6], [178, 52, 3.6], [22, 66, 2], [146, 46, 1.6], [62, 40, 1.4]].map(([x, y, r]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y - r * 2}L${x + r / 2} ${y - r / 2}L${x + r * 2} ${y}L${x + r / 2} ${y + r / 2}L${x} ${y + r * 2}L${x - r / 2} ${y + r / 2}L${x - r * 2} ${y}L${x - r / 2} ${y - r / 2}Z`} />
          ))}
        </g>
      );
    case "coat":
      return (
        <g strokeWidth="6" fill="none" strokeLinecap="round">
          {["#e5484d", "#f5a524", "#ffe066", "#46a758", "#3e8ae0", "#8e4ec6"].map((c, i) => (
            <path key={c} stroke={c} d={`M${18 + i * 6} 190Q${30 + i * 6} 172 ${36 + i * 6} 148`} />
          ))}
        </g>
      );
    case "tablets":
      return (
        <g fill="#b9b2a6" stroke="#6d665c" strokeWidth="2">
          <path d="M128 196v-34a14 14 0 0 1 28 0v34zM156 196v-34a14 14 0 0 1 28 0v34z" />
          <path fill="none" d="M134 165h16M134 173h16M134 181h16M162 165h16M162 173h16M162 181h16" />
        </g>
      );
    case "harp":
      return (
        <g stroke={GOLD} fill="none" strokeLinecap="round">
          <path strokeWidth="5" d="M146 192V138q28 2 36 26q4 20-36 28" />
          <path strokeWidth="1.5" d="M154 143v45M162 147v38M170 154v27" />
        </g>
      );
    case "fire":
      return (
        <g>
          <path fill="#ff7a2f" d="M162 72q-20-16-4-42q2 14 10 16q-4-24 16-38q-4 22 10 38q12 20-8 30z" />
          <path fill={GOLD} d="M172 68q-10-10 2-26q2 10 8 14q8 8-2 14z" />
        </g>
      );
    case "crown":
      return <path fill={GOLD} d="M144 182l-4-30 14 12 10-18 10 18 14-12-4 30zM142 186h44v8h-44z" />;
    case "water":
      return (
        <g stroke="#9fe3f0" strokeWidth="4" fill="none" strokeLinecap="round">
          {[172, 184, 196].map((y) => (
            <path key={y} d={`M6 ${y}q12-9 24 0t24 0t24 0`} />
          ))}
        </g>
      );
    case "keys":
      return (
        <g stroke={GOLD} strokeWidth="5" fill="none" strokeLinecap="round">
          <circle cx="160" cy="150" r="11" />
          <path d="M160 161v34M160 186h10M160 195h8" />
          <circle cx="178" cy="160" r="9" />
          <path d="M175 169l-7 26M171 185l8 3" />
        </g>
      );
    case "scroll":
      return (
        <g fill="#f3e3bd" stroke="#8a6a35" strokeWidth="2">
          <rect x="140" y="152" width="42" height="40" />
          <rect x="134" y="146" width="54" height="10" rx="5" />
          <rect x="134" y="188" width="54" height="10" rx="5" />
          <path fill="none" d="M148 164h26M148 172h26M148 180h18" />
        </g>
      );
    case "book":
      return (
        <g stroke="#8a6a35" strokeWidth="2">
          <path fill="#f8ecd0" d="M162 162q-14-10-30-4v34q16-6 30 4q14-10 30-4v-34q-16-6-30 4zM162 162v34" />
        </g>
      );
    case "dawn":
      return (
        <g stroke={GOLD} strokeWidth="3" strokeLinecap="round">
          <path d="M100 6v14M54 18l8 12M146 18l-8 12M22 48l13 8M178 48l-13 8" />
        </g>
      );
    case "gift":
      return (
        <g fill={GOLD} stroke="#8a6a35" strokeWidth="2">
          <path d="M146 166q-16 30 16 30t16-30q-6-6-16-6t-16 6z" />
          <path fill="none" d="M150 160l-4-10 16 6 16-6-4 10" />
        </g>
      );
  }
}

/** Векторный портрет в едином стиле: различаются палитра, волосы, борода, убор и символ. */
export default function Portrait({ spec, className }: { spec: Spec; className?: string }) {
  const id = useId().replace(/:/g, "");
  const { sky, skin, hair, robe, trim, beard, head, emblem } = spec;
  const headColor = spec.headColor ?? trim;
  const woman = head === "veil" || head === "crownVeil";
  return (
    <svg className={className} viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
        <radialGradient id={`glow${id}`}>
          <stop offset="0.35" stopColor="#ffe7ae" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffe7ae" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#sky${id})`} />
      <circle cx="100" cy="82" r="74" fill={`url(#glow${id})`} />
      {/* волосы или покрывало за головой */}
      {woman || head === "shawl" ? (
        <path fill={headColor} d="M100 32c-38 0-52 30-52 68c0 34-10 52-18 66h140c-8-14-18-32-18-66c0-38-14-68-52-68z" />
      ) : (
        <path fill={hair} d="M100 38c-30 0-42 22-42 50c0 20-4 30-8 40h100c-4-10-8-20-8-40c0-28-12-50-42-50z" />
      )}
      <path fill={robe} d="M28 200c4-44 30-60 72-60s68 16 72 60z" />
      <path fill="none" stroke={trim} strokeWidth="7" d="M76 144q24 30 48 0" />
      <path fill={skin} d="M86 112h28v34q-14 14-28 0z" />
      <ellipse cx="100" cy="88" rx="31" ry="37" fill={skin} />
      {beard !== "none" ? (
        <path fill={hair} d={beard === "long" ? "M69 90q3 30 17 33q14-9 28 0q14-3 17-33q4 52-12 74q-10 14-19 18q-9-4-19-18q-16-22-12-74z" : "M69 90q3 26 17 28q14-8 28 0q14-2 17-28q2 40-31 46q-33-6-31-46z"} />
      ) : null}
      <g stroke="#2a1a12" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M82 86q5-4 10 0M108 86q5-4 10 0" />
        <path strokeWidth="1.8" d="M80 78q7-5 14-1M106 77q7-4 14 1M100 90v10l-4 3" />
        <path stroke={beard === "none" ? "#8a3f34" : "#3a1f18"} d="M91 111q9 6 18 0" />
      </g>
      {head === "bare" ? <path fill={hair} d="M69 82q0-36 31-36t31 36q-10-20-31-20t-31 20z" /> : null}
      {head === "shawl" || head === "veil" ? <path fill={headColor} d="M66 88q-4-48 34-48t34 48q-8-30-34-30t-34 30z" /> : null}
      {head === "shawl" ? <path fill="none" stroke={trim} strokeWidth="5" d="M69 66q31-18 62 0" /> : null}
      {head === "crownVeil" ? <path fill={headColor} d="M66 88q-4-48 34-48t34 48q-8-30-34-30t-34 30z" /> : null}
      {head === "crown" ? <path fill={hair} d="M69 82q0-36 31-36t31 36q-10-20-31-20t-31 20z" /> : null}
      {head === "crown" || head === "crownVeil" ? <path fill={GOLD} stroke="#8a6a35" strokeWidth="1.5" d="M72 60l-4-30 17 14 15-22 15 22 17-14-4 30q-28-9-52 0z" /> : null}
      <Emblem kind={emblem} />
    </svg>
  );
}
