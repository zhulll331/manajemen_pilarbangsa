"use client";

import { useMemo, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Sparkles,
  Mic,
  Square,
  Wallet,
  CalendarCheck,
  BarChart3,
  ArrowUpRight,
  Upload,
  AlertCircle,
} from "lucide-react";
import { mergeServerWithOptimistic } from "@/lib/ui/optimistic";
import { DataModal } from "@/components/DataModal";
import { DeleteConfirm } from "@/components/DeleteConfirm";
import { DataTable } from "@/components/DataTable";
import {
  isCompletedProgramStatus,
  validateProgramCompletionDates,
} from "@/lib/programs/bulkImport";
import { ImportProgramModal } from "./ImportProgramModal";
import { tambahProgram, editProgram, hapusProgram, importProgramBatch, parseProgramKerja } from "./actions";

export interface ProgramFinanceTxItem {
  id: string;
  transaction_date: string;
  type: string;
  category: string;
  amount: number;
  description: string | null;
  responsible_person: string | null;
}

export interface ProgramAttendanceItem {
  member_id: string;
  member_name: string;
  member_division: string | null;
  member_status: string | null;
  status: string;
}

export interface ProgramSyncSummary {
  programId: string;
  agendaId: string | null;
  agendaDate: string | null;
  totalExpense: number;
  totalIncome: number;
  transactionCount: number;
  transactions: ProgramFinanceTxItem[];
  attendanceCounts: {
    hadir: number;
    izin: number;
    sakit: number;
    alpa: number;
    total: number;
  };
  attendees: ProgramAttendanceItem[];
}

export default function ProgramClient({
  programs,
  isLocked = false,
  programSummaries = {},
}: {
  programs: any[];
  isLocked?: boolean;
  programSummaries?: Record<string, ProgramSyncSummary>;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState("Semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedData, setSelectedData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [recapProgram, setRecapProgram] = useState<any>(null);
  const [recapTab, setRecapTab] = useState<"finance" | "attendance">("finance");
  const [completionPrompt, setCompletionPrompt] = useState<{
    program: any;
    targetStatus: string;
    startDate: string;
    endDate: string;
    error: string;
  } | null>(null);

  // AI & Voice State
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [ideText, setIdeText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  const [formDataState, setFormDataState] = useState({
    title: "",
    description: "",
    division: "",
    status: "Belum Dimulai",
    person_in_charge: "",
    start_date: "",
    end_date: ""
  });

  const visiblePrograms = useMemo(() => {
    return mergeServerWithOptimistic(programs, [], new Set(hiddenIds), (p) => p.id);
  }, [programs, hiddenIds]);

  const filteredData = filter === "Semua"
    ? visiblePrograms
    : visiblePrograms.filter((p) => {
        const s = (p.status || "").toLowerCase();
        if (filter === "Berjalan") return s.includes("jalan");
        if (filter === "Belum Dimulai") return s.includes("belum");
        return p.status === filter;
      });

  const openAdd = () => {
    setSelectedData(null);
    setFormDataState({
      title: "",
      description: "",
      division: "",
      status: "Belum Dimulai",
      person_in_charge: "",
      start_date: "",
      end_date: ""
    });
    setIdeText("");
    setShowAIPanel(false);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const openEdit = (data: any) => {
    setSelectedData(data);
    setFormDataState({
      title: data.title || "",
      description: data.description || "",
      division: data.division || "",
      status: data.status || "Belum Dimulai",
      person_in_charge: data.person_in_charge || "",
      start_date: data.start_date || "",
      end_date: data.end_date || ""
    });
    setIdeText("");
    setShowAIPanel(false);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const openDelete = (data: any) => {
    setSelectedData(data);
    setIsDeleteOpen(true);
  };

  const toggleRecording = () => {
    if (isRecording) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert("Browser Anda tidak mendukung fitur perekaman suara. Silakan gunakan Google Chrome.");
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'id-ID';

    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + ' ';
        }
      }
      if (finalTranscript) {
        setIdeText((prev) => prev + (prev.length > 0 && !prev.endsWith(' ') ? ' ' : '') + finalTranscript);
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.start();
    recognitionRef.current = recognition;
    setIsRecording(true);
  };

  const handleAIProcess = async () => {
    if (!ideText.trim()) return;
    setIsAnalyzing(true);
    setErrorMsg("");
    try {
      const parsed = await parseProgramKerja(ideText);
      setFormDataState(prev => ({
        ...prev,
        title: parsed.title || prev.title,
        description: parsed.description || prev.description,
        division: parsed.division || prev.division,
        person_in_charge: parsed.person_in_charge || prev.person_in_charge,
      }));
      setShowAIPanel(false);
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal memproses dengan AI");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg("");

    const dateError = validateProgramCompletionDates(
      formDataState.status,
      formDataState.start_date || null,
      formDataState.end_date || null
    );
    if (dateError) {
      setErrorMsg(dateError);
      return;
    }

    setIsLoading(true);

    const formData = new FormData();
    formData.append("title", formDataState.title);
    formData.append("description", formDataState.description);
    formData.append("division", formDataState.division);
    formData.append("status", formDataState.status);
    formData.append("person_in_charge", formDataState.person_in_charge);
    formData.append("start_date", formDataState.start_date);
    formData.append("end_date", formDataState.end_date);

    try {
      if (selectedData) {
        await editProgram(selectedData.id, formData);
      } else {
        await tambahProgram(formData);
      }
      setIsModalOpen(false);
    } catch (error: any) {
      setErrorMsg(error.message || "Terjadi kesalahan");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = () => {
    if (!selectedData) return;
    const target = selectedData;
    setActionError(null);
    setIsDeleteOpen(false);
    setSelectedData(null);
    setHiddenIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));

    void (async () => {
      try {
        await hapusProgram(target.id);
        router.refresh();
      } catch (error: any) {
        setHiddenIds((prev) => prev.filter((id) => id !== target.id));
        setActionError(
          `Gagal menghapus program "${target.title}": ${error?.message || "Terjadi kesalahan"}. Item dikembalikan ke daftar.`
        );
      }
    })();
  };

  const handleStatusChange = async (programId: string, newStatus: string, currentData: any) => {
    if (isCompletedProgramStatus(newStatus) && !currentData.start_date) {
      setCompletionPrompt({
        program: currentData,
        targetStatus: newStatus,
        startDate: "",
        endDate: currentData.end_date || "",
        error: "",
      });
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append("title", currentData.title || "");
      formData.append("description", currentData.description || "");
      formData.append("division", currentData.division || "");
      formData.append("person_in_charge", currentData.person_in_charge || "");
      formData.append("start_date", currentData.start_date || "");
      formData.append("end_date", currentData.end_date || "");
      formData.append("status", newStatus);

      await editProgram(programId, formData);
    } catch (error: any) {
      alert("Gagal mengubah status: " + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmCompletionDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completionPrompt) return;

    const dateError = validateProgramCompletionDates(
      completionPrompt.targetStatus,
      completionPrompt.startDate || null,
      completionPrompt.endDate || null
    );
    if (dateError) {
      setCompletionPrompt({ ...completionPrompt, error: dateError });
      return;
    }

    setIsLoading(true);
    try {
      const p = completionPrompt.program;
      const formData = new FormData();
      formData.append("title", p.title || "");
      formData.append("description", p.description || "");
      formData.append("division", p.division || "");
      formData.append("person_in_charge", p.person_in_charge || "");
      formData.append("start_date", completionPrompt.startDate);
      formData.append("end_date", completionPrompt.endDate);
      formData.append("status", completionPrompt.targetStatus);

      await editProgram(p.id, formData);
      setCompletionPrompt(null);
    } catch (error: any) {
      setCompletionPrompt({
        ...completionPrompt,
        error: error.message || "Gagal memperbarui status Program Kerja.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const columns = [
    { key: "title", label: "Program Kerja", mobileRole: "title" as const },
    { key: "division", label: "Divisi", mobileRole: "subtitle" as const },
    { key: "person_in_charge", label: "Penanggung Jawab" },
    { 
      key: "status", 
      label: "Status",
      mobileRole: "badge" as const,
      showInMobileDetail: true,
      mobileLabel: "Ubah Status",
      mobileRender: (row: any) => (
        <span
          className={`px-2.5 py-0.5 text-[11px] rounded-full font-medium whitespace-nowrap ${
            row.status === "Selesai"
              ? "bg-green-100 text-green-700"
              : row.status === "Berjalan" || row.status === "Sedang Berjalan"
              ? "bg-blue-100 text-blue-700"
              : row.status === "Belum Dimulai" || row.status === "Belum Mulai"
              ? "bg-gray-100 text-gray-700"
              : "bg-orange-100 text-orange-700"
          }`}
        >
          {row.status}
        </span>
      ),
      mobileDetailRender: (row: any) => (
        <select
          value={row.status}
          onChange={(e) => handleStatusChange(row.id, e.target.value, row)}
          disabled={isLoading || isLocked}
          className="px-2.5 py-1.5 text-xs rounded-lg border border-gray-200 bg-white text-gray-800 font-medium outline-none disabled:opacity-50"
        >
          {row.status === "Belum Mulai" && <option value="Belum Mulai">Belum Mulai</option>}
          <option value="Belum Dimulai">Belum Dimulai</option>
          <option value="Berjalan">Berjalan</option>
          <option value="Sedang Berjalan">Sedang Berjalan</option>
          <option value="Tertunda">Tertunda</option>
          <option value="Selesai">Selesai</option>
        </select>
      ),
      render: (row: any) => (
        <select 
          value={row.status}
          onChange={(e) => handleStatusChange(row.id, e.target.value, row)}
          onClick={(e) => e.stopPropagation()}
          disabled={isLoading || isLocked}
          className={`px-2 py-1 text-xs rounded-full flex items-center gap-1 w-max font-medium outline-none cursor-pointer appearance-none border-none pr-6 bg-no-repeat bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20width%3D%2212%22%20height%3D%2212%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2020%2020%22%20fill%3D%22currentColor%22%3E%3Cpath%20fill-rule%3D%22evenodd%22%20d%3D%22M5.293%207.293a1%201%200%20011.414%200L10%2010.586l3.293-3.293a1%201%200%20111.414%201.414l-4%204a1%201%200%2001-1.414%200l-4-4a1%201%200%20010-1.414z%22%20clip-rule%3D%22evenodd%22%2F%3E%3C%2Fsvg%3E')] bg-[position:right_4px_center] transition-all disabled:opacity-50 ${
            row.status === 'Selesai' ? 'bg-green-100 text-green-700 focus:ring-2 focus:ring-green-500' : 
            (row.status === 'Berjalan' || row.status === 'Sedang Berjalan') ? 'bg-blue-100 text-blue-700 focus:ring-2 focus:ring-blue-500' : 
            (row.status === 'Belum Dimulai' || row.status === 'Belum Mulai') ? 'bg-gray-100 text-gray-700 focus:ring-2 focus:ring-gray-500' :
            'bg-orange-100 text-orange-700 focus:ring-2 focus:ring-orange-500'
          }`}
        >
          {row.status === "Belum Mulai" && <option value="Belum Mulai">Belum Mulai</option>}
          <option value="Belum Dimulai">Belum Dimulai</option>
          <option value="Berjalan">Berjalan</option>
          <option value="Sedang Berjalan">Sedang Berjalan</option>
          <option value="Tertunda">Tertunda</option>
          <option value="Selesai">Selesai</option>
        </select>
      ) 
    },
    { 
      key: "start_date", 
      label: "Mulai",
      render: (row: any) =>
        row.start_date || (
          <span className="text-gray-400 italic text-xs">Menyesuaikan</span>
        )
    },
    { 
      key: "end_date", 
      label: "Selesai",
      render: (row: any) => row.end_date || "-"
    },
    {
      key: "sync_summary",
      label: "Keuangan & Absensi",
      showInMobileDetail: true,
      render: (row: any) => {
        const summary = programSummaries[row.id];
        const expense = summary?.totalExpense || 0;
        const txCount = summary?.transactionCount || 0;
        const hadir = summary?.attendanceCounts.hadir || 0;
        const attTotal = summary?.attendanceCounts.total || 0;

        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${
                txCount > 0
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-gray-50 text-gray-500 border-gray-200"
              }`}
              title="Total pengeluaran tercatat di Bendahara"
            >
              Rp {expense.toLocaleString("id-ID")}
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${
                attTotal > 0
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-gray-50 text-gray-500 border-gray-200"
              }`}
              title="Kehadiran tercatat di Presensi Sekretaris"
            >
              {attTotal > 0 ? `${hadir}/${attTotal} hadir` : "0 presensi"}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRecapTab("finance");
                setRecapProgram(row);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
            >
              <BarChart3 size={11} />
              Rekap
            </button>
          </div>
        );
      }
    },
  ];

  return (
    <div className="space-y-6">
      {actionError && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle size={18} className="shrink-0" />
            <span>{actionError}</span>
          </span>
          <button type="button" onClick={() => setActionError(null)} className="text-xs font-semibold hover:underline">
            Tutup
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex gap-2 flex-wrap">
          {["Semua", "Belum Dimulai", "Berjalan", "Tertunda", "Selesai"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? "bg-[var(--color-primary)] text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100 border"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        
        {!isLocked && (
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <button
              onClick={() => setIsImportOpen(true)}
              className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors w-full sm:w-auto font-medium"
            >
              <Upload size={17} />
              Import Massal
            </button>
            <button
              onClick={openAdd}
              className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors w-full sm:w-auto font-medium shadow-md shadow-blue-200"
            >
              <Plus size={20} />
              Tambah Program
            </button>
          </div>
        )}
      </div>

      <DataTable pagination pageSize={10} 
        data={filteredData}
        columns={columns}
        onEdit={isLocked ? undefined : openEdit}
        onDelete={isLocked ? undefined : openDelete}
        emptyMessage={`Belum ada data program kerja ${filter === 'Semua' ? '' : filter.toLowerCase()}.`}
      />

      <DataModal
        isOpen={isModalOpen}
        onClose={() => {
          if (isRecording && recognitionRef.current) recognitionRef.current.stop();
          setIsModalOpen(false);
        }}
        title={selectedData ? "Edit Program Kerja" : "Tambah Program Kerja"}
      >
        <div className="space-y-4">
          {!selectedData && (
            <div className="border border-blue-100 bg-blue-50/50 rounded-xl overflow-hidden transition-all">
              <button 
                onClick={() => setShowAIPanel(!showAIPanel)}
                className="w-full flex items-center justify-between p-4 hover:bg-blue-50 transition-colors"
              >
                <div className="flex items-center gap-2 text-blue-700 font-semibold">
                  <Sparkles size={18} className="text-blue-500" />
                  ✨ Brainstorming Ide (AI)
                </div>
                <span className="text-xs font-medium px-2 py-1 bg-blue-100 text-blue-600 rounded-full">
                  Opsional
                </span>
              </button>

              {showAIPanel && (
                <div className="p-4 pt-0 border-t border-blue-100">
                  <div className="space-y-3 mt-2">
                    <p className="text-xs text-gray-500">
                      Cukup ucapkan ide Anda, contoh: <strong>"Bulan depan kita adakan turnamen esport untuk anak muda desa, tolong divisi humas yang urus, targetnya 100 orang"</strong>. AI akan menerjemahkannya menjadi draf formal!
                    </p>
                    <div className="relative">
                      <textarea
                        value={ideText}
                        onChange={(e) => setIdeText(e.target.value)}
                        placeholder="Mulai utarakan ide brilian Anda..."
                        className="w-full h-32 p-3 pb-12 text-sm border border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none bg-white"
                      />
                      <div className="absolute bottom-2 left-2 right-2 flex justify-between items-center">
                        <button
                          type="button"
                          onClick={toggleRecording}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                            isRecording 
                              ? "bg-red-100 text-red-700 hover:bg-red-200 animate-pulse" 
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                        >
                          {isRecording ? <Square size={14} className="fill-current" /> : <Mic size={14} />}
                          {isRecording ? "Hentikan Rekaman" : "Dikte Suara"}
                        </button>
                        
                        <button
                          type="button"
                          onClick={handleAIProcess}
                          disabled={!ideText.trim() || isAnalyzing || isRecording}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-full text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Sparkles size={14} />
                          {isAnalyzing ? "Menganalisis..." : "Proses AI"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg">
                {errorMsg}
              </div>
            )}
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Nama Program Kerja</label>
              <input 
                value={formDataState.title}
                onChange={(e) => setFormDataState({...formDataState, title: e.target.value})}
                required
                placeholder="Contoh: Rapat Kerja Tahunan"
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Deskripsi Singkat</label>
              <textarea 
                value={formDataState.description}
                onChange={(e) => setFormDataState({...formDataState, description: e.target.value})}
                rows={3}
                placeholder="Jelaskan secara singkat mengenai program ini..."
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Divisi</label>
                <input 
                  value={formDataState.division}
                  onChange={(e) => setFormDataState({...formDataState, division: e.target.value})}
                  required
                  placeholder="Misal: PSDM"
                  className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Status</label>
                <select 
                  value={formDataState.status}
                  onChange={(e) => setFormDataState({...formDataState, status: e.target.value})}
                  required
                  className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                >
                  <option value="Belum Dimulai">Belum Dimulai</option>
                  <option value="Berjalan">Berjalan</option>
                  <option value="Sedang Berjalan">Sedang Berjalan</option>
                  <option value="Tertunda">Tertunda</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Penanggung Jawab (PIC)</label>
                <input 
                  value={formDataState.person_in_charge}
                  onChange={(e) => setFormDataState({...formDataState, person_in_charge: e.target.value})}
                  required
                  placeholder="Nama PIC"
                  className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Tanggal Mulai{" "}
                  <span className="text-xs font-normal text-gray-500">
                    {isCompletedProgramStatus(formDataState.status)
                      ? "(Wajib saat Selesai) *"
                      : "(Opsional / Menyesuaikan)"}
                  </span>
                </label>
                <input 
                  type="date"
                  value={formDataState.start_date}
                  onChange={(e) => setFormDataState({...formDataState, start_date: e.target.value})}
                  required={isCompletedProgramStatus(formDataState.status)}
                  className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Tanggal Selesai <span className="text-xs font-normal text-gray-500">(Opsional)</span>
                </label>
                <input 
                  type="date"
                  value={formDataState.end_date}
                  onChange={(e) => setFormDataState({...formDataState, end_date: e.target.value})}
                  className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white rounded-lg transition-colors disabled:opacity-50"
              >
                {isLoading ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      </DataModal>

      <DeleteConfirm
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Hapus Program Kerja"
        message="Apakah Anda yakin ingin menghapus data program kerja ini?"
        loading={isLoading}
      />

      {/* Modal Lengkapi Tanggal saat Ubah ke Selesai */}
      <DataModal
        isOpen={!!completionPrompt}
        onClose={() => {
          if (!isLoading) setCompletionPrompt(null);
        }}
        title="Lengkapi Tanggal Pelaksanaan"
      >
        {completionPrompt && (
          <form onSubmit={handleConfirmCompletionDates} className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Program kerja <strong>{completionPrompt.program.title}</strong> belum memiliki
              tanggal pelaksanaan. Isi <strong>Tanggal Mulai</strong> untuk menandainya sebagai{" "}
              <strong>Selesai</strong>.
            </div>

            {completionPrompt.error && (
              <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl font-medium">
                {completionPrompt.error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">
                  Tanggal Mulai *
                </label>
                <input
                  type="date"
                  required
                  value={completionPrompt.startDate}
                  onChange={(e) =>
                    setCompletionPrompt({
                      ...completionPrompt,
                      startDate: e.target.value,
                      error: "",
                    })
                  }
                  className="w-full p-2 border rounded-lg text-sm focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700">
                  Tanggal Selesai (Opsional)
                </label>
                <input
                  type="date"
                  value={completionPrompt.endDate}
                  onChange={(e) =>
                    setCompletionPrompt({
                      ...completionPrompt,
                      endDate: e.target.value,
                      error: "",
                    })
                  }
                  className="w-full p-2 border rounded-lg text-sm focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setCompletionPrompt(null)}
                className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 text-sm font-semibold bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white rounded-lg transition-colors disabled:opacity-50"
              >
                {isLoading ? "Menyimpan..." : "Simpan & Tandai Selesai"}
              </button>
            </div>
          </form>
        )}
      </DataModal>

      {/* Modal Rekap Terpadu Proker (Bendahara + Sekretaris) */}
      <DataModal
        isOpen={!!recapProgram}
        onClose={() => setRecapProgram(null)}
        title={`Rekap Proker: ${recapProgram?.title || ""}`}
        maxWidthClass="max-w-3xl"
      >
        {recapProgram && (() => {
          const summary: ProgramSyncSummary = programSummaries[recapProgram.id] || {
            programId: recapProgram.id,
            agendaId: null,
            agendaDate: null,
            totalExpense: 0,
            totalIncome: 0,
            transactionCount: 0,
            transactions: [],
            attendanceCounts: { hadir: 0, izin: 0, sakit: 0, alpa: 0, total: 0 },
            attendees: [],
          };

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                <div>
                  <span className="text-gray-500">Divisi:</span>{" "}
                  <strong className="text-gray-800">{recapProgram.division || "-"}</strong>
                  {" · "}
                  <span className="text-gray-500">Jadwal:</span>{" "}
                  <strong className="text-gray-800">
                    {recapProgram.start_date || "Menyesuaikan"}
                  </strong>
                </div>
                <div className="flex gap-1 bg-white p-1 rounded-lg border border-gray-200">
                  <button
                    type="button"
                    onClick={() => setRecapTab("finance")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold transition-colors ${
                      recapTab === "finance"
                        ? "bg-[var(--color-primary)] text-white"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Wallet size={13} />
                    Keuangan ({summary.transactionCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecapTab("attendance")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold transition-colors ${
                      recapTab === "attendance"
                        ? "bg-[var(--color-primary)] text-white"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <CalendarCheck size={13} />
                    Absensi ({summary.attendanceCounts.total})
                  </button>
                </div>
              </div>

              {recapTab === "finance" ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                      <p className="text-rose-700 font-medium">Total Pengeluaran</p>
                      <p className="text-base font-bold text-rose-900 mt-0.5">
                        Rp {summary.totalExpense.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                      <p className="text-emerald-700 font-medium">Total Pemasukan</p>
                      <p className="text-base font-bold text-emerald-900 mt-0.5">
                        Rp {summary.totalIncome.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-between">
                      <div>
                        <p className="text-blue-700 font-medium">Jumlah Transaksi</p>
                        <p className="text-base font-bold text-blue-900 mt-0.5">
                          {summary.transactionCount} baris
                        </p>
                      </div>
                      <Link
                        href="/dashboard/bendahara/transaksi"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        Buka Transaksi
                        <ArrowUpRight size={12} />
                      </Link>
                    </div>
                  </div>

                  {summary.transactions.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-500 bg-gray-50 rounded-xl border border-gray-200">
                      Belum ada transaksi keuangan Bendahara yang ditautkan ke Program Kerja ini.
                    </div>
                  ) : (
                    <div className="max-h-64 overflow-auto border border-gray-200 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 text-gray-600 font-semibold sticky top-0 border-b">
                          <tr>
                            <th className="p-2.5">Tanggal</th>
                            <th className="p-2.5">Kategori</th>
                            <th className="p-2.5">Keterangan</th>
                            <th className="p-2.5">PJ</th>
                            <th className="p-2.5 text-right">Nominal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {summary.transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="p-2.5 whitespace-nowrap text-gray-600">
                                {tx.transaction_date}
                              </td>
                              <td className="p-2.5 font-medium text-gray-800">{tx.category}</td>
                              <td className="p-2.5 text-gray-600">{tx.description || "-"}</td>
                              <td className="p-2.5 text-gray-600">
                                {tx.responsible_person || "-"}
                              </td>
                              <td
                                className={`p-2.5 text-right font-semibold whitespace-nowrap ${
                                  tx.type === "Pemasukan" ? "text-emerald-600" : "text-rose-600"
                                }`}
                              >
                                {tx.type === "Pemasukan" ? "+" : "-"} Rp{" "}
                                {tx.amount.toLocaleString("id-ID")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                      <p className="text-emerald-700 font-medium">Hadir</p>
                      <p className="text-lg font-bold text-emerald-900">
                        {summary.attendanceCounts.hadir}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
                      <p className="text-blue-700 font-medium">Izin</p>
                      <p className="text-lg font-bold text-blue-900">
                        {summary.attendanceCounts.izin}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                      <p className="text-amber-700 font-medium">Sakit</p>
                      <p className="text-lg font-bold text-amber-900">
                        {summary.attendanceCounts.sakit}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                      <p className="text-rose-700 font-medium">Alpa</p>
                      <p className="text-lg font-bold text-rose-900">
                        {summary.attendanceCounts.alpa}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <Link
                      href="/dashboard/sekretaris/presensi"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium"
                    >
                      Presensi Anggota
                      <ArrowUpRight size={12} />
                    </Link>
                    <Link
                      href="/dashboard/sekretaris/presensi-pengurus"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium"
                    >
                      Presensi Pengurus
                      <ArrowUpRight size={12} />
                    </Link>
                  </div>

                  {!summary.agendaId && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      Agenda tersinkron untuk Proker ini belum terhubung (pastikan migrasi{" "}
                      <code>supabase_tahap24_proker_sync.sql</code> sudah dijalankan di Supabase).
                    </div>
                  )}

                  {summary.attendees.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-500 bg-gray-50 rounded-xl border border-gray-200">
                      Belum ada data presensi Sekretaris yang diisi untuk Program Kerja ini.
                    </div>
                  ) : (
                    <div className="max-h-64 overflow-auto border border-gray-200 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 text-gray-600 font-semibold sticky top-0 border-b">
                          <tr>
                            <th className="p-2.5">Nama</th>
                            <th className="p-2.5">Divisi</th>
                            <th className="p-2.5">Status</th>
                            <th className="p-2.5 text-right">Kehadiran</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {summary.attendees.map((att) => (
                            <tr key={att.member_id}>
                              <td className="p-2.5 font-medium text-gray-900">
                                {att.member_name}
                              </td>
                              <td className="p-2.5 text-gray-600">
                                {att.member_division || "-"}
                              </td>
                              <td className="p-2.5 text-gray-500">
                                {att.member_status || "-"}
                              </td>
                              <td className="p-2.5 text-right">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                    att.status === "Hadir"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : att.status === "Izin"
                                      ? "bg-blue-100 text-blue-700"
                                      : att.status === "Sakit"
                                      ? "bg-amber-100 text-amber-700"
                                      : "bg-rose-100 text-rose-700"
                                  }`}
                                >
                                  {att.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setRecapProgram(null)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          );
        })()}
      </DataModal>

      {/* Import Massal Proker Modal (Anti-Duplikat) */}
      <ImportProgramModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        existingPrograms={programs.map((p) => ({ id: p.id, title: p.title }))}
        onImport={importProgramBatch}
      />
    </div>
  );
}
