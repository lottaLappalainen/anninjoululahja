"use client";

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { parseDecimal } from "@/lib/format";
import { cn } from "./cn";

type FieldProps = {
  label: string;
  /** Shows "valinnainen" next to the label. */
  optional?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: (ids: {
    id: string;
    describedBy: string | undefined;
    invalid: boolean;
  }) => ReactNode;
};

/** Label, hint and error around one control, with the ids wired for screen readers. */
export function Field({
  label,
  optional,
  hint,
  error,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <FieldLabel htmlFor={id} optional={optional}>
        {label}
      </FieldLabel>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error && (
        <p id={hintId} className="text-sm text-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function FieldLabel({
  htmlFor,
  optional,
  children,
}: {
  htmlFor?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-bold text-ink"
    >
      {children}
      {optional && (
        <span className="text-[13px] font-semibold text-soft">valinnainen</span>
      )}
    </label>
  );
}

const control =
  "w-full rounded-field border border-line bg-white/90 px-3.5 text-base text-ink placeholder:text-soft/70 transition-colors focus:border-line-strong focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-acc aria-invalid:border-danger";

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
};

export function TextField({
  label,
  optional,
  hint,
  error,
  className,
  ...input
}: TextFieldProps) {
  return (
    <Field
      label={label}
      optional={optional}
      hint={hint}
      error={error}
      className={className}
    >
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(control, "min-h-12")}
          {...input}
        />
      )}
    </Field>
  );
}

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
};

/** Multi-line text that grows with its content where the browser supports it. */
export function Textarea({
  label,
  optional,
  hint,
  error,
  className,
  ...textarea
}: TextareaProps) {
  return (
    <Field
      label={label}
      optional={optional}
      hint={hint}
      error={error}
      className={className}
    >
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          rows={3}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(
            control,
            "[field-sizing:content] min-h-24 resize-y py-3 leading-normal",
          )}
          {...textarea}
        />
      )}
    </Field>
  );
}

/** Shows a number the Finnish way: 3.49 → "3,49". */
export function formatNumberInput(value: number | null): string {
  return value === null || !Number.isFinite(value)
    ? ""
    : String(value).replace(".", ",");
}

/**
 * What a number field reports for its text: null when empty, the number when it is a
 * valid one, and NaN when the text is something else ("3,4,9", or "1,5" in a whole-number
 * field). NaN fails the form's number check, so a mistyped value is never saved as empty.
 */
export function numberFromText(text: string, decimal: boolean): number | null {
  if (text.trim() === "") return null;
  const n = parseDecimal(text);
  if (n === null || (!decimal && !Number.isInteger(n))) return NaN;
  return n;
}

type NumberFieldProps = {
  label: string;
  value: number | null;
  /** null = empty, NaN = not a valid number (see numberFromText). */
  onValueChange: (value: number | null) => void;
  /** Allow decimals (prices, grams). Integers only otherwise (minutes, servings). */
  decimal?: boolean;
  /** Unit shown inside the field, e.g. "g", "min", "€". */
  unit?: string;
  optional?: boolean;
  hint?: string;
  /** Error from the form; the field's own "check the number" message wins over it. */
  error?: string;
  placeholder?: string;
  className?: string;
};

/**
 * Number input that accepts a Finnish decimal comma ("3,49") as well as a dot, opens the
 * number keyboard on iPhone, and reports null for an empty field and NaN for text that
 * isn't a valid number. The comma is kept in whole-number fields too, so "1,5" shows
 * "Kirjoita kokonaisluku." instead of quietly turning into 15.
 */
export function NumberField({
  label,
  value,
  onValueChange,
  decimal = false,
  unit,
  optional,
  hint,
  error,
  placeholder,
  className,
}: NumberFieldProps) {
  const [text, setText] = useState(() => formatNumberInput(value));
  const [lastValue, setLastValue] = useState(value);

  // The parent changed the value (e.g. a draft was restored): show it.
  // Object.is, because NaN !== NaN would repeat this on every render.
  if (!Object.is(value, lastValue)) {
    setLastValue(value);
    if (!Object.is(numberFromText(text, decimal), value))
      setText(formatNumberInput(value));
  }

  const parsed = parseDecimal(text);
  const notANumber = text.trim() !== "" && parsed === null;
  const notWhole = !decimal && parsed !== null && !Number.isInteger(parsed);
  const ownError = notANumber
    ? "Tarkista numero."
    : notWhole
      ? "Kirjoita kokonaisluku."
      : undefined;

  return (
    <Field
      label={label}
      optional={optional}
      hint={hint}
      error={ownError ?? error}
      className={className}
    >
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <input
            id={id}
            type="text"
            inputMode={decimal ? "decimal" : "numeric"}
            autoComplete="off"
            enterKeyHint="next"
            placeholder={placeholder}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            value={text}
            onChange={(event) => {
              // Letters are dropped; separators stay so a typo is shown, not hidden.
              const next = event.target.value.replace(/[^\d,.\s-]/g, "");
              setText(next);
              const reported = numberFromText(next, decimal);
              setLastValue(reported);
              onValueChange(reported);
            }}
            className={cn(control, "min-h-12 tabular-nums", unit && "pr-14")}
          />
          {unit && (
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[15px] font-bold text-soft">
              {unit}
            </span>
          )}
        </div>
      )}
    </Field>
  );
}
