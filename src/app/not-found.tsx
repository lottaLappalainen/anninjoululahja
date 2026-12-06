import { NotFoundView } from "@/components/ui/NotFoundView";

export default function NotFound() {
  return (
    <NotFoundView
      title="Sivua ei löytynyt"
      message="Tätä sivua ei ole olemassa. Ehkä linkissä on kirjoitusvirhe?"
    />
  );
}
