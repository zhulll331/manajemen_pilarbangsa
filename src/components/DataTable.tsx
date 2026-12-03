"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Edit2,
  FileText,
  Trash2,
} from "lucide-react";
import {
  buildPaginationItems,
  partitionColumnsForMobile,
  type MobileColumnRole,
} from "@/lib/table/responsiveColumns";

export type { MobileColumnRole };

export interface Column<T> {
  key: keyof T | string;
  label: string;
  render?: (item: T) => React.ReactNode;
  align?: "left" | "center" | "right" | string;
  mobileRole?: MobileColumnRole;
  mobileLabel?: string;
  mobileRender?: (item: T) => React.ReactNode;
  mobileDetailRender?: (item: T) => React.ReactNode;
  showInMobileDetail?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  onEdit?: (item: T) => void;
  onDelete?: (item: T) => void;
  emptyMessage?: string;
  pagination?: boolean;
  pageSize?: number;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  isRowSelectable?: (item: T) => boolean;
  ariaLabel?: string;
  mobileBreakpoint?: "compact" | "default" | "wide";
  mobileDetailLayout?: "grid" | "compact-grid";
  expandableCards?: boolean;
}

function getRawCellValue<T>(item: T, key: Column<T>["key"]): React.ReactNode {
  const val = (item as Record<string, unknown>)[String(key)];
  if (val === undefined || val === null || val === "") return "-";
  return String(val);
}

export function DataTable<T extends { id: string }>({
  columns,
  data,
  onEdit,
  onDelete,
  emptyMessage = "Belum ada data.",
  pagination = false,
  pageSize = 10,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  isRowSelectable,
  ariaLabel = "Tabel data",
  mobileBreakpoint = "default",
  mobileDetailLayout = "grid",
  expandableCards = true,
}: DataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [activePageSize, setActivePageSize] = useState<number>(pageSize);
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const tableRootRef = useRef<HTMLDivElement>(null);
  const headerCheckboxRef = useRef<HTMLInputElement>(null);
  const mobileHeaderCheckboxRef = useRef<HTMLInputElement>(null);
  const detailsRefs = useRef<Map<string, HTMLDetailsElement>>(new Map());

  const showAllRows = !pagination || activePageSize <= 0;
  const effectivePageSize = showAllRows ? Math.max(1, data.length) : activePageSize;
  const totalPages = showAllRows ? 1 : Math.max(1, Math.ceil(data.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * effectivePageSize;
  const currentData = showAllRows ? data : data.slice(startIndex, startIndex + effectivePageSize);

  const pageSizeOptions = Array.from(new Set([10, 25, 50, pageSize]))
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  const minPageSizeOption = pageSizeOptions[0] ?? 10;
  const paginationItems = buildPaginationItems(safePage, totalPages);

  const selectedSet = new Set(selectedIds);
  const selectablePageItems = selectable
    ? currentData.filter((item) => (isRowSelectable ? isRowSelectable(item) : true))
    : [];
  const allPageSelected =
    selectablePageItems.length > 0 &&
    selectablePageItems.every((item) => selectedSet.has(item.id));
  const somePageSelected =
    selectablePageItems.some((item) => selectedSet.has(item.id)) && !allPageSelected;

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = somePageSelected;
    }
    if (mobileHeaderCheckboxRef.current) {
      mobileHeaderCheckboxRef.current.indeterminate = somePageSelected;
    }
  }, [somePageSelected]);

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400 bg-white rounded-2xl border border-gray-200/80 shadow-xs">
        <FileText size={48} className="mb-4 opacity-50" />
        <p className="text-sm font-medium">{emptyMessage}</p>
      </div>
    );
  }

  const getAlignClass = (align?: string) => {
    if (align === "right") return "text-right";
    if (align === "center") return "text-center";
    return "text-left";
  };

  const toggleAllOnPage = () => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (allPageSelected) {
      for (const item of selectablePageItems) {
        next.delete(item.id);
      }
    } else {
      for (const item of selectablePageItems) {
        next.add(item.id);
      }
    }
    onSelectionChange(Array.from(next));
  };

  const toggleRow = (id: string) => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onSelectionChange(Array.from(next));
  };

  const {
    titleColumn,
    subtitleColumns,
    badgeColumn,
    actionColumns,
    detailColumns,
  } = partitionColumnsForMobile(columns);

  const hasExpandableDetails =
    detailColumns.length > 0 ||
    actionColumns.length > 0 ||
    Boolean(onEdit) ||
    Boolean(onDelete);

  const allExpanded =
    currentData.length > 0 && currentData.every((item) => openIds.has(item.id));

  const handleToggleAllCards = () => {
    const nextExpand = !allExpanded;
    const nextSet = new Set<string>();
    for (const item of currentData) {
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

  const handlePageChange = (nextPage: number) => {
    setOpenIds(new Set());
    setCurrentPage(nextPage);
    tableRootRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handlePageSizeChange = (nextSize: number) => {
    setOpenIds(new Set());
    setActivePageSize(nextSize);
    setCurrentPage(1);
  };

  const renderDesktopCell = (col: Column<T>, item: T) =>
    col.render ? col.render(item) : getRawCellValue(item, col.key);

  const renderSummaryCell = (col: Column<T>, item: T) => {
    if (col.mobileRender) return col.mobileRender(item);
    return renderDesktopCell(col, item);
  };

  const renderDetailCell = (col: Column<T>, item: T) => {
    if (col.mobileDetailRender) return col.mobileDetailRender(item);
    return renderDesktopCell(col, item);
  };

  return (
    <div
      ref={tableRootRef}
      className={
        expandableCards
          ? `rt-host rt-bp-${mobileBreakpoint}`
          : "w-full"
      }
    >
      {/* Desktop / Wide-Container Semantic Table */}
      <div
        className={`${
          expandableCards ? "rt-desktop" : ""
        } bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden`}
      >
        <div
          className="rt-table-scroll overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label={ariaLabel}
        >
          <table className="w-full text-left text-sm text-gray-600">
            <thead className="bg-gray-50/90 border-b border-gray-200/70 text-gray-700">
              <tr>
                {selectable && (
                  <th scope="col" className="py-3.5 pl-4 pr-2 w-10 text-center">
                    <input
                      ref={headerCheckboxRef}
                      type="checkbox"
                      checked={allPageSelected}
                      disabled={selectablePageItems.length === 0}
                      onChange={toggleAllOnPage}
                      aria-label="Pilih semua baris di halaman ini"
                      className="rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)] cursor-pointer disabled:opacity-40"
                    />
                  </th>
                )}
                {columns.map((col) => (
                  <th
                    key={String(col.key)}
                    scope="col"
                    className={`py-3.5 px-4 font-semibold text-xs tracking-wider text-gray-600 uppercase whitespace-nowrap ${getAlignClass(col.align)}`}
                  >
                    {col.label}
                  </th>
                ))}
                {(onEdit || onDelete) && (
                  <th
                    scope="col"
                    className="py-3.5 px-4 font-semibold text-xs tracking-wider text-gray-600 uppercase text-center w-24 whitespace-nowrap"
                  >
                    Aksi
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {currentData.map((item) => {
                const rowCanSelect = selectable && (isRowSelectable ? isRowSelectable(item) : true);
                const isChecked = selectedSet.has(item.id);
                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isChecked ? "bg-red-50/40" : "hover:bg-blue-50/40"
                    }`}
                  >
                    {selectable && (
                      <td className="py-3.5 pl-4 pr-2 align-middle text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!rowCanSelect}
                          onChange={() => toggleRow(item.id)}
                          aria-label="Pilih baris"
                          className="rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={String(col.key)}
                        className={`py-3.5 px-4 align-middle ${getAlignClass(col.align)}`}
                      >
                        {renderDesktopCell(col, item)}
                      </td>
                    ))}
                    {(onEdit || onDelete) && (
                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center justify-center gap-1">
                          {onEdit && (
                            <button
                              type="button"
                              onClick={() => onEdit(item)}
                              className="p-2 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
                              title="Edit"
                            >
                              <Edit2 size={16} />
                            </button>
                          )}
                          {onDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(item)}
                              className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                              title="Hapus"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Narrow-Container Expand-Detail Summary Cards */}
      {expandableCards && (
        <div className="rt-mobile space-y-2.5">
          {(selectable || (hasExpandableDetails && currentData.length > 1)) && (
            <div className="flex items-center justify-between gap-2 px-1 py-1">
              {selectable ? (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer">
                  <input
                    ref={mobileHeaderCheckboxRef}
                    type="checkbox"
                    checked={allPageSelected}
                    disabled={selectablePageItems.length === 0}
                    onChange={toggleAllOnPage}
                    className="rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)] disabled:opacity-40"
                  />
                  <span>Pilih semua ({selectablePageItems.length})</span>
                </label>
              ) : (
                <span className="text-[11px] text-gray-500 font-medium">
                  Ketuk kartu untuk melihat detail
                </span>
              )}

              {hasExpandableDetails && currentData.length > 1 && (
                <button
                  type="button"
                  aria-expanded={allExpanded}
                  onClick={handleToggleAllCards}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <ChevronsUpDown size={13} />
                  <span>{allExpanded ? "Tutup Semua" : "Buka Semua"}</span>
                </button>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            {currentData.map((item) => {
              const rowCanSelect = selectable && (isRowSelectable ? isRowSelectable(item) : true);
              const isChecked = selectedSet.has(item.id);
              const hasCardDetails =
                detailColumns.length > 0 ||
                actionColumns.length > 0 ||
                Boolean(onEdit) ||
                Boolean(onDelete);

              return (
                <div
                  key={item.id}
                  className={`rt-card ${
                    isChecked ? "!bg-red-50/40 !border-red-200" : ""
                  }`}
                >
                  {selectable && (
                    <div className="pt-4 pl-3.5 pr-1 shrink-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!rowCanSelect}
                        onChange={() => toggleRow(item.id)}
                        aria-label="Pilih baris"
                        className="rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                      />
                    </div>
                  )}

                  {hasCardDetails ? (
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
                      <summary className="rt-summary flex items-center justify-between gap-3 p-3.5">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-sm font-semibold text-gray-900 break-words">
                            {titleColumn ? renderSummaryCell(titleColumn, item) : "-"}
                          </div>
                          {subtitleColumns.length > 0 && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500">
                              {subtitleColumns.map((sc, idx) => (
                                <span key={String(sc.key)} className="inline-flex items-center gap-1">
                                  {idx > 0 && <span aria-hidden="true">·</span>}
                                  {renderSummaryCell(sc, item)}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {badgeColumn && (
                            <div className="shrink-0">
                              {renderSummaryCell(badgeColumn, item)}
                            </div>
                          )}
                          <ChevronDown size={16} className="rt-chevron text-gray-400" />
                        </div>
                      </summary>

                      <div className="border-t border-gray-100 px-3.5 pb-3.5 pt-3 bg-gray-50/50 space-y-3 rounded-b-2xl">
                        {detailColumns.length > 0 && (
                          <dl
                            className={
                              mobileDetailLayout === "compact-grid"
                                ? "grid grid-cols-3 gap-2"
                                : "grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5"
                            }
                          >
                            {detailColumns.map((col) => (
                              <div
                                key={String(col.key)}
                                className={
                                  mobileDetailLayout === "compact-grid"
                                    ? "rounded-xl bg-white border border-gray-100 px-2.5 py-2 text-center"
                                    : "min-w-0"
                                }
                              >
                                <dt className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                                  {col.mobileLabel || col.label}
                                </dt>
                                <dd
                                  className={`text-xs text-gray-700 mt-0.5 break-words ${
                                    mobileDetailLayout === "compact-grid"
                                      ? "flex justify-center"
                                      : ""
                                  }`}
                                >
                                  {renderDetailCell(col, item)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}

                        {(actionColumns.length > 0 || onEdit || onDelete) && (
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-200/70">
                            {actionColumns.map((ac) => (
                              <div key={String(ac.key)}>{renderDetailCell(ac, item)}</div>
                            ))}
                            {onEdit && (
                              <button
                                type="button"
                                onClick={() => onEdit(item)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-medium transition-colors"
                              >
                                <Edit2 size={13} />
                                Edit
                              </button>
                            )}
                            {onDelete && (
                              <button
                                type="button"
                                onClick={() => onDelete(item)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 text-xs font-medium transition-colors"
                              >
                                <Trash2 size={13} />
                                Hapus
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </details>
                  ) : (
                    <div className="flex items-center justify-between gap-3 p-3.5 flex-1 min-w-0">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-sm font-semibold text-gray-900 break-words">
                          {titleColumn ? renderSummaryCell(titleColumn, item) : "-"}
                        </div>
                        {subtitleColumns.length > 0 && (
                          <div className="text-xs text-gray-500">
                            {subtitleColumns.map((sc) => renderSummaryCell(sc, item))}
                          </div>
                        )}
                      </div>
                      {badgeColumn && <div>{renderSummaryCell(badgeColumn, item)}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Shared Pagination Controls */}
      {pagination && (data.length > minPageSizeOption || totalPages > 1) && (
        <div className="admin-table-pagination flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 mt-2 bg-white rounded-2xl border border-gray-200/80 shadow-xs">
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-gray-500">
            <span>
              Menampilkan <span className="font-medium text-gray-700">{startIndex + 1}</span>–
              <span className="font-medium text-gray-700">
                {showAllRows ? data.length : Math.min(startIndex + effectivePageSize, data.length)}
              </span>{" "}
              dari <span className="font-medium text-gray-700">{data.length}</span> data
            </span>

            <label className="inline-flex items-center gap-1.5 text-xs text-gray-600">
              <span>Tampil:</span>
              <select
                value={String(activePageSize)}
                aria-label="Jumlah baris per halaman"
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                className="px-2 py-1 rounded-lg border border-gray-200 bg-white text-gray-800 text-xs font-medium outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              >
                {pageSizeOptions.map((size) => (
                  <option key={size} value={String(size)}>
                    {size} baris
                  </option>
                ))}
                <option value="0">Semua ({data.length})</option>
              </select>
            </label>
          </div>

          {totalPages > 1 && (
            <nav aria-label="Navigasi halaman" className="flex items-center justify-between sm:justify-end gap-1.5">
              <button
                type="button"
                onClick={() => handlePageChange(1)}
                aria-label="Halaman pertama"
                disabled={safePage === 1}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <ChevronsLeft size={17} />
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(Math.max(1, safePage - 1))}
                aria-label="Halaman sebelumnya"
                disabled={safePage === 1}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft size={18} />
              </button>

              {/* Tombol angka langsung di tablet/desktop */}
              <div className="hidden sm:flex items-center gap-1">
                {paginationItems.map((entry, idx) =>
                  entry === "ellipsis" ? (
                    <span key={`e-${idx}`} className="px-1.5 text-xs text-gray-400">
                      …
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      aria-current={entry === safePage ? "page" : undefined}
                      onClick={() => handlePageChange(entry)}
                      className={`min-w-[2rem] h-8 px-2 rounded-lg text-xs font-semibold transition ${
                        entry === safePage
                          ? "bg-[var(--color-primary)] text-white shadow-xs"
                          : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {entry}
                    </button>
                  )
                )}
              </div>

              {/* Lompat cepat 1 tap di HP */}
              <select
                value={String(safePage)}
                aria-label="Pilih halaman"
                onChange={(e) => handlePageChange(Number(e.target.value))}
                className="sm:hidden px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-800 text-xs font-semibold outline-none"
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={String(p)}>
                    Hal {p} / {totalPages}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handlePageChange(Math.min(totalPages, safePage + 1))}
                aria-label="Halaman berikutnya"
                disabled={safePage === totalPages}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <ChevronRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(totalPages)}
                aria-label="Halaman terakhir"
                disabled={safePage === totalPages}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                <ChevronsRight size={17} />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
