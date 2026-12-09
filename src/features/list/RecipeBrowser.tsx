"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Button,
  Chip,
  EmptyState,
  Icon,
  buttonClasses,
  cn,
} from "@/components/ui";
import {
  DEFAULT_FILTERS,
  SORT_KEYS,
  SORT_LABELS,
  applyFilters,
  clearFilters,
  countActiveFilters,
  parseFilters,
  serializeFilters,
  type FilterState,
  type SortKey,
} from "@/lib/filters";
import { resultLabel } from "@/lib/labels";
import type { RecipeListItem } from "@/lib/listItem";
import { RecipeCard } from "./RecipeCard";

// The filter sheet (and the sheet library) loads on first use, not with the list.
const loadFilterSheet = () => import("./FilterSheet");
const FilterSheet = dynamic(
  () => loadFilterSheet().then((m) => m.FilterSheet),
  {
    ssr: false,
  },
);

type RecipeBrowserProps = {
  items: RecipeListItem[];
  initialFilters?: FilterState;
  /** Off for the loading fallback, which must never overwrite filters in the URL. */
  syncUrl?: boolean;
};

/** The home page: header, search, quick filters, sort and the recipe list. */
export function RecipeBrowser({
  items,
  initialFilters = DEFAULT_FILTERS,
  syncUrl = true,
}: RecipeBrowserProps) {
  const [filters, setFilters] = useState(initialFilters);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Mounted from the first open on, so it can animate closed and open quickly again.
  const [sheetUsed, setSheetUsed] = useState(false);
  const [showFab, setShowFab] = useState(false);
  const addButtonRef = useRef<HTMLAnchorElement>(null);

  const results = useMemo(() => applyFilters(items, filters), [items, filters]);
  const activeCount = countActiveFilters(filters);
  const set = (patch: Partial<FilterState>) =>
    setFilters((f) => ({ ...f, ...patch }));

  // Keep the URL in step with the filters, so reload and the back button keep them.
  // replaceState: no extra history entries and no server round trip.
  useEffect(() => {
    if (!syncUrl) return;
    const query = serializeFilters(filters);
    const next = query ? `?${query}` : window.location.pathname;
    if (
      `?${query}` !== window.location.search &&
      (query || window.location.search)
    ) {
      window.history.replaceState(null, "", next);
    }
  }, [filters, syncUrl]);

  // Floating "+" once the header's add button has scrolled out of view.
  useEffect(() => {
    const target = addButtonRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) =>
      setShowFab(!entry.isIntersecting),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col pt-safe px-safe pb-[calc(24vh+48px)]">
      <header className="flex items-end justify-between gap-3 pt-2 pb-4">
        <div className="min-w-0">
          <h1 className="text-[40px]">Reseptit</h1>
          <p className="mt-1 font-semibold text-soft">
            Mitä tänään kokattaisiin?
          </p>
        </div>
        <Link
          ref={addButtonRef}
          href="/uusi"
          className={buttonClasses({ className: "flex-none" })}
        >
          <Icon name="plus" size={18} />
          Lisää
          <span className="sr-only"> resepti</span>
        </Link>
      </header>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <label className="flex min-h-[52px] items-center gap-2.5 rounded-[18px] px-3.5 frosted focus-within:outline-3 focus-within:outline-acc">
          <Icon name="search" size={20} className="flex-none text-soft" />
          <span className="sr-only">Hae reseptejä</span>
          <input
            type="search"
            value={filters.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="Hae reseptiä tai ainesosaa"
            enterKeyHint="search"
            autoComplete="off"
            className="min-h-[50px] w-full bg-transparent text-base outline-none placeholder:text-soft/80 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.q && (
            <button
              type="button"
              onClick={() => set({ q: "" })}
              aria-label="Tyhjennä haku"
              className="-mr-2 grid size-11 flex-none place-items-center rounded-full text-soft hover:text-ink"
            >
              <Icon name="close" size={18} />
            </button>
          )}
        </label>
      </form>

      <div
        className="-mx-4 scrollbar-none flex gap-2 overflow-x-auto px-4 pt-3 pb-1"
        aria-label="Pikasuodattimet"
        role="group"
      >
        <Chip
          icon="bolt"
          pressed={filters.preWorkout}
          onPressedChange={(v) => set({ preWorkout: v })}
        >
          Treeniä ennen
        </Chip>
        <Chip
          icon="leaf"
          pressed={filters.vegan}
          onPressedChange={(v) => set({ vegan: v })}
        >
          Vegaaninen
        </Chip>
        <Chip
          pressed={filters.tried === "yes"}
          onPressedChange={(v) => set({ tried: v ? "yes" : null })}
        >
          Kokeiltu
        </Chip>
        <Chip
          pressed={filters.tried === "no"}
          onPressedChange={(v) => set({ tried: v ? "no" : null })}
        >
          Ei vielä kokeiltu
        </Chip>
      </div>

      <div className="flex items-center gap-2 pt-3">
        <button
          type="button"
          // Start loading on touch, so the sheet is usually ready by the time of the click.
          onPointerDown={() => void loadFilterSheet()}
          onClick={() => {
            setSheetUsed(true);
            setSheetOpen(true);
          }}
          className={cn(
            "inline-flex min-h-11 flex-none items-center gap-1.5 rounded-full px-3.5 text-sm font-bold",
            activeCount ? "bg-main text-on-main" : "text-ink frosted",
          )}
        >
          <Icon name="filter" size={16} />
          Suodattimet
          {activeCount > 0 && (
            <span className="grid min-w-5 place-items-center rounded-full bg-white/80 px-1.5 text-xs">
              {activeCount}
            </span>
          )}
        </button>
        <label className="relative flex min-w-0 flex-1 items-center">
          <span className="sr-only">Järjestys</span>
          <Icon
            name="sort"
            size={16}
            className="pointer-events-none absolute left-3 text-soft"
          />
          <select
            value={filters.sort}
            onChange={(e) => set({ sort: e.target.value as SortKey })}
            className="min-h-11 w-full min-w-0 appearance-none truncate rounded-full py-0 pr-9 pl-9 text-sm font-bold text-ink frosted"
          >
            {SORT_KEYS.map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
          <Icon
            name="chevronDown"
            size={16}
            className="pointer-events-none absolute right-3 text-soft"
          />
        </label>
      </div>
      <p
        className="px-1 pt-3 pb-2 text-sm font-bold whitespace-nowrap text-soft"
        aria-live="polite"
      >
        {resultLabel(results.length)}
      </p>

      {items.length === 0 ? (
        <EmptyState
          title="Ei vielä reseptejä"
          text="Lisää ensimmäinen suosikkisi, niin se löytyy aina täältä."
          action={
            <Link href="/uusi" className={buttonClasses()}>
              <Icon name="plus" size={18} />
              Lisää ensimmäinen resepti
            </Link>
          }
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="Ei osumia"
          text="Kokeile toista hakusanaa tai poista jokin suodatin."
          action={
            <Button
              variant="secondary"
              onClick={() => setFilters((f) => ({ ...clearFilters(f), q: "" }))}
            >
              Tyhjennä haku ja suodattimet
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {results.map((item, index) => (
            <li
              key={item.id}
              className="card-enter"
              // Only the first screenful is staggered; the rest rise in together.
              style={{ "--i": Math.min(index, 7) } as CSSProperties}
            >
              <RecipeCard item={item} eager={index < 4} />
            </li>
          ))}
        </ul>
      )}

      <Link
        href="/uusi"
        aria-label="Lisää resepti"
        tabIndex={showFab ? 0 : -1}
        aria-hidden={!showFab}
        className={cn(
          "fixed right-[max(16px,env(safe-area-inset-right))] bottom-[max(20px,env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-main text-on-main shadow-[0_8px_20px_rgb(92_33_52/0.2)] transition-[opacity,transform] duration-200",
          showFab
            ? "opacity-100"
            : "pointer-events-none translate-y-4 opacity-0",
        )}
      >
        <Icon name="plus" size={26} />
      </Link>

      {sheetUsed && (
        <FilterSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          state={filters}
          onChange={setFilters}
          onClear={() => setFilters(clearFilters)}
          resultCount={results.length}
        />
      )}
    </main>
  );
}

/** Reads the filters from the URL once, then hands over to RecipeBrowser. Needs <Suspense>. */
export function RecipeBrowserFromUrl({ items }: { items: RecipeListItem[] }) {
  const params = useSearchParams();
  return <RecipeBrowser items={items} initialFilters={parseFilters(params)} />;
}
