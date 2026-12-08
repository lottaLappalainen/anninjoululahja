import { CalmMode } from "@/components/ocean";

/**
 * Shown for a moment while a page's data loads: the page title (when known) and a few
 * soft placeholder cards. `calm` slows the ocean like the page it stands in for.
 */
export function PageSkeleton({
  title,
  blocks = [260, 180, 220],
  calm = false,
}: {
  title?: string;
  blocks?: number[];
  calm?: boolean;
}) {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-[520px] flex-1 flex-col pt-safe px-safe"
    >
      {calm && <CalmMode />}
      {title ? (
        <h1 className="pt-2 pb-4 text-[34px] leading-tight">{title}</h1>
      ) : (
        <div className="h-[68px]" />
      )}
      <div className="flex flex-col gap-4" aria-hidden="true">
        {blocks.map((h, i) => (
          <div
            key={i}
            className="rounded-card frosted motion-safe:animate-pulse"
            style={{ height: h }}
          />
        ))}
      </div>
    </main>
  );
}
