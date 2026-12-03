export type MobileColumnRole = 'title' | 'subtitle' | 'badge' | 'detail' | 'actions';

export interface ResponsiveColumnLike {
  key: string | number | symbol;
  label: string;
  mobileRole?: MobileColumnRole;
  mobileLabel?: string;
  showInMobileDetail?: boolean;
}

export interface PartitionedMobileColumns<C extends ResponsiveColumnLike> {
  titleColumn: C | undefined;
  subtitleColumns: C[];
  badgeColumn: C | undefined;
  actionColumns: C[];
  detailColumns: C[];
}

/**
 * Memetakan daftar kolom tabel menjadi slot ringkasan kartu (judul, subjudul, badge)
 * serta kolom detail tersembunyi yang dibuka saat kartu di-tap pada layar sempit.
 */
export function partitionColumnsForMobile<C extends ResponsiveColumnLike>(
  columns: readonly C[]
): PartitionedMobileColumns<C> {
  if (columns.length === 0) {
    return {
      titleColumn: undefined,
      subtitleColumns: [],
      badgeColumn: undefined,
      actionColumns: [],
      detailColumns: [],
    };
  }

  const titleColumn =
    columns.find((c) => c.mobileRole === 'title') ?? columns[0];

  const subtitleColumns = columns.filter(
    (c) => c !== titleColumn && c.mobileRole === 'subtitle'
  );

  const explicitBadge = columns.find(
    (c) =>
      c !== titleColumn &&
      !subtitleColumns.includes(c) &&
      c.mobileRole === 'badge'
  );

  const fallbackBadge =
    explicitBadge ??
    columns.find(
      (c) =>
        c !== titleColumn &&
        !subtitleColumns.includes(c) &&
        !c.mobileRole &&
        String(c.key).toLowerCase() === 'status'
    );

  const actionColumns = columns.filter(
    (c) =>
      c.mobileRole === 'actions' ||
      (!c.mobileRole && String(c.key).toLowerCase() === 'actions')
  );

  const summarySet = new Set<C>();
  if (titleColumn) summarySet.add(titleColumn);
  for (const sc of subtitleColumns) summarySet.add(sc);
  if (fallbackBadge) summarySet.add(fallbackBadge);

  const actionSet = new Set<C>(actionColumns);

  const detailColumns = columns.filter(
    (c) => !actionSet.has(c) && (!summarySet.has(c) || c.showInMobileDetail === true)
  );

  return {
    titleColumn,
    subtitleColumns,
    badgeColumn: fallbackBadge,
    actionColumns,
    detailColumns,
  };
}

/**
 * Menghasilkan daftar tombol halaman bernomor dengan elipsis agar pengguna
 * dapat melompat langsung ke halaman tujuan tanpa mengetuk panah berkali-kali.
 */
export function buildPaginationItems(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis'> {
  if (totalPages <= 1) return [1];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const safeCurrent = Math.max(1, Math.min(currentPage, totalPages));
  const pages = new Set<number>([1, totalPages, safeCurrent]);
  if (safeCurrent - 1 > 1) pages.add(safeCurrent - 1);
  if (safeCurrent + 1 < totalPages) pages.add(safeCurrent + 1);
  if (safeCurrent <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (safeCurrent >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const result: Array<number | 'ellipsis'> = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (i > 0 && p - sorted[i - 1] > 1) {
      result.push('ellipsis');
    }
    result.push(p);
  }
  return result;
}
