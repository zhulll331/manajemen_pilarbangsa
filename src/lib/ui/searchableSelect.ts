export type SearchableActivityGroup = 'internal' | 'program' | 'agenda';

export type SearchableGroupFilter = 'all' | 'program' | 'agenda';

export interface SearchableActivityOption {
  value: string;
  label: string;
  group: SearchableActivityGroup;
  subtitle?: string;
  keywords?: string;
}

export function filterSearchableOptions(
  options: ReadonlyArray<SearchableActivityOption>,
  query: string,
  activeGroup: SearchableGroupFilter = 'all'
): SearchableActivityOption[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return options.filter((opt) => {
    if (activeGroup !== 'all' && opt.group !== activeGroup) {
      return false;
    }

    if (tokens.length === 0) {
      return true;
    }

    const haystack = `${opt.label} ${opt.subtitle || ''} ${opt.keywords || ''}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export function countOptionsByGroup(
  options: ReadonlyArray<SearchableActivityOption>
): { total: number; program: number; agenda: number } {
  let program = 0;
  let agenda = 0;

  for (const opt of options) {
    if (opt.group === 'program') program += 1;
    else if (opt.group === 'agenda') agenda += 1;
  }

  return {
    total: program + agenda,
    program,
    agenda,
  };
}

export function buildFinanceActivityOptions(
  programs: ReadonlyArray<{
    id: string;
    title: string;
    division?: string | null;
    status?: string | null;
  }>,
  agendas: ReadonlyArray<{
    id: string;
    title: string;
    date?: string | null;
    category?: string | null;
  }>
): SearchableActivityOption[] {
  const options: SearchableActivityOption[] = [
    {
      value: '',
      label: 'Bukan Proker / Kebutuhan Internal',
      group: 'internal',
      subtitle: 'Transaksi operasional rutin non-kegiatan',
      keywords: 'internal operasional rutin kas non proker bukan',
    },
  ];

  for (const p of programs) {
    const subtitleParts = [p.division, p.status].filter(
      (part): part is string => typeof part === 'string' && part.trim().length > 0
    );
    options.push({
      value: `program:${p.id}`,
      label: p.title,
      group: 'program',
      subtitle: subtitleParts.join(' · ') || 'Program Kerja',
      keywords: `proker program kerja ${p.division || ''} ${p.status || ''}`,
    });
  }

  for (const a of agendas) {
    const subtitleParts = [a.date || 'Jadwal menyusul', a.category].filter(
      (part): part is string => typeof part === 'string' && part.trim().length > 0
    );
    options.push({
      value: `agenda:${a.id}`,
      label: a.title,
      group: 'agenda',
      subtitle: subtitleParts.join(' · '),
      keywords: `agenda sekretaris non proker ${a.category || ''} ${a.date || ''}`,
    });
  }

  return options;
}

export function buildPresensiAgendaOptions(
  prokerAgendas: ReadonlyArray<{
    id: string;
    title: string;
    date?: string | null;
    category?: string | null;
  }>,
  nonProkerAgendas: ReadonlyArray<{
    id: string;
    title: string;
    date?: string | null;
    category?: string | null;
  }>
): SearchableActivityOption[] {
  const options: SearchableActivityOption[] = [];

  for (const a of prokerAgendas) {
    options.push({
      value: a.id,
      label: a.title,
      group: 'program',
      subtitle: a.date || 'Jadwal menyusul',
      keywords: `proker program kerja ${a.date || ''}`,
    });
  }

  for (const a of nonProkerAgendas) {
    const subtitleParts = [a.date || 'Jadwal menyusul', a.category].filter(
      (part): part is string => typeof part === 'string' && part.trim().length > 0
    );
    options.push({
      value: a.id,
      label: a.title,
      group: 'agenda',
      subtitle: subtitleParts.join(' · '),
      keywords: `rapat agenda non proker ${a.category || ''} ${a.date || ''}`,
    });
  }

  return options;
}
