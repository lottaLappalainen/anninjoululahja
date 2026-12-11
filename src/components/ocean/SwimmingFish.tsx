import type { CSSProperties } from "react";
import { FishSvg } from "./Fish";
import styles from "./Ocean.module.css";

type SwimmingFishProps = {
  /** Height on screen, e.g. "30vh". */
  top: string;
  /** CSS width, e.g. "clamp(44px, 10vw, 68px)". */
  width: string;
  /** One full loop: about half crossing the screen, half waiting off screen. */
  durationS: number;
  /** Negative to start part-way through the loop. */
  delayS: number;
  /** Swim from right to left instead of left to right. */
  towardsLeft: boolean;
};

/** A periwinkle fish swimming sideways across the ocean. Purely decorative. */
export function SwimmingFish({
  top,
  width,
  durationS,
  delayS,
  towardsLeft,
}: SwimmingFishProps) {
  const style = {
    "--fish-top": top,
    "--fish-width": width,
    "--fish-duration": `${durationS}s`,
    "--fish-delay": `${delayS}s`,
  } as CSSProperties;

  return (
    <div
      className={`${styles.fish} ${towardsLeft ? styles.fishLeft : ""}`}
      style={style}
      data-testid="fish"
    >
      <div className={styles.fishBody}>
        <FishSvg color="blue" />
      </div>
    </div>
  );
}
