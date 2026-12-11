"use client";

import { useState } from "react";
import { Download, TrendingUp, TrendingDown, Users, Wallet, Eye, EyeOff, FileSpreadsheet } from "lucide-react";
import { SummaryCard } from "@/components/SummaryCard";
import { ExpandableCardList } from "@/components/ExpandableCardList";
import {
  buildActivityExpenseSummary,
  makeUniqueExcelSheetName,
  resolveTransactionActivity,
} from "@/lib/finance/activityLink";
import * as XLSX from "xlsx";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export default function LaporanClient({ 
  transactions, 
  dues, 
  totalPemasukan, 
  totalPengeluaran, 
  saldoKas,
  monthlyData
}: any) {
  const [filterYear, setFilterYear] = useState<number>(new Date().getFullYear());

  // Laporan is mostly read-only overview
  const yearMonthlyData = monthlyData.filter((d: any) => d.year === filterYear);
  const yearTotalPemasukan = yearMonthlyData.reduce((sum: number, d: any) => sum + d.pemasukan, 0);
  const yearTotalPengeluaran = yearMonthlyData.reduce((sum: number, d: any) => sum + d.pengeluaran, 0);

  // Group pengeluaran by proker & agenda for the selected year
  const { items: activityExpenseItems, internalTotal: outOfProkerExpense } =
    buildActivityExpenseSummary(transactions || [], filterYear);

  const printReport = () => {
    window.print();
  };

  const handleExportExcelProker = () => {
    const workbook = XLSX.utils.book_new();

    if (transactions) {
      const yearTransactions = transactions.filter(
        (t: any) => new Date(t.transaction_date).getFullYear() === filterYear
      );

      const groupedSheets = new Map<string, { sheetTitle: string; rows: any[] }>();
      for (const tx of yearTransactions) {
        const activity = resolveTransactionActivity(tx);
        const groupKey = activity ? `${activity.kind}:${activity.id}` : "internal";
        const sheetTitle = activity
          ? activity.kind === "agenda"
            ? `Agenda - ${activity.title}`
            : activity.title
          : "Internal (Non-Kegiatan)";

        if (!groupedSheets.has(groupKey)) {
          groupedSheets.set(groupKey, { sheetTitle, rows: [] });
        }
        groupedSheets.get(groupKey)!.rows.push(tx);
      }

      const usedSheetNames = new Set<string>();
      groupedSheets.forEach(({ sheetTitle, rows }) => {
        const exportData = rows.map((d: any, index: number) => ({
          "No": index + 1,
          "Tanggal": d.transaction_date,
          "Tipe": d.type,
          "Kategori": d.category,
          "Keterangan": d.description || "-",
          "Nominal": d.amount,
          "Penanggung Jawab": d.responsible_person,
          "Link Bukti": d.proof_url || "-"
        }));

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        worksheet["!cols"] = [
          { wch: 5 },
          { wch: 15 },
          { wch: 15 },
          { wch: 25 },
          { wch: 35 },
          { wch: 15 },
          { wch: 25 },
          { wch: 40 },
        ];

        const sheetName = makeUniqueExcelSheetName(sheetTitle, usedSheetNames);
        XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
      });

      if (usedSheetNames.size === 0) {
        const emptySheet = XLSX.utils.json_to_sheet([
          { Keterangan: `Belum ada transaksi pada tahun ${filterYear}` },
        ]);
        XLSX.utils.book_append_sheet(workbook, emptySheet, "Kosong");
      }

      XLSX.writeFile(workbook, `Laporan_Kegiatan_${filterYear}.xlsx`);
    }
  };

  const [saldoVisible, setSaldoVisible] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
        <select 
          value={filterYear}
          onChange={(e) => setFilterYear(Number(e.target.value))}
          className="p-2 border rounded-lg outline-none bg-white w-full sm:w-auto"
        >
          {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map(y => (
            <option key={y} value={y}>Tahun {y}</option>
          ))}
        </select>
        <div className="flex gap-2 w-full sm:w-auto">
          <button
            onClick={handleExportExcelProker}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors w-full sm:w-auto justify-center"
          >
            <FileSpreadsheet size={20} />
            Ekspor LPJ Kegiatan
          </button>
          <button
            onClick={printReport}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors w-full sm:w-auto justify-center"
          >
            <Download size={20} />
            Cetak
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <SummaryCard 
          title={`Pemasukan (${filterYear})`}
          value={saldoVisible ? `Rp ${yearTotalPemasukan.toLocaleString('id-ID')}` : "Rp ••••••••"}
          icon={<TrendingUp size={24} className="text-green-600" />}
        />
        <SummaryCard 
          title={`Pengeluaran (${filterYear})`}
          value={saldoVisible ? `Rp ${yearTotalPengeluaran.toLocaleString('id-ID')}` : "Rp ••••••••"}
          icon={<TrendingDown size={24} className="text-red-600" />}
        />
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 relative">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 rounded-xl text-[var(--color-primary)]"><Wallet size={24} /></div>
              <p className="text-sm font-medium text-gray-500">Saldo Kas Saat Ini</p>
            </div>
            <button
              onClick={() => setSaldoVisible(!saldoVisible)}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors print:hidden"
              title={saldoVisible ? "Sembunyikan" : "Tampilkan"}
            >
              {saldoVisible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <p className="text-2xl font-bold text-gray-800 tracking-tight transition-all duration-300">
            {saldoVisible ? `Rp ${saldoKas.toLocaleString('id-ID')}` : "Rp ••••••••"}
          </p>
        </div>
      </div>

      <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b bg-gray-50">
          <h3 className="font-semibold text-gray-800">Rekapitulasi Bulanan - Tahun {filterYear}</h3>
        </div>
        <div className="rt-host rt-bp-compact">
          <div className="rt-desktop overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b bg-gray-50/50">
                  <th className="p-4 font-medium text-gray-600">Bulan</th>
                  <th className="p-4 font-medium text-gray-600">Pemasukan</th>
                  <th className="p-4 font-medium text-gray-600">Pengeluaran</th>
                  <th className="p-4 font-medium text-gray-600">Surplus / Defisit</th>
                </tr>
              </thead>
              <tbody>
                {MONTH_NAMES.map((month) => {
                  const data = yearMonthlyData.find((d: any) => d.month === month) || { pemasukan: 0, pengeluaran: 0 };
                  const surplus = data.pemasukan - data.pengeluaran;
                  
                  return (
                    <tr key={month} className="border-b hover:bg-gray-50/50 transition-colors">
                      <td className="p-4 font-medium text-gray-800">{month}</td>
                      <td className="p-4 text-green-600 font-medium">Rp {data.pemasukan.toLocaleString('id-ID')}</td>
                      <td className="p-4 text-red-600 font-medium">Rp {data.pengeluaran.toLocaleString('id-ID')}</td>
                      <td className={`p-4 font-bold ${surplus >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {surplus >= 0 ? '+' : ''}Rp {surplus.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-50">
                <tr>
                  <td className="p-4 font-bold text-gray-800">Total</td>
                  <td className="p-4 font-bold text-green-600">Rp {yearTotalPemasukan.toLocaleString('id-ID')}</td>
                  <td className="p-4 font-bold text-red-600">Rp {yearTotalPengeluaran.toLocaleString('id-ID')}</td>
                  <td className={`p-4 font-bold ${(yearTotalPemasukan - yearTotalPengeluaran) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    Rp {(yearTotalPemasukan - yearTotalPengeluaran).toLocaleString('id-ID')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="rt-mobile p-3 space-y-3">
            <ExpandableCardList
              items={MONTH_NAMES.map((month) => {
                const data = yearMonthlyData.find((d: any) => d.month === month) || { pemasukan: 0, pengeluaran: 0 };
                const surplus = data.pemasukan - data.pengeluaran;
                return {
                  id: month,
                  summaryTitle: month,
                  summaryBadge: (
                    <span className={`font-bold text-xs ${surplus >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {surplus >= 0 ? '+' : ''}Rp {surplus.toLocaleString('id-ID')}
                    </span>
                  ),
                  details: [
                    { label: "Pemasukan", value: <span className="font-semibold text-green-600">Rp {data.pemasukan.toLocaleString('id-ID')}</span> },
                    { label: "Pengeluaran", value: <span className="font-semibold text-red-600">Rp {data.pengeluaran.toLocaleString('id-ID')}</span> },
                  ],
                };
              })}
            />

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between font-semibold text-gray-800">
                <span>Total Pemasukan ({filterYear})</span>
                <span className="text-green-600">Rp {yearTotalPemasukan.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between font-semibold text-gray-800">
                <span>Total Pengeluaran ({filterYear})</span>
                <span className="text-red-600">Rp {yearTotalPengeluaran.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between font-bold pt-1.5 border-t border-gray-200 text-gray-900">
                <span>Surplus / Defisit</span>
                <span className={(yearTotalPemasukan - yearTotalPengeluaran) >= 0 ? 'text-green-600' : 'text-red-600'}>
                  Rp {(yearTotalPemasukan - yearTotalPengeluaran).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="bg-white border rounded-xl overflow-hidden shadow-sm mt-6">
        <div className="p-4 border-b bg-gray-50">
          <h3 className="font-semibold text-gray-800">Rincian Pengeluaran per Program Kerja &amp; Agenda - Tahun {filterYear}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b bg-gray-50/50">
                <th className="p-4 font-medium text-gray-600">Program Kerja / Agenda</th>
                <th className="p-4 font-medium text-gray-600 text-right">Total Pengeluaran</th>
              </tr>
            </thead>
            <tbody>
              {activityExpenseItems.map((item) => (
                <tr key={item.key} className="border-b hover:bg-gray-50/50 transition-colors">
                  <td className="p-4 font-medium text-gray-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{item.title}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          item.kind === "agenda"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-blue-50 text-blue-700 border-blue-200"
                        }`}
                      >
                        {item.kind === "agenda" ? "Agenda" : "Proker"}
                      </span>
                    </div>
                  </td>
                  <td className="p-4 text-red-600 font-medium text-right">Rp {item.total.toLocaleString('id-ID')}</td>
                </tr>
              ))}
              <tr className="border-b hover:bg-gray-50/50 transition-colors bg-gray-50/30">
                <td className="p-4 font-medium text-gray-600 italic">Kebutuhan Internal (Diluar Proker &amp; Agenda)</td>
                <td className="p-4 text-red-600 font-medium text-right">Rp {outOfProkerExpense.toLocaleString('id-ID')}</td>
              </tr>
            </tbody>
            <tfoot className="bg-gray-50">
              <tr>
                <td className="p-4 font-bold text-gray-800">Total Pengeluaran</td>
                <td className="p-4 font-bold text-red-600 text-right">Rp {yearTotalPengeluaran.toLocaleString('id-ID')}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
