import type { z } from "zod";

/** One line per validation problem: "  ingredients.2.products: Perustarvikkeella ei ole tuotteita". */
export function formatIssues(issues: z.core.$ZodIssue[]): string {
  return issues.map((i) => `  ${i.path.join(".") || "(juuri)"}: ${i.message}`).join("\n");
}
