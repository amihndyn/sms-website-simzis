import React, { useMemo, useState } from 'react';
import { Calendar, Plus, ArrowUpRight, Clock } from 'lucide-react';
import {
  ASNAF_LABELS,
  Distribution,
  FundBalance,
  Mustahik,
  Program,
  ROLE_LABELS,
  Receipt,
  ScheduleItem,
  UserProfile,
  UserRole,
  ZisSettings,
} from '../types/zis';
import { formatKg, formatRupiah, formatTanggalIndo, todayIsoDate } from '../lib/format';

interface DashboardHomeProps {
  user: UserProfile;
  effectiveRole: UserRole;
  settings: ZisSettings;
  programs: Program[];
  receipts: Receipt[];
  distributions: Distribution[];
  mustahikList: Mustahik[];
  balances: FundBalance[];
  schedules: ScheduleItem[];
  onNavigate: (view: string) => void;
  onAddSchedule: (item: Omit<ScheduleItem, 'id' | 'createdAt' | 'createdBy'>) => Promise<void>;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  user,
  effectiveRole,
  settings,
  programs,
  receipts,
  distributions,
  mustahikList,
  balances,
  schedules,
  onNavigate,
  onAddSchedule,
}) => {
  const [selectedDay, setSelectedDay] = useState<string>(todayIsoDate());
  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [schedTitle, setSchedTitle] = useState('');
  const [schedTime, setSchedTime] = useState('09:00');
  const [schedCategory, setSchedCategory] = useState<'survei' | 'pencairan' | 'rapat' | 'pengumpulan'>('survei');
  const [bannerImgErr, setBannerImgErr] = useState(false);
  const [avatarImgErr, setAvatarImgErr] = useState(false);

  const verifiedReceipts = useMemo(
    () => receipts.filter((r) => r.status === 'terverifikasi'),
    [receipts]
  );
  const pendingReceiptsCount = useMemo(
    () => receipts.filter((r) => r.status === 'menunggu_verifikasi').length,
    [receipts]
  );
  const pendingApprovalCount = useMemo(
    () => distributions.filter((d) => d.status === 'diverifikasi' || d.status === 'diajukan').length,
    [distributions]
  );

  const totalIn = useMemo(
    () => balances.reduce((acc, b) => acc + b.totalInIdr, 0),
    [balances]
  );
  const totalOut = useMemo(
    () => balances.reduce((acc, b) => acc + b.totalOutIdr, 0),
    [balances]
  );
  const totalAvail = useMemo(
    () => balances.reduce((acc, b) => acc + b.currentBalanceIdr, 0),
    [balances]
  );
  const riceStock = useMemo(
    () => balances.reduce((acc, b) => acc + b.riceStockKg, 0),
    [balances]
  );

  const distributionPct = totalIn > 0 ? Math.min(100, Math.round((totalOut / totalIn) * 100)) : 0;

  // Build 7-day strip around today
  const weekDays = useMemo(() => {
    const base = new Date();
    const list: { iso: string; dayName: string; dayNum: number }[] = [];
    for (let i = -1; i < 6; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      list.push({
        iso,
        dayName: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(d),
        dayNum: d.getDate(),
      });
    }
    return list;
  }, []);

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim()) return;
    await onAddSchedule({
      title: schedTitle.trim(),
      date: selectedDay,
      time: schedTime,
      category: schedCategory,
    });
    setSchedTitle('');
    setShowAddSchedule(false);
  };

  // Donut SVG math
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (distributionPct / 100) * circumference;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Left 8 Columns (matching reference dashboard structure) */}
      <div className="xl:col-span-8 space-y-6">
        {/* Greeting Hero Banner */}
        <section className="bg-[#064E3B] text-white rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs text-emerald-100/90 mb-2">
                <Calendar className="w-3.5 h-3.5 text-[#FDE68A]" />
                <span>{formatTanggalIndo(todayIsoDate())}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold leading-snug">
                Assalamu&apos;alaikum, {user.displayName}
              </h1>
              <p className="text-sm text-emerald-100 mt-1.5 leading-relaxed">
                {effectiveRole === 'pimpinan'
                  ? `Terdapat ${pendingApprovalCount} pengajuan penyaluran yang menunggu peninjauan dan persetujuan Anda.`
                  : effectiveRole === 'muzaki'
                  ? 'Terima kasih telah menyalurkan zakat dan infak melalui UPZ SDIT Al-Ikhlas.'
                  : `Kelola penerimaan, survei 8 asnaf, dan penyaluran ZIS ${settings.institutionName} dengan amanah.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {effectiveRole === 'muzaki' ? (
                <button
                  type="button"
                  onClick={() => onNavigate('bayar_publik')}
                  className="px-4 py-2.5 rounded-xl bg-[#C59B27] text-slate-950 text-sm font-bold hover:bg-[#D9AE34] transition-colors min-h-[44px]"
                >
                  Tunaikan ZIS Baru
                </button>
              ) : effectiveRole === 'pimpinan' ? (
                <button
                  type="button"
                  onClick={() => onNavigate('penyaluran')}
                  className="px-4 py-2.5 rounded-xl bg-[#C59B27] text-slate-950 text-sm font-bold hover:bg-[#D9AE34] transition-colors min-h-[44px]"
                >
                  Tinjau Pengajuan Penyaluran ({pendingApprovalCount})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('penerimaan')}
                  className="px-4 py-2.5 rounded-xl bg-[#C59B27] text-slate-950 text-sm font-bold hover:bg-[#D9AE34] transition-colors min-h-[44px]"
                >
                  Catat Penerimaan Baru
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-5 relative min-h-[170px] bg-[#04392B]">
            {!bannerImgErr ? (
              <img
                src="/src/assets/images/banner_amil_ilustrasi_1798020607450.jpg"
                alt="Ilustrasi Pengurus Amil ZIS"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 text-emerald-100 text-sm">
                {settings.institutionName}
              </div>
            )}
          </div>
        </section>

        {/* 3 Sparkline Metric Cards (matching reference 3-card row) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Penerimaan Bersih
              </span>
              <button
                type="button"
                onClick={() => onNavigate(effectiveRole === 'muzaki' ? 'riwayat_saya' : 'penerimaan')}
                className="text-slate-400 hover:text-[#064E3B]"
                aria-label="Buka penerimaan"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-end gap-4">
              <svg viewBox="0 0 80 34" className="w-20 h-9 shrink-0" aria-hidden="true">
                <path
                  d="M 2 28 Q 20 8, 38 18 T 76 6"
                  fill="none"
                  stroke="#047857"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="76" cy="6" r="3" fill="#047857" />
              </svg>
              <div>
                <p className="text-xl font-mono font-bold text-slate-900 tabular-nums">
                  {formatRupiah(totalIn)}
                </p>
                <p className="text-xs text-[#047857] font-medium mt-0.5">
                  {verifiedReceipts.length} kuitansi terverifikasi
                </p>
              </div>
            </div>
          </div>

          {/* Card 2 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Penyaluran Cair
              </span>
              <button
                type="button"
                onClick={() => onNavigate('penyaluran')}
                className="text-slate-400 hover:text-[#064E3B]"
                aria-label="Buka penyaluran"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-end gap-4">
              <svg viewBox="0 0 80 34" className="w-20 h-9 shrink-0" aria-hidden="true">
                <path
                  d="M 2 26 Q 22 24, 42 14 T 76 10"
                  fill="none"
                  stroke="#C59B27"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="76" cy="10" r="3" fill="#C59B27" />
              </svg>
              <div>
                <p className="text-xl font-mono font-bold text-slate-900 tabular-nums">
                  {formatRupiah(totalOut)}
                </p>
                <p className="text-xs text-[#B45309] font-medium mt-0.5">
                  Stok beras: {formatKg(riceStock)}
                </p>
              </div>
            </div>
          </div>

          {/* Card 3 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Antrean Tugas
              </span>
              <button
                type="button"
                onClick={() => onNavigate(pendingReceiptsCount > 0 ? 'penerimaan' : 'penyaluran')}
                className="text-slate-400 hover:text-[#064E3B]"
                aria-label="Buka antrean"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-end gap-4">
              <svg viewBox="0 0 80 34" className="w-20 h-9 shrink-0" aria-hidden="true">
                <path
                  d="M 2 18 L 28 18 L 46 12 L 76 12"
                  fill="none"
                  stroke="#064E3B"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="76" cy="12" r="3" fill="#064E3B" />
              </svg>
              <div>
                <p className="text-xl font-mono font-bold text-slate-900 tabular-nums">
                  {pendingReceiptsCount + pendingApprovalCount} Berkas
                </p>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  {pendingReceiptsCount} bukti masuk · {pendingApprovalCount} penyaluran
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom 2-Column Analytics Row (Donut Chart + Progress Bars) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Donut Chart Card: Rasio Penyaluran & Saldo Terpisah */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-slate-900">
                Rasio Penyaluran & Saldo Pos
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="text-xs font-semibold text-[#064E3B] hover:underline"
              >
                Buku Besar →
              </button>
            </div>

            <div className="flex items-center gap-6">
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg className="w-32 h-32 -rotate-90" viewBox="0 0 128 128">
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="12"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke="#064E3B"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-mono font-bold text-slate-900 tabular-nums">
                    {distributionPct}%
                  </span>
                  <span className="text-[11px] text-slate-500">Tersalurkan</span>
                </div>
              </div>

              <div className="space-y-3 flex-1 min-w-0">
                {balances.map((b) => (
                  <div key={b.bucket}>
                    <p className="text-xs text-slate-500 truncate">{b.label}</p>
                    <p className="text-sm font-mono font-bold text-slate-900 tabular-nums">
                      {formatRupiah(b.currentBalanceIdr)}
                    </p>
                  </div>
                ))}
                <div className="pt-1 border-t border-slate-100">
                  <p className="text-xs text-slate-500">Total Saldo Aktif</p>
                  <p className="text-sm font-mono font-bold text-[#064E3B] tabular-nums">
                    {formatRupiah(totalAvail)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Progress Bars Card: Progres Program & Asnaf */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-slate-900">
                Capaian Program Aktif
              </h2>
              <span className="text-xs text-slate-500">{mustahikList.length} Mustahik</span>
            </div>

            <div className="space-y-4">
              {programs.slice(0, 3).map((prog, idx) => {
                const pct = Math.min(
                  100,
                  Math.round((prog.collectedAmount / Math.max(1, prog.targetAmount)) * 100)
                );
                const barColors = ['bg-[#064E3B]', 'bg-[#047857]', 'bg-[#C59B27]'];
                return (
                  <div key={prog.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm gap-3">
                      <span className="text-slate-700 font-medium truncate">{prog.title}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('penyaluran')}
              className="w-full py-2.5 px-4 rounded-xl border border-dashed border-slate-300 text-sm font-semibold text-[#064E3B] hover:bg-slate-50 transition-colors min-h-[44px]"
            >
              + Ajukan Penyaluran 8 Asnaf
            </button>
          </div>
        </section>

        {/* Asnaf Quick Breakdown */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-base font-display font-bold text-slate-900 mb-4">
            Sebaran Data Mustahik per 8 Asnaf
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(Object.keys(ASNAF_LABELS) as (keyof typeof ASNAF_LABELS)[]).map((asnaf) => {
              const count = mustahikList.filter((m) => m.asnafCategory === asnaf).length;
              const eligibleCount = mustahikList.filter(
                (m) => m.asnafCategory === asnaf && m.surveyStatus === 'layak'
              ).length;
              return (
                <div
                  key={asnaf}
                  className="p-3.5 rounded-xl bg-[#F5F7F6] border border-slate-200/80"
                >
                  <p className="text-xs font-semibold text-slate-600">{ASNAF_LABELS[asnaf]}</p>
                  <p className="text-lg font-mono font-bold text-slate-900 tabular-nums mt-1">
                    {count} Orang
                  </p>
                  <p className="text-[11px] text-[#047857] mt-0.5">{eligibleCount} layak survei</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Right Sidebar Column (matching reference right column: Profile Card + Calendar & Timeline) */}
      <aside className="xl:col-span-4 space-y-6">
        {/* Profile Card */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="bg-[#064E3B] px-5 py-3.5 flex items-center justify-between text-white">
            <span className="text-sm font-display font-bold tracking-wide">PROFIL PENGGUNA</span>
            <span className="text-xs text-[#FDE68A] font-medium">
              {ROLE_LABELS[effectiveRole]}
            </span>
          </div>
          <div className="p-5 space-y-5">
            <div className="flex items-center gap-4">
              {!avatarImgErr ? (
                <img
                  src={user.photoUrl || '/src/assets/images/avatar_pengurus_default_1798020625570.jpg'}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgErr(true)}
                  className="w-16 h-16 rounded-full object-cover border-2 border-[#C59B27]/40 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-[#064E3B] text-white flex items-center justify-center font-bold text-xl shrink-0">
                  {user.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-base font-display font-bold text-slate-900 truncate">
                  {user.displayName}
                </h3>
                <p className="text-xs font-semibold text-[#047857] uppercase tracking-wide mt-0.5">
                  {ROLE_LABELS[effectiveRole]}
                </p>
                <p className="text-xs text-slate-500 mt-1 truncate">{settings.institutionName}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
              <div>
                <p className="text-[11px] text-slate-500">Nisab Emas</p>
                <p className="text-sm font-mono font-bold text-slate-900 tabular-nums">
                  {settings.nisabGoldGrams}g
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Kadar Zakat</p>
                <p className="text-sm font-mono font-bold text-slate-900 tabular-nums">
                  {settings.zakatRatePercent}%
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Hak Amil</p>
                <p className="text-sm font-mono font-bold text-[#B45309] tabular-nums">
                  {settings.amilSharePercent}%
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Calendar & Operational Schedule Card */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="bg-[#064E3B] px-5 py-3.5 flex items-center justify-between text-white">
            <span className="text-sm font-display font-bold tracking-wide">AGENDA KEGIATAN ZIS</span>
            {(effectiveRole === 'admin' || effectiveRole === 'amil') && (
              <button
                type="button"
                onClick={() => setShowAddSchedule(!showAddSchedule)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#FDE68A] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Jadwal</span>
              </button>
            )}
          </div>

          <div className="p-5 space-y-5">
            {/* 7-Day Strip */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {weekDays.map((d) => {
                const isSelected = d.iso === selectedDay;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setSelectedDay(d.iso)}
                    className={`py-2 rounded-xl transition-colors flex flex-col items-center justify-center min-h-[54px] ${
                      isSelected
                        ? 'bg-[#064E3B] text-white'
                        : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="text-[11px] opacity-80">{d.dayName}</span>
                    <span className="text-sm font-mono font-bold tabular-nums mt-0.5">
                      {d.dayNum}
                    </span>
                  </button>
                );
              })}
            </div>

            {showAddSchedule && (
              <form
                onSubmit={handleSaveSchedule}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <input
                  type="text"
                  required
                  value={schedTitle}
                  onChange={(e) => setSchedTitle(e.target.value)}
                  placeholder="Nama kegiatan survei / pencairan..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={schedTime}
                    onChange={(e) => setSchedTime(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  />
                  <select
                    value={schedCategory}
                    onChange={(e) =>
                      setSchedCategory(
                        e.target.value as 'survei' | 'pencairan' | 'rapat' | 'pengumpulan'
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="survei">Survei</option>
                    <option value="pencairan">Pencairan</option>
                    <option value="rapat">Rapat</option>
                    <option value="pengumpulan">Konter ZIS</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold min-h-[40px]"
                >
                  Simpan Agenda ({selectedDay})
                </button>
              </form>
            )}

            {/* Schedule Timeline List */}
            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Agenda Terdekat
              </p>
              {schedules.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada agenda kegiatan tercatat.</p>
              ) : (
                schedules.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 py-2 border-b border-slate-100 last:border-0"
                  >
                    <div className="flex items-center gap-1 text-xs font-mono text-slate-500 tabular-nums shrink-0 pt-0.5">
                      <Clock className="w-3.5 h-3.5 text-[#C59B27]" />
                      <span>{item.time}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 leading-snug">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.date} · {item.category}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
