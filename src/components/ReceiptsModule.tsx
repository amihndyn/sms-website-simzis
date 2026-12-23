import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Plus,
  Search,
  Wheat,
  XCircle,
} from 'lucide-react';
import {
  BUCKET_LABELS,
  FUND_CATEGORY_LABELS,
  FundCategory,
  Muzaki,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Program,
  RECEIPT_STATUS_LABELS,
  Receipt,
  ReceiptStatus,
  UserRole,
  ZisSettings,
} from '../types/zis';
import { formatKg, formatRupiah, formatTanggalPendek } from '../lib/format';

interface ReceiptsModuleProps {
  effectiveRole: UserRole;
  settings: ZisSettings;
  programs: Program[];
  receipts: Receipt[];
  muzakiList: Muzaki[];
  onRecordReceipt: (payload: {
    muzakiName: string;
    muzakiPhone: string;
    fundCategory: FundCategory;
    program?: Program;
    paymentMethod: PaymentMethod;
    amountIdr: number;
    riceKg: number;
    notes: string;
    autoVerify: boolean;
  }) => Promise<void>;
  onVerifyReceipt: (receipt: Receipt) => Promise<void>;
  onCancelReceipt: (receipt: Receipt, reason: string) => Promise<void>;
  onDownloadReceipt: (receipt: Receipt) => void;
}

export const ReceiptsModule: React.FC<ReceiptsModuleProps> = ({
  effectiveRole,
  settings,
  programs,
  receipts,
  muzakiList,
  onRecordReceipt,
  onVerifyReceipt,
  onCancelReceipt,
  onDownloadReceipt,
}) => {
  const [subTab, setSubTab] = useState<'penerimaan' | 'muzaki'>('penerimaan');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | ReceiptStatus>('semua');
  const [showNewForm, setShowNewForm] = useState(false);

  // New receipt state
  const [muzakiName, setMuzakiName] = useState('');
  const [muzakiPhone, setMuzakiPhone] = useState('');
  const [fundCategory, setFundCategory] = useState<FundCategory>('zakat_maal');
  const [programId, setProgramId] = useState(programs[0]?.id || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [amountIdr, setAmountIdr] = useState<number>(1000000);
  const [riceKg, setRiceKg] = useState<number>(settings.fitrahRiceKg);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Proof & Cancel modals
  const [proofModalReceipt, setProofModalReceipt] = useState<Receipt | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Receipt | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const canModify = effectiveRole === 'admin' || effectiveRole === 'amil';

  const filteredReceipts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return receipts.filter((r) => {
      if (statusFilter !== 'semua' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.receiptNumber.toLowerCase().includes(q) ||
        r.muzakiName.toLowerCase().includes(q) ||
        (r.programTitle || '').toLowerCase().includes(q)
      );
    });
  }, [receipts, searchTerm, statusFilter]);

  const filteredMuzaki = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return muzakiList;
    return muzakiList.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.address || '').toLowerCase().includes(q)
    );
  }, [muzakiList, searchTerm]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!muzakiName.trim()) {
      setErrorMsg('Nama muzaki wajib diisi.');
      return;
    }
    if (paymentMethod === 'beras' && riceKg <= 0) {
      setErrorMsg('Berat beras harus lebih dari 0 kg.');
      return;
    }
    if (paymentMethod !== 'beras' && amountIdr < 1000) {
      setErrorMsg('Nominal minimal Rp1.000.');
      return;
    }
    setBusy(true);
    try {
      const prog = programs.find((p) => p.id === programId);
      await onRecordReceipt({
        muzakiName: muzakiName.trim(),
        muzakiPhone: muzakiPhone.trim(),
        fundCategory,
        program: prog,
        paymentMethod,
        amountIdr: paymentMethod === 'beras' ? 0 : amountIdr,
        riceKg: paymentMethod === 'beras' ? riceKg : 0,
        notes: notes.trim(),
        autoVerify: true,
      });
      setMuzakiName('');
      setMuzakiPhone('');
      setNotes('');
      setShowNewForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan penerimaan.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setErrorMsg('');
    if (cancelReason.trim().length < 5) {
      setErrorMsg('Alasan pembatalan minimal 5 karakter.');
      return;
    }
    setBusy(true);
    try {
      await onCancelReceipt(cancelTarget, cancelReason.trim());
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membatalkan transaksi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Penerimaan ZIS & Data Muzaki
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pencatatan penerimaan tunai, transfer, QRIS, beras fitrah, dan verifikasi kuitansi resmi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSubTab('penerimaan')}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold min-h-[40px] ${
                subTab === 'penerimaan' ? 'bg-[#064E3B] text-white' : 'text-slate-600'
              }`}
            >
              Transaksi Masuk ({receipts.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('muzaki')}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold min-h-[40px] ${
                subTab === 'muzaki' ? 'bg-[#064E3B] text-white' : 'text-slate-600'
              }`}
            >
              Data Muzaki ({muzakiList.length})
            </button>
          </div>

          {canModify && subTab === 'penerimaan' && (
            <button
              type="button"
              onClick={() => setShowNewForm(!showNewForm)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px] whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Penerimaan</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
          {errorMsg}
        </div>
      )}

      {showNewForm && canModify && subTab === 'penerimaan' && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-display font-bold text-slate-900">
              Catat Penerimaan Langsung (Konter / Tunai / Beras / Transfer)
            </h2>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="text-sm text-slate-500 hover:text-slate-800"
            >
              Tutup
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Nama Muzaki *
              </label>
              <input
                type="text"
                required
                value={muzakiName}
                onChange={(e) => setMuzakiName(e.target.value)}
                placeholder="Nama lengkap donatur"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                No. Telepon / WA
              </label>
              <input
                type="tel"
                value={muzakiPhone}
                onChange={(e) => setMuzakiPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Jenis Dana ZIS *
              </label>
              <select
                value={fundCategory}
                onChange={(e) => setFundCategory(e.target.value as FundCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(FUND_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Program Tujuan
              </label>
              <select
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Dana Umum ZIS</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Metode Pembayaran *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            {paymentMethod === 'beras' ? (
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  Berat Beras Fitrah (kg) *
                </label>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={riceKg}
                  onChange={(e) => setRiceKg(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  Nominal (Rp) *
                </label>
                <input
                  type="number"
                  min={1000}
                  step={10000}
                  value={amountIdr}
                  onChange={(e) => setAmountIdr(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan tambahan (mis. untuk 4 jiwa keluarga)..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] disabled:opacity-60 min-h-[44px]"
            >
              {busy ? 'Menyimpan...' : 'Simpan & Terbitkan Kuitansi'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              subTab === 'penerimaan'
                ? 'Cari nomor kuitansi, nama muzaki, program...'
                : 'Cari nama, telepon, atau alamat muzaki...'
            }
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
          />
        </div>

        {subTab === 'penerimaan' && (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'menunggu_verifikasi', label: 'Menunggu' },
                { id: 'terverifikasi', label: 'Terverifikasi' },
                { id: 'dibatalkan', label: 'Dibatalkan' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold min-h-[38px] ${
                  statusFilter === f.id
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {subTab === 'penerimaan' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <th className="py-3.5 px-4">No. Kuitansi</th>
                  <th className="py-3.5 px-4">Tanggal</th>
                  <th className="py-3.5 px-4">Muzaki & Jenis</th>
                  <th className="py-3.5 px-4">Metode</th>
                  <th className="py-3.5 px-4 text-right">Nilai / Beras</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Tidak ada transaksi penerimaan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredReceipts.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#064E3B] whitespace-nowrap">
                        {r.receiptNumber}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggalPendek(r.txDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{r.muzakiName}</p>
                        <p className="text-xs text-slate-500">
                          {FUND_CATEGORY_LABELS[r.fundCategory]} · {BUCKET_LABELS[r.ledgerBucket]}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {r.paymentMethod === 'beras' && (
                            <Wheat className="w-3.5 h-3.5 text-[#B45309]" />
                          )}
                          {PAYMENT_METHOD_LABELS[r.paymentMethod]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {r.paymentMethod === 'beras'
                          ? formatKg(r.riceKg)
                          : formatRupiah(r.amountIdr)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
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
                        {r.cancelReason && (
                          <p className="text-[11px] text-red-600 max-w-[180px] truncate">
                            Alasan: {r.cancelReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {r.proofUrl && (
                            <button
                              type="button"
                              onClick={() => setProofModalReceipt(r)}
                              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#064E3B] min-h-[38px]"
                              title="Lihat Bukti Transfer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDownloadReceipt(r)}
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#064E3B] min-h-[38px]"
                            title="Unduh Kuitansi PDF"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {canModify && r.status === 'menunggu_verifikasi' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onVerifyReceipt(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#047857] min-h-[38px]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Verifikasi</span>
                            </button>
                          )}
                          {canModify && r.status !== 'dibatalkan' && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelTarget(r);
                                setCancelReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 min-h-[38px]"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Batalkan</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <th className="py-3.5 px-5">Nama Muzaki</th>
                  <th className="py-3.5 px-5">Kategori</th>
                  <th className="py-3.5 px-5">Kontak</th>
                  <th className="py-3.5 px-5">Alamat</th>
                  <th className="py-3.5 px-5 text-right">Total Kontribusi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMuzaki.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 font-semibold text-slate-900">{m.fullName}</td>
                    <td className="py-3.5 px-5 text-slate-600 capitalize">
                      {m.muzakiType.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600">
                      {m.phone || '-'} · {m.email || '-'}
                    </td>
                    <td className="py-3.5 px-5 text-slate-600">{m.address || '-'}</td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#064E3B] tabular-nums">
                      {formatRupiah(m.totalContributionIdr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Proof Modal */}
      {proofModalReceipt && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-slate-900">
                Bukti Pembayaran — {proofModalReceipt.receiptNumber}
              </h3>
              <button
                type="button"
                onClick={() => setProofModalReceipt(null)}
                className="text-sm font-semibold text-slate-500 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
            <img
              src={proofModalReceipt.proofUrl}
              alt="Bukti transfer muzaki"
              className="w-full max-h-[60vh] object-contain rounded-xl border border-slate-200"
            />
          </div>
        </div>
      )}

      {/* Cancel Reason Modal (Audit Trail Rule) */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-display font-bold text-slate-900">
              Batalkan Transaksi {cancelTarget.receiptNumber}
            </h3>
            <p className="text-sm text-slate-600">
              Sesuai aturan audit amanah, transaksi tidak dihapus. Saldo akan dikoreksi otomatis dan alasan Anda dicatat dalam jejak audit.
            </p>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Alasan Pembatalan *
              </label>
              <textarea
                rows={3}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Contoh: Salah input nominal atau bukti transfer ganda..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 min-h-[42px]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 min-h-[42px]"
              >
                {busy ? 'Memproses...' : 'Konfirmasi Pembatalan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
