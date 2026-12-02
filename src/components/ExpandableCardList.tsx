"use client";

import { useRef, useState } from "react";
import { ChevronDown, ChevronsUpDown } from "lucide-react";

export interface ExpandableCardDetailField {
  label: string;
  value: React.ReactNode;
  fullWidth?: boolean;
}

export interface ExpandableCardItem {
  id: string;
  summaryLeading?: React.ReactNode;
  summaryTitle: React.ReactNode;
  summarySubtitle?: React.ReactNode;
  summaryBadge?: React.ReactNode;
  summaryTrailing?: React.ReactNode;
  details: ExpandableCardDetailField[];
  actions?: React.ReactNode;
  highlightClassName?: string;
}

export function ExpandableCardList({
  items,
  emptyMessage = "Belum ada data.",
  showToggleAll = true,
  headerExtra,
}: {
  items: ExpandableCardItem[];
  emptyMessage?: string;
  showToggleAll?: boolean;
  headerExtra?: React.ReactNode;
}) {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const detailsRefs = useRef<Map<string, HTMLDetailsElement>>(new Map());

  if (items.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-2xl bg-white">
        {emptyMessage}
      </div>
    );
  }

  const allExpanded = items.every((item) => openIds.has(item.id));

  const handleToggleAll = () => {
    const nextExpand = !allExpanded;
    const nextSet = new Set<string>();
    for (const item of items) {
      const el = detailsRefs.current.get(item.id);
      if (el) {
        el.open = nextExpand;
      }
      if (nextExpand) {
        nextSet.add(item.id);
      }
    }
    setOpenIds(nextSet);
  };

  return (
    <div className="space-y-2.5">
      {(headerExtra || (showToggleAll && items.length > 1)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-0.5">
          <div className="text-xs text-gray-500">
            {headerExtra || "Ketuk kartu untuk melihat detail"}
          </div>
          {showToggleAll && items.length > 1 && (
            <button
              type="button"
              aria-expanded={allExpanded}
              onClick={handleToggleAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <ChevronsUpDown size={13} />
              <span>{allExpanded ? "Tutup Semua" : "Buka Semua"}</span>
            </button>
          )}
        </div>
      )}

      {items.map((item) => (
        <div
          key={item.id}
          className={`rt-card ${item.highlightClassName || ""}`}
        >
          {item.summaryLeading && (
            <div className="pt-4 pl-3.5 pr-1 shrink-0">
              {item.summaryLeading}
            </div>
          )}

          <details
            ref={(el) => {
              if (el) {
                detailsRefs.current.set(item.id, el);
              } else {
                detailsRefs.current.delete(item.id);
              }
            }}
            onToggle={(e) => {
              const isOpen = e.currentTarget.open;
              setOpenIds((prev) => {
                const next = new Set(prev);
                if (isOpen) next.add(item.id);
                else next.delete(item.id);
                return next;
              });
            }}
            className="rt-details"
          >
            <summary className="rt-summary flex items-center justify-between gap-2.5 p-3.5">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-sm font-semibold text-gray-900 break-words">
                  {item.summaryTitle}
                </div>
                {item.summarySubtitle && (
                  <div className="text-xs text-gray-500 break-words">
                    {item.summarySubtitle}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.summaryBadge && (
                  <div className="shrink-0">{item.summaryBadge}</div>
                )}
                <ChevronDown size={16} className="rt-chevron text-gray-400" />
              </div>
            </summary>

            <div className="border-t border-gray-100 px-3.5 pb-3.5 pt-3 bg-gray-50/50 space-y-3 rounded-b-2xl">
              {item.details.length > 0 && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                  {item.details.map((field, idx) => (
                    <div
                      key={`${field.label}-${idx}`}
                      className={field.fullWidth ? "sm:col-span-2 min-w-0" : "min-w-0"}
                    >
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        {field.label}
                      </dt>
                      <dd className="text-xs text-gray-700 mt-0.5 break-words">
                        {field.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {item.actions && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-200/70">
                  {item.actions}
                </div>
              )}
            </div>
          </details>

          {item.summaryTrailing && (
            <div className="py-3 pr-3.5 pl-1 shrink-0 self-start">
              {item.summaryTrailing}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
