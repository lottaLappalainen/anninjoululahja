/**
 * Same look as the UI kit's text fields, for inputs registered directly with react-hook-form.
 * No width or side padding here: cn() only joins classes and can't override a conflicting
 * one, so each input sets its own (e.g. "w-full px-3.5" or "w-[86px] px-2.5").
 */
export const textControl =
  "rounded-field border border-line bg-white/90 text-base text-ink placeholder:text-soft/70 transition-colors focus:border-line-strong focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-acc aria-invalid:border-danger";
