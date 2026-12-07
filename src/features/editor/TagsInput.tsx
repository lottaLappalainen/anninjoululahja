"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { FieldLabel, Icon } from "@/components/ui";
import { LIMITS } from "@/lib/schema";

/** Splits typed text into tags at commas. */
export function splitTags(text: string): string[] {
  return text
    .split(",")
    .map((t) => t.trim().slice(0, LIMITS.tagMax))
    .filter(Boolean);
}

/** Adds tags, skipping ones already there (case-insensitive) and keeping the limit. */
export function addTags(current: string[], added: string[]): string[] {
  const out = [...current];
  for (const tag of added) {
    const lower = tag.toLocaleLowerCase("fi");
    if (out.some((t) => t.toLocaleLowerCase("fi") === lower)) continue;
    if (out.length >= LIMITS.tagsMax) break;
    out.push(tag);
  }
  return out;
}

/** "Tunnisteet": type a tag and press Enter or a comma; tap × to remove one. */
export function TagsInput({
  value,
  onChange,
  error,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  error?: string;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const full = value.length >= LIMITS.tagsMax;

  const commit = (raw: string) => {
    const added = splitTags(raw);
    if (added.length > 0) onChange(addTags(value, added));
    setText("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit(text);
    } else if (e.key === "Backspace" && text === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} optional>
        Tunnisteet
      </FieldLabel>
      {value.length > 0 && (
        <ul aria-label="Lisätyt tunnisteet" className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <li key={tag}>
              <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-main-soft pr-1 pl-3 text-sm font-bold text-acc">
                {tag}
                <button
                  type="button"
                  aria-label={`Poista tunniste ${tag}`}
                  onClick={() => onChange(value.filter((t) => t !== tag))}
                  className="grid size-8 place-items-center rounded-full hover:bg-main/30"
                >
                  <Icon name="close" size={14} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        type="text"
        value={text}
        disabled={full}
        enterKeyHint="done"
        autoCapitalize="none"
        placeholder={full ? "Enintään 10 tunnistetta" : "esim. salaatti, nopea"}
        aria-describedby={`${id}-hint`}
        aria-invalid={error ? true : undefined}
        onChange={(e) => {
          const next = e.target.value;
          if (next.includes(",")) commit(next);
          else setText(next);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => commit(text)}
        className="min-h-12 w-full rounded-field border border-line bg-white/90 px-3.5 text-base text-ink placeholder:text-soft/70 focus:border-line-strong focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-acc disabled:opacity-60"
      />
      <p id={`${id}-hint`} className="text-sm text-soft">
        Erota pilkulla tai Enterillä.
      </p>
      {error && <p className="text-sm font-bold text-danger">{error}</p>}
    </div>
  );
}
