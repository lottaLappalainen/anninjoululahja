import Link from "next/link";
import { buttonClasses } from "./Button";

/** Friendly "not found" page body, shared by the app-wide and recipe 404 pages. */
export function NotFoundView({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center pt-safe px-safe pb-[20vh] text-center">
      <div className="rounded-sheet px-6 py-8 frosted">
        <p aria-hidden="true" className="text-[44px] leading-none">
          🐚
        </p>
        <h1 className="mt-3 text-[28px]">{title}</h1>
        <p className="mt-2 font-semibold text-soft">{message}</p>
        <Link href="/" className={buttonClasses({ className: "mt-5" })}>
          Takaisin resepteihin
        </Link>
      </div>
    </main>
  );
}
