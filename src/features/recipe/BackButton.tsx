"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";

const KEY = "reseptit:avattu-listalta";

/** Called by the list when a recipe is opened, so the back button can return to it. */
export function markOpenedFromList(id: string) {
  try {
    sessionStorage.setItem(KEY, id);
  } catch {
    // Without sessionStorage the back button just links to the list.
  }
}

/** True when the recipe page for `id` was opened from the list (so the list is behind it). */
export function openedFromList(id: string): boolean {
  try {
    return sessionStorage.getItem(KEY) === id;
  } catch {
    return false;
  }
}

/**
 * Back to the list. When the recipe was opened from the list, goes back in history,
 * so the list keeps its search, filters and scroll position. Otherwise (opened from
 * a link or bookmark) it goes to the list page.
 */
export function BackButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <Link
      href="/"
      aria-label="Takaisin resepteihin"
      title="Takaisin resepteihin"
      onClick={(e) => {
        if (!openedFromList(id)) return;
        e.preventDefault();
        router.back();
      }}
      className="grid size-11 place-items-center rounded-full text-ink frosted transition-transform duration-150 active:scale-[0.94]"
    >
      <Icon name="chevronLeft" size={22} />
    </Link>
  );
}
