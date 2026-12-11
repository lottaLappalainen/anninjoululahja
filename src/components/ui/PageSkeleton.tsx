import { CalmMode } from "@/components/ocean";
import { FishLoader } from "./FishLoader";

/**
 * Shown for a moment while a page's data loads: the page title (when known) and the
 * swimming-fish loader. `calm` slows the ocean like the page it stands in for.
 */
export function PageSkeleton({
  title,
  calm = false,
}: {
  title?: string;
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
      <div className="flex justify-center pt-[12vh]">
        <FishLoader />
      </div>
    </main>
  );
}
