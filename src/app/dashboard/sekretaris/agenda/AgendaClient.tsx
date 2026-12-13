"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Calendar, Clock, MapPin, AlertCircle } from "lucide-react";
import { DataModal } from "@/components/DataModal";
import { DeleteConfirm } from "@/components/DeleteConfirm";
import { DataTable } from "@/components/DataTable";
import { mergeServerWithOptimistic } from "@/lib/ui/optimistic";
import { tambahAgenda, editAgenda, hapusAgenda } from "./actions";

export default function AgendaClient({ agendas }: { agendas: any[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState("Semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedData, setSelectedData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);

  const visibleAgendas = useMemo(
    () => mergeServerWithOptimistic(agendas, [], new Set(hiddenIds), (a) => a.id),
    [agendas, hiddenIds]
  );

  const filteredData = filter === "Semua"
    ? visibleAgendas
    : filter === "Proker"
    ? visibleAgendas.filter((a) => Boolean(a.program_id) || a.category === "Proker")
    : visibleAgendas.filter((a) => a.category === filter && !a.program_id);

  const openAdd = () => {
    setSelectedData(null);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const openEdit = (data: any) => {
    setSelectedData(data);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const openDelete = (data: any) => {
    setSelectedData(data);
    setIsDeleteOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");

    const formEl = e.currentTarget;
    const formData = new FormData(formEl);
    const title = formData.get('title') as string;
    const date = formData.get('date') as string;

    try {
      let folderId = selectedData?.folder_id || "";
      if (!folderId) {
        const res = await fetch('/api/drive/create-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ folderName: `Agenda - ${date} - ${title}` })
        });
        const data = await res.json();
        if (data.folderId) folderId = data.folderId;
      } else {
        await fetch('/api/drive/rename-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ folderId, newName: `Agenda - ${date} - ${title}` })
        });
      }
      formData.append('folder_id', folderId);

      if (selectedData) {
        await editAgenda(selectedData.id, formData);
      } else {
        await tambahAgenda(formData);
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
        await hapusAgenda(target.id);
        router.refresh();
      } catch (error: any) {
        setHiddenIds((prev) => prev.filter((id) => id !== target.id));
        setActionError(
          `Gagal menghapus agenda "${target.title}": ${error?.message || "Terjadi kesalahan"}. Item dikembalikan ke daftar.`
        );
      }
    })();
  };

  const columns = [
    {
      key: "title",
      label: "Agenda",
      mobileRole: "title" as const,
      render: (row: any) => (
        <div className="flex flex-col gap-1">
          <span className="font-medium text-gray-900">{row.title}</span>
          {Boolean(row.program_id) && (
            <span className="text-[11px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded-md w-max border border-blue-100">
              🎯 Sinkron Proker
            </span>
          )}
        </div>
      ),
    },
    {
      key: "category",
      label: "Kategori",
      mobileRole: "badge" as const,
      render: (row: any) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            row.program_id || row.category === "Proker"
              ? "bg-blue-100 text-blue-700"
              : row.category === "Acara"
              ? "bg-emerald-100 text-emerald-700"
              : row.category === "Pelatihan"
              ? "bg-purple-100 text-purple-700"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          {row.category || (row.program_id ? "Proker" : "-")}
        </span>
      ),
    },
    { 
      key: "date", 
      label: "Waktu",
      mobileRole: "subtitle" as const,
      mobileRender: (row: any) => (
        <span>{row.date || "Jadwal menyusul"}{row.time ? ` · ${row.time}` : ""}</span>
      ),
      render: (row: any) => (
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex items-center gap-1">
            <Calendar size={14} className="text-gray-400"/>{" "}
            {row.date || <span className="text-gray-400 italic text-xs">Jadwal menyusul</span>}
          </div>
          <div className="flex items-center gap-1"><Clock size={14} className="text-gray-400"/> {row.time || "-"}</div>
        </div>
      )
    },
    { 
      key: "location", 
      label: "Lokasi",
      render: (row: any) => (
        <div className="flex items-center gap-1">
          <MapPin size={14} className="text-red-400"/>
          <span>{row.location || "-"}</span>
        </div>
      )
    },
    { key: "description", label: "Deskripsi" },
    { 
      key: "folder_id", 
      label: "Folder Drive", 
      render: (row: any) => row.folder_id ? (
        <a href={`https://drive.google.com/drive/folders/${row.folder_id}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1 text-xs font-bold">
          📁 Buka Folder
        </a>
      ) : <span className="text-gray-400 text-xs">-</span>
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
        <div className="flex flex-wrap gap-2">
          {["Semua", "Proker", "Rapat", "Acara", "Pelatihan"].map((f) => (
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
        
        <button
          onClick={openAdd}
          className="bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors w-full sm:w-auto justify-center"
        >
          <Plus size={20} />
          Jadwalkan Agenda
        </button>
      </div>

      <DataTable pagination pageSize={10} 
        data={filteredData}
        columns={columns}
        onEdit={openEdit}
        onDelete={openDelete}
        emptyMessage={`Belum ada data agenda ${filter === 'Semua' ? '' : filter.toLowerCase()}.`}
      />

      <DataModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedData ? "Edit Agenda" : "Jadwalkan Agenda"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg">
              {errorMsg}
            </div>
          )}
          
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Judul Agenda</label>
            <input 
              name="title" 
              required
              defaultValue={selectedData?.title || ""} 
              placeholder="Contoh: Rapat Pleno 1"
              className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Deskripsi Singkat</label>
            <textarea 
              name="description" 
              rows={3}
              defaultValue={selectedData?.description || ""} 
              placeholder="Catatan tambahan agenda..."
              className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Tanggal</label>
              <input 
                name="date" 
                type="date"
                required={!selectedData?.program_id}
                defaultValue={selectedData?.date || ""} 
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Waktu</label>
              <input 
                name="time" 
                type="time"
                required={!selectedData?.program_id}
                defaultValue={selectedData?.time || ""} 
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Lokasi</label>
              <input 
                name="location" 
                required={!selectedData?.program_id}
                defaultValue={selectedData?.location || ""} 
                placeholder="Misal: Ruang Sidang 1 / Link Zoom"
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Kategori</label>
              <select 
                name="category" 
                required
                defaultValue={selectedData?.category || (selectedData?.program_id ? "Proker" : "Rapat")}
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
              >
                {(selectedData?.program_id || selectedData?.category === "Proker") && (
                  <option value="Proker">Proker</option>
                )}
                <option value="Rapat">Rapat</option>
                <option value="Acara">Acara</option>
                <option value="Pelatihan">Pelatihan</option>
              </select>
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
              {isLoading ? "Menyimpan & Sinkronisasi Drive..." : "Simpan"}
            </button>
          </div>
        </form>
      </DataModal>

      <DeleteConfirm
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Hapus Agenda"
        message="Apakah Anda yakin ingin menghapus data agenda ini?"
        loading={isLoading}
      />
    </div>
  );
}
