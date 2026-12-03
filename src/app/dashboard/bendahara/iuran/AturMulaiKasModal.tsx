"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertTriangle, CalendarPlus, CheckCircle2, Search, Users, X } from "lucide-react";
import { matchMemberNamesForDuesStart } from "@/lib/members/duesStart";
import { formatDuesStartLabel, getPeriodMonths } from "@/utils/finance";

export interface DuesStartMemberOption {
  id: string;
  name: string;
  nim?: string | null;
  generation?: string | null;
  status?: string | null;
  dues_start_month?: number | null;
  dues_start_year?: number | null;
}

interface AturMulaiKasModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: DuesStartMemberOption[];
  periodStartYear: number;
  onApply: (payload: {
    memberIds: string[];
    startMonth: number | null;
    startYear: number | null;
  }) => Promise<void>;
}

function isPointerOutsideDialog(
  e: React.PointerEvent<HTMLDialogElement>,
  dialog: HTMLDialogElement
): boolean {
  const r = dialog.getBoundingClientRect();
  return (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  );
}

export function AturMulaiKasModal({
  isOpen,
  onClose,
  members,
  periodStartYear,
  onApply,
}: AturMulaiKasModalProps) {
  const periodMonths = useMemo(() => getPeriodMonths(periodStartYear), [periodStartYear]);
  const defaultOptionValue = `${periodStartYear}-11`;

  const [mode, setMode] = useState<"checklist" | "paste">("checklist");
  const [targetValue, setTargetValue] = useState(defaultOptionValue);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rawPasteText, setRawPasteText] = useState("");
  const [unmatchedNames, setUnmatchedNames] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [matchInfo, setMatchInfo] = useState("");

  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const activeMembers = useMemo(
    () =>
      members.filter(
        (m) => !m.status || m.status === "Aktif" || m.status === "Pengurus Aktif"
      ),
    [members]
  );

  const generations = useMemo(
    () =>
      Array.from(
        new Set(
          activeMembers
            .map((m) => (m.generation || "").trim())
            .filter(Boolean)
        )
      ).sort((a, b) => b.localeCompare(a, "id")),
    [activeMembers]
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return activeMembers;
    return activeMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.nim && m.nim.toLowerCase().includes(q)) ||
        (m.generation && m.generation.toLowerCase().includes(q))
    );
  }, [activeMembers, searchQuery]);

  if (!isOpen) return null;

  const selectedSet = new Set(selectedIds);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectByGeneration = (gen: string) => {
    const genIds = activeMembers
      .filter((m) => (m.generation || "").trim() === gen)
      .map((m) => m.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...genIds])));
  };

  const handleMatchPaste = () => {
    setErrorMsg("");
    setMatchInfo("");
    const result = matchMemberNamesForDuesStart(rawPasteText, activeMembers);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...result.matchedIds])));
    setUnmatchedNames(result.unmatchedNames);
    setMatchInfo(
      `${result.matchedIds.length} nama berhasil dicocokkan ke daftar anggota aktif.${
        result.unmatchedNames.length > 0
          ? ` ${result.unmatchedNames.length} nama tidak ditemukan.`
          : ""
      }`
    );
    setMode("checklist");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;

    setSubmitting(true);
    setErrorMsg("");
    try {
      let startMonth: number | null = null;
      let startYear: number | null = null;
      if (targetValue !== "reset") {
        const [yStr, mStr] = targetValue.split("-");
        startYear = Number(yStr);
        startMonth = Number(mStr);
      }

      await onApply({
        memberIds: selectedIds,
        startMonth,
        startYear,
      });
      setSelectedIds([]);
      setRawPasteText("");
      setUnmatchedNames([]);
      setMatchInfo("");
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengatur bulan mulai kas."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (submitting) e.preventDefault();
      }}
      onClose={() => {
        if (!submitting) onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isPointerOutsideDialog(e, e.currentTarget);
      }}
      onPointerUp={(e) => {
        if (
          !submitting &&
          !("closedBy" in HTMLDialogElement.prototype) &&
          pressedOutsideRef.current &&
          isPointerOutsideDialog(e, e.currentTarget)
        ) {
          e.currentTarget.close();
        }
        pressedOutsideRef.current = false;
      }}
      {...({ closedby: submitting ? "none" : "any" } as Record<string, string>)}
      style={{ colorScheme: "light" }}
      className="bg-white text-gray-900 rounded-2xl shadow-2xl w-[calc(100%-2rem)] max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain p-0 border-0 text-left"
    >
      <div className="sticky top-0 bg-white flex items-center justify-between p-6 pb-4 border-b border-gray-100 rounded-t-2xl z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
            <CalendarPlus size={20} />
          </div>
          <div>
            <h2 id={titleId} className="text-lg font-bold text-gray-900">
              Atur Bulan Mulai Kas (Anggota Baru)
            </h2>
            <p className="text-xs text-gray-500">
              Anggota baru tidak akan dihitung nunggak untuk bulan-bulan sebelum tanggal bergabung.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={submitting}
          onClick={onClose}
          aria-label="Tutup dialog"
          className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
        >
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-sm text-red-700"
          >
            <AlertTriangle size={18} className="shrink-0 mt-0.5 text-red-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {matchInfo && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2 text-xs text-emerald-800">
            <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-600" />
            <div className="space-y-1">
              <p className="font-semibold">{matchInfo}</p>
              {unmatchedNames.length > 0 && (
                <p className="text-amber-800">
                  Tidak ditemukan: {unmatchedNames.join(", ")}
                </p>
              )}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Mulai Wajib Kas Sejak Bulan
          </label>
          <select
            value={targetValue}
            onChange={(e) => setTargetValue(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm bg-white text-gray-900 outline-none focus:ring-2 focus:ring-blue-500"
          >
            {periodMonths.map((pm) => (
              <option key={pm.key} value={`${pm.year}-${pm.month}`}>
                {pm.label} {pm.year}
              </option>
            ))}
            <option value="reset">
              Awal Periode ({periodMonths[0]?.label} {periodMonths[0]?.year} — Reset ke Standar)
            </option>
          </select>
        </div>

        <div className="flex gap-2 border-b border-gray-100 pb-2">
          <button
            type="button"
            onClick={() => setMode("checklist")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              mode === "checklist"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Pilih Anggota ({selectedIds.length})
          </button>
          <button
            type="button"
            onClick={() => setMode("paste")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              mode === "paste"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Tempel Daftar Nama
          </button>
        </div>

        {mode === "paste" ? (
          <div className="space-y-3">
            <p className="text-xs text-gray-600">
              Tempel daftar nama anggota baru (satu nama per baris) lalu klik{" "}
              <strong>Cocokkan Nama</strong>.
            </p>
            <textarea
              rows={7}
              value={rawPasteText}
              onChange={(e) => setRawPasteText(e.target.value)}
              placeholder={"Contoh:\nMujiati\nHesti Novisyah\nJihan Al Meydina"}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm bg-white text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!rawPasteText.trim()}
                onClick={handleMatchPaste}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                Cocokkan Nama
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {generations.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-gray-500 mr-1">
                  Pilih cepat angkatan:
                </span>
                {generations.map((gen) => (
                  <button
                    key={gen}
                    type="button"
                    onClick={() => selectByGeneration(gen)}
                    className="px-2.5 py-1 rounded-full border border-blue-200 bg-blue-50 text-blue-700 text-[11px] font-semibold hover:bg-blue-100 transition-colors"
                  >
                    + Angkatan {gen}
                  </button>
                ))}
              </div>
            )}

            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, NIM, atau angkatan..."
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm bg-white text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="border border-gray-200 rounded-xl max-h-64 overflow-y-auto divide-y divide-gray-100">
              {filteredMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">
                  Tidak ada anggota yang cocok.
                </div>
              ) : (
                filteredMembers.map((m) => {
                  const checked = selectedSet.has(m.id);
                  const currentStart = formatDuesStartLabel(
                    m.dues_start_month,
                    m.dues_start_year
                  );
                  return (
                    <label
                      key={m.id}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                        checked ? "bg-blue-50/70" : "hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(m.id)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {m.name}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {m.nim || "-"} · Angkatan {m.generation || "-"}
                          </p>
                        </div>
                      </div>
                      {currentStart ? (
                        <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
                          {currentStart}
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] text-gray-400">
                          Awal periode
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-100">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>{selectedIds.length} anggota dipilih</span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-blue-600 hover:underline font-medium"
              >
                Reset pilihan
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || selectedIds.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              <Users size={16} />
              {submitting ? "Menyimpan..." : `Terapkan (${selectedIds.length})`}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
