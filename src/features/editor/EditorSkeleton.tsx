import { PageSkeleton } from "@/components/ui/PageSkeleton";

/** Shown for a moment while the form loads. */
export function EditorSkeleton({ title }: { title: string }) {
  return <PageSkeleton title={title} calm />;
}
