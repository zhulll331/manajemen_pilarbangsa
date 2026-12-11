import { getSelectedPeriodForDashboard } from "@/lib/periods/server";
import { isProgramAgendaColumnMissingError } from "@/lib/programs/bulkImport";
import { createClient } from "@/utils/supabase/server";
import PresensiPengurusClient from "./PresensiPengurusClient";

export default async function PresensiPengurusPage() {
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
    .eq("status", "Pengurus Aktif")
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
        <h1 className="text-2xl font-bold text-gray-800">Presensi Pengurus</h1>
        <p className="text-gray-600 mt-1">
          Sistem presensi khusus pengurus UKM Pilar Bangsa (Periode {selectedPeriod.code}).
        </p>
      </div>

      <PresensiPengurusClient
        allAttendance={attendance || []}
        agendas={agendas || []}
        members={members || []}
        isLocked={isLocked}
      />
    </div>
  );
}
