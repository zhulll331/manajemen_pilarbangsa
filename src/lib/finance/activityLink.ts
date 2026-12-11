export interface ProgramOption {
  id: string;
  title: string;
  division?: string | null;
  status?: string | null;
}

export interface AgendaOption {
  id: string;
  title: string;
  date?: string | null;
  category?: string | null;
}

export interface ResolvedActivity {
  kind: 'program' | 'agenda';
  id: string;
  title: string;
  shortLabel: 'Proker' | 'Agenda';
  exportLabel: string;
  category?: string | null;
}

export interface ActivityTransactionLike {
  id?: string | null;
  transaction_date?: string | null;
  type?: string | null;
  category?: string | null;
  amount?: number | string | null;
  running_balance?: number | null;
  description?: string | null;
  responsible_person?: string | null;
  proof_url?: string | null;
  program_id?: string | null;
  agenda_id?: string | null;
  programs?: { title?: string | null } | null;
  agendas?: { title?: string | null; date?: string | null; category?: string | null } | null;
  [key: string]: unknown;
}

export interface ActivityExpenseSummaryItem {
  key: string;
  kind: 'program' | 'agenda';
  title: string;
  total: number;
}

export function encodeActivityLinkValue(
  programId?: string | null,
  agendaId?: string | null
): string {
  const cleanAgenda = typeof agendaId === 'string' ? agendaId.trim() : '';
  if (cleanAgenda) return `agenda:${cleanAgenda}`;

  const cleanProgram = typeof programId === 'string' ? programId.trim() : '';
  if (cleanProgram) return `program:${cleanProgram}`;

  return '';
}

export function decodeActivityLinkValue(value?: string | null): {
  program_id: string | null;
  agenda_id: string | null;
} {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) {
    return { program_id: null, agenda_id: null };
  }

  if (trimmed.startsWith('agenda:')) {
    const id = trimmed.slice('agenda:'.length).trim();
    return { program_id: null, agenda_id: id || null };
  }

  if (trimmed.startsWith('program:')) {
    const id = trimmed.slice('program:'.length).trim();
    return { program_id: id || null, agenda_id: null };
  }

  // Backward compatibility for bare program UUID strings
  return { program_id: trimmed, agenda_id: null };
}

export function formatAgendaOptionLabel(agenda: {
  title: string;
  date?: string | null;
  category?: string | null;
}): string {
  const title = (agenda.title || '').trim();
  const metaParts: string[] = [];

  if (typeof agenda.date === 'string' && agenda.date.trim()) {
    metaParts.push(agenda.date.trim());
  }
  if (typeof agenda.category === 'string' && agenda.category.trim()) {
    metaParts.push(agenda.category.trim());
  }

  return metaParts.length > 0 ? `${title} (${metaParts.join(' · ')})` : title;
}

export function resolveTransactionActivity(
  tx: ActivityTransactionLike | null | undefined
): ResolvedActivity | null {
  if (!tx) return null;

  const programId = typeof tx.program_id === 'string' ? tx.program_id.trim() : '';
  const programTitle =
    typeof tx.programs?.title === 'string' ? tx.programs.title.trim() : '';
  if (programId && programTitle) {
    return {
      kind: 'program',
      id: programId,
      title: programTitle,
      shortLabel: 'Proker',
      exportLabel: programTitle,
      category: null,
    };
  }

  const agendaId = typeof tx.agenda_id === 'string' ? tx.agenda_id.trim() : '';
  const agendaTitle =
    typeof tx.agendas?.title === 'string' ? tx.agendas.title.trim() : '';
  if (agendaId && agendaTitle) {
    return {
      kind: 'agenda',
      id: agendaId,
      title: agendaTitle,
      shortLabel: 'Agenda',
      exportLabel: `[Agenda] ${agendaTitle}`,
      category:
        typeof tx.agendas?.category === 'string' && tx.agendas.category.trim()
          ? tx.agendas.category.trim()
          : null,
    };
  }

  return null;
}

export function isAgendaSchemaMissingError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === 'PGRST200' || error.code === 'PGRST204' || error.code === '42703') {
    return true;
  }

  const msg = (error.message || '').toLowerCase();
  if (msg.includes('agenda_id')) return true;
  if (
    msg.includes('agendas') &&
    (msg.includes('relationship') || msg.includes('schema cache'))
  ) {
    return true;
  }
  return false;
}

export interface GroupedActivityRow<T extends ActivityTransactionLike = ActivityTransactionLike>
  extends ActivityTransactionLike {
  id: string;
  transaction_date: string;
  type: string;
  category: string;
  amount: number;
  running_balance: number;
  description: string;
  responsible_person: string;
  proof_url: string;
  _originalRows: T[];
  _isGroupedProker: true;
  _activityKind: 'program' | 'agenda';
  _activityTitle: string;
  _activityShortLabel: 'Proker' | 'Agenda';
}

export function groupTransactionsByActivity<T extends ActivityTransactionLike>(
  rows: T[]
): Array<T | GroupedActivityRow<T>> {
  const grouped = new Map<string, GroupedActivityRow<T>>();
  const regularRows: T[] = [];

  for (const row of rows) {
    const activity = resolveTransactionActivity(row);
    if (!activity) {
      regularRows.push(row);
      continue;
    }

    const rowType = typeof row.type === 'string' && row.type ? row.type : 'Pengeluaran';
    const key = `${activity.kind}:${activity.id}:${rowType}`;
    const existingGroup = grouped.get(key);

    if (!existingGroup) {
      const initialProofs =
        typeof row.proof_url === 'string'
          ? Array.from(new Set(row.proof_url.split(',').filter(Boolean))).join(',')
          : '';

      grouped.set(key, {
        id: `grouped-${key}`,
        transaction_date: row.transaction_date || '',
        type: rowType,
        category: (typeof row.category === 'string' && row.category) || activity.shortLabel,
        programs: activity.kind === 'program' ? row.programs ?? { title: activity.title } : null,
        program_id: activity.kind === 'program' ? activity.id : null,
        agendas: activity.kind === 'agenda' ? row.agendas ?? { title: activity.title } : null,
        agenda_id: activity.kind === 'agenda' ? activity.id : null,
        amount: Number(row.amount || 0),
        running_balance: Number(row.running_balance ?? 0),
        description: `Total ${rowType} ${activity.shortLabel}: ${activity.title}`,
        responsible_person:
          (typeof row.responsible_person === 'string' && row.responsible_person) ||
          `Tim ${activity.shortLabel}`,
        proof_url: initialProofs,
        _originalRows: [row],
        _isGroupedProker: true,
        _activityKind: activity.kind,
        _activityTitle: activity.title,
        _activityShortLabel: activity.shortLabel,
      });
      continue;
    }

    existingGroup.amount += Number(row.amount || 0);
    existingGroup._originalRows.push(row);

    const rowTime = new Date(row.transaction_date || 0).getTime();
    const groupTime = new Date(existingGroup.transaction_date || 0).getTime();
    if (rowTime >= groupTime) {
      existingGroup.transaction_date = row.transaction_date || '';
      existingGroup.running_balance = Number(row.running_balance ?? 0);
      if (typeof row.responsible_person === 'string' && row.responsible_person) {
        existingGroup.responsible_person = row.responsible_person;
      }
    }

    if (typeof row.proof_url === 'string' && row.proof_url) {
      const prev = existingGroup.proof_url ? existingGroup.proof_url.split(',') : [];
      const next = row.proof_url.split(',').filter(Boolean);
      existingGroup.proof_url = Array.from(new Set([...prev, ...next])).join(',');
    }
  }

  const all: Array<T | GroupedActivityRow<T>> = [
    ...regularRows,
    ...Array.from(grouped.values()),
  ];

  return all.sort((a, b) => {
    const dateA = new Date((a.transaction_date as string) || 0).getTime();
    const dateB = new Date((b.transaction_date as string) || 0).getTime();
    if (dateA !== dateB) return dateB - dateA;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

export function buildActivityExpenseSummary(
  transactions: ReadonlyArray<ActivityTransactionLike>,
  filterYear: number
): {
  items: ActivityExpenseSummaryItem[];
  internalTotal: number;
} {
  const byKey = new Map<string, ActivityExpenseSummaryItem>();
  let internalTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== 'Pengeluaran') continue;
    const txYear = new Date(tx.transaction_date || 0).getFullYear();
    if (txYear !== filterYear) continue;

    const amount = Number(tx.amount || 0);
    const activity = resolveTransactionActivity(tx);
    if (!activity) {
      internalTotal += amount;
      continue;
    }

    const key = `${activity.kind}:${activity.id}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.total += amount;
    } else {
      byKey.set(key, {
        key,
        kind: activity.kind,
        title: activity.title,
        total: amount,
      });
    }
  }

  const items = Array.from(byKey.values()).sort((a, b) =>
    a.title.localeCompare(b.title, 'id')
  );

  return { items, internalTotal };
}

export function makeUniqueExcelSheetName(
  rawTitle: string,
  usedNames: Set<string>
): string {
  const cleaned =
    (rawTitle || '')
      .replace(/[\\/*?:\[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || 'Sheet';

  let candidate = cleaned.slice(0, 31).trim() || 'Sheet';
  if (!usedNames.has(candidate)) {
    usedNames.add(candidate);
    return candidate;
  }

  let counter = 2;
  while (true) {
    const suffix = ` (${counter})`;
    const maxBaseLength = Math.max(1, 31 - suffix.length);
    const base = cleaned.slice(0, maxBaseLength).trim() || 'Sheet';
    candidate = `${base}${suffix}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    counter += 1;
  }
}
