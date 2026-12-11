"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import * as XLSX from "xlsx";
import { DataModal } from "@/components/DataModal";
import {
  type DuplicateProgramMode,
  type ExistingProgramRef,
  planProgramBatchImport,
} from "@/lib/programs/bulkImport";
import type { ImportProgramBatchResult } from "./actions";

interface ImportProgramModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingPrograms: ExistingProgramRef[];
  onImport: (
    rows: Record<string, unknown>[],
    options: { duplicateMode: DuplicateProgramMode }
  ) => Promise<ImportProgramBatchResult>;
}

const TEMPLATE_HEADERS = [
  "Judul",
  "Deskripsi",
  "Divisi",
  "PenanggungJawab",
  "Status",
  "TanggalMulai",
  "TanggalSelesai",
];

function extractTitleFromRawRow(row: Record<string, unknown>): string {
  const candidates = ["Judul", "Program Kerja", "Nama Program", "title"];
  for (const key of candidates) {
    if (row[key] !== undefined && row[key] !== null) {
      const val = String(row[key]).trim();
      if (val) return val;
    }
  }
  return "";
}

export function ImportProgramModal({
  isOpen,
  onClose,
  existingPrograms,
  onImport,
}: ImportProgramModalProps) {
  const [fileName, setFileName] = useState("");
  const [editableRows, setEditableRows] = useState<Record<string, unknown>[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<DuplicateProgramMode>("skip");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [resultSummary, setResultSummary] = useState<ImportProgramBatchResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const plan = useMemo(
    () => planProgramBatchImport(editableRows, existingPrograms, duplicateMode),
    [editableRows, existingPrograms, duplicateMode]
  );

  const blockingDateErrors = useMemo(
    () => plan.invalidRows.filter((row) => Boolean(row.title.trim())),
    [plan.invalidRows]
  );

  const actionableCount = plan.toInsert.length + plan.toUpdate.length;

  const resetState = () => {
    setFileName("");
    setEditableRows([]);
    setDuplicateMode("skip");
    setErrorMsg("");
    setResultSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    if (isLoading) return;
    resetState();
    onClose();
  };

  const handleDownloadTemplate = () => {
    const sampleRow = TEMPLATE_HEADERS.reduce<Record<string, string>>((acc, header) => {
      acc[header] = header === "Status" ? "Belum Dimulai" : "";
      return acc;
    }, {});

    const worksheet = XLSX.utils.json_to_sheet([sampleRow]);
    worksheet["!cols"] = TEMPLATE_HEADERS.map(() => ({ wch: 22 }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template_Proker");
    XLSX.writeFile(workbook, "template_import_program_kerja.xlsx");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    setErrorMsg("");
    setResultSummary(null);

    if (!selectedFile) {
      setFileName("");
      setEditableRows([]);
      return;
    }

    setFileName(selectedFile.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
          defval: "",
        });
        const nonBlankRows = jsonData.filter((row) =>
          Object.values(row).some((val) => String(val ?? "").trim() !== "")
        );

        if (nonBlankRows.length === 0) {
          setEditableRows([]);
          setErrorMsg("File kosong atau tidak berisi baris Program Kerja yang valid.");
          return;
        }

        setEditableRows(structuredClone(nonBlankRows));
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Gagal membaca file Excel/CSV.";
        setEditableRows([]);
        setErrorMsg(message);
      }
    };

    reader.onerror = () => {
      setErrorMsg("Gagal membaca file.");
    };

    reader.readAsArrayBuffer(selectedFile);
  };

  const updateEditableRowField = (
    rowIndex1Based: number,
    fieldKeys: { primary: string; aliases: string[] },
    value: string
  ) => {
    setEditableRows((prev) =>
      prev.map((row, idx) => {
        if (idx + 1 !== rowIndex1Based) return row;
        const nextRow = { ...row };
        for (const alias of fieldKeys.aliases) {
          if (alias in nextRow) {
            delete nextRow[alias];
          }
        }
        nextRow[fieldKeys.primary] = value;
        return nextRow;
      })
    );
  };

  const handleSubmitImport = async () => {
    if (editableRows.length === 0) {
      setErrorMsg("Pilih file Excel/CSV terlebih dahulu.");
      return;
    }
    if (blockingDateErrors.length > 0) {
      setErrorMsg(
        "Lengkapi Tanggal Mulai terlebih dahulu untuk program kerja yang berstatus Selesai."
      );
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    setResultSummary(null);

    try {
      const result = await onImport(editableRows, { duplicateMode });
      setResultSummary(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Gagal mengimpor data Program Kerja.";
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DataModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Massal Program Kerja (Anti-Duplikat)"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs text-blue-900 space-y-1">
          <p className="font-semibold">Aturan Impor &amp; Sinkronisasi Otomatis:</p>
          <ul className="list-disc pl-4 space-y-0.5 text-blue-800">
            <li>
              Proker yang sudah ada di periode aktif otomatis terdeteksi sehingga{" "}
              <strong>tidak terjadi duplikasi</strong>.
            </li>
            <li>
              Kolom <strong>TanggalMulai</strong> &amp; <strong>TanggalSelesai</strong>{" "}
              boleh dikosongkan (atau diisi &quot;-&quot; / &quot;Tentatif&quot;)
              kecuali statusnya <strong>Selesai</strong>.
            </li>
            <li>
              Setiap proker yang berhasil diimpor otomatis tersedia di{" "}
              <strong>Bendahara (Transaksi/LPJ)</strong> dan{" "}
              <strong>Sekretaris (Agenda &amp; Presensi)</strong>.
            </li>
          </ul>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-800"
          >
            <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {resultSummary && (
          <div
            role="status"
            className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-900"
          >
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Impor Program Kerja Selesai</p>
              <p>
                {resultSummary.inserted} proker baru ditambahkan
                {resultSummary.updated > 0 ? `, ${resultSummary.updated} diperbarui` : ""}
                {resultSummary.skippedExisting > 0
                  ? `, ${resultSummary.skippedExisting} sudah ada dilewati`
                  : ""}
                {resultSummary.skippedInFile > 0
                  ? `, ${resultSummary.skippedInFile} duplikat di file diabaikan`
                  : ""}
                .
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
          <div className="md:col-span-2 p-4 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/70 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet size={28} className="text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-800 truncate">
                  {fileName || "Pilih file Excel (.xlsx/.xls) atau CSV"}
                </p>
                <p className="text-[11px] text-gray-500">
                  Kolom: Judul, Deskripsi, Divisi, PenanggungJawab, Status, TanggalMulai, TanggalSelesai
                </p>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-100 text-xs font-semibold shrink-0 transition-colors"
            >
              {fileName ? "Ganti File" : "Pilih File"}
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-[var(--color-primary)] bg-rose-50/70 hover:bg-rose-100/70 border border-rose-200 rounded-xl transition-colors"
          >
            <Download size={16} />
            Unduh Template Excel
          </button>
        </div>

        {editableRows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50 border border-gray-200 rounded-xl p-3">
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                  {plan.toInsert.length} Baru
                </span>
                {(plan.skippedExisting.length > 0 || plan.toUpdate.length > 0) && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                    {duplicateMode === "update"
                      ? `${plan.toUpdate.length} Akan Diperbarui`
                      : `${plan.skippedExisting.length} Sudah Ada (Dilewati)`}
                  </span>
                )}
                {plan.skippedInFile.length > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-gray-200 text-gray-700">
                    {plan.skippedInFile.length} Duplikat di File
                  </span>
                )}
                {blockingDateErrors.length > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-700">
                    {blockingDateErrors.length} Perlu Tanggal Mulai
                  </span>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={duplicateMode === "update"}
                  onChange={(e) =>
                    setDuplicateMode(e.target.checked ? "update" : "skip")
                  }
                  className="rounded border-gray-300"
                />
                <span>Perbarui data proker yang sudah ada (alih-alih dilewati)</span>
              </label>
            </div>

            {actionableCount === 0 &&
              blockingDateErrors.length === 0 &&
              plan.skippedExisting.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                  Semua program kerja di file sudah terdaftar pada periode aktif. Centang opsi
                  <strong> Perbarui data proker yang sudah ada</strong> jika ingin memperbarui
                  detailnya.
                </div>
              )}

            <div className="max-h-72 overflow-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50 text-gray-600 font-semibold sticky top-0 border-b">
                  <tr>
                    <th className="p-2.5 w-10">#</th>
                    <th className="p-2.5">Program Kerja</th>
                    <th className="p-2.5">Divisi / PJ</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Tanggal</th>
                    <th className="p-2.5">Hasil Deteksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {plan.rows.map((row) => {
                    const needsDateFix =
                      row.action === "invalid" && Boolean(row.title.trim());

                    return (
                      <tr
                        key={`${row.rowIndex}-${extractTitleFromRawRow(editableRows[row.rowIndex - 1] || {})}`}
                        className={
                          needsDateFix
                            ? "bg-red-50/60"
                            : row.action === "insert"
                            ? "bg-white"
                            : row.action === "duplicate_existing_update"
                            ? "bg-blue-50/40"
                            : "bg-gray-50/70 text-gray-500"
                        }
                      >
                        <td className="p-2.5 font-mono text-[11px]">{row.rowIndex}</td>
                        <td className="p-2.5 font-semibold text-gray-900">
                          {row.title || <span className="italic text-gray-400">(Kosong)</span>}
                        </td>
                        <td className="p-2.5">
                          <div>{row.division || "-"}</div>
                          <div className="text-[11px] text-gray-400">
                            {row.person_in_charge || "-"}
                          </div>
                        </td>
                        <td className="p-2.5">
                          {needsDateFix ? (
                            <select
                              value={row.status}
                              onChange={(e) =>
                                updateEditableRowField(
                                  row.rowIndex,
                                  { primary: "Status", aliases: ["status"] },
                                  e.target.value
                                )
                              }
                              className="px-2 py-1 border border-gray-300 rounded-md text-xs bg-white text-gray-800"
                            >
                              <option value="Belum Dimulai">Belum Dimulai</option>
                              <option value="Berjalan">Berjalan</option>
                              <option value="Tertunda">Tertunda</option>
                              <option value="Selesai">Selesai</option>
                            </select>
                          ) : (
                            <span>{row.status}</span>
                          )}
                        </td>
                        <td className="p-2.5 whitespace-nowrap">
                          {needsDateFix ? (
                            <div className="flex items-center gap-1.5">
                              <Calendar size={12} className="text-red-500 shrink-0" />
                              <input
                                type="date"
                                value={row.start_date || ""}
                                onChange={(e) =>
                                  updateEditableRowField(
                                    row.rowIndex,
                                    {
                                      primary: "TanggalMulai",
                                      aliases: ["Tanggal Mulai", "Mulai", "start_date"],
                                    },
                                    e.target.value
                                  )
                                }
                                aria-label={`Tanggal mulai baris ${row.rowIndex}`}
                                className="px-2 py-1 border border-red-300 rounded-md text-xs bg-white text-gray-900"
                              />
                            </div>
                          ) : row.start_date ? (
                            <span>
                              {row.start_date}
                              {row.end_date && row.end_date !== row.start_date
                                ? ` s.d. ${row.end_date}`
                                : ""}
                            </span>
                          ) : (
                            <span className="italic text-gray-400">Menyesuaikan</span>
                          )}
                        </td>
                        <td className="p-2.5">
                          {row.action === "insert" && (
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                              Baru
                            </span>
                          )}
                          {row.action === "duplicate_existing_skip" && (
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                              Sudah Ada (Dilewati)
                            </span>
                          )}
                          {row.action === "duplicate_existing_update" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-700">
                              <RefreshCw size={10} />
                              Perbarui
                            </span>
                          )}
                          {row.action === "duplicate_in_file" && (
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-200 text-gray-700">
                              Duplikat di File
                            </span>
                          )}
                          {row.action === "invalid" && (
                            <span className="text-[11px] font-medium text-red-600">
                              {row.reason || "Baris tidak valid"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={handleClose}
            disabled={isLoading}
            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm transition-colors disabled:opacity-50"
          >
            {resultSummary ? "Tutup" : "Batal"}
          </button>
          {!resultSummary && (
            <button
              type="button"
              onClick={handleSubmitImport}
              disabled={isLoading || actionableCount === 0 || blockingDateErrors.length > 0}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
            >
              <Upload size={16} />
              {isLoading
                ? "Mengimpor..."
                : `Import ${actionableCount > 0 ? `${actionableCount} Proker` : "Data"}`}
            </button>
          )}
        </div>
      </div>
    </DataModal>
  );
}
