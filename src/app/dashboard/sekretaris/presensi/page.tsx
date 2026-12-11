import { getSelectedPeriodForDashboard } from "@/lib/periods/server";
import { isProgramAgendaColumnMissingError } from "@/lib/programs/bulkImport";
import { createClient } from "@/utils/supabase/server";
import PresensiClient from "./PresensiClient";

export default async function PresensiPage() {
  const supabase = await createClient();
  const { selectedPeriod, isLocked, schemaReady } = await getSelectedPeriodForDashboard();

  let qAttendance = supabase.from("attendance").select("agenda_id, member_id, status");
  let qAgendas = supabase
    .from("agendas")
    .select("id, title, date, category, program_id")
    .order("date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  let qMembers = supabase
    .from("members")
    .select("*")
    .eq("status", "Aktif")
    .order("name");

  if (schemaReady) {
    qAttendance = qAttendance.eq("period_id", selectedPeriod.id);
    qAgendas = qAgendas.eq("period_id", selectedPeriod.id);
    qMembers = qMembers.eq("period_id", selectedPeriod.id);
  }

  const [{ data: attendance }, agendasRes, { data: members }] = await Promise.all([
    qAttendance,
    qAgendas,
    qMembers,
  ]);

  let agendas = agendasRes.data;
  if (agendasRes.error && isProgramAgendaColumnMissingError(agendasRes.error)) {
    let qAgendasFallback = supabase
      .from("agendas")
      .select("id, title, date, category")
      .order("date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (schemaReady) {
      qAgendasFallback = qAgendasFallback.eq("period_id", selectedPeriod.id);
    }
    const fallbackRes = await qAgendasFallback;
    agendas = (fallbackRes.data || []).map((a) => ({
      ...a,
      program_id: null,
    }));
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Presensi Anggota</h1>
        <p className="text-gray-600 mt-1">
          Sistem presensi untuk menandai kehadiran per kegiatan (Periode {selectedPeriod.code}).
        </p>
      </div>

      <PresensiClient
        allAttendance={attendance || []}
        agendas={agendas || []}
        members={members || []}
        isLocked={isLocked}
      />
    </div>
  );
}
