import Image from "next/image";

/** Soft pink, peach and periwinkle pairs for recipes without a photo. */
const PALETTES = [
  ["#fff0f7", "#ffc6e3"],
  ["#eef1ff", "#c3cfff"],
  ["#fff6e6", "#ffd2e2"],
  ["#ffeef3", "#ffb9d8"],
  ["#fdf0fb", "#d9cffc"],
  ["#fff3ea", "#ffc9d6"],
  ["#fff7fb", "#ffd9ec"],
] as const;

export function paletteFor(id: string) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTES[hash % PALETTES.length];
}

/** Square recipe picture: the photo when there is one, otherwise a cute bowl. */
export function RecipeThumb({
  id,
  image,
  size = 84,
  eager = false,
}: {
  id: string;
  image: string | null;
  size?: number;
  /** Load at once instead of lazily (the first cards on screen). */
  eager?: boolean;
}) {
  if (image) {
    return (
      <Image
        src={image}
        alt=""
        width={size}
        height={size}
        sizes={`${size}px`}
        loading={eager ? "eager" : "lazy"}
        className="flex-none rounded-2xl bg-main-soft object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const [from, to] = paletteFor(id);
  return (
    <div
      aria-hidden="true"
      className="grid flex-none place-items-center rounded-2xl"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${from}, ${to})`,
      }}
    >
      <BowlArt size={size * 0.6} />
    </div>
  );
}

/** The steaming bowl drawn on recipes without a photo. */
export function BowlArt({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" focusable="false">
      <path
        d="M22 14c-3 4 3 6 0 10M30 11c-3 4 3 6 0 10M38 14c-3 4 3 6 0 10"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.9"
      />
      <path d="M7 30h46c0 13-10 21-23 21S7 43 7 30Z" fill="#fff" />
      <path
        d="M7 30h46"
        stroke="#ffaad3"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse cx="30" cy="53" rx="13" ry="2.4" fill="#ffaad3" opacity="0.45" />
    </svg>
  );
}
