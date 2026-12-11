import type { CSSProperties } from "react";
import { FishSvg } from "@/components/ocean/Fish";
import styles from "./FishLoader.module.css";

/**
 * Loading indicator: a pink fish and a periwinkle fish chase each other round a
 * frosted porthole while small bubbles rise. Fades in after a short pause, so quick
 * loads never flash it. Under Reduce Motion it stays still.
 */
export function FishLoader({ label = "Ladataan…" }: { label?: string }) {
  return (
    <div role="status" className={styles.loader} data-testid="fish-loader">
      <div className={styles.porthole} aria-hidden="true">
        <div className={styles.track} />
        <span className={styles.bubble} style={{ "--b": 0 } as CSSProperties} />
        <span className={styles.bubble} style={{ "--b": 1 } as CSSProperties} />
        <span className={styles.bubble} style={{ "--b": 2 } as CSSProperties} />
        <div className={styles.orbit}>
          <div className={styles.rider}>
            <FishSvg color="pink" className={styles.fish} />
          </div>
          <div className={`${styles.rider} ${styles.riderBack}`}>
            <FishSvg color="blue" className={styles.fish} />
          </div>
        </div>
      </div>
      <p className={styles.label}>{label}</p>
    </div>
  );
}
