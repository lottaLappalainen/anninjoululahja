import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import {
  BUBBLE_COUNT,
  createBubbles,
  seededRandom,
} from "@/components/ocean/bubbles";
import { CalmMode } from "@/components/ocean/CalmMode";
import { OceanBackground } from "@/components/ocean/OceanBackground";
import { CALM_ATTR, PAUSED_ATTR } from "@/components/ocean/OceanController";
import {
  WAVE_LAYERS,
  WAVE_PERIOD,
  WAVE_VIEWBOX_HEIGHT,
  WAVE_VIEWBOX_WIDTH,
  wavePath,
} from "@/components/ocean/waves";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute(CALM_ATTR);
  document.documentElement.removeAttribute(PAUSED_ATTR);
});

describe("wavePath", () => {
  test("is a closed shape across the whole viewBox", () => {
    const d = wavePath(80, 20);
    expect(d.startsWith("M0 80 ")).toBe(true);
    expect(d.endsWith(`V${WAVE_VIEWBOX_HEIGHT} H0 Z`)).toBe(true);
    expect(d).toContain(`T${WAVE_VIEWBOX_WIDTH} 80`);
  });

  test("loops seamlessly when slid by half its width", () => {
    // The CSS slides each wave by -50%; that distance must be a whole number of periods.
    expect((WAVE_VIEWBOX_WIDTH / 2) % WAVE_PERIOD).toBe(0);
  });

  test("uses only the main pink and the light periwinkle", () => {
    for (const layer of WAVE_LAYERS) {
      expect(layer.color).toMatch(
        /^(#ffaad3|rgba\((255, 170, 211|185, 200, 255), 0?\.\d+\))$/i,
      );
    }
  });
});

describe("bubbles", () => {
  test("are the same on every render (no Math.random)", () => {
    expect(createBubbles()).toEqual(createBubbles());
  });

  test("stay within sensible ranges", () => {
    const bubbles = createBubbles();
    expect(bubbles).toHaveLength(BUBBLE_COUNT);
    for (const b of bubbles) {
      expect(b.leftPct).toBeGreaterThanOrEqual(2);
      expect(b.leftPct).toBeLessThanOrEqual(96);
      expect(b.sizePx).toBeGreaterThanOrEqual(6);
      expect(b.sizePx).toBeLessThanOrEqual(22);
      expect(b.durationS).toBeGreaterThanOrEqual(11);
      expect(b.durationS).toBeLessThanOrEqual(22);
      expect(b.delayS).toBeLessThanOrEqual(0);
      expect(-b.delayS).toBeLessThanOrEqual(b.durationS);
    }
  });

  test("seeded random stays in [0, 1)", () => {
    const random = seededRandom(42);
    for (let i = 0; i < 1000; i++) {
      const n = random();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });
});

describe("OceanBackground", () => {
  test("renders the decorative sea, hidden from screen readers", () => {
    render(<OceanBackground />);
    const ocean = screen.getByTestId("ocean");
    expect(ocean.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getAllByTestId("bubble")).toHaveLength(BUBBLE_COUNT);
    expect(screen.getAllByTestId("jellyfish")).toHaveLength(2);
    expect(screen.getAllByTestId("fish")).toHaveLength(2);
    expect(ocean.querySelectorAll("[data-ocean-wave]")).toHaveLength(
      WAVE_LAYERS.length,
    );
  });

  test("pauses while the page is hidden", () => {
    render(<OceanBackground />);
    const root = document.documentElement;
    const setVisibility = (state: DocumentVisibilityState) => {
      Object.defineProperty(document, "visibilityState", {
        value: state,
        configurable: true,
      });
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
    };

    setVisibility("hidden");
    expect(root.hasAttribute(PAUSED_ATTR)).toBe(true);
    setVisibility("visible");
    expect(root.hasAttribute(PAUSED_ATTR)).toBe(false);
  });
});

describe("CalmMode", () => {
  test("turns calm mode on while mounted", () => {
    const root = document.documentElement;
    const { unmount } = render(<CalmMode />);
    expect(root.hasAttribute(CALM_ATTR)).toBe(true);
    unmount();
    expect(root.hasAttribute(CALM_ATTR)).toBe(false);
  });

  test("stays calm until the last calm page is gone", () => {
    const root = document.documentElement;
    const first = render(<CalmMode />);
    const second = render(<CalmMode />);
    first.unmount();
    expect(root.hasAttribute(CALM_ATTR)).toBe(true);
    second.unmount();
    expect(root.hasAttribute(CALM_ATTR)).toBe(false);
  });
});
