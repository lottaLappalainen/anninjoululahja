import { CalmMode } from "@/components/ocean";

/** Shown for a moment while the form loads. */
export function EditorSkeleton({ title }: { title: string }) {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-[520px] flex-1 flex-col pt-safe px-safe"
    >
      <CalmMode />
      <h1 className="pt-2 pb-4 text-[34px] leading-tight">{title}</h1>
      <div className="flex flex-col gap-4" aria-hidden="true">
        {[260, 180, 220].map((h) => (
          <div
            key={h}
            className="rounded-card frosted motion-safe:animate-pulse"
            style={{ height: h }}
          />
        ))}
      </div>
    </main>
  );
}
