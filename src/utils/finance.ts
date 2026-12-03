export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const MONTHS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" }
];

export const PERIOD_START_MONTH = 7; // Bulan awal periode kepengurusan (7 = Juli)
export const BASE_START_YEAR = 2025; // Tahun aplikasi mulai digunakan
export const CURRENT_YEAR = new Date().getFullYear();

/**
 * Menghitung tahun mulai dari periode kepengurusan aktif saat ini.
 */
export function getActivePeriodStartYear(): number {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  return currentMonth >= PERIOD_START_MONTH ? currentYear : currentYear - 1;
}

/**
 * Menghasilkan opsi daftar tahun periode untuk dropdown filter.
 */
export function generatePeriodOptions(): number[] {
  const activeStartYear = getActivePeriodStartYear();
  const endYear = activeStartYear + 1;
  const years: number[] = [];
  for (let y = BASE_START_YEAR; y <= endYear; y++) {
    years.push(y);
  }
  return years;
}

/**
 * Menghasilkan daftar 12 bulan untuk satu periode kepengurusan (dari Juli s.d. Juni tahun berikutnya).
 */
export function getPeriodMonths(startYear: number) {
  const months = [];
  let currentMonth = PERIOD_START_MONTH;
  let currentYear = startYear;

  for (let i = 0; i < 12; i++) {
    months.push({
      month: currentMonth,
      year: currentYear,
      label: MONTHS.find(m => m.value === currentMonth)?.label || "",
      key: `period_${currentYear}_${currentMonth}`
    });

    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }
  }
  return months;
}

export interface FinanceMemberRow {
  id: string;
  name: string;
  status?: string | null;
  generation?: string | null;
  dues_start_month?: number | null;
  dues_start_year?: number | null;
}

export interface FinanceDueRow {
  member_id?: string | null;
  month?: number;
  year?: number;
  amount?: number | null;
  status?: string | null;
  payment_date?: string | null;
}

export interface FinanceTransactionRow {
  type?: string | null;
  amount?: number | null;
  transaction_date?: string | null;
}

export interface DuesMatrixCell {
  status: "Lunas" | "Belum Lunas" | "Belum Wajib";
  amount?: number;
}

export interface DuesMatrixRow {
  id: string;
  member_id: string;
  member: string;
  memberStatus: string;
  generation: string | null;
  duesStartMonth: number | null;
  duesStartYear: number | null;
  duesStartLabel: string | null;
  transactions: FinanceDueRow[];
  totalTerkumpul: number;
  tunggakan: number;
  cells: Record<string, DuesMatrixCell>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [periodKey: string]: any;
}

function getValidDuesStart(member: Pick<FinanceMemberRow, "dues_start_month" | "dues_start_year">): {
  month: number | null;
  year: number | null;
} {
  const m = Number(member.dues_start_month);
  const y = Number(member.dues_start_year);
  if (
    Number.isInteger(m) &&
    m >= 1 &&
    m <= 12 &&
    Number.isInteger(y) &&
    y >= 2020 &&
    y <= 2100
  ) {
    return { month: m, year: y };
  }
  return { month: null, year: null };
}

/**
 * Mengecek apakah bulan & tahun tertentu wajib dibayar oleh anggota tersebut.
 * Anggota baru (yang memiliki dues_start_month & dues_start_year) baru wajib kas
 * mulai dari bulan bergabung tersebut.
 */
export function isMonthRequiredForMember(
  month: number,
  year: number,
  member: Pick<FinanceMemberRow, "dues_start_month" | "dues_start_year">
): boolean {
  const { month: startMonth, year: startYear } = getValidDuesStart(member);
  if (!startMonth || !startYear) return true;
  return year > startYear || (year === startYear && month >= startMonth);
}

/**
 * Menghasilkan label ringkas mulai wajib kas (contoh: "Mulai Nov 2026").
 */
export function formatDuesStartLabel(
  month?: number | null,
  year?: number | null
): string | null {
  const { month: m, year: y } = getValidDuesStart({
    dues_start_month: month,
    dues_start_year: year,
  });
  if (!m || !y) return null;
  return `Mulai ${MONTH_NAMES[m - 1]} ${y}`;
}

/**
 * Mengurai nilai input HTML `<input type="month">` ("YYYY-MM") menjadi bulan & tahun.
 */
export function parseDuesStartMonthInput(
  value: string | null | undefined
): { month: number | null; year: number | null } {
  if (!value || typeof value !== "string") {
    return { month: null, year: null };
  }
  const match = value.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return { month: null, year: null };
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || year < 2020 || year > 2100) {
    return { month: null, year: null };
  }
  return { month, year };
}

function getWibYearMonth(now: Date = new Date()): { year: number; month: number } {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).format(now);
  const [yStr, mStr] = formatted.split("-");
  return { year: Number(yStr), month: Number(mStr) };
}

/**
 * Memformat data matriks pembayaran iuran anggota per periode.
 * - Anggota berstatus Diberhentikan/Alumni/Cuti tetap tampil bila punya riwayat bayar,
 *   namun tidak lagi dihitung sebagai penunggak iuran baru.
 * - Anggota baru dengan `dues_start_month`/`dues_start_year` tidak dihitung menunggak
 *   pada bulan sebelum bergabung ("Belum Wajib").
 */
export function formatMatrixData(
  dues: FinanceDueRow[] = [],
  members: FinanceMemberRow[] = [],
  startYear: number,
  now: Date = new Date()
): DuesMatrixRow[] {
  const periodMonths = getPeriodMonths(startYear);

  const filteredDues = dues.filter(d => {
    return periodMonths.some(pm => pm.month === d.month && pm.year === d.year);
  });

  const rows: DuesMatrixRow[] = [];
  const { month: currentRealMonth, year: currentRealYear } = getWibYearMonth(now);

  for (const member of members) {
    const memberDues = filteredDues.filter(d => d.member_id === member.id);
    const status = member.status || "Aktif";
    const isActiveMember = status === "Aktif" || status === "Pengurus Aktif";
    const hasTransactionsInPeriod = memberDues.length > 0;

    if (!isActiveMember && !hasTransactionsInPeriod) {
      continue;
    }

    const { month: duesStartMonth, year: duesStartYear } = getValidDuesStart(member);
    const duesStartLabel = formatDuesStartLabel(duesStartMonth, duesStartYear);

    const matrixRow: DuesMatrixRow = {
      id: member.id,
      member_id: member.id,
      member: member.name,
      memberStatus: status,
      generation: member.generation || null,
      duesStartMonth,
      duesStartYear,
      duesStartLabel,
      transactions: memberDues,
      totalTerkumpul: 0,
      tunggakan: 0,
      cells: {},
    };

    for (const pm of periodMonths) {
      const payment = memberDues.find(
        d => d.month === pm.month && d.year === pm.year && d.status === "Lunas"
      );

      const isPastOrCurrent =
        pm.year < currentRealYear || (pm.year === currentRealYear && pm.month <= currentRealMonth);
      const isRequired = isMonthRequiredForMember(pm.month, pm.year, {
        dues_start_month: duesStartMonth,
        dues_start_year: duesStartYear,
      });

      if (payment) {
        const cell: DuesMatrixCell = { status: "Lunas", amount: payment.amount || 0 };
        matrixRow[pm.key] = cell;
        matrixRow.cells[pm.key] = cell;
        matrixRow.totalTerkumpul += Number(payment.amount) || 0;
      } else if (!isRequired) {
        const cell: DuesMatrixCell = { status: "Belum Wajib" };
        matrixRow[pm.key] = cell;
        matrixRow.cells[pm.key] = cell;
      } else {
        const cell: DuesMatrixCell = { status: "Belum Lunas" };
        matrixRow[pm.key] = cell;
        matrixRow.cells[pm.key] = cell;
        if (isPastOrCurrent && isActiveMember) {
          matrixRow.tunggakan += 1;
        }
      }
    }

    rows.push(matrixRow);
  }

  return rows;
}

/**
 * Menghitung jumlah anggota yang memiliki tunggakan / belum lunas iuran pada periode aktif.
 */
export function calculateUnpaidMembersCount(
  members: FinanceMemberRow[] = [],
  dues: FinanceDueRow[] = [],
  startYear?: number,
  now: Date = new Date()
): number {
  const activeYear = startYear ?? getActivePeriodStartYear();
  const matrixData = formatMatrixData(dues, members, activeYear, now);
  return matrixData.filter(row => row.tunggakan > 0).length;
}

/**
 * Menghitung total transaksi dan saldo kas.
 */
export function aggregateFinancialData(
  transactions: FinanceTransactionRow[] = [],
  dues: FinanceDueRow[] = []
) {
  let totalPemasukan = 0;
  let totalPengeluaran = 0;

  const monthlyMap: Record<string, { pemasukan: number; pengeluaran: number; year: number; month: string }> = {};

  transactions.forEach((t) => {
    const amount = Number(t.amount) || 0;
    if (t.type === "Pemasukan") totalPemasukan += amount;
    else totalPengeluaran += amount;

    if (t.transaction_date) {
      const date = new Date(t.transaction_date);
      const year = date.getFullYear();
      const monthIdx = date.getMonth();
      const monthName = MONTH_NAMES[monthIdx];
      const monthKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;

      if (!monthlyMap[monthKey]) monthlyMap[monthKey] = { pemasukan: 0, pengeluaran: 0, year, month: monthName };

      if (t.type === "Pemasukan") monthlyMap[monthKey].pemasukan += amount;
      else monthlyMap[monthKey].pengeluaran += amount;
    }
  });

  dues.forEach((d) => {
    if (d.status === "Lunas" && d.payment_date) {
      const amount = Number(d.amount) || 0;
      totalPemasukan += amount;

      const date = new Date(d.payment_date);
      const year = date.getFullYear();
      const monthIdx = date.getMonth();
      const monthName = MONTH_NAMES[monthIdx];
      const monthKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;

      if (!monthlyMap[monthKey]) monthlyMap[monthKey] = { pemasukan: 0, pengeluaran: 0, year, month: monthName };

      monthlyMap[monthKey].pemasukan += amount;
    }
  });

  const saldoKas = totalPemasukan - totalPengeluaran;

  const monthlyData = Object.entries(monthlyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, val]) => val);

  return { totalPemasukan, totalPengeluaran, saldoKas, monthlyData };
}
