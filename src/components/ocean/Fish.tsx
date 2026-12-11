import styles from "./Fish.module.css";

export type FishColor = "pink" | "blue";

/** Pink is the main colour; blue is the light periwinkle second colour (--color-sea2). */
const PALETTES: Record<
  FishColor,
  { body: string; fin: string; belly: string; face: string; blush: string }
> = {
  pink: {
    body: "#ffaad3",
    fin: "#ff8cc3",
    belly: "#ffe3f1",
    face: "#5c2134",
    blush: "#ff6fb5",
  },
  blue: {
    body: "#b9c8ff",
    fin: "#97aaf5",
    belly: "#eef1ff",
    face: "#3a3f7a",
    blush: "#ff9fcf",
  },
};

/**
 * A small round cartoon fish facing right, in the same style as the jellyfish
 * (face, blush, glossy highlight). Its tail wiggles. Purely decorative.
 */
export function FishSvg({
  color,
  className,
}: {
  color: FishColor;
  className?: string;
}) {
  const p = PALETTES[color];
  return (
    <svg
      viewBox="0 0 64 44"
      className={className}
      focusable="false"
      aria-hidden="true"
    >
      <path
        className={styles.tail}
        d="M17 22C10 14 6 10 3 9c2 7 2 19 0 26 3-1 7-5 14-13Z"
        fill={p.fin}
      />
      <path d="M24 11C28 2 38 2 43 10Z" fill={p.fin} />
      <ellipse cx="35" cy="23" rx="21" ry="15" fill={p.body} />
      <ellipse cx="37" cy="29" rx="13" ry="6.5" fill={p.belly} opacity="0.7" />
      <ellipse
        cx="29"
        cy="15"
        rx="6"
        ry="3"
        fill="#fff"
        opacity="0.65"
        transform="rotate(-20 29 15)"
      />
      <path
        className={styles.fin}
        d="M31 25c-4 1-7 4-7 7 4-1 7-3 7-7Z"
        fill={p.fin}
        opacity="0.85"
      />
      <circle cx="45" cy="19" r="3.4" fill={p.face} />
      <circle cx="46.2" cy="17.8" r="1.1" fill="#fff" />
      <circle cx="44" cy="26" r="3.2" fill={p.blush} opacity="0.45" />
      <path
        d="M50.5 24.5q2 1.8 4 0"
        stroke={p.face}
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
