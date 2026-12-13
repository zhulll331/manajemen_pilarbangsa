"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, ClipboardList, Calendar, Users, MessageSquare, CheckCircle, ArrowRight, Link as LinkIcon, Sparkles, Mic, Square, ChevronLeft, ChevronRight, Loader2, AlertCircle } from "lucide-react";
import { DataModal } from "@/components/DataModal";
import { DeleteConfirm } from "@/components/DeleteConfirm";
import { mergeServerWithOptimistic } from "@/lib/ui/optimistic";
import { tambahNotulensi, editNotulensi, hapusNotulensi, parseNotulensiRapat, isGeminiConfigured, tambahNotulensiDanOtomasi } from "./actions";
import { getViewerUrl } from "@/utils/driveClientUpload";

interface Minute {
  id: string;
  title: string;
  meeting_date: string;
  participants: string;
  discussion: string;
  decisions: string;
  follow_up: string;
  file_url: string | null;
}

export default function NotulensiClient({ minutes }: { minutes: Minute[] }) {
  const router = useRouter();
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showDetail, setShowDetail] = useState<Minute | null>(null);
  const [editData, setEditData] = useState<Minute | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Minute | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // AI & Form State
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [notulenText, setNotulenText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [meetingType, setMeetingType] = useState("auto"); // "auto" | "pengurus" | "umum"
  const recognitionRef = useRef<any>(null);

  // Auto-generation state
  const [pendingAgenda, setPendingAgenda] = useState<any>(null);
  const [pendingPresensi, setPendingPresensi] = useState<any[] | null>(null);
  const [missingInfo, setMissingInfo] = useState<string[]>([]);
  const [showWarningModal, setShowWarningModal] = useState(false);

  const [formDataState, setFormDataState] = useState({
    title: "",
    meeting_date: "",
    participants: "",
    discussion: "",
    decisions: "",
    follow_up: "",
    file_url: ""
  });

  useEffect(() => {
    // Check if AI API is available
    if (typeof isGeminiConfigured === 'function') {
      isGeminiConfigured().then(setHasGeminiKey).catch(() => setHasGeminiKey(false));
    } else {
      // Fallback if not exported correctly initially
      setHasGeminiKey(true);
    }
  }, []);

  const openAdd = () => {
    setEditData(null);
    setFormDataState({ title: "", meeting_date: "", participants: "", discussion: "", decisions: "", follow_up: "", file_url: "" });
    setNotulenText("");
    setShowAIPanel(false);
    setErrorMsg("");
    setPendingAgenda(null);
    setPendingPresensi(null);
    setMissingInfo([]);
    setShowWarningModal(false);
    setShowModal(true);
  };

  const openEdit = (data: Minute) => {
    setEditData(data);
    setFormDataState({
      title: data.title || "",
      meeting_date: data.meeting_date || "",
      participants: data.participants || "",
      discussion: data.discussion || "",
      decisions: data.decisions || "",
      follow_up: data.follow_up || "",
      file_url: data.file_url || ""
    });
    setNotulenText("");
    setShowAIPanel(false);
    setErrorMsg("");
    setShowModal(true);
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
        setNotulenText((prev) => prev + (prev.length > 0 && !prev.endsWith(' ') ? ' ' : '') + finalTranscript);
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
    if (!notulenText.trim()) return;
    setIsAnalyzing(true);
    setErrorMsg("");
    try {
      const parsed = await parseNotulensiRapat(notulenText, meetingType);
      const { notulensi, agenda, presensi, missing_info } = parsed;

      setFormDataState(prev => ({
        ...prev,
        title: notulensi.title || prev.title,
        meeting_date: notulensi.meeting_date || prev.meeting_date,
        participants: notulensi.participants || prev.participants,
        discussion: notulensi.discussion || prev.discussion,
        decisions: notulensi.decisions || prev.decisions,
        follow_up: notulensi.follow_up || prev.follow_up
      }));

      if (agenda) setPendingAgenda(agenda);
      if (presensi) setPendingPresensi(presensi);
      if (missing_info) setMissingInfo(missing_info);

      setShowAIPanel(false);
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal memproses dengan AI");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const confirmSubmit = async () => {
    if (loading) return;
    setLoading(true);
    setErrorMsg("");
    setShowWarningModal(false);

    try {
      if (editData) {
        // Edit flow
        const formData = new FormData();
        formData.append("id", editData.id);
        formData.append("title", formDataState.title);
        formData.append("meeting_date", formDataState.meeting_date);
        formData.append("participants", formDataState.participants);
        formData.append("discussion", formDataState.discussion);
        formData.append("decisions", formDataState.decisions);
        formData.append("follow_up", formDataState.follow_up);
        formData.append("file_url", formDataState.file_url);
        await editNotulensi(formData);
      } else {
        // Create flow with auto Agenda & Presensi
        await tambahNotulensiDanOtomasi(
          formDataState,
          pendingAgenda,
          pendingPresensi
        );
      }
      setShowModal(false);
      setEditData(null);
    } catch (err: any) {
      setErrorMsg(err.message || "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Validate missing info before saving new entry
    if (!editData && (missingInfo.includes("participants_missing") || !formDataState.participants.trim())) {
      setShowWarningModal(true);
      return;
    }
    
    // Continue normal submit
    confirmSubmit();
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setActionError(null);
    setShowDelete(false);
    setDeleteTarget(null);
    setHiddenIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));

    void (async () => {
      try {
        await hapusNotulensi(target.id);
        router.refresh();
      } catch (err: any) {
        setHiddenIds((prev) => prev.filter((id) => id !== target.id));
        setActionError(
          `Gagal menghapus notulensi "${target.title}": ${err?.message || "Terjadi kesalahan"}. Item dikembalikan ke daftar.`
        );
      }
    })();
  };

  const visibleMinutes = useMemo(
    () => mergeServerWithOptimistic(minutes, [], new Set(hiddenIds), (m) => m.id),
    [minutes, hiddenIds]
  );

  const totalPages = Math.ceil(visibleMinutes.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const currentMinutes = visibleMinutes.slice(startIndex, startIndex + pageSize);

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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-100 text-[var(--color-primary)] shrink-0 mt-1 sm:mt-0">
            <ClipboardList size={24} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-800">Notulensi Rapat</h1>
            <p className="text-sm text-gray-500 line-clamp-2 sm:line-clamp-none">Kelola catatan hasil rapat organisasi</p>
          </div>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[var(--color-primary)] text-white rounded-xl font-medium hover:bg-[var(--color-secondary)] transition-colors shadow-sm w-full sm:w-auto"
        >
          <Plus size={18} />
          Tambah Notulensi
        </button>
      </div>

      {/* Card Grid */}
      {visibleMinutes.length === 0 ? (
        <div className="bg-white rounded-2xl p-16 shadow-sm border border-gray-100 text-center">
          <ClipboardList size={48} className="mx-auto text-gray-300 mb-4" />
          <p className="text-gray-400 text-sm">Belum ada notulensi.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentMinutes.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-[var(--color-secondary)] hover:shadow-md transition-all cursor-pointer group"
              onClick={() => setShowDetail(m)}
            >
              <div className="flex items-start justify-between mb-3">
                <h3 className="text-base font-bold text-gray-800 group-hover:text-[var(--color-primary)] transition-colors line-clamp-2">
                  {m.title}
                </h3>
                <div className="flex gap-1 shrink-0 ml-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); openEdit(m); }}
                    className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 transition-colors"
                    title="Edit"
                  >
                    <ClipboardList size={14} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeleteTarget(m); setShowDelete(true); }}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                    title="Hapus"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="space-y-2 text-xs text-gray-500">
                <div className="flex items-center gap-2">
                  <Calendar size={14} className="text-gray-400" />
                  <span>{m.meeting_date || "Tanggal belum diisi"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users size={14} className="text-gray-400" />
                  <span className="line-clamp-1">{m.participants || "-"}</span>
                </div>
              </div>

              {m.discussion && (
                <p className="text-xs text-gray-400 mt-3 line-clamp-2">{m.discussion}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50/50 rounded-b-xl mt-4">
          <span className="text-sm text-gray-500">
            Menampilkan <span className="font-medium">{startIndex + 1}</span> hingga{" "}
            <span className="font-medium">{Math.min(startIndex + pageSize, visibleMinutes.length)}</span> dari{" "}
            <span className="font-medium">{visibleMinutes.length}</span> data
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-medium text-gray-700 px-2">
              Halaman {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <DataModal
        isOpen={!!showDetail}
        onClose={() => setShowDetail(null)}
        title={showDetail?.title || ""}
      >
        {showDetail && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Calendar size={16} />
              <span>{showDetail.meeting_date || "-"}</span>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1"><Users size={14} /> Peserta</p>
              <p className="text-sm text-gray-700">{showDetail.participants || "-"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1"><MessageSquare size={14} /> Pembahasan</p>
              <p className="text-sm text-gray-700 whitespace-pre-line">{showDetail.discussion || "-"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1"><CheckCircle size={14} /> Keputusan</p>
              <p className="text-sm text-gray-700 whitespace-pre-line">{showDetail.decisions || "-"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1"><ArrowRight size={14} /> Tindak Lanjut</p>
              <p className="text-sm text-gray-700 whitespace-pre-line">{showDetail.follow_up || "-"}</p>
            </div>
            {showDetail.file_url && (
              <a href={getViewerUrl(showDetail.file_url)} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-[var(--color-primary)] hover:underline">
                <LinkIcon size={14} /> Lihat Dokumen
              </a>
            )}
          </div>
        )}
      </DataModal>

      {/* Form Modal */}
      <DataModal
        isOpen={showModal}
        onClose={() => {
          if (isRecording && recognitionRef.current) recognitionRef.current.stop();
          setShowModal(false);
        }}
        title={editData ? "Edit Notulensi" : "Tambah Notulensi Baru"}
      >
        <div className="space-y-4">
          {!editData && (
            <div className="border border-blue-100 bg-blue-50/50 rounded-xl overflow-hidden transition-all">
              <button 
                onClick={() => setShowAIPanel(!showAIPanel)}
                className="w-full flex items-center justify-between p-4 hover:bg-blue-50 transition-colors"
              >
                <div className="flex items-center gap-2 text-blue-700 font-semibold">
                  <Sparkles size={18} className="text-blue-500" />
                  ✨ Rekam / Tempel Dikte Rapat (AI)
                </div>
                <span className="text-xs font-medium px-2 py-1 bg-blue-100 text-blue-600 rounded-full">
                  Opsional
                </span>
              </button>

              {showAIPanel && (
                <div className="p-4 pt-0 border-t border-blue-100">
                  {!hasGeminiKey ? (
                    <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg mt-2">
                      <h4 className="font-bold text-yellow-800 mb-1">Kunci API OpenRouter Belum Dikonfigurasi</h4>
                      <p className="text-sm text-yellow-700 mb-3">
                        Untuk menggunakan fitur AI (Nemotron 3 Ultra), Anda harus menambahkan <b>OPENROUTER_API_KEY</b> di file .env.local dan Vercel Environment Variables.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 mt-2">
                      <p className="text-xs text-gray-500 mb-2">
                        Anda bisa mendiktekan jalannya rapat di sini. AI akan merangkumnya ke dalam form Notulensi, dan sekaligus membuatkan <b>Agenda</b> & merekap <b>Presensi</b> secara otomatis!
                      </p>
                      <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg mb-3">
                        <p className="text-xs font-bold text-blue-800 mb-1">💡 Tips Format agar AI akurat:</p>
                        <pre className="text-[10px] text-blue-700 font-mono whitespace-pre-wrap">
{`Agenda: Rapat Rutin Pengurus
Tanggal: 20 Agustus 2026
Kehadiran: Budi, Siti (Izin), ... (Nama tanpa keterangan dianggap Hadir)
Pembahasan: ...`}
                        </pre>
                      </div>
                      <div className="mb-3">
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Jenis Rapat (Filter Presensi Alpa)</label>
                        <select
                          value={meetingType}
                          onChange={(e) => setMeetingType(e.target.value)}
                          className="w-full p-2.5 border border-blue-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700"
                        >
                          <option value="auto">Biar AI yang tentukan otomatis</option>
                          <option value="pengurus">Rapat Pengurus Inti / UKM</option>
                          <option value="umum">Rapat UMUM / Kegiatan Lainnya</option>
                        </select>
                      </div>
                      <div className="relative">
                        <textarea
                          value={notulenText}
                          onChange={(e) => setNotulenText(e.target.value)}
                          placeholder="Mulai mendikte dengan suara, atau tempelkan draf rapat di sini..."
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
                            disabled={!notulenText.trim() || isAnalyzing || isRecording}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-full text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Sparkles size={14} />
                            {isAnalyzing ? "Menganalisis..." : "Proses AI"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {pendingAgenda && (
               <div className="p-3 bg-green-50 border border-green-200 text-green-700 text-xs rounded-lg flex items-center gap-2">
                 <CheckCircle size={14} />
                 <span>AI akan menjadwalkan <b>Agenda</b> & merekap <b>Presensi</b> ini otomatis saat disimpan.</span>
               </div>
            )}
            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg">
                {errorMsg}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Judul Rapat</label>
              <input 
                value={formDataState.title}
                onChange={(e) => setFormDataState({...formDataState, title: e.target.value})}
                required
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent outline-none transition" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Rapat</label>
              <input 
                type="date" 
                value={formDataState.meeting_date}
                onChange={(e) => setFormDataState({...formDataState, meeting_date: e.target.value})}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent outline-none transition" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Peserta</label>
              <input 
                value={formDataState.participants}
                onChange={(e) => setFormDataState({...formDataState, participants: e.target.value})}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent outline-none transition"
                placeholder="Ketua, Sekretaris, Bendahara, ..." 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Pembahasan</label>
              <textarea 
                value={formDataState.discussion}
                onChange={(e) => setFormDataState({...formDataState, discussion: e.target.value})}
                rows={3}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent outline-none transition resize-none" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Keputusan</label>
              <textarea 
                value={formDataState.decisions}
                onChange={(e) => setFormDataState({...formDataState, decisions: e.target.value})}
                rows={2}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent outline-none transition resize-none" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tindak Lanjut</label>
              <textarea 
                value={formDataState.follow_up}
                onChange={(e) => setFormDataState({...formDataState, follow_up: e.target.value})}
                rows={2}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent outline-none transition resize-none" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Link File (opsional)</label>
              <input 
                value={formDataState.file_url}
                onChange={(e) => setFormDataState({...formDataState, file_url: e.target.value})}
                placeholder="https://drive.google.com/..."
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent outline-none transition" 
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => { setShowModal(false); setEditData(null); }}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-gray-50 transition-colors">
                Batal
              </button>
              <button type="submit" disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-primary)] text-white font-medium hover:bg-[var(--color-secondary)] transition-colors disabled:opacity-70 disabled:cursor-not-allowed">
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : editData ? "Simpan Perubahan" : "Tambah Notulensi"}
              </button>
            </div>
          </form>
        </div>
      </DataModal>

      <DeleteConfirm
        isOpen={showDelete}
        onClose={() => { setShowDelete(false); setDeleteTarget(null); }}
        onConfirm={handleDelete}
        loading={loading}
        message={`Hapus notulensi "${deleteTarget?.title}"?`}
      />

      {/* Warning Modal */}
      <DataModal
        isOpen={showWarningModal}
        onClose={() => setShowWarningModal(false)}
        title="⚠️ Peringatan Data Kosong"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Sebelum simpan, sepertinya Anda lupa mencatat siapa saja yang hadir dalam rapat ini. Apakah Anda yakin ingin menyimpan tanpa data presensi?
          </p>
          <div className="flex gap-3 pt-4">
            <button
              onClick={() => setShowWarningModal(false)}
              className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-colors"
            >
              Batal (Lengkapi Teks)
            </button>
            <button
              onClick={confirmSubmit}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              Tetap Simpan
            </button>
          </div>
        </div>
      </DataModal>
    </div>
  );
}
