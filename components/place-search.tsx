"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";

/** One place the user can pick. Mirrors PlaceOption in lib/trip-data.ts. */
export type SearchablePlace = {
  name: string;
  state: string;
  aliases: string[];
};

const MIN_LETTERS = 2;
const MAX_SUGGESTIONS = 8;

/** Lower case, accents removed, so "Pondicherry" and "pondichérry" both match. */
function normalise(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

type Match = { place: SearchablePlace; alias?: string; rank: number };

/**
 * Best matches first: name starts with the text, then another name starts
 * with it, then a word in the name starts with it, then the name or another
 * name contains it, then the state matches.
 */
function findMatches(
  query: string,
  options: SearchablePlace[],
  exclude: string[],
): Match[] {
  const q = normalise(query);
  if (q.length < MIN_LETTERS) return [];
  const matches: Match[] = [];
  for (const place of options) {
    if (exclude.includes(place.name)) continue;
    const name = normalise(place.name);
    const aliases = place.aliases.map((a) => ({ raw: a, n: normalise(a) }));
    const aliasStart = aliases.find((a) => a.n.startsWith(q));
    const aliasHas = aliases.find((a) => a.n.includes(q));
    let match: Match | undefined;
    if (name.startsWith(q)) match = { place, rank: 0 };
    else if (aliasStart) match = { place, alias: aliasStart.raw, rank: 1 };
    else if (name.split(/[\s-]+/).some((w) => w.startsWith(q))) match = { place, rank: 2 };
    else if (name.includes(q)) match = { place, rank: 3 };
    else if (aliasHas) match = { place, alias: aliasHas.raw, rank: 4 };
    else if (normalise(place.state).startsWith(q)) match = { place, rank: 5 };
    if (match) matches.push(match);
  }
  return matches
    .sort((a, b) => a.rank - b.rank || a.place.name.localeCompare(b.place.name))
    .slice(0, MAX_SUGGESTIONS);
}

/** Exact match on a name or another name, ignoring case and accents. */
function exactMatch(query: string, options: SearchablePlace[]) {
  const q = normalise(query);
  return options.find(
    (p) => normalise(p.name) === q || p.aliases.some((a) => normalise(a) === q),
  );
}

/**
 * A search box with suggestions for picking a place from the list.
 *
 * - "single" mode (start city): the box shows the picked place; typing again
 *   clears the pick until a new place is chosen.
 * - "multi" mode (places to visit): the box empties after each pick; the
 *   parent shows the picks as tags.
 *
 * Keyboard: ↑ ↓ to move, Enter to pick, Esc to close. Follows the WAI-ARIA
 * combobox pattern so screen readers announce the suggestions.
 */
export function PlaceSearch({
  id,
  options,
  mode,
  selected,
  exclude = [],
  onPick,
  onClear,
  placeholder,
  disabled,
  invalid,
  describedBy,
}: {
  id: string;
  options: SearchablePlace[];
  mode: "single" | "multi";
  /** Single mode: the currently picked place, if any. */
  selected?: string;
  /** Places not to suggest (already picked elsewhere). */
  exclude?: string[];
  onPick: (name: string) => void;
  /** Single mode: called when the user edits the text after a pick. */
  onClear?: () => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const listId = useId();
  const [text, setText] = useState(mode === "single" ? (selected ?? "") : "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = useMemo(
    () => findMatches(text, options, exclude),
    [text, options, exclude],
  );
  const showList = open && matches.length > 0;
  const isPicked = mode === "single" && selected !== undefined && text === selected;
  const notFound =
    normalise(text).length >= MIN_LETTERS && matches.length === 0 && !isPicked;

  function pick(name: string) {
    onPick(name);
    setText(mode === "single" ? name : "");
    setOpen(false);
    setActive(0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (matches.length ? (i + 1) % matches.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (matches.length ? (i - 1 + matches.length) % matches.length : 0));
    } else if (event.key === "Enter") {
      // Pick the highlighted suggestion instead of submitting the form.
      if (showList) {
        event.preventDefault();
        pick(matches[active].place.name);
      } else if (text.trim()) {
        event.preventDefault();
        const exact = exactMatch(text, options);
        if (exact && !exclude.includes(exact.name)) pick(exact.name);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || notFound}
        aria-describedby={
          [describedBy, notFound ? `${id}-notfound` : undefined]
            .filter(Boolean)
            .join(" ") || undefined
        }
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(0);
          if (mode === "single" && selected !== undefined) onClear?.();
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          // Typing a full name (or another name) without picking still counts.
          if (!isPicked && text.trim()) {
            const exact = exactMatch(text, options);
            if (exact && !exclude.includes(exact.name)) pick(exact.name);
          }
        }}
        onKeyDown={onKeyDown}
        className="block w-full rounded-lg border border-white/20 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder:text-white/40 focus-visible:outline-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-rose-400"
      />

      <ul
        id={listId}
        role="listbox"
        hidden={!showList}
        className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-white/20 bg-slate-900 py-1 text-sm shadow-xl"
      >
        {matches.map((match, i) => (
          <li
            key={match.place.name}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // mousedown (not click) so the pick happens before the box loses focus
            onMouseDown={(e) => {
              e.preventDefault();
              pick(match.place.name);
            }}
            onMouseEnter={() => setActive(i)}
            className={`cursor-pointer px-3 py-2 ${i === active ? "bg-amber-300/20 text-amber-50" : "text-white/90"}`}
          >
            <span className="font-medium">{match.place.name}</span>
            <span className="text-white/60">, {match.place.state}</span>
            {match.alias && (
              <span className="text-white/50"> (also {match.alias})</span>
            )}
          </li>
        ))}
      </ul>

      {notFound && (
        <p id={`${id}-notfound`} role="status" className="mt-1 text-sm text-amber-200">
          We don&apos;t have &ldquo;{text.trim()}&rdquo; yet. Try a nearby city.
        </p>
      )}
    </div>
  );
}
