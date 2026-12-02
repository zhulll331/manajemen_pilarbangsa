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
