import React, { useMemo, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Save,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  AuditLog,
  BUCKET_LABELS,
  Distribution,
  FUND_CATEGORY_LABELS,
  FundBalance,
  LedgerBucket,
  LedgerEntry,
  Program,
  RECEIPT_STATUS_LABELS,
  ROLE_LABELS,
  Receipt,
  UserProfile,
  UserRole,
  ZisSettings,
} from '../types/zis';
import { formatKg, formatRupiah, formatTanggalPendek, todayIsoDate } from '../lib/format';
import { exportReportExcel, exportReportPdf } from '../lib/exportUtils';

interface ReportsViewProps {
  settings: ZisSettings;
  balances: FundBalance[];
  ledger: LedgerEntry[];
  receipts: Receipt[];
  distributions: Distribution[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  settings,
  balances,
  ledger,
  receipts,
  distributions,
}) => {
  const [bucketFilter, setBucketFilter] = useState<'semua' | LedgerBucket>('semua');
  const [periodType, setPeriodType] = useState<'harian' | 'bulanan' | 'tahunan'>('bulanan');
  const [refDate, setRefDate] = useState<string>(todayIsoDate());

  const filteredLedger = useMemo(() => {
    return ledger.filter((entry) => {
      if (bucketFilter !== 'semua' && entry.bucket !== bucketFilter) return false;
      if (!entry.txDate) return true;
      if (periodType === 'harian') return entry.txDate === refDate;
      if (periodType === 'bulanan') return entry.txDate.slice(0, 7) === refDate.slice(0, 7);
      return entry.txDate.slice(0, 4) === refDate.slice(0, 4);
    });
  }, [ledger, bucketFilter, periodType, refDate]);

  const periodLabel =
    periodType === 'harian'
      ? `Harian (${refDate})`
      : periodType === 'bulanan'
      ? `Bulanan (${refDate.slice(0, 7)})`
      : `Tahunan (${refDate.slice(0, 4)})`;

  const handleExportPdf = () => {
    exportReportPdf({
      title: `Laporan Pembukuan ZIS (${bucketFilter === 'semua' ? 'Semua Pos' : BUCKET_LABELS[bucketFilter]})`,
      periodLabel,
      settings,
      columns: ['Tanggal', 'Kode Ref', 'Pos Dana', 'Mutasi', 'Nominal (Rp)', 'Beras (kg)', 'Keterangan'],
      rows: filteredLedger.map((l) => [
        l.txDate,
        l.referenceCode,
        BUCKET_LABELS[l.bucket],
        l.direction.toUpperCase(),
        formatRupiah(l.amountIdr),
        l.riceKg > 0 ? formatKg(l.riceKg) : '-',
        l.description,
      ]),
      summaryLines: balances.map(
        (b) =>
          `${b.label}: Masuk ${formatRupiah(b.totalInIdr)} | Keluar ${formatRupiah(
            b.totalOutIdr
          )} | Saldo ${formatRupiah(b.currentBalanceIdr)} | Stok Beras ${formatKg(b.riceStockKg)}`
      ),
      fileName: `Laporan-ZIS-SDIT-Al-Ikhlas-${refDate}`,
    });
  };

  const handleExportExcel = () => {
    exportReportExcel(`Laporan-ZIS-SDIT-Al-Ikhlas-${refDate}`, [
      {
        name: 'Saldo Terpisah',
        rows: balances.map((b) => ({
          Pos_Dana: b.label,
          Total_Masuk_Rp: b.totalInIdr,
          Total_Keluar_Rp: b.totalOutIdr,
          Saldo_Akhir_Rp: b.currentBalanceIdr,
          Stok_Beras_Kg: b.riceStockKg,
        })),
      },
      {
        name: 'Buku Besar',
        rows: filteredLedger.map((l) => ({
          Tanggal: l.txDate,
          Kode_Referensi: l.referenceCode,
          Pos_Dana: BUCKET_LABELS[l.bucket],
          Arah_Mutasi: l.direction,
          Nominal_Rp: l.amountIdr,
          Beras_Kg: l.riceKg,
          Keterangan: l.description,
        })),
      },
      {
        name: 'Penerimaan',
        rows: receipts.map((r) => ({
          No_Kuitansi: r.receiptNumber,
          Tanggal: r.txDate,
          Muzaki: r.muzakiName,
          Jenis: FUND_CATEGORY_LABELS[r.fundCategory],
          Metode: r.paymentMethod,
          Nominal_Rp: r.amountIdr,
          Beras_Kg: r.riceKg,
          Status: RECEIPT_STATUS_LABELS[r.status],
        })),
      },
      {
        name: 'Penyaluran',
        rows: distributions.map((d) => ({
          Kode_Salur: d.distCode,
          Tanggal: d.txDate,
          Mustahik: d.mustahikName,
          Asnaf: d.asnafCategory,
          Pos_Dana: BUCKET_LABELS[d.ledgerBucket],
          Nominal_Rp: d.amountIdr,
          Beras_Kg: d.riceKg,
          Status: d.status,
        })),
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Pembukuan Terpisah & Laporan Keuangan
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Rekapitulasi terpisah Dana Zakat, Dana Infak/Sedekah, Dana Hak Amil, dan stok beras fitrah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px]"
          >
            <FileText className="w-4 h-4" />
            <span>Ekspor PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#064E3B] text-[#064E3B] bg-white text-sm font-semibold hover:bg-slate-50 min-h-[44px]"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {/* Segregated Fund Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {balances.map((b) => (
          <div key={b.bucket} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <p className="text-sm font-display font-bold text-slate-900">{b.label}</p>
            <p className="text-2xl font-mono font-bold text-[#064E3B] tabular-nums">
              {formatRupiah(b.currentBalanceIdr)}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
              <div>
                <p className="text-slate-500">Total Masuk</p>
                <p className="font-mono font-semibold text-slate-800 tabular-nums">
                  {formatRupiah(b.totalInIdr)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Keluar</p>
                <p className="font-mono font-semibold text-slate-800 tabular-nums">
                  {formatRupiah(b.totalOutIdr)}
                </p>
              </div>
            </div>
            {b.bucket === 'zakat' && (
              <p className="text-xs font-mono font-semibold text-[#B45309] pt-1">
                Stok Beras Fitrah: {formatKg(b.riceStockKg)}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Period & Bucket Filter */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'semua', label: 'Semua Pos' },
              { id: 'zakat', label: 'Dana Zakat' },
              { id: 'infak_sedekah', label: 'Infak & Sedekah' },
              { id: 'amil', label: 'Hak Amil' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setBucketFilter(f.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[38px] ${
                bucketFilter === f.id
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodType}
            onChange={(e) => setPeriodType(e.target.value as 'harian' | 'bulanan' | 'tahunan')}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white min-h-[40px]"
          >
            <option value="harian">Laporan Harian</option>
            <option value="bulanan">Laporan Bulanan</option>
            <option value="tahunan">Laporan Tahunan</option>
          </select>
          <input
            type="date"
            value={refDate}
            onChange={(e) => setRefDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white min-h-[40px]"
          />
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-display font-bold text-slate-900">
            Buku Besar Mutasi — {periodLabel}
          </h2>
          <span className="text-xs text-slate-500">{filteredLedger.length} entri</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Kode Ref</th>
                <th className="py-3 px-4">Pos Dana</th>
                <th className="py-3 px-4">Arah</th>
                <th className="py-3 px-4">Keterangan</th>
                <th className="py-3 px-4 text-right">Nominal / Beras</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLedger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada mutasi buku besar pada periode yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredLedger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatTanggalPendek(entry.txDate)}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      {entry.referenceCode}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {BUCKET_LABELS[entry.bucket]}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          entry.direction === 'masuk'
                            ? 'text-[#047857]'
                            : entry.direction === 'keluar'
                            ? 'text-[#B45309]'
                            : 'text-red-700'
                        }`}
                      >
                        {entry.direction === 'masuk'
                          ? 'Masuk'
                          : entry.direction === 'keluar'
                          ? 'Keluar'
                          : 'Koreksi Batal'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{entry.description}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {entry.amountIdr > 0 ? formatRupiah(entry.amountIdr) : ''}
                      {entry.riceKg > 0 ? ` ${formatKg(entry.riceKg)}` : ''}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface MuzakiHistoryViewProps {
  receipts: Receipt[];
  onDownloadReceipt: (receipt: Receipt) => void;
  onGoPay: () => void;
}

export const MuzakiHistoryView: React.FC<MuzakiHistoryViewProps> = ({
  receipts,
  onDownloadReceipt,
  onGoPay,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Riwayat ZIS & Bukti Kuitansi Saya
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pantau status verifikasi donasi Anda dan unduh kuitansi bernomor unik kapan saja.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoPay}
          className="px-5 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px]"
        >
          + Bayar ZIS Baru
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                <th className="py-3.5 px-5">No. Kuitansi</th>
                <th className="py-3.5 px-5">Tanggal</th>
                <th className="py-3.5 px-5">Jenis & Program</th>
                <th className="py-3.5 px-5 text-right">Nilai / Beras</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-right">Kuitansi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {receipts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Anda belum memiliki riwayat transaksi ZIS pada akun ini.
                  </td>
                </tr>
              ) : (
                receipts.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3.5 px-5 font-mono font-semibold text-[#064E3B]">
                      {r.receiptNumber}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600 tabular-nums">
                      {formatTanggalPendek(r.txDate)}
                    </td>
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900">
                        {FUND_CATEGORY_LABELS[r.fundCategory]}
                      </p>
                      <p className="text-xs text-slate-500">{r.programTitle}</p>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums">
                      {r.paymentMethod === 'beras'
                        ? formatKg(r.riceKg)
                        : formatRupiah(r.amountIdr)}
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`text-xs font-semibold ${
                          r.status === 'terverifikasi'
                            ? 'text-[#047857]'
                            : r.status === 'menunggu_verifikasi'
                            ? 'text-[#B45309]'
                            : 'text-red-700'
                        }`}
                      >
                        {RECEIPT_STATUS_LABELS[r.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onDownloadReceipt(r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#064E3B] hover:bg-slate-50 min-h-[38px]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh PDF</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface AdminSettingsViewProps {
  settings: ZisSettings;
  users: UserProfile[];
  programs: Program[];
  auditLogs: AuditLog[];
  onSaveSettings: (s: ZisSettings) => Promise<void>;
  onUpdateUserRole: (u: UserProfile, role: UserRole, isActive: boolean) => Promise<void>;
  onSaveProgram: (p: Omit<Program, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  settings,
  users,
  programs,
  auditLogs,
  onSaveSettings,
  onUpdateUserRole,
  onSaveProgram,
  onSeedSampleData,
}) => {
  const [tab, setTab] = useState<'parameter' | 'pengguna' | 'program' | 'audit'>('parameter');
  const [form, setForm] = useState<ZisSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  // New Program state
  const [progTitle, setProgTitle] = useState('');
  const [progType, setProgType] = useState<'zakat' | 'infak_sedekah'>('zakat');
  const [progCategory, setProgCategory] = useState('Pendidikan Asnaf');
  const [progTarget, setProgTarget] = useState(25000000);
  const [progDesc, setProgDesc] = useState('');

  const handleSaveParams = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSavedNotice('');
    try {
      await onSaveSettings(form);
      setSavedNotice('Parameter ZIS berhasil diperbarui ke database.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!progTitle.trim()) return;
    setBusy(true);
    try {
      await onSaveProgram({
        title: progTitle.trim(),
        fundType: progType,
        category: progCategory,
        description: progDesc.trim() || 'Program resmi UPZ SDIT Al-Ikhlas.',
        targetAmount: progTarget,
        collectedAmount: 0,
        distributedAmount: 0,
        status: 'aktif',
      });
      setProgTitle('');
      setProgDesc('');
      setSavedNotice('Program baru berhasil ditambahkan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Pengaturan Sistem, Pengguna & Jejak Audit
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Parameter nisab, harga emas, harga beras, dan porsi amil dapat diubah dinamis tanpa menyentuh kode.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onSeedSampleData();
            setSavedNotice('Data contoh resmi SDIT Al-Ikhlas berhasil dimuat ke Firestore.');
            setBusy(false);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#C59B27] bg-[#FEF3C7]/50 text-slate-900 text-sm font-semibold hover:bg-[#FEF3C7] min-h-[44px]"
        >
          <Database className="w-4 h-4 text-[#B45309]" />
          <span>Muat Data Contoh SDIT Al-Ikhlas</span>
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 bg-white border border-slate-200 p-1.5 rounded-2xl w-fit">
        {(
          [
            { id: 'parameter', label: 'Parameter ZIS', icon: Settings },
            { id: 'pengguna', label: 'Pengguna & Peran', icon: Users },
            { id: 'program', label: 'Program ZIS', icon: ShieldCheck },
            { id: 'audit', label: 'Jejak Audit', icon: History },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold min-h-[40px] ${
                tab === t.id ? 'bg-[#064E3B] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {savedNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-[#064E3B] font-semibold">
          {savedNotice}
        </div>
      )}

      {tab === 'parameter' && (
        <form
          onSubmit={handleSaveParams}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Nama Lembaga / Masjid
              </label>
              <input
                type="text"
                value={form.institutionName}
                onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Telepon / WhatsApp Layanan
              </label>
              <input
                type="text"
                value={form.institutionPhone}
                onChange={(e) => setForm({ ...form, institutionPhone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1">
              Alamat Sekretariat
            </label>
            <input
              type="text"
              value={form.institutionAddress}
              onChange={(e) => setForm({ ...form, institutionAddress: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Nisab Emas (gram)
              </label>
              <input
                type="number"
                step={0.5}
                value={form.nisabGoldGrams}
                onChange={(e) => setForm({ ...form, nisabGoldGrams: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Harga Emas / gram (Rp)
              </label>
              <input
                type="number"
                step={10000}
                value={form.goldPricePerGram}
                onChange={(e) => setForm({ ...form, goldPricePerGram: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Harga Beras / kg (Rp)
              </label>
              <input
                type="number"
                step={500}
                value={form.ricePricePerKg}
                onChange={(e) => setForm({ ...form, ricePricePerKg: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Takaran Fitrah (kg / jiwa)
              </label>
              <input
                type="number"
                step={0.1}
                value={form.fitrahRiceKg}
                onChange={(e) => setForm({ ...form, fitrahRiceKg: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Kadar Zakat (%)
              </label>
              <input
                type="number"
                step={0.1}
                value={form.zakatRatePercent}
                onChange={(e) => setForm({ ...form, zakatRatePercent: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Porsi Hak Amil (%)
              </label>
              <input
                type="number"
                step={0.5}
                max={25}
                value={form.amilSharePercent}
                onChange={(e) => setForm({ ...form, amilSharePercent: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Info Rekening Transfer Resmi
              </label>
              <input
                type="text"
                value={form.bankInfo}
                onChange={(e) => setForm({ ...form, bankInfo: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Label QRIS Lembaga
              </label>
              <input
                type="text"
                value={form.qrisLabel}
                onChange={(e) => setForm({ ...form, qrisLabel: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px]"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Parameter Dinamis</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'pengguna' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <th className="py-3.5 px-5">Nama Pengguna</th>
                  <th className="py-3.5 px-5">Peran Saat Ini</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Ubah Hak Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3.5 px-5 font-semibold text-slate-900">{u.displayName}</td>
                    <td className="py-3.5 px-5 text-[#064E3B] font-semibold">
                      {ROLE_LABELS[u.role]}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className={u.isActive ? 'text-[#047857]' : 'text-red-700'}>
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <select
                          value={u.role}
                          onChange={(e) =>
                            onUpdateUserRole(u, e.target.value as UserRole, u.isActive)
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white min-h-[36px]"
                        >
                          {Object.entries(ROLE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onUpdateUserRole(u, u.role, !u.isActive)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 min-h-[36px]"
                        >
                          {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'program' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddProgram}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-display font-bold text-slate-900">
              Tambah Program ZIS Baru
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input
                type="text"
                required
                value={progTitle}
                onChange={(e) => setProgTitle(e.target.value)}
                placeholder="Judul Program"
                className="md:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <select
                value={progType}
                onChange={(e) => setProgType(e.target.value as 'zakat' | 'infak_sedekah')}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="zakat">Pos Dana Zakat</option>
                <option value="infak_sedekah">Pos Infak & Sedekah</option>
              </select>
              <input
                type="number"
                min={100000}
                step={1000000}
                value={progTarget}
                onChange={(e) => setProgTarget(Number(e.target.value))}
                placeholder="Target Rp"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={progCategory}
                onChange={(e) => setProgCategory(e.target.value)}
                placeholder="Kategori"
                className="sm:w-56 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={progDesc}
                onChange={(e) => setProgDesc(e.target.value)}
                placeholder="Deskripsi singkat program..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold min-h-[44px]"
              >
                Simpan Program
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {programs.map((p) => (
              <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-semibold text-[#047857]">
                  {p.fundType === 'zakat' ? 'Pos Zakat' : 'Pos Infak & Sedekah'} · {p.category}
                </p>
                <h3 className="text-base font-display font-bold text-slate-900 mt-1">{p.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                <p className="text-sm font-mono font-semibold text-slate-800 mt-3 tabular-nums">
                  Terkumpul: {formatRupiah(p.collectedAmount)} / {formatRupiah(p.targetAmount)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-display font-bold text-slate-900">
              Catatan Jejak Audit (Tidak Dapat Dihapus)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Pelaku & Peran</th>
                  <th className="py-3 px-4">Aksi</th>
                  <th className="py-3 px-4">Ringkasan Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                      {log.createdAt.slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-slate-900">{log.actorName}</span>{' '}
                      <span className="text-xs text-slate-500">({log.actorRole})</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#064E3B] font-semibold">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
