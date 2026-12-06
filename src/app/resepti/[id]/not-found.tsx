import { CalmMode } from "@/components/ocean";
import { NotFoundView } from "@/components/ui/NotFoundView";

export default function RecipeNotFound() {
  return (
    <>
      <CalmMode />
      <NotFoundView
        title="Reseptiä ei löytynyt"
        message="Resepti on ehkä poistettu, tai linkki on vanhentunut."
      />
    </>
  );
}
