import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  CreditCard,
  Eye,
  HeartHandshake,
  LogIn,
  ShieldCheck,
  Upload,
  Wheat,
} from 'lucide-react';
import {
  ASNAF_LABELS,
  BUCKET_LABELS,
  FUND_CATEGORY_LABELS,
  FundCategory,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Program,
  PublicSummary,
  PublicTransparencyItem,
  Receipt,
  UserProfile,
  ZisSettings,
} from '../types/zis';
import { formatKg, formatRupiah, formatTanggalPendek } from '../lib/format';

export type PublicTab = 'beranda' | 'kalkulator' | 'bayar' | 'transparansi';

interface PublicPortalProps {
  activeTab: PublicTab;
  onChangeTab: (tab: PublicTab) => void;
  settings: ZisSettings;
  programs: Program[];
  summary: PublicSummary;
  transparencyItems: PublicTransparencyItem[];
  currentUser: UserProfile | null;
  onLoginClick: () => void;
  onOpenDashboard: () => void;
  onSubmitPayment: (payload: {
    muzakiName: string;
    muzakiPhone: string;
    fundCategory: FundCategory;
    program?: Program;
    paymentMethod: PaymentMethod;
    amountIdr: number;
    riceKg: number;
    notes: string;
    proofUrl: string;
  }) => Promise<Receipt | null>;
  onDownloadReceipt: (receipt: Receipt) => void;
}

type CalcType = 'fitrah' | 'maal' | 'penghasilan' | 'emas' | 'perdagangan';

export const PublicPortal: React.FC<PublicPortalProps> = ({
  activeTab,
  onChangeTab,
  settings,
  programs,
  summary,
  transparencyItems,
  currentUser,
  onLoginClick,
  onOpenDashboard,
  onSubmitPayment,
  onDownloadReceipt,
}) => {
  // Calculator States
  const [calcType, setCalcType] = useState<CalcType>('fitrah');
  const [jiwaCount, setJiwaCount] = useState<number>(4);
  const [fitrahMode, setFitrahMode] = useState<'uang' | 'beras'>('uang');

  const [maalSavings, setMaalSavings] = useState<number>(150000000);
  const [maalDebt, setMaalDebt] = useState<number>(10000000);

  const [monthlyIncome, setMonthlyIncome] = useState<number>(12000000);
  const [monthlyBonus, setMonthlyBonus] = useState<number>(2000000);
  const [incomePeriod, setIncomePeriod] = useState<'bulanan' | 'tahunan'>('bulanan');

  const [goldGrams, setGoldGrams] = useState<number>(100);

  const [tradeModal, setTradeModal] = useState<number>(120000000);
  const [tradeProfit, setTradeProfit] = useState<number>(35000000);
  const [tradeReceivable, setTradeReceivable] = useState<number>(15000000);
  const [tradeDebt, setTradeDebt] = useState<number>(20000000);

  // Payment Form States
  const [payName, setPayName] = useState<string>(currentUser?.displayName || '');
  const [payPhone, setPayPhone] = useState<string>('');
  const [payCategory, setPayCategory] = useState<FundCategory>('zakat_maal');
  const [payProgramId, setPayProgramId] = useState<string>(programs[0]?.id || '');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transfer');
  const [payAmount, setPayAmount] = useState<number>(2500000);
  const [payRiceKg, setPayRiceKg] = useState<number>(settings.fitrahRiceKg * 4);
  const [payNotes, setPayNotes] = useState<string>('');
  const [proofUrl, setProofUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<Receipt | null>(null);
  const [formError, setFormError] = useState<string>('');
  const [imgError, setImgError] = useState<boolean>(false);

  const nisabIdr = settings.nisabGoldGrams * settings.goldPricePerGram;
  const nisabMonthlyIdr = Math.round(nisabIdr / 12);

  const calcResult = useMemo(() => {
    const rate = settings.zakatRatePercent / 100;
    if (calcType === 'fitrah') {
      const totalKg = jiwaCount * settings.fitrahRiceKg;
      const totalIdr = Math.round(totalKg * settings.ricePricePerKg);
      return {
        eligible: jiwaCount > 0,
        nisabText: `${settings.fitrahRiceKg} kg beras / jiwa (atau ${formatRupiah(
          settings.fitrahRiceKg * settings.ricePricePerKg
        )})`,
        amountIdr: totalIdr,
        riceKg: totalKg,
        fundCategory: 'zakat_fitrah' as FundCategory,
        detail: `${jiwaCount} jiwa × ${settings.fitrahRiceKg} kg × ${formatRupiah(
          settings.ricePricePerKg
        )}/kg`,
      };
    }
    if (calcType === 'maal') {
      const net = Math.max(0, maalSavings - maalDebt);
      const eligible = net >= nisabIdr;
      return {
        eligible,
        nisabText: `Nisab ${settings.nisabGoldGrams}g emas = ${formatRupiah(nisabIdr)}`,
        amountIdr: eligible ? Math.round(net * rate) : 0,
        riceKg: 0,
        fundCategory: 'zakat_maal' as FundCategory,
        detail: `Harta bersih ${formatRupiah(net)} × ${settings.zakatRatePercent}%`,
      };
    }
    if (calcType === 'penghasilan') {
      const base = monthlyIncome + monthlyBonus;
      const threshold = incomePeriod === 'bulanan' ? nisabMonthlyIdr : nisabIdr;
      const totalBase = incomePeriod === 'bulanan' ? base : base * 12;
      const eligible = totalBase >= threshold;
      return {
        eligible,
        nisabText:
          incomePeriod === 'bulanan'
            ? `Nisab bulanan = ${formatRupiah(nisabMonthlyIdr)}`
            : `Nisab tahunan = ${formatRupiah(nisabIdr)}`,
        amountIdr: eligible ? Math.round(totalBase * rate) : 0,
        riceKg: 0,
        fundCategory: 'zakat_penghasilan' as FundCategory,
        detail: `Total penghasilan ${formatRupiah(totalBase)} × ${settings.zakatRatePercent}%`,
      };
    }
    if (calcType === 'emas') {
      const valueIdr = goldGrams * settings.goldPricePerGram;
      const eligible = goldGrams >= settings.nisabGoldGrams;
      return {
        eligible,
        nisabText: `Nisab emas = ${settings.nisabGoldGrams} gram (${formatRupiah(nisabIdr)})`,
        amountIdr: eligible ? Math.round(valueIdr * rate) : 0,
        riceKg: 0,
        fundCategory: 'zakat_emas' as FundCategory,
        detail: `${goldGrams} gram × ${formatRupiah(settings.goldPricePerGram)} × ${
          settings.zakatRatePercent
        }%`,
      };
    }
    // perdagangan
    const netTrade = Math.max(0, tradeModal + tradeProfit + tradeReceivable - tradeDebt);
    const eligible = netTrade >= nisabIdr;
    return {
      eligible,
      nisabText: `Nisab perdagangan = ${formatRupiah(nisabIdr)}`,
      amountIdr: eligible ? Math.round(netTrade * rate) : 0,
      riceKg: 0,
      fundCategory: 'zakat_perdagangan' as FundCategory,
      detail: `Aset wajib zakat ${formatRupiah(netTrade)} × ${settings.zakatRatePercent}%`,
    };
  }, [
    calcType,
    jiwaCount,
    maalSavings,
    maalDebt,
    monthlyIncome,
    monthlyBonus,
    incomePeriod,
    goldGrams,
    tradeModal,
    tradeProfit,
    tradeReceivable,
    tradeDebt,
    settings,
    nisabIdr,
    nisabMonthlyIdr,
  ]);

  const handleUseCalculation = () => {
    setPayCategory(calcResult.fundCategory);
    if (calcType === 'fitrah' && fitrahMode === 'beras') {
      setPayMethod('beras');
      setPayRiceKg(calcResult.riceKg);
      setPayAmount(0);
    } else {
      setPayMethod('transfer');
      setPayAmount(calcResult.amountIdr);
    }
    setPayNotes(`Hasil kalkulator ${FUND_CATEGORY_LABELS[calcResult.fundCategory]} (${calcResult.detail})`);
    onChangeTab('bayar');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1500000) {
      setFormError('Ukuran gambar maksimal 1,5 MB. Silakan pilih file yang lebih kecil.');
      return;
    }
    setFormError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setProofUrl(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!payName.trim()) {
      setFormError('Mohon isi nama lengkap Muzaki / Donatur.');
      return;
    }
    if (payMethod === 'beras' && payRiceKg <= 0) {
      setFormError('Mohon isi berat beras fitrah minimal 1 kg.');
      return;
    }
    if (payMethod !== 'beras' && payAmount < 1000) {
      setFormError('Nominal pembayaran minimal Rp1.000.');
      return;
    }

    setSubmitting(true);
    try {
      const selectedProg = programs.find((p) => p.id === payProgramId);
      const res = await onSubmitPayment({
        muzakiName: payName.trim(),
        muzakiPhone: payPhone.trim(),
        fundCategory: payCategory,
        program: selectedProg,
        paymentMethod: payMethod,
        amountIdr: payMethod === 'beras' ? 0 : payAmount,
        riceKg: payMethod === 'beras' ? payRiceKg : 0,
        notes: payNotes,
        proofUrl,
      });
      if (res) {
        setSubmittedReceipt(res);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengirim pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F6] text-slate-900 flex flex-col">
      {/* Top Bar Contract: Brand — 4 Single-line Nav Links — 1 Primary Action */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onChangeTab('beranda')}
            className="text-lg sm:text-xl font-display font-bold tracking-tight text-[#064E3B] whitespace-nowrap shrink-0 text-left"
          >
            {settings.institutionName}
          </button>

          <nav className="hidden md:flex items-center gap-7 text-[15px] font-medium text-slate-600">
            {(
              [
                { id: 'beranda', label: 'Beranda' },
                { id: 'kalkulator', label: 'Kalkulator' },
                { id: 'bayar', label: 'Bayar ZIS' },
                { id: 'transparansi', label: 'Transparansi' },
              ] as { id: PublicTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === item.id
                    ? 'border-[#064E3B] text-[#064E3B] font-semibold'
                    : 'border-transparent hover:text-[#064E3B]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <span>Buka Dasbor</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onLoginClick}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk Akun</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Nav (compact <= 15% height cap) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 px-1 py-1.5">
        {(
          [
            { id: 'beranda', label: 'Beranda', icon: BookOpen },
            { id: 'kalkulator', label: 'Kalkulator', icon: Calculator },
            { id: 'bayar', label: 'Bayar ZIS', icon: CreditCard },
            { id: 'transparansi', label: 'Laporan', icon: Eye },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-xs font-medium min-h-[44px] ${
                active ? 'text-[#064E3B] bg-[#064E3B]/8 font-semibold' : 'text-slate-600'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
        {activeTab === 'beranda' && (
          <div className="space-y-10">
            {/* Hero Section */}
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between gap-6">
                <div>
                  <p className="text-sm font-medium text-[#047857] mb-3">
                    Layanan Resmi Zakat, Infak & Sedekah · {settings.institutionName}
                  </p>
                  <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 leading-tight [text-wrap:balance] mb-4">
                    Kelola Amanah ZIS dengan Transparan dan Terukur
                  </h1>
                  <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                    Memudahkan orang tua murid, guru, dan masyarakat sekitar {settings.institutionName} dalam menghitung zakat, menyalurkan infak dan sedekah, serta memantau penyaluran kepada 8 golongan asnaf yang berhak.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onChangeTab('bayar')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#064E3B] text-white font-semibold hover:bg-[#047857] transition-colors min-h-[46px]"
                  >
                    <HeartHandshake className="w-5 h-5 text-[#FDE68A]" />
                    <span>Tunaikan ZIS Sekarang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTab('kalkulator')}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-semibold hover:bg-slate-50 transition-colors min-h-[46px]"
                  >
                    <Calculator className="w-5 h-5 text-[#064E3B]" />
                    <span>Hitung Zakat Saya</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-full bg-[#064E3B]">
                {!imgError ? (
                  <img
                    src="/src/assets/images/hero_masjid_sdit_1798020607786.jpg"
                    alt={`Masjid dan Sekolah ${settings.institutionName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white/90">
                    <ShieldCheck className="w-12 h-12 text-[#C59B27] mb-3" />
                    <p className="font-display font-bold text-lg">{settings.institutionName}</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end p-6">
                  <div className="text-white">
                    <p className="text-xs text-[#FDE68A] font-medium">Sekretariat Pelayanan</p>
                    <p className="text-sm font-medium mt-0.5">{settings.institutionAddress}</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-Width 4-Column KPI Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="text-sm text-slate-500 mb-1">Total Dana Terhimpun</p>
                <p className="text-2xl font-mono font-bold text-[#064E3B] tabular-nums">
                  {formatRupiah(summary.totalCollectedIdr)}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  Dari {summary.muzakiCount} muzaki & donatur tercatat
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="text-sm text-slate-500 mb-1">Total Dana Tersalurkan</p>
                <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums">
                  {formatRupiah(summary.totalDistributedIdr)}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  Kepada {summary.mustahikCount} mustahik terverifikasi
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="text-sm text-slate-500 mb-1">Beras Fitrah Terhimpun</p>
                <p className="text-2xl font-mono font-bold text-[#B45309] tabular-nums">
                  {formatKg(summary.totalRiceCollectedKg)}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  Tersalurkan {formatKg(summary.totalRiceDistributedKg)} kepada mustahik
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="text-sm text-slate-500 mb-1">Saldo Siap Salur (Zakat & Infak)</p>
                <p className="text-2xl font-mono font-bold text-[#047857] tabular-nums">
                  {formatRupiah(summary.zakatBalanceIdr + summary.infakBalanceIdr)}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  Zakat {formatRupiah(summary.zakatBalanceIdr)} · Infak {formatRupiah(summary.infakBalanceIdr)}
                </p>
              </div>
            </section>

            {/* Active Programs */}
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-display font-bold text-slate-900">
                    Program ZIS Aktif {settings.institutionName}
                  </h2>
                  <p className="text-base text-slate-600 mt-1">
                    Pilih program kebaikan yang ingin Anda dukung secara amanah.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeTab('transparansi')}
                  className="text-sm font-semibold text-[#064E3B] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  Lihat Laporan Transparansi →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {programs.map((prog) => {
                  const pct = Math.min(
                    100,
                    Math.round((prog.collectedAmount / Math.max(1, prog.targetAmount)) * 100)
                  );
                  return (
                    <article
                      key={prog.id}
                      className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                          <span className="font-semibold text-[#047857]">
                            {prog.fundType === 'zakat' ? 'Pos Dana Zakat' : 'Pos Infak & Sedekah'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{prog.category}</span>
                        </div>
                        <h3 className="text-lg font-display font-bold text-slate-900 mb-2">
                          {prog.title}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">{prog.description}</p>
                      </div>

                      <div className="space-y-3">
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#064E3B] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(prog.collectedAmount)}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            Target {formatRupiah(prog.targetAmount)} ({pct}%)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPayProgramId(prog.id);
                            setPayCategory(prog.fundType === 'zakat' ? 'zakat_maal' : 'infak');
                            onChangeTab('bayar');
                          }}
                          className="w-full py-3 px-4 rounded-xl border border-[#064E3B] text-[#064E3B] font-semibold hover:bg-[#064E3B] hover:text-white transition-colors min-h-[44px]"
                        >
                          Salurkan ke Program Ini
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'kalkulator' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
                Kalkulator Zakat Lengkap
              </h1>
              <p className="text-base text-slate-600 mt-1">
                Menggunakan acuan resmi {settings.institutionName}: Harga emas{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(settings.goldPricePerGram)}/gram
                </span>{' '}
                · Beras{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(settings.ricePricePerKg)}/kg
                </span>{' '}
                · Kadar{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {settings.zakatRatePercent}%
                </span>
              </p>
            </div>

            {/* Segmented Control Tabs */}
            <div className="flex flex-wrap gap-2 bg-white border border-slate-200 p-2 rounded-2xl">
              {(
                [
                  { id: 'fitrah', label: 'Zakat Fitrah' },
                  { id: 'maal', label: 'Zakat Maal' },
                  { id: 'penghasilan', label: 'Zakat Penghasilan' },
                  { id: 'emas', label: 'Zakat Emas' },
                  { id: 'perdagangan', label: 'Zakat Perdagangan' },
                ] as { id: CalcType; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCalcType(t.id)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap shrink-0 ${
                    calcType === t.id
                      ? 'bg-[#064E3B] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                {calcType === 'fitrah' && (
                  <>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-2">
                        Jumlah Anggota Keluarga (Jiwa)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={jiwaCount}
                        onChange={(e) => setJiwaCount(Math.max(1, Number(e.target.value)))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-2">
                        Bentuk Penunaian
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setFitrahMode('uang')}
                          className={`py-3 px-4 rounded-xl border text-sm font-semibold min-h-[44px] ${
                            fitrahMode === 'uang'
                              ? 'border-[#064E3B] bg-[#064E3B]/5 text-[#064E3B]'
                              : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          Uang Pengganti Beras
                        </button>
                        <button
                          type="button"
                          onClick={() => setFitrahMode('beras')}
                          className={`py-3 px-4 rounded-xl border text-sm font-semibold min-h-[44px] flex items-center justify-center gap-2 ${
                            fitrahMode === 'beras'
                              ? 'border-[#064E3B] bg-[#064E3B]/5 text-[#064E3B]'
                              : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          <Wheat className="w-4 h-4" />
                          <span>Beras ({settings.fitrahRiceKg} kg/jiwa)</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {calcType === 'maal' && (
                  <>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-2">
                        Total Tabungan, Deposito & Harta Simpanan (1 Tahun / Haul)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500000}
                        value={maalSavings}
                        onChange={(e) => setMaalSavings(Math.max(0, Number(e.target.value)))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-2">
                        Utang Jatuh Tempo Saat Ini (Pengurang)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500000}
                        value={maalDebt}
                        onChange={(e) => setMaalDebt(Math.max(0, Number(e.target.value)))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                      />
                    </div>
                  </>
                )}

                {calcType === 'penghasilan' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setIncomePeriod('bulanan')}
                        className={`py-2.5 px-3 rounded-xl border text-sm font-semibold min-h-[44px] ${
                          incomePeriod === 'bulanan'
                            ? 'border-[#064E3B] bg-[#064E3B]/5 text-[#064E3B]'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        Hitung Per Bulan
                      </button>
                      <button
                        type="button"
                        onClick={() => setIncomePeriod('tahunan')}
                        className={`py-2.5 px-3 rounded-xl border text-sm font-semibold min-h-[44px] ${
                          incomePeriod === 'tahunan'
                            ? 'border-[#064E3B] bg-[#064E3B]/5 text-[#064E3B]'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        Hitung Per Tahun
                      </button>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-2">
                        Gaji / Penghasilan Bersih Bulanan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={250000}
                        value={monthlyIncome}
                        onChange={(e) => setMonthlyIncome(Math.max(0, Number(e.target.value)))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-2">
                        Tunjangan / Bonus Lainnya (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={100000}
                        value={monthlyBonus}
                        onChange={(e) => setMonthlyBonus(Math.max(0, Number(e.target.value)))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                      />
                    </div>
                  </>
                )}

                {calcType === 'emas' && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      Berat Emas Simpanan (gram)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={goldGrams}
                      onChange={(e) => setGoldGrams(Math.max(0, Number(e.target.value)))}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                    />
                    <p className="text-xs text-slate-500 mt-2">
                      Nilai taksiran saat ini: {formatRupiah(goldGrams * settings.goldPricePerGram)}
                    </p>
                  </div>
                )}

                {calcType === 'perdagangan' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Modal Diputar (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={tradeModal}
                        onChange={(e) => setTradeModal(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Keuntungan Bersih (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={tradeProfit}
                        onChange={(e) => setTradeProfit(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Piutang Lancar (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={tradeReceivable}
                        onChange={(e) => setTradeReceivable(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Utang Usaha Jatuh Tempo (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={tradeDebt}
                        onChange={(e) => setTradeDebt(Math.max(0, Number(e.target.value)))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Result Box */}
              <div className="lg:col-span-5 bg-[#064E3B] text-white rounded-2xl p-6 flex flex-col justify-between gap-6">
                <div>
                  <p className="text-xs font-medium text-[#FDE68A] mb-1">Hasil Perhitungan Zakat</p>
                  <p className="text-sm text-emerald-100 mb-5">{calcResult.nisabText}</p>

                  {calcResult.eligible ? (
                    <div className="space-y-2">
                      <p className="text-sm text-emerald-100">Kewajiban Zakat Anda:</p>
                      <p className="text-3xl font-mono font-bold text-[#FDE68A] tabular-nums">
                        {calcType === 'fitrah' && fitrahMode === 'beras'
                          ? formatKg(calcResult.riceKg)
                          : formatRupiah(calcResult.amountIdr)}
                      </p>
                      <p className="text-xs text-emerald-100/90 pt-1">{calcResult.detail}</p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-white/10 text-sm text-emerald-50">
                      Harta Anda belum mencapai batas nisab wajib zakat. Anda tetap dapat berniat Infak atau Sedekah untuk keberkahan harta.
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleUseCalculation}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#C59B27] text-slate-950 font-bold hover:bg-[#D9AE34] transition-colors min-h-[46px]"
                >
                  {calcResult.eligible ? 'Tunaikan Zakat Ini →' : 'Salurkan sebagai Infak →'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'bayar' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
                Formulir Pembayaran ZIS
              </h1>
              <p className="text-base text-slate-600 mt-1">
                Lengkapi data pembayaran dan unggah bukti transfer agar Amil segera menerbitkan kuitansi resmi.
              </p>
            </div>

            {submittedReceipt ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#064E3B] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-display font-bold text-slate-900">
                  Pembayaran ZIS Berhasil Dicatat
                </h2>
                <p className="text-slate-600 max-w-md mx-auto">
                  Nomor Transaksi Anda:{' '}
                  <span className="font-mono font-bold text-[#064E3B]">
                    {submittedReceipt.receiptNumber}
                  </span>
                  . Status saat ini menunggu verifikasi Petugas Amil.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => onDownloadReceipt(submittedReceipt)}
                    className="px-5 py-3 rounded-xl bg-[#064E3B] text-white font-semibold hover:bg-[#047857] min-h-[44px]"
                  >
                    Unduh Kuitansi Sementara (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedReceipt(null)}
                    className="px-5 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 min-h-[44px]"
                  >
                    Buat Pembayaran Baru
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handlePaymentSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
              >
                {/* Bank & QRIS Info Box */}
                <div className="p-4 rounded-xl bg-[#064E3B]/5 border border-[#064E3B]/15 text-sm space-y-1">
                  <p className="font-semibold text-[#064E3B]">Tujuan Transfer Resmi:</p>
                  <p className="text-slate-800 font-medium">{settings.bankInfo}</p>
                  <p className="text-slate-600">{settings.qrisLabel}</p>
                </div>

                {formError && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Nama Lengkap Muzaki / Donatur *
                    </label>
                    <input
                      type="text"
                      required
                      value={payName}
                      onChange={(e) => setPayName(e.target.value)}
                      placeholder="Contoh: H. Ahmad Fauzi"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Nomor WhatsApp / Telepon
                    </label>
                    <input
                      type="tel"
                      value={payPhone}
                      onChange={(e) => setPayPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Jenis ZIS *
                    </label>
                    <select
                      value={payCategory}
                      onChange={(e) => setPayCategory(e.target.value as FundCategory)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base bg-white"
                    >
                      {Object.entries(FUND_CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Program Pilihan
                    </label>
                    <select
                      value={payProgramId}
                      onChange={(e) => setPayProgramId(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base bg-white"
                    >
                      <option value="">Dana Umum ZIS {settings.institutionName}</option>
                      {programs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Metode Penunaian *
                    </label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base bg-white"
                    >
                      {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  {payMethod === 'beras' ? (
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Berat Beras Fitrah (kg) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        step={0.5}
                        value={payRiceKg}
                        onChange={(e) => setPayRiceKg(Number(e.target.value))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Nominal Pembayaran (Rp) *
                      </label>
                      <input
                        type="number"
                        min={1000}
                        step={10000}
                        value={payAmount}
                        onChange={(e) => setPayAmount(Number(e.target.value))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-mono tabular-nums"
                      />
                    </div>
                  )}
                </div>

                {payMethod !== 'tunai' && payMethod !== 'beras' && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Unggah Bukti Transfer / QRIS
                    </label>
                    <label className="flex items-center justify-center gap-3 px-4 py-5 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#064E3B] cursor-pointer text-sm text-slate-600">
                      <Upload className="w-5 h-5 text-[#064E3B]" />
                      <span>{proofUrl ? 'Bukti terlampir (klik untuk ganti)' : 'Pilih foto struk / tangkapan layar'}</span>
                      <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                    </label>
                    {proofUrl && (
                      <img
                        src={proofUrl}
                        alt="Pratinjau bukti transfer"
                        className="mt-3 max-h-48 rounded-xl border border-slate-200 object-contain"
                      />
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Doa / Catatan Tambahan
                  </label>
                  <textarea
                    rows={2}
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Tuliskan niat atau keterangan jiwa zakat fitrah..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {currentUser
                      ? `Masuk sebagai ${currentUser.displayName}`
                      : 'Saat mengirim, silakan masuk terlebih dahulu menggunakan akun Muzaki agar kuitansi tersimpan.'}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-3.5 rounded-xl bg-[#064E3B] text-white font-semibold hover:bg-[#047857] disabled:opacity-60 min-h-[46px] whitespace-nowrap"
                  >
                    {submitting ? 'Mengirim...' : 'Kirim Pembayaran ZIS'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {activeTab === 'transparansi' && (
          <div className="space-y-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">
                Laporan Transparansi Publik
              </h1>
              <p className="text-base text-slate-600 mt-1">
                Ringkasan pembukuan terpisah dan penyaluran dana ZIS {settings.institutionName}. Demi menjaga kehormatan mustahik, nama penerima disamarkan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="text-sm text-slate-500">Saldo Pos Dana Zakat</p>
                <p className="text-2xl font-mono font-bold text-[#064E3B] tabular-nums mt-1">
                  {formatRupiah(summary.zakatBalanceIdr)}
                </p>
                <p className="text-xs text-slate-500 mt-2">Khusus 8 golongan asnaf</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="text-sm text-slate-500">Saldo Pos Infak & Sedekah</p>
                <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-1">
                  {formatRupiah(summary.infakBalanceIdr)}
                </p>
                <p className="text-xs text-slate-500 mt-2">Sarana dakwah, pendidikan & sosial</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <p className="text-sm text-slate-500">Saldo Pos Hak Amil ({settings.amilSharePercent}%)</p>
                <p className="text-2xl font-mono font-bold text-[#B45309] tabular-nums mt-1">
                  {formatRupiah(summary.amilBalanceIdr)}
                </p>
                <p className="text-xs text-slate-500 mt-2">Operasional amanah pengelolaan ZIS</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-slate-900">
                  Riwayat Penyaluran Tersalurkan (Identitas Tersamarkan)
                </h2>
                <span className="text-xs text-slate-500">
                  Menampilkan {transparencyItems.length} penyaluran
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <th className="py-3.5 px-5">Tanggal</th>
                      <th className="py-3.5 px-5">Penerima (Tersamarkan)</th>
                      <th className="py-3.5 px-5">Kategori Asnaf</th>
                      <th className="py-3.5 px-5">Pos Dana</th>
                      <th className="py-3.5 px-5">Program</th>
                      <th className="py-3.5 px-5 text-right">Nilai Disalurkan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {transparencyItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatTanggalPendek(item.txDate)}
                        </td>
                        <td className="py-3.5 px-5 font-medium text-slate-900">
                          {item.maskedRecipient}
                        </td>
                        <td className="py-3.5 px-5 text-slate-700">
                          {ASNAF_LABELS[item.asnafCategory]}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">
                          {BUCKET_LABELS[item.ledgerBucket]}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600">{item.programTitle}</td>
                        <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#064E3B] tabular-nums whitespace-nowrap">
                          {item.amountIdr > 0 ? formatRupiah(item.amountIdr) : ''}
                          {item.amountIdr > 0 && item.riceKg > 0 ? ' + ' : ''}
                          {item.riceKg > 0 ? formatKg(item.riceKg) : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            © 2026 {settings.institutionName} · Pengelolaan Zakat, Infak & Sedekah Amanah
          </span>
          <span>{settings.institutionPhone}</span>
        </div>
      </footer>
    </div>
  );
};
