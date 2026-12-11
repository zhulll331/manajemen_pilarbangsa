import { getSelectedPeriodForDashboard } from "@/lib/periods/server";
import { isProgramAgendaColumnMissingError } from "@/lib/programs/bulkImport";
import { createClient } from "@/utils/supabase/server";
import ProgramClient, { type ProgramSyncSummary } from "./ProgramClient";

export const dynamic = "force-dynamic";

export default async function ProgramPage() {
  const supabase = await createClient();
  const { selectedPeriod, isLocked, schemaReady } = await getSelectedPeriodForDashboard();
  const pid = schemaReady ? selectedPeriod.id : null;

  let qPrograms = supabase
    .from("programs")
    .select("*")
    .order("created_at", { ascending: false });

  let qTx = supabase
    .from("finance_transactions")
    .select("id, program_id, transaction_date, type, category, amount, description, responsible_person")
    .not("program_id", "is", null)
    .order("transaction_date", { ascending: false });

  let qAgendas = supabase
    .from("agendas")
    .select("id, program_id, date")
    .not("program_id", "is", null);

  let qAttendance = supabase
    .from("attendance")
    .select("agenda_id, member_id, status");

  let qMembers = supabase
    .from("members")
    .select("id, name, division, status")
    .order("name");

  if (pid) {
    qPrograms = qPrograms.eq("period_id", pid);
    qTx = qTx.eq("period_id", pid);
    qAgendas = qAgendas.eq("period_id", pid);
    qAttendance = qAttendance.eq("period_id", pid);
    qMembers = qMembers.eq("period_id", pid);
  }

  const [
    { data: programs },
    { data: transactions },
    agendasRes,
    { data: attendanceRows },
    { data: members },
  ] = await Promise.all([qPrograms, qTx, qAgendas, qAttendance, qMembers]);

  const linkedAgendas =
    agendasRes.error && isProgramAgendaColumnMissingError(agendasRes.error)
      ? []
      : agendasRes.data || [];

  const memberMap = new Map<
    string,
    { name: string; division: string | null; status: string | null }
  >();
  for (const m of members || []) {
    memberMap.set(m.id, {
      name: m.name,
      division: m.division ?? null,
      status: m.status ?? null,
    });
  }

  const agendaByProgramId = new Map<string, { id: string; date: string | null }>();
  const programIdByAgendaId = new Map<string, string>();
  for (const ag of linkedAgendas) {
    if (ag.program_id) {
      agendaByProgramId.set(ag.program_id, { id: ag.id, date: ag.date ?? null });
      programIdByAgendaId.set(ag.id, ag.program_id);
    }
  }

  const summaries: Record<string, ProgramSyncSummary> = {};
  const ensureSummary = (programId: string): ProgramSyncSummary => {
    if (!summaries[programId]) {
      const linked = agendaByProgramId.get(programId);
      summaries[programId] = {
        programId,
        agendaId: linked?.id ?? null,
        agendaDate: linked?.date ?? null,
        totalExpense: 0,
        totalIncome: 0,
        transactionCount: 0,
        transactions: [],
        attendanceCounts: {
          hadir: 0,
          izin: 0,
          sakit: 0,
          alpa: 0,
          total: 0,
        },
        attendees: [],
      };
    }
    return summaries[programId];
  };

  for (const p of programs || []) {
    ensureSummary(p.id);
  }

  for (const tx of transactions || []) {
    if (!tx.program_id) continue;
    const summary = ensureSummary(tx.program_id);
    const amount = Number(tx.amount || 0);
    if (tx.type === "Pemasukan") {
      summary.totalIncome += amount;
    } else {
      summary.totalExpense += amount;
    }
    summary.transactionCount += 1;
    summary.transactions.push({
      id: tx.id,
      transaction_date: tx.transaction_date,
      type: tx.type,
      category: tx.category,
      amount,
      description: tx.description ?? null,
      responsible_person: tx.responsible_person ?? null,
    });
  }

  for (const att of attendanceRows || []) {
    const programId = programIdByAgendaId.get(att.agenda_id);
    if (!programId) continue;
    const summary = ensureSummary(programId);
    const member = memberMap.get(att.member_id);
    const statusLower = (att.status || "").toLowerCase();

    if (statusLower === "hadir") summary.attendanceCounts.hadir += 1;
    else if (statusLower === "izin") summary.attendanceCounts.izin += 1;
    else if (statusLower === "sakit") summary.attendanceCounts.sakit += 1;
    else if (statusLower === "alpa") summary.attendanceCounts.alpa += 1;

    summary.attendanceCounts.total += 1;
    summary.attendees.push({
      member_id: att.member_id,
      member_name: member?.name || "Anggota",
      member_division: member?.division ?? null,
      member_status: member?.status ?? null,
      status: att.status,
    });
  }

  for (const summary of Object.values(summaries)) {
    summary.attendees.sort((a, b) => a.member_name.localeCompare(b.member_name, "id"));
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Program Kerja</h1>
        <p className="text-gray-600 mt-1">
          Kelola dan pantau seluruh program kerja organisasi (Periode {selectedPeriod.code}).
        </p>
      </div>

      <ProgramClient
        programs={programs || []}
        isLocked={isLocked}
        programSummaries={summaries}
      />
    </div>
  );
}
