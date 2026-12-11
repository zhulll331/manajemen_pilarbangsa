export type ProgramStatus =
  | 'Belum Dimulai'
  | 'Berjalan'
  | 'Sedang Berjalan'
  | 'Tertunda'
  | 'Selesai';

export type DuplicateProgramMode = 'skip' | 'update';

export interface ExistingProgramRef {
  id: string;
  title: string;
}

export interface NormalizedProgramRow {
  rowIndex: number;
  title: string;
  description: string | null;
  division: string | null;
  person_in_charge: string | null;
  status: ProgramStatus;
  start_date: string | null;
  end_date: string | null;
}

export type PlannedProgramRowAction =
  | 'insert'
  | 'duplicate_existing_skip'
  | 'duplicate_existing_update'
  | 'duplicate_in_file'
  | 'invalid';

export interface PlannedProgramImportRow extends NormalizedProgramRow {
  action: PlannedProgramRowAction;
  existingProgramId?: string;
  existingProgramTitle?: string;
  reason?: string;
}

export interface ProgramBatchImportPlan {
  rows: PlannedProgramImportRow[];
  toInsert: PlannedProgramImportRow[];
  toUpdate: PlannedProgramImportRow[];
  skippedExisting: PlannedProgramImportRow[];
  skippedInFile: PlannedProgramImportRow[];
  invalidRows: PlannedProgramImportRow[];
}

const TENTATIVE_DATE_PLACEHOLDERS = new Set([
  '',
  '-',
  '—',
  '–',
  'tentatif',
  'menyesuaikan',
  'menyusul',
  'belum ditentukan',
  'belum pasti',
  'belum ada',
  'tbd',
  'n/a',
  'na',
  'kosong',
]);

export function normalizeProgramTitleKey(title: string): string {
  return (title || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function normalizeProgramStatus(raw: unknown): ProgramStatus {
  const s = String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

  if (!s) return 'Belum Dimulai';
  if (s.includes('selesai') || s === 'done' || s === 'completed') {
    return 'Selesai';
  }
  if (s.includes('tunda') || s.includes('pending') || s.includes('hold')) {
    return 'Tertunda';
  }
  if (s === 'sedang berjalan') {
    return 'Sedang Berjalan';
  }
  if (s.includes('jalan') || s === 'ongoing' || s === 'progress') {
    return 'Berjalan';
  }
  return 'Belum Dimulai';
}

export function isCompletedProgramStatus(status: unknown): boolean {
  return normalizeProgramStatus(status) === 'Selesai';
}

function formatValidatedUtcDate(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() + 1 !== month ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseFlexibleProgramDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return raw.toISOString().slice(0, 10);
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 25000) return null;
    const utcDays = Math.floor(raw) - 25569;
    const dt = new Date(utcDays * 86400 * 1000);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString().slice(0, 10);
  }

  const trimmed = String(raw).trim();
  if (TENTATIVE_DATE_PLACEHOLDERS.has(trimmed.toLowerCase())) {
    return null;
  }

  const numericSerial = Number(trimmed);
  if (/^\d+(\.\d+)?$/.test(trimmed) && Number.isFinite(numericSerial) && numericSerial > 25000) {
    const utcDays = Math.floor(numericSerial) - 25569;
    const dt = new Date(utcDays * 86400 * 1000);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString().slice(0, 10);
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return formatValidatedUtcDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3])
    );
  }

  const slashYmdMatch = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (slashYmdMatch) {
    return formatValidatedUtcDate(
      Number(slashYmdMatch[1]),
      Number(slashYmdMatch[2]),
      Number(slashYmdMatch[3])
    );
  }

  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    return formatValidatedUtcDate(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]),
      Number(dmyMatch[1])
    );
  }

  return null;
}

export function validateProgramCompletionDates(
  status: unknown,
  startDate: string | null,
  endDate: string | null
): string | null {
  if (isCompletedProgramStatus(status) && !startDate) {
    return 'Tanggal Mulai wajib diisi sebelum mengubah status Program Kerja menjadi Selesai.';
  }

  if (startDate && endDate && endDate < startDate) {
    return 'Tanggal Selesai tidak boleh lebih awal dari Tanggal Mulai.';
  }

  return null;
}

export function stripProgramMetadataFromDescription(
  description?: string | null
): string | null {
  if (!description) return null;
  const cleaned = description
    .replace(/(\r?\n)*---+(\r?\n)*\[COVER_URL\]:[\s\S]*$/, '')
    .replace(/(\r?\n)*---+(\r?\n)*\[SK_URL\]:[\s\S]*$/, '')
    .trim();
  return cleaned || null;
}

export function isProgramAgendaColumnMissingError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204' || error.code === 'PGRST200') {
    return true;
  }
  const msg = (error.message || '').toLowerCase();
  return msg.includes('program_id') || (msg.includes('agendas') && msg.includes('schema cache'));
}

export function partitionAgendasByProgram<
  T extends { program_id?: string | null; category?: string | null }
>(
  agendas: ReadonlyArray<T>
): { prokerAgendas: T[]; nonProkerAgendas: T[] } {
  const prokerAgendas: T[] = [];
  const nonProkerAgendas: T[] = [];

  for (const agenda of agendas) {
    if (agenda.program_id || agenda.category === 'Proker') {
      prokerAgendas.push(agenda);
    } else {
      nonProkerAgendas.push(agenda);
    }
  }

  return { prokerAgendas, nonProkerAgendas };
}

function readField(
  row: Record<string, unknown>,
  candidates: ReadonlyArray<string>
): unknown {
  for (const key of candidates) {
    if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
      return row[key];
    }
  }

  const lowerLookup = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    lowerLookup.set(k.trim().toLowerCase().replace(/[\s_]+/g, ''), v);
  }

  for (const key of candidates) {
    const normalizedKey = key.trim().toLowerCase().replace(/[\s_]+/g, '');
    const match = lowerLookup.get(normalizedKey);
    if (match !== undefined && match !== null && String(match).trim() !== '') {
      return match;
    }
  }

  return undefined;
}

function readOptionalText(
  row: Record<string, unknown>,
  candidates: ReadonlyArray<string>
): string | null {
  const value = readField(row, candidates);
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

export function planProgramBatchImport(
  rawRows: ReadonlyArray<Record<string, unknown>>,
  existingPrograms: ReadonlyArray<ExistingProgramRef>,
  duplicateMode: DuplicateProgramMode = 'skip'
): ProgramBatchImportPlan {
  const existingByKey = new Map<string, ExistingProgramRef>();
  for (const existing of existingPrograms) {
    const key = normalizeProgramTitleKey(existing.title);
    if (key && !existingByKey.has(key)) {
      existingByKey.set(key, existing);
    }
  }

  const seenInFile = new Map<string, number>();
  const rows: PlannedProgramImportRow[] = [];
  const toInsert: PlannedProgramImportRow[] = [];
  const toUpdate: PlannedProgramImportRow[] = [];
  const skippedExisting: PlannedProgramImportRow[] = [];
  const skippedInFile: PlannedProgramImportRow[] = [];
  const invalidRows: PlannedProgramImportRow[] = [];

  rawRows.forEach((rawRow, idx) => {
    const rowIndex = idx + 1;
    const title = readOptionalText(rawRow, ['Judul', 'Program Kerja', 'Nama Program', 'title']) || '';
    const description = readOptionalText(rawRow, ['Deskripsi', 'Keterangan', 'description']);
    const division = readOptionalText(rawRow, ['Divisi', 'division']);
    const person_in_charge = readOptionalText(rawRow, [
      'PenanggungJawab',
      'Penanggung Jawab',
      'PIC',
      'person_in_charge',
    ]);
    const status = normalizeProgramStatus(readField(rawRow, ['Status', 'status']));
    const start_date = parseFlexibleProgramDate(
      readField(rawRow, ['TanggalMulai', 'Tanggal Mulai', 'Mulai', 'start_date'])
    );
    const end_date = parseFlexibleProgramDate(
      readField(rawRow, ['TanggalSelesai', 'Tanggal Selesai', 'Selesai', 'end_date'])
    );

    const baseRow: NormalizedProgramRow = {
      rowIndex,
      title,
      description,
      division,
      person_in_charge,
      status,
      start_date,
      end_date,
    };

    const key = normalizeProgramTitleKey(title);
    if (!key) {
      const invalidRow: PlannedProgramImportRow = {
        ...baseRow,
        action: 'invalid',
        reason: 'Judul program kerja wajib diisi.',
      };
      rows.push(invalidRow);
      invalidRows.push(invalidRow);
      return;
    }

    const firstRowInFile = seenInFile.get(key);
    if (firstRowInFile !== undefined) {
      const dupInFileRow: PlannedProgramImportRow = {
        ...baseRow,
        action: 'duplicate_in_file',
        reason: `Duplikat dengan baris #${firstRowInFile} di dalam file.`,
      };
      rows.push(dupInFileRow);
      skippedInFile.push(dupInFileRow);
      return;
    }
    seenInFile.set(key, rowIndex);

    const dateError = validateProgramCompletionDates(status, start_date, end_date);
    if (dateError) {
      const invalidDateRow: PlannedProgramImportRow = {
        ...baseRow,
        action: 'invalid',
        reason: dateError,
      };
      rows.push(invalidDateRow);
      invalidRows.push(invalidDateRow);
      return;
    }

    const existing = existingByKey.get(key);
    if (existing) {
      if (duplicateMode === 'update') {
        const updateRow: PlannedProgramImportRow = {
          ...baseRow,
          action: 'duplicate_existing_update',
          existingProgramId: existing.id,
          existingProgramTitle: existing.title,
          reason: 'Sudah terdaftar — akan diperbarui.',
        };
        rows.push(updateRow);
        toUpdate.push(updateRow);
      } else {
        const skipRow: PlannedProgramImportRow = {
          ...baseRow,
          action: 'duplicate_existing_skip',
          existingProgramId: existing.id,
          existingProgramTitle: existing.title,
          reason: 'Sudah terdaftar — dilewati agar tidak duplikat.',
        };
        rows.push(skipRow);
        skippedExisting.push(skipRow);
      }
      return;
    }

    const insertRow: PlannedProgramImportRow = {
      ...baseRow,
      action: 'insert',
    };
    rows.push(insertRow);
    toInsert.push(insertRow);
  });

  return {
    rows,
    toInsert,
    toUpdate,
    skippedExisting,
    skippedInFile,
    invalidRows,
  };
}
