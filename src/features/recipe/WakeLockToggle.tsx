"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Toggle, useToast } from "@/components/ui";

const noSubscribe = () => () => {};
const isSupported = () => "wakeLock" in navigator;

/**
 * "Pidä näyttö päällä": keeps the phone screen on while cooking (Screen Wake Lock API).
 * Hidden where the browser doesn't support it. The browser drops the lock when the page
 * is hidden, so it is asked for again when the page comes back.
 */
export function WakeLockToggle() {
  const supported = useSyncExternalStore(noSubscribe, isSupported, () => false);
  const [on, setOn] = useState(false);
  const { show } = useToast();

  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | null = null;
    let active = true;

    const request = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released))
        return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (active) lock = next;
        else void next.release();
      } catch {
        if (!active) return;
        setOn(false);
        show({ message: "Näyttöä ei voitu pitää päällä.", tone: "error" });
      }
    };

    void request();
    const onVisibility = () => void request();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibility);
      void lock?.release();
    };
  }, [on, show]);

  if (!supported) return null;
  return (
    <Toggle
      label="Pidä näyttö päällä"
      description="Näyttö ei sammu, kun kokkaat."
      checked={on}
      onCheckedChange={setOn}
      className="mt-6"
    />
  );
}
