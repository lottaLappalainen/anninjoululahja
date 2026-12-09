"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";
import { BackToListLink, MessageView } from "@/components/ui/NotFoundView";

/**
 * Something broke while showing a page (most often a lost connection while loading data).
 * The ocean and layout stay; "Yritä uudelleen" loads the page again.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessageView
      emoji="🫧"
      title="Hups, jokin meni pieleen"
      message="Sivua ei saatu näkyviin. Tarkista nettiyhteys ja yritä uudelleen."
      actions={
        <>
          <Button onClick={() => retry()}>Yritä uudelleen</Button>
          <BackToListLink secondary />
        </>
      }
    />
  );
}
