"use client";

import Link from "next/link";
import { buttonClasses, Icon } from "@/components/ui";
import { markEditFromRecipe } from "./editOrigin";

/** "Muokkaa" on the recipe page. */
export function EditLink({ id }: { id: string }) {
  return (
    <Link
      href={`/resepti/${id}/muokkaa`}
      onClick={() => markEditFromRecipe(id)}
      className={buttonClasses({ variant: "secondary" })}
    >
      <Icon name="edit" size={18} />
      Muokkaa
    </Link>
  );
}
