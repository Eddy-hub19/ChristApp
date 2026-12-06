import { useId, type ReactNode } from "react";

/** Иконка викторины в плоском «игровом» стиле остальных игр: раскрытая книга с золотой звездой. */
export default function QuizIcon({ size = 72 }: { size?: number }): ReactNode {
  const uid = useId().replace(/:/g, "");
  const ink = "#1d1830";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id={`${uid}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cdb0ff" />
          <stop offset="1" stopColor="#7a4fd6" />
        </linearGradient>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe590" />
          <stop offset="1" stopColor="#e49a14" />
        </linearGradient>
        <linearGradient id={`${uid}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d2" />
          <stop offset="1" stopColor="#dfbd80" />
        </linearGradient>
      </defs>
      <path d="M4 12c7-3 14-2 20 2v26c-6-4-13-5-20-2z" fill={`url(#${uid}p)`} stroke={ink} strokeOpacity=".55" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M44 12c-7-3-14-2-20 2v26c6-4 13-5 20-2z" fill={`url(#${uid}w)`} stroke={ink} strokeOpacity=".55" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M30 20h8M30 26h8M30 32h6" stroke="#8a7a5a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14 3.500l2.200 4.600 5 .7-3.600 3.500.9 5-4.500-2.400-4.500 2.400.9-5L6.800 8.800l5-.7z" fill={`url(#${uid}g)`} stroke={ink} strokeOpacity=".55" strokeWidth="1.1" strokeLinejoin="round" transform="translate(2 8)" />
      <ellipse cx="9" cy="17" rx="3" ry="1.2" fill="#fff" opacity=".5" transform="rotate(-12 9 17)" />
    </svg>
  );
}
