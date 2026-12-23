import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Search,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  ASNAF_LABELS,
  AsnafCategory,
  BUCKET_LABELS,
  DISTRIBUTION_STATUS_LABELS,
  Distribution,
  DistributionStatus,
  FundBalance,
  LedgerBucket,
  Mustahik,
  Program,
  SURVEY_STATUS_LABELS,
  SurveyStatus,
  UserRole,
} from '../types/zis';
import { formatKg, formatRupiah, formatTanggalPendek } from '../lib/format';

interface MustahikDistributionModuleProps {
  effectiveRole: UserRole;
  mustahikList: Mustahik[];
  distributions: Distribution[];
  programs: Program[];
  balances: FundBalance[];
  onSaveMustahik: (
    input: Omit<Mustahik, 'id' | 'maskedName' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onCreateDistribution: (payload: {
    mustahik: Mustahik;
    program?: Program;
    ledgerBucket: LedgerBucket;
    amountIdr: number;
    riceKg: number;
    purpose: string;
  }) => Promise<void>;
  onTransitionDistribution: (
    dist: Distribution,
    nextStatus: DistributionStatus,
    notes?: string,
    cancelReason?: string
  ) => Promise<void>;
}

export const MustahikDistributionModule: React.FC<MustahikDistributionModuleProps> = ({
  effectiveRole,
  mustahikList,
  distributions,
  programs,
  balances,
  onSaveMustahik,
  onCreateDistribution,
  onTransitionDistribution,
}) => {
  const [subTab, setSubTab] = useState<'penyaluran' | 'mustahik'>('penyaluran');
  const [searchTerm, setSearchTerm] = useState('');
  const [showDistForm, setShowDistForm] = useState(false);
  const [showMustahikForm, setShowMustahikForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Mustahik form
  const [editMusId, setEditMusId] = useState<string | undefined>(undefined);
  const [musName, setMusName] = useState('');
  const [musNik, setMusNik] = useState('');
  const [musAsnaf, setMusAsnaf] = useState<AsnafCategory>('fakir');
  const [musPhone, setMusPhone] = useState('');
  const [musAddress, setMusAddress] = useState('');
  const [musDependents, setMusDependents] = useState<number>(3);
  const [musSurvey, setMusSurvey] = useState<SurveyStatus>('menunggu');
  const [musNotes, setMusNotes] = useState('');

  // Distribution form
  const [distMustahikId, setDistMustahikId] = useState(mustahikList[0]?.id || '');
  const [distBucket, setDistBucket] = useState<LedgerBucket>('zakat');
  const [distProgramId, setDistProgramId] = useState(programs[0]?.id || '');
  const [distAmount, setDistAmount] = useState<number>(1000000);
  const [distRiceKg, setDistRiceKg] = useState<number>(0);
  const [distPurpose, setDistPurpose] = useState('');

  // Cancel modal
  const [cancelDist, setCancelDist] = useState<Distribution | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const canAmil = effectiveRole === 'admin' || effectiveRole === 'amil';
  const canApprove = effectiveRole === 'admin' || effectiveRole === 'pimpinan';

  const selectedBucketBalance = balances.find((b) => b.bucket === distBucket);

  const filteredDist = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return distributions;
    return distributions.filter(
      (d) =>
        d.distCode.toLowerCase().includes(q) ||
        d.mustahikName.toLowerCase().includes(q) ||
        ASNAF_LABELS[d.asnafCategory].toLowerCase().includes(q)
    );
  }, [distributions, searchTerm]);

  const filteredMustahik = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return mustahikList;
    return mustahikList.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        ASNAF_LABELS[m.asnafCategory].toLowerCase().includes(q) ||
        (m.address || '').toLowerCase().includes(q)
    );
  }, [mustahikList, searchTerm]);

  const openEditMustahik = (m: Mustahik) => {
    setEditMusId(m.id);
    setMusName(m.fullName);
    setMusNik(m.nikMasked || '');
    setMusAsnaf(m.asnafCategory);
    setMusPhone(m.phone || '');
    setMusAddress(m.address || '');
    setMusDependents(m.familyDependents || 1);
    setMusSurvey(m.surveyStatus);
    setMusNotes(m.surveyNotes || '');
    setShowMustahikForm(true);
    setSubTab('mustahik');
  };

  const handleSaveMustahik = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!musName.trim()) {
      setErrorMsg('Nama mustahik wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      await onSaveMustahik({
        id: editMusId,
        fullName: musName.trim(),
        nikMasked: musNik.trim(),
        asnafCategory: musAsnaf,
        phone: musPhone.trim(),
        address: musAddress.trim(),
        familyDependents: musDependents,
        surveyStatus: musSurvey,
        surveyNotes: musNotes.trim(),
      });
      setEditMusId(undefined);
      setMusName('');
      setMusNik('');
      setMusPhone('');
      setMusAddress('');
      setMusNotes('');
      setShowMustahikForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data mustahik.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitDist = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const target = mustahikList.find((m) => m.id === distMustahikId);
    if (!target) {
      setErrorMsg('Silakan pilih mustahik penerima.');
      return;
    }
    if (distAmount <= 0 && distRiceKg <= 0) {
      setErrorMsg('Isi nominal rupiah atau jumlah beras yang akan disalurkan.');
      return;
    }
    setBusy(true);
    try {
      const prog = programs.find((p) => p.id === distProgramId);
      await onCreateDistribution({
        mustahik: target,
        program: prog,
        ledgerBucket: distBucket,
        amountIdr: distAmount,
        riceKg: distRiceKg,
        purpose: distPurpose.trim(),
      });
      setDistPurpose('');
      setShowDistForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pengajuan ditolak aturan bisnis.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelDist) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await onTransitionDistribution(cancelDist, 'dibatalkan', undefined, cancelReason.trim());
      setCancelDist(null);
      setCancelReason('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membatalkan penyaluran.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">
            Data Mustahik (8 Asnaf) & Penyaluran
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Survei kelayakan mustahik serta alur penyaluran berjenjang: Pengajuan → Verifikasi → Persetujuan Pimpinan → Pencairan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSubTab('penyaluran')}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold min-h-[40px] ${
                subTab === 'penyaluran' ? 'bg-[#064E3B] text-white' : 'text-slate-600'
              }`}
            >
              Penyaluran ({distributions.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('mustahik')}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold min-h-[40px] ${
                subTab === 'mustahik' ? 'bg-[#064E3B] text-white' : 'text-slate-600'
              }`}
            >
              Mustahik ({mustahikList.length})
            </button>
          </div>

          {canAmil && subTab === 'penyaluran' && (
            <button
              type="button"
              onClick={() => setShowDistForm(!showDistForm)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Ajukan Penyaluran</span>
            </button>
          )}
          {canAmil && subTab === 'mustahik' && (
            <button
              type="button"
              onClick={() => {
                setEditMusId(undefined);
                setMusName('');
                setShowMustahikForm(!showMustahikForm);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Mustahik</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Fund Balance Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {balances.map((b) => (
          <div key={b.bucket} className="bg-white border border-slate-200 rounded-2xl p-4">
            <p className="text-xs text-slate-500">{b.label}</p>
            <div className="flex items-baseline justify-between mt-1">
              <p className="text-lg font-mono font-bold text-[#064E3B] tabular-nums">
                {formatRupiah(b.currentBalanceIdr)}
              </p>
              {b.riceStockKg > 0 && (
                <span className="text-xs font-mono font-semibold text-[#B45309]">
                  Beras: {formatKg(b.riceStockKg)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* New Distribution Form */}
      {showDistForm && canAmil && subTab === 'penyaluran' && (
        <form
          onSubmit={handleSubmitDist}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-display font-bold text-slate-900">
              Pengajuan Penyaluran Baru
            </h2>
            <span className="text-xs text-slate-500">
              Saldo pos terpilih: {formatRupiah(selectedBucketBalance?.currentBalanceIdr || 0)} · Beras:{' '}
              {formatKg(selectedBucketBalance?.riceStockKg || 0)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Mustahik Penerima *
              </label>
              <select
                value={distMustahikId}
                onChange={(e) => setDistMustahikId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {mustahikList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} — {ASNAF_LABELS[m.asnafCategory]} ({SURVEY_STATUS_LABELS[m.surveyStatus]})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Pos Sumber Dana *
              </label>
              <select
                value={distBucket}
                onChange={(e) => setDistBucket(e.target.value as LedgerBucket)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(BUCKET_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Program Terkait
              </label>
              <select
                value={distProgramId}
                onChange={(e) => setDistProgramId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Penyaluran Reguler</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Nominal Dana (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={distAmount}
                onChange={(e) => setDistAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Beras Fitrah (kg)
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={distRiceKg}
                onChange={(e) => setDistRiceKg(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Keperluan / Deskripsi *
              </label>
              <input
                type="text"
                required
                value={distPurpose}
                onChange={(e) => setDistPurpose(e.target.value)}
                placeholder="Contoh: Bantuan SPP & sembako bulanan"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDistForm(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold min-h-[44px]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px]"
            >
              {busy ? 'Mengirim...' : 'Ajukan ke Verifikasi'}
            </button>
          </div>
        </form>
      )}

      {/* New / Edit Mustahik Form */}
      {showMustahikForm && canAmil && subTab === 'mustahik' && (
        <form
          onSubmit={handleSaveMustahik}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-lg font-display font-bold text-slate-900">
            {editMusId ? 'Perbarui Data & Hasil Survei Mustahik' : 'Daftarkan Mustahik Baru'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={musName}
                onChange={(e) => setMusName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Kategori 8 Asnaf *
              </label>
              <select
                value={musAsnaf}
                onChange={(e) => setMusAsnaf(e.target.value as AsnafCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(ASNAF_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Status Survei Kelayakan *
              </label>
              <select
                value={musSurvey}
                onChange={(e) => setMusSurvey(e.target.value as SurveyStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(SURVEY_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                NIK (Disamarkan)
              </label>
              <input
                type="text"
                value={musNik}
                onChange={(e) => setMusNik(e.target.value)}
                placeholder="327501****0001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">Telepon</label>
              <input
                type="text"
                value={musPhone}
                onChange={(e) => setMusPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                Jumlah Tanggungan
              </label>
              <input
                type="number"
                min={1}
                value={musDependents}
                onChange={(e) => setMusDependents(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">Alamat</label>
              <input
                type="text"
                value={musAddress}
                onChange={(e) => setMusAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1">
              Catatan Survei Lapangan
            </label>
            <textarea
              rows={2}
              value={musNotes}
              onChange={(e) => setMusNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowMustahikForm(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold min-h-[44px]"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] min-h-[44px]"
            >
              {busy ? 'Menyimpan...' : 'Simpan Data Mustahik'}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari kode penyaluran, nama mustahik, atau asnaf..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
          />
        </div>
      </div>

      {subTab === 'penyaluran' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <th className="py-3.5 px-4">Kode</th>
                  <th className="py-3.5 px-4">Mustahik & Asnaf</th>
                  <th className="py-3.5 px-4">Pos Dana & Tujuan</th>
                  <th className="py-3.5 px-4 text-right">Nilai / Beras</th>
                  <th className="py-3.5 px-4">Status Tahapan</th>
                  <th className="py-3.5 px-4 text-right">Aksi Alur Kerja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredDist.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#064E3B] whitespace-nowrap">
                      <p>{d.distCode}</p>
                      <p className="text-[11px] text-slate-400 font-sans">
                        {formatTanggalPendek(d.txDate)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">{d.mustahikName}</p>
                      <p className="text-xs text-[#047857] font-medium">
                        Asnaf: {ASNAF_LABELS[d.asnafCategory]}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="text-xs font-semibold text-slate-700">
                        {BUCKET_LABELS[d.ledgerBucket]}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-2">{d.purpose}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {d.amountIdr > 0 ? formatRupiah(d.amountIdr) : ''}
                      {d.amountIdr > 0 && d.riceKg > 0 ? ' + ' : ''}
                      {d.riceKg > 0 ? formatKg(d.riceKg) : ''}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          d.status === 'dicairkan'
                            ? 'text-[#047857]'
                            : d.status === 'disetujui'
                            ? 'text-[#064E3B]'
                            : d.status === 'ditolak' || d.status === 'dibatalkan'
                            ? 'text-red-700'
                            : 'text-[#B45309]'
                        }`}
                      >
                        {DISTRIBUTION_STATUS_LABELS[d.status]}
                      </span>
                      {d.cancelReason && (
                        <p className="text-[11px] text-red-600 max-w-[180px] truncate">
                          Alasan: {d.cancelReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canAmil && d.status === 'diajukan' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onTransitionDistribution(d, 'diverifikasi')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 min-h-[38px]"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Verifikasi</span>
                          </button>
                        )}
                        {canApprove && d.status === 'diverifikasi' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                onTransitionDistribution(
                                  d,
                                  'disetujui',
                                  'Disetujui Pimpinan untuk pencairan.'
                                )
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#047857] min-h-[38px]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Setujui</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                onTransitionDistribution(d, 'ditolak', 'Ditolak oleh Pimpinan.')
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 min-h-[38px]"
                            >
                              Tolak
                            </button>
                          </>
                        )}
                        {canAmil && d.status === 'disetujui' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onTransitionDistribution(
                                d,
                                'dicairkan',
                                'Telah diserahkan kepada mustahik & didokumentasikan.'
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C59B27] text-slate-950 text-xs font-bold hover:bg-[#D9AE34] min-h-[38px]"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Cairkan Dana</span>
                          </button>
                        )}
                        {canAmil && d.status !== 'dibatalkan' && d.status !== 'ditolak' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelDist(d);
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
                ))}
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
                  <th className="py-3.5 px-4">Nama Mustahik</th>
                  <th className="py-3.5 px-4">8 Asnaf</th>
                  <th className="py-3.5 px-4">Tanggungan & Alamat</th>
                  <th className="py-3.5 px-4">Survei Kelayakan</th>
                  <th className="py-3.5 px-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMustahik.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">{m.fullName}</p>
                      <p className="text-xs text-slate-500">
                        Samar publik: {m.maskedName} · NIK: {m.nikMasked || '-'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#064E3B]">
                      {ASNAF_LABELS[m.asnafCategory]}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <p>{m.familyDependents || 1} jiwa · {m.address || '-'}</p>
                      <p className="text-xs text-slate-500">{m.surveyNotes}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          m.surveyStatus === 'layak'
                            ? 'text-[#047857]'
                            : m.surveyStatus === 'menunggu'
                            ? 'text-[#B45309]'
                            : 'text-red-700'
                        }`}
                      >
                        {SURVEY_STATUS_LABELS[m.surveyStatus]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {canAmil && (
                        <button
                          type="button"
                          onClick={() => openEditMustahik(m)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:text-[#064E3B] min-h-[38px]"
                        >
                          Ubah / Survei
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelDist && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-display font-bold text-slate-900">
              Batalkan Penyaluran {cancelDist.distCode}
            </h3>
            <p className="text-sm text-slate-600">
              Data penyaluran tidak dihapus. Jika dana sudah dicairkan, saldo pos akan otomatis dikembalikan dan dicatat pada jejak audit.
            </p>
            <textarea
              rows={3}
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Tuliskan alasan pembatalan minimal 5 karakter..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelDist(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold min-h-[42px]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2.5 rounded-xl bg-red-700 text-white text-sm font-semibold min-h-[42px]"
              >
                Konfirmasi Pembatalan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
