"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  type SearchableActivityGroup,
  type SearchableActivityOption,
  type SearchableGroupFilter,
  countOptionsByGroup,
  filterSearchableOptions,
} from "@/lib/ui/searchableSelect";

interface SearchableActivitySelectProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: SearchableActivityOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyOptionLabel?: string;
  disabled?: boolean;
  className?: string;
  labelClassName?: string;
}

const GROUP_HEADINGS: Record<SearchableActivityGroup, string> = {
  internal: "Umum",
  program: "Program Kerja",
  agenda: "Agenda Non-Proker (Sekretaris)",
};

export function SearchableActivitySelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = "-- Pilih Kegiatan --",
  searchPlaceholder = "Cari nama proker, agenda, atau divisi...",
  emptyOptionLabel,
  disabled = false,
  className = "",
  labelClassName = "text-sm font-medium text-gray-700",
}: SearchableActivitySelectProps) {
  const generatedId = useId();
  const triggerId = id || `${generatedId}-trigger`;
  const panelId = `${generatedId}-listbox`;

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<SearchableGroupFilter>("all");
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const counts = useMemo(() => countOptionsByGroup(options), [options]);
  const showGroupChips = counts.program > 0 && counts.agenda > 0;

  const filteredOptions = useMemo(
    () => filterSearchableOptions(options, query, activeGroup),
    [options, query, activeGroup]
  );

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const safeActiveIndex =
    filteredOptions.length > 0
      ? Math.min(Math.max(activeIndex, 0), filteredOptions.length - 1)
      : -1;

  const closePanel = (restoreFocus: boolean) => {
    setIsOpen(false);
    setQuery("");
    setActiveGroup("all");
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const openPanel = () => {
    if (disabled) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect && typeof window !== "undefined") {
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUpward(spaceBelow < 300 && spaceAbove > spaceBelow);
    } else {
      setOpenUpward(false);
    }

    const currentIdx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(currentIdx >= 0 ? currentIdx : 0);
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const rafId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
        setQuery("");
        setActiveGroup("all");
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || safeActiveIndex < 0) return;
    optionRefs.current[safeActiveIndex]?.scrollIntoView({ block: "nearest" });
  }, [isOpen, safeActiveIndex]);

  const handleSelectOption = (option: SearchableActivityOption) => {
    onChange(option.value);
    closePanel(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!isOpen) return;

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closePanel(true);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredOptions.length === 0) return;
      setActiveIndex((prev) =>
        prev <= 0 ? filteredOptions.length - 1 : prev - 1
      );
      return;
    }

    if (e.key === "Enter") {
      if (e.nativeEvent.isComposing) return;
      e.preventDefault();
      if (safeActiveIndex >= 0 && filteredOptions[safeActiveIndex]) {
        handleSelectOption(filteredOptions[safeActiveIndex]);
      }
    }
  };

  const displayText = selectedOption?.label || placeholder;
  const displayMeta = selectedOption?.subtitle;
  const canQuickClear = Boolean(emptyOptionLabel && value !== "" && !disabled);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label htmlFor={triggerId} className={`block mb-1.5 ${labelClassName}`}>
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-haspopup="listbox"
          onClick={() => (isOpen ? closePanel(false) : openPanel())}
          onKeyDown={(e) => {
            if (!isOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              openPanel();
            }
          }}
          className={`w-full min-h-[42px] px-3 py-2 text-left border border-gray-300 rounded-lg bg-white text-sm flex items-center justify-between gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed ${
            canQuickClear ? "pr-16" : "pr-9"
          }`}
        >
          <span className="min-w-0 flex-1">
            <span
              className={`block truncate font-medium ${
                selectedOption && selectedOption.value !== ""
                  ? "text-gray-900"
                  : "text-gray-500"
              }`}
            >
              {displayText}
            </span>
            {displayMeta && selectedOption?.value !== "" && (
              <span className="block truncate text-[11px] text-gray-500">
                {displayMeta}
              </span>
            )}
          </span>
        </button>

        {canQuickClear && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            aria-label={`Reset ke ${emptyOptionLabel}`}
            title={`Reset ke ${emptyOptionLabel}`}
            className="absolute right-8 p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}

        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`pointer-events-none absolute right-3 text-gray-400 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-gray-600" : ""
          }`}
        />
      </div>

      {isOpen && (
        <div
          onKeyDown={handleKeyDown}
          className={`absolute left-0 right-0 z-50 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          <div className="p-2 border-b border-gray-100 bg-gray-50/80 space-y-2">
            <div className="relative flex items-center">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 text-gray-400"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder={searchPlaceholder}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-label={searchPlaceholder}
                className="w-full pl-8 pr-8 py-1.5 text-xs bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none text-gray-900"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveIndex(0);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute right-2 p-0.5 text-gray-400 hover:text-gray-700 rounded"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>

            {showGroupChips && (
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveGroup("all");
                    setActiveIndex(0);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                    activeGroup === "all"
                      ? "bg-[var(--color-primary)] text-white"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  Semua ({counts.total})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveGroup("program");
                    setActiveIndex(0);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                    activeGroup === "program"
                      ? "bg-blue-600 text-white"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  Program Kerja ({counts.program})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveGroup("agenda");
                    setActiveIndex(0);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                    activeGroup === "agenda"
                      ? "bg-emerald-600 text-white"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  Non-Proker ({counts.agenda})
                </button>
              </div>
            )}
          </div>

          <ul
            id={panelId}
            role="listbox"
            className="max-h-56 overflow-y-auto py-1 divide-y divide-gray-50"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-5 text-center text-xs text-gray-500">
                Tidak ada kegiatan yang cocok dengan &quot;{query}&quot;.
              </li>
            ) : (
              filteredOptions.map((option, index) => {
                const prevGroup = index > 0 ? filteredOptions[index - 1].group : null;
                const showGroupHeader =
                  option.group !== prevGroup && option.group !== "internal";
                const isSelected = option.value === value;
                const isActive = index === safeActiveIndex;

                return (
                  <li key={`${option.group}-${option.value || "empty"}`} className="border-none">
                    {showGroupHeader && (
                      <div className="sticky top-0 z-10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-gray-100/95 border-y border-gray-200/70">
                        {GROUP_HEADINGS[option.group]}
                      </div>
                    )}
                    <button
                      ref={(el) => {
                        optionRefs.current[index] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => handleSelectOption(option)}
                      className={`w-full px-3 py-2 text-left flex items-start justify-between gap-2 transition-colors ${
                        isActive
                          ? "bg-rose-50/80 text-gray-900"
                          : isSelected
                          ? "bg-blue-50/60 text-gray-900"
                          : "hover:bg-gray-50 text-gray-800"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold leading-snug">
                          {option.label}
                        </span>
                        {option.subtitle && (
                          <span className="block text-[11px] text-gray-500 truncate mt-0.5">
                            {option.subtitle}
                          </span>
                        )}
                      </span>
                      {isSelected && (
                        <Check
                          size={14}
                          aria-hidden="true"
                          className="text-[var(--color-primary)] shrink-0 mt-0.5"
                        />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
