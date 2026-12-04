import type { CSSProperties } from "react";
import { createBubbles } from "./bubbles";
import { JELLY_GRADIENT_ID, Jellyfish } from "./Jellyfish";
import { OceanController } from "./OceanController";
import styles from "./Ocean.module.css";
import {
  WAVE_LAYERS,
  WAVE_VIEWBOX_HEIGHT,
  WAVE_VIEWBOX_WIDTH,
  wavePath,
} from "./waves";

const bubbles = createBubbles();

const jellies = [
  {
    width: "clamp(70px, 16vw, 120px)",
    fromX: "8vw",
    toX: "30vw",
    durationS: 38,
    delayS: -6,
  },
  {
    width: "clamp(46px, 10vw, 78px)",
    fromX: "78vw",
    toX: "56vw",
    durationS: 52,
    delayS: -30,
  },
];

/**
 * The animated pink ocean behind every page: gradient, drifting light, rising bubbles,
 * two jellyfish and three sliding waves. Rendered once in the root layout.
 * Server-rendered markup with CSS animations; only OceanController runs in the browser.
 */
export function OceanBackground() {
  return (
    <div className={styles.sea} aria-hidden="true" data-testid="ocean">
      <svg className={styles.defs} focusable="false">
        <defs>
          <radialGradient id={JELLY_GRADIENT_ID} cx="50%" cy="30%" r="70%">
            <stop offset="0" style={{ stopColor: "#fff", stopOpacity: 0.95 }} />
            <stop
              offset="0.45"
              style={{ stopColor: "var(--ocean-jelly-light)" }}
            />
            <stop offset="1" style={{ stopColor: "var(--ocean-jelly)" }} />
          </radialGradient>
        </defs>
      </svg>

      <div className={`${styles.glow} ${styles.glowA}`} />
      <div className={`${styles.glow} ${styles.glowB}`} />

      <div className={styles.bubbles}>
        {bubbles.map((bubble, index) => (
          <span
            key={index}
            data-testid="bubble"
            style={{
              left: `${bubble.leftPct}%`,
              animationDuration: `${bubble.durationS}s`,
              animationDelay: `${bubble.delayS}s`,
            }}
          >
            <i
              className={styles.bubble}
              style={{ width: bubble.sizePx, height: bubble.sizePx }}
            />
          </span>
        ))}
      </div>

      {jellies.map((jelly, index) => (
        <Jellyfish key={index} {...jelly} />
      ))}

      <div className={styles.waves}>
        {WAVE_LAYERS.map((layer, index) => (
          <svg
            key={index}
            className={styles.wave}
            data-ocean-wave=""
            viewBox={`0 0 ${WAVE_VIEWBOX_WIDTH} ${WAVE_VIEWBOX_HEIGHT}`}
            preserveAspectRatio="none"
            focusable="false"
            style={
              {
                height: `${layer.heightShare * 100}%`,
                animationDuration: `${layer.durationS}s`,
              } as CSSProperties
            }
          >
            <path
              d={wavePath(layer.baseline, layer.amplitude)}
              fill={layer.color}
            />
          </svg>
        ))}
      </div>

      <OceanController />
    </div>
  );
}
