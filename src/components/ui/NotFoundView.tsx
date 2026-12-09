import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "./Button";

/**
 * A friendly full-page message on a frosted card: 404 pages and error pages.
 * `actions` goes under the text; without it there is a link back to the list.
 */
export function MessageView({
  emoji = "🐚",
  title,
  message,
  actions,
}: {
  emoji?: string;
  title: string;
  message: string;
  actions?: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center pt-safe px-safe pb-[20vh] text-center">
      <div className="rounded-sheet px-6 py-8 frosted motion-safe:animate-[pop-in_220ms_ease-out]">
        <p aria-hidden="true" className="text-[44px] leading-none">
          {emoji}
        </p>
        <h1 className="mt-3 text-[28px]">{title}</h1>
        <p className="mt-2 font-semibold text-soft">{message}</p>
        <div className="mt-5 flex flex-col items-center gap-2">
          {actions ?? <BackToListLink />}
        </div>
      </div>
    </main>
  );
}

export function BackToListLink({ secondary = false }: { secondary?: boolean }) {
  return (
    <Link
      href="/"
      className={buttonClasses({ variant: secondary ? "ghost" : "primary" })}
    >
      Takaisin resepteihin
    </Link>
  );
}

/** Friendly "not found" page body, shared by the app-wide and recipe 404 pages. */
export function NotFoundView({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return <MessageView title={title} message={message} />;
}
