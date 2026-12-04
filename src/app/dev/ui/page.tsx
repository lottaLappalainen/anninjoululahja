import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UiShowcase } from "./UiShowcase";

export const metadata: Metadata = {
  title: "UI-komponentit",
  robots: { index: false, follow: false },
};

/** Development-only overview of every UI component. Not available in production. */
export default function DevUiPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <UiShowcase />;
}
