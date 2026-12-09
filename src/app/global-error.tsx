"use client";

import "./globals.css";

/**
 * Last resort when even the root layout fails: its own page without the ocean or the app
 * fonts, in the same pink. Reloading is the surest way back.
 */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="fi">
      <body className="flex min-h-dvh flex-col bg-gradient-to-b from-top to-end">
        <title>Reseptit</title>
        <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center pt-safe px-safe pb-[20vh] text-center">
          <div className="rounded-sheet px-6 py-8 frosted">
            <p aria-hidden="true" className="text-[44px] leading-none">
              🫧
            </p>
            <h1 className="mt-3 text-[28px]">Hups, jokin meni pieleen</h1>
            <p className="mt-2 font-semibold text-soft">
              Sovellusta ei saatu auki. Tarkista nettiyhteys ja yritä uudelleen.
            </p>
            <div className="mt-5 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => retry()}
                className="min-h-11 rounded-full bg-main px-5 font-extrabold text-on-main"
              >
                Yritä uudelleen
              </button>
              {/* A full page load on purpose: the app's own navigation is what failed. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className="min-h-11 px-4 py-2.5 font-extrabold text-acc"
              >
                Takaisin resepteihin
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
