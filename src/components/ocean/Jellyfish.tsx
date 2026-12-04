import type { CSSProperties } from "react";
import styles from "./Ocean.module.css";

export const JELLY_GRADIENT_ID = "ocean-jelly-bell";

type JellyfishProps = {
  /** CSS width, e.g. "clamp(70px, 16vw, 120px)". */
  width: string;
  /** Horizontal start and end of the drift, e.g. "8vw" and "30vw". */
  fromX: string;
  toX: string;
  durationS: number;
  /** Negative to start part-way through the drift. */
  delayS: number;
};

/** A cute pink jellyfish with a face and blush. Purely decorative. */
export function Jellyfish({
  width,
  fromX,
  toX,
  durationS,
  delayS,
}: JellyfishProps) {
  const style = {
    "--jelly-width": width,
    "--jelly-x0": fromX,
    "--jelly-x1": toX,
    "--jelly-duration": `${durationS}s`,
    "--jelly-delay": `${delayS}s`,
  } as CSSProperties;

  return (
    <div className={styles.jelly} style={style} data-testid="jellyfish">
      <svg viewBox="0 0 100 150" focusable="false">
        <g
          className={styles.tentacles}
          fill="none"
          stroke="var(--ocean-jelly)"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.8"
        >
          <path d="M26 58c-6 18 8 30 0 48s6 26 2 38" />
          <path d="M42 60c-4 20 8 32 2 52" />
          <path d="M58 60c4 20-8 32-2 52" />
          <path d="M74 58c6 18-8 30 0 48s-6 26-2 38" />
        </g>
        <g className={styles.bell}>
          <path
            d="M8 58C8 24 28 6 50 6s42 18 42 52c-8-5-14 4-21 0-7 5-14 5-21 0-7 5-14 5-21 0-7 4-13-5-21 0Z"
            fill={`url(#${JELLY_GRADIENT_ID})`}
          />
          <ellipse
            cx="34"
            cy="24"
            rx="9"
            ry="5"
            fill="#fff"
            opacity="0.7"
            transform="rotate(-25 34 24)"
          />
          <circle cx="40" cy="40" r="3" fill="var(--ocean-face)" />
          <circle cx="60" cy="40" r="3" fill="var(--ocean-face)" />
          <path
            d="M45 46q5 4 10 0"
            stroke="var(--ocean-face)"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
          <circle
            cx="33"
            cy="46"
            r="4"
            fill="var(--ocean-blush)"
            opacity="0.5"
          />
          <circle
            cx="67"
            cy="46"
            r="4"
            fill="var(--ocean-blush)"
            opacity="0.5"
          />
        </g>
      </svg>
    </div>
  );
}
