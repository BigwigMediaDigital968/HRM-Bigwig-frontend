"use client";

import { useId, useState } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";
import { inputCls } from "./ui";

/**
 * Searchable dropdown. Type to filter, arrows + Enter to pick, Escape to close.
 * With allowCustom, a value that isn't in the list can be kept as typed.
 */
export default function Combobox({
  id,
  value,
  onChange,
  options,
  placeholder = "Search…",
  allowCustom = true,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  placeholder?: string;
  allowCustom?: boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const q = query.trim().toLowerCase();
  const matches = q ? options.filter((o) => o.toLowerCase().includes(q)) : [...options];
  const exact = options.some((o) => o.toLowerCase() === q);
  const custom = allowCustom && q && !exact ? query.trim() : null;
  // Rows shown: matches, then "Use …" for a custom value
  const rows = custom ? [...matches, custom] : matches;

  const openList = () => {
    setQuery("");
    setActive(Math.max(0, options.indexOf(value)));
    setOpen(true);
  };
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      e.preventDefault();
      openList();
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, rows.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[active] !== undefined) pick(rows[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setQuery("");
    }
  };

  // Keep the highlighted row in view while using the arrow keys
  const scrollIntoView = (el: HTMLLIElement | null, i: number) => {
    if (el && i === active) el.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && rows[active] !== undefined ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={open ? query : value}
        placeholder={open ? value || placeholder : placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!open) setOpen(true);
        }}
        onFocus={openList}
        onClick={() => !open && openList()}
        onBlur={() => {
          setOpen(false);
          setQuery("");
        }}
        onKeyDown={onKeyDown}
        className={`${inputCls} pr-16`}
      />

      <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center gap-0.5">
        {value && !open && (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange("")}
            className="pointer-events-auto grid h-7 w-7 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Clear"
          >
            <X size={14} />
          </button>
        )}
        <ChevronDown size={16} className={`mr-1 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-lg"
          // Keep focus in the input while clicking a row
          onMouseDown={(e) => e.preventDefault()}
        >
          {rows.length === 0 && <li className="px-3 py-2.5 text-sm text-gray-400">No match</li>}
          {rows.map((o, i) => {
            const isCustom = custom !== null && i === rows.length - 1;
            const selected = !isCustom && o === value;
            return (
              <li
                key={isCustom ? "__custom" : o}
                id={`${listId}-${i}`}
                ref={(el) => scrollIntoView(el, i)}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm ${
                  i === active ? "bg-gray-100 text-gray-900" : "text-gray-700"
                } ${isCustom ? "border-t border-gray-100" : ""}`}
              >
                {isCustom ? (
                  <span className="flex items-center gap-2">
                    <Plus size={14} className="text-gray-400" /> Use &ldquo;{o}&rdquo;
                  </span>
                ) : (
                  <Highlight text={o} query={q} />
                )}
                {selected && <Check size={15} className="shrink-0 text-gray-900" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query) : -1;
  if (at < 0) return <span>{text}</span>;
  return (
    <span>
      {text.slice(0, at)}
      <mark className="rounded-sm bg-amber-100 px-px text-inherit">{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </span>
  );
}
