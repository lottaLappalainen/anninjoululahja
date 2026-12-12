"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { setCooked, setRating } from "@/actions/recipes";
import { Button, ConfirmDialog, StarRating, useToast } from "@/components/ui";
import {
  changesBetween,
  cookStateOf,
  cookLogReducer,
  initCookLog,
  shownState,
  type CookChange,
  type CookState,
} from "@/lib/cookLog";
import { SAVE_MESSAGES, type SaveResult } from "@/lib/guardedSave";
import { createWriteQueue } from "@/lib/writeQueue";

const OFFLINE_MESSAGE = "Tallennus ei onnistunut. Tarkista nettiyhteys.";

/**
 * "Merkitse kokatuksi" and the 1–5 stars. Every tap shows at once; the saves run in the
 * background one at a time. If a save fails, the screen goes back to what is really
 * saved and a toast offers "Yritä uudelleen", which redoes what the user had chosen.
 */
export function CookedPanel({
  id,
  initial,
}: {
  id: string;
  initial: CookState;
}) {
  const [log, dispatch] = useReducer(cookLogReducer, initial, initCookLog);
  // A recipe page can stay mounted in the background (Cache Components keeps recent
  // pages alive), so take newer server data when it arrives and nothing is being saved.
  const [lastInitial, setLastInitial] = useState(initial);
  if (
    initial.cooked !== lastInitial.cooked ||
    initial.rating !== lastInitial.rating
  ) {
    setLastInitial(initial);
    dispatch({ type: "serverState", state: initial });
  }
  const shown = shownState(log);
  const [confirmUnmark, setConfirmUnmark] = useState(false);
  const { show } = useToast();

  const [queue] = useState(createWriteQueue);
  const nextId = useRef(1);
  // What the screen shows right now, read when a save fails.
  const latest = useRef(shown);
  useEffect(() => {
    latest.current = shown;
  });

  const send = (change: CookChange): Promise<SaveResult> =>
    change.type === "cooked"
      ? setCooked(id, change.cooked)
      : setRating(id, change.rating);

  const fail = (message: string) => {
    const target = latest.current;
    queue.clear();
    dispatch({ type: "failed" });
    show({
      tone: "error",
      message,
      onRetry: () =>
        changesBetween(latest.current, target).forEach((c) => change(c)),
    });
  };

  function change(c: CookChange) {
    const changeId = nextId.current++;
    dispatch({ type: "queued", id: changeId, change: c });
    queue.enqueue(async () => {
      let result: SaveResult;
      try {
        result = await send(c);
      } catch {
        // The request itself failed, e.g. no connection.
        fail(navigator.onLine ? SAVE_MESSAGES.failed : OFFLINE_MESSAGE);
        return;
      }
      if (!result.ok) {
        fail(result.message);
        return;
      }
      dispatch({
        type: "saved",
        id: changeId,
        state: result.recipe ? cookStateOf(result.recipe) : null,
      });
    });
  }

  const onCookedTap = () => {
    if (!shown.cooked) change({ type: "cooked", cooked: true });
    else if (shown.rating !== null) setConfirmUnmark(true);
    else change({ type: "cooked", cooked: false });
  };

  return (
    <section aria-label="Kokkausmerkintä" className="mt-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          variant={shown.cooked ? "secondary" : "primary"}
          icon={shown.cooked ? "check" : undefined}
          aria-pressed={shown.cooked}
          onClick={onCookedTap}
        >
          {shown.cooked ? "Testattu" : "Merkitse testatuksi"}
        </Button>
        {shown.cooked && (
          <StarRating
            label="Arvosana"
            value={shown.rating}
            onChange={(rating) => change({ type: "rating", rating })}
            className="-ml-1.5"
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmUnmark}
        onOpenChange={setConfirmUnmark}
        title="Poistetaanko kokattu-merkintä?"
        description="Samalla poistuvat myös reseptin tähdet."
        confirmLabel="Poista merkintä"
        tone="danger"
        onConfirm={() => change({ type: "cooked", cooked: false })}
      />
    </section>
  );
}
