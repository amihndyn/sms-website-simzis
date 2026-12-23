/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  FileBarChart2,
  HandHeart,
  History,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Receipt as ReceiptIcon,
  Settings,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  SAMPLE_AUDIT_LOGS,
  SAMPLE_BALANCES,
  SAMPLE_DISTRIBUTIONS,
  SAMPLE_LEDGER,
  SAMPLE_MUSTAHIK,
  SAMPLE_MUZAKI,
  SAMPLE_PROGRAMS,
  SAMPLE_PUBLIC_SUMMARY,
  SAMPLE_PUBLIC_TRANSPARENCY,
  SAMPLE_RECEIPTS,
  SAMPLE_SCHEDULES,
} from './data/seedData';
import { ROLE_ACCOUNT_PRESETS, auth, testConnection } from './lib/firebase';
import { downloadReceiptPdf } from './lib/exportUtils';
import {
  cancelReceiptWithReason,
  createDistributionRequest,
  createReceiptRecord,
  ensureUserProfile,
  fetchMuzakiReceipts,
  fetchPublicSnapshot,
  fetchStaffDashboardData,
  loginWithRoleCredentials,
  registerMuzakiAccount,
  saveMustahikRecord,
  saveProgramRecord,
  saveScheduleRecord,
  seedSampleData,
  transitionDistributionStatus,
  updateSettingsParams,
  updateUserRoleByAdmin,
  verifyPendingReceipt,
} from './lib/zisService';
import {
  AuditLog,
  Distribution,
  DistributionStatus,
  FundBalance,
  FundCategory,
  LedgerEntry,
  Mustahik,
  Muzaki,
  PaymentMethod,
  Program,
  PublicSummary,
  PublicTransparencyItem,
  ROLE_LABELS,
  Receipt,
  ScheduleItem,
  UserProfile,
  UserRole,
  ZisSettings,
} from './types/zis';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicPortal, PublicTab } from './components/PublicPortal';
import { DashboardHome } from './components/DashboardHome';
import { ReceiptsModule } from './components/ReceiptsModule';
import { MustahikDistributionModule } from './components/MustahikDistributionModule';
import {
  AdminSettingsView,
  MuzakiHistoryView,
  ReportsView,
} from './components/ReportsSettingsModule';

type AppMode = 'public' | 'login' | 'dashboard';
type DashView =
  | 'ringkasan'
  | 'penerimaan'
  | 'penyaluran'
  | 'laporan'
  | 'riwayat_saya'
  | 'pengaturan';

function formatAuthErrorIndonesian(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'Metode login Email/Password belum diaktifkan di Firebase Console. Buka Firebase Console -> Authentication -> Sign-in method -> aktifkan Email/Password.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Email atau kata sandi salah. Periksa kembali atau gunakan tombol masuk peran di samping.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk Akun.';
  }
  if (code === 'auth/weak-password') {
    return 'Kata sandi minimal 6 karakter.';
  }
  return msg || 'Gagal masuk ke sistem.';
}

function MainApp() {
  const [appMode, setAppMode] = useState<AppMode>('public');
  const [publicTab, setPublicTab] = useState<PublicTab>('beranda');
  const [dashView, setDashView] = useState<DashView>('ringkasan');

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [rolePreview, setRolePreview] = useState<UserRole | null>(null);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [isDbSeeded, setIsDbSeeded] = useState(true);
  const [toastMsg, setToastMsg] = useState('');

  // Email/Password Login & Register States
  const [loginTab, setLoginTab] = useState<'masuk' | 'daftar'>('masuk');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Data States
  const [settings, setSettings] = useState<ZisSettings>(DEFAULT_SETTINGS);
  const [programs, setPrograms] = useState<Program[]>(SAMPLE_PROGRAMS);
  const [publicSummary, setPublicSummary] = useState<PublicSummary>(SAMPLE_PUBLIC_SUMMARY);
  const [transparencyItems, setTransparencyItems] = useState<PublicTransparencyItem[]>(
    SAMPLE_PUBLIC_TRANSPARENCY
  );
  const [muzakiList, setMuzakiList] = useState<Muzaki[]>(SAMPLE_MUZAKI);
  const [mustahikList, setMustahikList] = useState<Mustahik[]>(SAMPLE_MUSTAHIK);
  const [receipts, setReceipts] = useState<Receipt[]>(SAMPLE_RECEIPTS);
  const [distributions, setDistributions] = useState<Distribution[]>(SAMPLE_DISTRIBUTIONS);
  const [balances, setBalances] = useState<FundBalance[]>(SAMPLE_BALANCES);
  const [ledger, setLedger] = useState<LedgerEntry[]>(SAMPLE_LEDGER);
  const [schedules, setSchedules] = useState<ScheduleItem[]>(SAMPLE_SCHEDULES);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(SAMPLE_AUDIT_LOGS);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [muzakiOwnReceipts, setMuzakiOwnReceipts] = useState<Receipt[]>([]);

  const effectiveRole: UserRole =
    currentUser?.role === 'admin' && rolePreview ? rolePreview : currentUser?.role || 'muzaki';

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const refreshPublic = useCallback(async () => {
    try {
      const snap = await fetchPublicSnapshot();
      setSettings(snap.settings);
      setPrograms(snap.programs);
      setPublicSummary(snap.summary);
      setTransparencyItems(snap.transparencyItems);
      setIsDbSeeded(snap.isSeeded);
    } catch {
      // Keep fallback sample preview cleanly
    }
  }, []);

  const refreshAuthenticatedData = useCallback(async (profile: UserProfile) => {
    setLoadingData(true);
    try {
      if (profile.role === 'muzaki') {
        const own = await fetchMuzakiReceipts(profile.uid);
        setMuzakiOwnReceipts(own);
      } else {
        const data = await fetchStaffDashboardData();
        setSettings(data.settings);
        if (data.programs.length > 0) setPrograms(data.programs);
        setMuzakiList(data.muzakiList);
        setMustahikList(data.mustahikList);
        setReceipts(data.receipts);
        setDistributions(data.distributions);
        if (data.balances.length > 0) setBalances(data.balances);
        setLedger(data.ledger);
        setSchedules(data.schedules);
        setAuditLogs(data.auditLogs);
        setUsersList(data.users);
        setIsDbSeeded(data.programs.length > 0 || data.balances.length > 0);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    refreshPublic();

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await ensureUserProfile(fbUser);
          setCurrentUser(profile);
          setRolePreview(null);
          await refreshAuthenticatedData(profile);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Gagal memuat profil pengguna.');
        }
      } else {
        setCurrentUser(null);
        setRolePreview(null);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, [refreshPublic, refreshAuthenticatedData]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const profile = await loginWithRoleCredentials(loginEmail, loginPassword, true);
      setCurrentUser(profile);
      await refreshAuthenticatedData(profile);
      setDashView(profile.role === 'muzaki' ? 'riwayat_saya' : 'ringkasan');
      setAppMode('dashboard');
    } catch (err) {
      setAuthError(formatAuthErrorIndonesian(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleQuickRoleLogin = async (email: string, password: string) => {
    setAuthError('');
    setLoginEmail(email);
    setLoginPassword(password);
    setAuthBusy(true);
    try {
      const profile = await loginWithRoleCredentials(email, password, true);
      setCurrentUser(profile);
      await refreshAuthenticatedData(profile);
      setDashView(profile.role === 'muzaki' ? 'riwayat_saya' : 'ringkasan');
      setAppMode('dashboard');
    } catch (err) {
      setAuthError(formatAuthErrorIndonesian(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterMuzaki = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const profile = await registerMuzakiAccount(regName, regEmail, regPassword);
      setCurrentUser(profile);
      await refreshAuthenticatedData(profile);
      setDashView('riwayat_saya');
      setAppMode('dashboard');
    } catch (err) {
      setAuthError(formatAuthErrorIndonesian(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCurrentUser(null);
    setRolePreview(null);
    setAppMode('public');
    setPublicTab('beranda');
  };

  const handleSeedDatabase = async () => {
    if (!currentUser) return;
    await seedSampleData(currentUser);
    await Promise.all([refreshPublic(), refreshAuthenticatedData(currentUser)]);
    notify('Data contoh SDIT Al-Ikhlas berhasil dimuat ke Firestore.');
  };

  const handlePublicSubmitPayment = async (payload: {
    muzakiName: string;
    muzakiPhone: string;
    fundCategory: FundCategory;
    program?: Program;
    paymentMethod: PaymentMethod;
    amountIdr: number;
    riceKg: number;
    notes: string;
    proofUrl: string;
  }): Promise<Receipt | null> => {
    if (!currentUser) {
      setAuthError('Silakan masuk menggunakan akun Muzaki atau daftar akun baru terlebih dahulu untuk mengirim bukti ZIS.');
      setAppMode('login');
      return null;
    }
    const created = await createReceiptRecord({
      actor: currentUser,
      muzakiName: payload.muzakiName,
      muzakiPhone: payload.muzakiPhone,
      fundCategory: payload.fundCategory,
      program: payload.program,
      paymentMethod: payload.paymentMethod,
      amountIdr: payload.amountIdr,
      riceKg: payload.riceKg,
      notes: payload.notes,
      proofUrl: payload.proofUrl,
      autoVerify: false,
      settings,
      existingReceiptsCount: receipts.length,
      currentBalances: balances,
      currentSummary: publicSummary,
    });
    await refreshAuthenticatedData(currentUser);
    notify(`Pembayaran ${created.receiptNumber} berhasil dikirim.`);
    return created;
  };

  // Staff Menu Configuration by Effective Role
  const menuItems: { id: DashView; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    effectiveRole === 'muzaki'
      ? [
          { id: 'ringkasan', label: 'Beranda Saya', icon: LayoutDashboard },
          { id: 'riwayat_saya', label: 'Riwayat & Kuitansi', icon: History },
        ]
      : effectiveRole === 'pimpinan'
      ? [
          { id: 'ringkasan', label: 'Dasbor Pimpinan', icon: LayoutDashboard },
          { id: 'penyaluran', label: 'Persetujuan Salur', icon: HandHeart },
          { id: 'laporan', label: 'Laporan Keuangan', icon: FileBarChart2 },
        ]
      : effectiveRole === 'amil'
      ? [
          { id: 'ringkasan', label: 'Dasbor Amil', icon: LayoutDashboard },
          { id: 'penerimaan', label: 'Penerimaan & Muzaki', icon: ReceiptIcon },
          { id: 'penyaluran', label: 'Mustahik & Salur', icon: HandHeart },
          { id: 'laporan', label: 'Buku Besar & Ekspor', icon: FileBarChart2 },
        ]
      : [
          { id: 'ringkasan', label: 'Dasbor Utama', icon: LayoutDashboard },
          { id: 'penerimaan', label: 'Penerimaan & Muzaki', icon: ReceiptIcon },
          { id: 'penyaluran', label: 'Mustahik & Salur', icon: HandHeart },
          { id: 'laporan', label: 'Buku Besar & Ekspor', icon: FileBarChart2 },
          { id: 'pengaturan', label: 'Pengaturan & Audit', icon: Settings },
        ];

  if (appMode === 'login') {
    return (
      <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Form Card: Email & Password Login / Register */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => setAppMode('public')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#064E3B]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Halaman Publik</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#064E3B] text-[#FDE68A] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-display font-bold text-slate-900">
                    Masuk {settings.institutionName}
                  </h1>
                  <p className="text-xs text-slate-500">
                    Gunakan akun resmi masing-masing peran (tanpa login Google).
                  </p>
                </div>
              </div>

              {/* Tabs: Masuk vs Daftar Muzaki */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setLoginTab('masuk');
                    setAuthError('');
                  }}
                  className={`py-2.5 rounded-lg text-sm font-semibold min-h-[42px] ${
                    loginTab === 'masuk'
                      ? 'bg-white text-[#064E3B] shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Masuk Akun
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginTab('daftar');
                    setAuthError('');
                  }}
                  className={`py-2.5 rounded-lg text-sm font-semibold min-h-[42px] ${
                    loginTab === 'daftar'
                      ? 'bg-white text-[#064E3B] shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Daftar Muzaki Baru
                </button>
              </div>

              {authError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 leading-relaxed">
                  {authError}
                </div>
              )}

              {loginTab === 'masuk' ? (
                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Email Akun
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="contoh: amil@sditalikhlas.sch.id"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Kata Sandi
                    </label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#064E3B] text-white font-semibold text-base hover:bg-[#047857] disabled:opacity-60 flex items-center justify-center gap-2 min-h-[48px]"
                  >
                    <LogIn className="w-5 h-5 text-[#FDE68A]" />
                    <span>{authBusy ? 'Memproses...' : 'Masuk ke Dasbor'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterMuzaki} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Nama Lengkap Muzaki
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Nama lengkap Anda"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Email Aktif
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="email@anda.com"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Buat Kata Sandi (Min. 6 karakter)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#064E3B] text-white font-semibold text-base hover:bg-[#047857] disabled:opacity-60 flex items-center justify-center gap-2 min-h-[48px]"
                  >
                    <UserPlus className="w-5 h-5 text-[#FDE68A]" />
                    <span>{authBusy ? 'Mendaftarkan...' : 'Daftar Akun Muzaki'}</span>
                  </button>
                </form>
              )}
            </div>

            <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
              Setiap peran memiliki hak akses terpisah untuk menjaga amanah dan privasi data ZIS.
            </p>
          </div>

          {/* Right Card: 4 Per-Role Login Presets */}
          <div className="lg:col-span-6 bg-[#064E3B] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-[#FDE68A] text-xs font-semibold uppercase tracking-wider mb-2">
                <KeyRound className="w-4 h-4" />
                <span>Akun Login Masing-Masing Peran</span>
              </div>
              <h2 className="text-xl font-display font-bold">
                Pilih Akun Pengurus atau Muzaki
              </h2>
              <p className="text-sm text-emerald-100 mt-1">
                Klik tombol masuk pada salah satu peran di bawah untuk langsung masuk menggunakan kredensial peran tersebut.
              </p>
            </div>

            <div className="space-y-3">
              {ROLE_ACCOUNT_PRESETS.map((preset) => (
                <div
                  key={preset.role}
                  className="p-4 rounded-xl bg-white/10 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-display font-bold text-[#FDE68A]">
                      {preset.title}
                    </p>
                    <p className="text-xs text-emerald-100 mt-0.5">{preset.description}</p>
                    <p className="text-xs font-mono text-white/90 mt-1.5">
                      {preset.email} · Sandi: {preset.defaultPassword}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => handleQuickRoleLogin(preset.email, preset.defaultPassword)}
                    className="px-4 py-2.5 rounded-xl bg-[#C59B27] text-slate-950 text-xs font-bold hover:bg-[#D9AE34] transition-colors shrink-0 min-h-[42px] whitespace-nowrap"
                  >
                    Masuk {preset.role.toUpperCase()}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (appMode === 'public' || !currentUser) {
    return (
      <>
        {toastMsg && (
          <div className="fixed top-20 right-6 z-50 bg-[#064E3B] text-white px-5 py-3 rounded-xl text-sm font-semibold shadow-lg">
            {toastMsg}
          </div>
        )}
        <PublicPortal
          activeTab={publicTab}
          onChangeTab={setPublicTab}
          settings={settings}
          programs={programs}
          summary={publicSummary}
          transparencyItems={transparencyItems}
          currentUser={currentUser}
          onLoginClick={() => setAppMode('login')}
          onOpenDashboard={() => setAppMode('dashboard')}
          onSubmitPayment={handlePublicSubmitPayment}
          onDownloadReceipt={(r) => downloadReceiptPdf(r, settings)}
        />
      </>
    );
  }

  // Authenticated Dashboard Workspace
  return (
    <div className="min-h-screen bg-[#F5F7F6] flex flex-col lg:flex-row">
      {/* Slim Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#064E3B] text-white shrink-0 justify-between p-5">
        <div className="space-y-7">
          <div className="px-2 pt-1">
            <p className="text-lg font-display font-bold tracking-tight text-white">
              {settings.institutionName}
            </p>
            <p className="text-xs text-emerald-200/80 mt-0.5">Sistem Manajemen ZIS</p>
          </div>

          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = dashView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDashView(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] font-medium transition-colors min-h-[46px] text-left ${
                    active
                      ? 'bg-white text-[#064E3B] font-semibold'
                      : 'text-emerald-100 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Admin Role Preview Switcher */}
          {currentUser.role === 'admin' && (
            <div className="p-3.5 rounded-xl bg-white/10 space-y-2">
              <p className="text-[11px] font-semibold text-[#FDE68A] uppercase tracking-wider">
                Pratinjau Peran
              </p>
              <select
                value={effectiveRole}
                onChange={(e) => {
                  const next = e.target.value as UserRole;
                  setRolePreview(next === 'admin' ? null : next);
                  setDashView(next === 'muzaki' ? 'riwayat_saya' : 'ringkasan');
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#04392B] text-white text-xs border border-white/20 min-h-[38px]"
              >
                {Object.entries(ROLE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-6 border-t border-white/15">
          <button
            type="button"
            onClick={() => {
              setAppMode('public');
              setPublicTab('beranda');
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-emerald-100 hover:bg-white/10 min-h-[44px]"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>Halaman Publik</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-emerald-100 hover:bg-white/10 min-h-[44px]"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar / Ganti Akun</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header & Bottom Bar */}
      <header className="lg:hidden bg-[#064E3B] text-white px-4 h-14 flex items-center justify-between">
        <span className="font-display font-bold text-base truncate">{settings.institutionName}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAppMode('public')}
            className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-semibold"
          >
            Publik
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-2 rounded-lg bg-white/10"
            aria-label="Keluar"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex justify-around px-1 py-1.5">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const active = dashView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setDashView(item.id)}
              className={`flex flex-col items-center justify-center px-2 py-1 rounded-lg text-[11px] font-medium min-h-[44px] ${
                active ? 'text-[#064E3B] bg-[#064E3B]/10 font-semibold' : 'text-slate-600'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-[74px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Strip */}
        <div className="hidden lg:flex items-center justify-between px-8 py-4 bg-white border-b border-slate-200">
          <div className="text-sm text-slate-500">
            <span className="font-semibold text-slate-800">{settings.institutionName}</span>
            <span className="mx-2">/</span>
            <span>{menuItems.find((m) => m.id === dashView)?.label}</span>
          </div>

          <div className="flex items-center gap-4">
            {!isDbSeeded && currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={handleSeedDatabase}
                className="px-4 py-2 rounded-xl bg-[#C59B27] text-slate-950 text-xs font-bold hover:bg-[#D9AE34]"
              >
                Muat Data Contoh ke Database
              </button>
            )}
            <span className="text-sm font-medium text-slate-700">
              {currentUser.displayName} ·{' '}
              <span className="text-[#064E3B] font-semibold">{ROLE_LABELS[effectiveRole]}</span>
            </span>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1400px] w-full mx-auto">
          {toastMsg && (
            <div className="mb-5 p-4 rounded-xl bg-[#064E3B] text-white text-sm font-semibold">
              {toastMsg}
            </div>
          )}

          {!authReady || loadingData ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500">
              Memuat data ZIS SDIT Al-Ikhlas...
            </div>
          ) : (
            <>
              {dashView === 'ringkasan' && (
                <DashboardHome
                  user={currentUser}
                  effectiveRole={effectiveRole}
                  settings={settings}
                  programs={programs}
                  receipts={receipts}
                  distributions={distributions}
                  mustahikList={mustahikList}
                  balances={balances}
                  schedules={schedules}
                  onNavigate={(target) => {
                    if (target === 'bayar_publik') {
                      setAppMode('public');
                      setPublicTab('bayar');
                    } else {
                      setDashView(target as DashView);
                    }
                  }}
                  onAddSchedule={async (item) => {
                    await saveScheduleRecord(item, currentUser);
                    await refreshAuthenticatedData(currentUser);
                    notify('Agenda kegiatan ZIS berhasil disimpan.');
                  }}
                />
              )}

              {dashView === 'penerimaan' && (
                <ReceiptsModule
                  effectiveRole={effectiveRole}
                  settings={settings}
                  programs={programs}
                  receipts={receipts}
                  muzakiList={muzakiList}
                  onRecordReceipt={async (payload) => {
                    const created = await createReceiptRecord({
                      actor: currentUser,
                      muzakiName: payload.muzakiName,
                      muzakiPhone: payload.muzakiPhone,
                      fundCategory: payload.fundCategory,
                      program: payload.program,
                      paymentMethod: payload.paymentMethod,
                      amountIdr: payload.amountIdr,
                      riceKg: payload.riceKg,
                      notes: payload.notes,
                      autoVerify: payload.autoVerify,
                      settings,
                      existingReceiptsCount: receipts.length,
                      currentBalances: balances,
                      currentSummary: publicSummary,
                    });
                    await Promise.all([refreshAuthenticatedData(currentUser), refreshPublic()]);
                    notify(`Kuitansi ${created.receiptNumber} berhasil diterbitkan.`);
                  }}
                  onVerifyReceipt={async (r) => {
                    const prog = programs.find((p) => p.id === r.programId);
                    await verifyPendingReceipt(r, currentUser, balances, publicSummary, prog);
                    await Promise.all([refreshAuthenticatedData(currentUser), refreshPublic()]);
                    notify(`Transaksi ${r.receiptNumber} telah diverifikasi.`);
                  }}
                  onCancelReceipt={async (r, reason) => {
                    await cancelReceiptWithReason(r, reason, currentUser, balances, publicSummary);
                    await Promise.all([refreshAuthenticatedData(currentUser), refreshPublic()]);
                    notify(`Transaksi ${r.receiptNumber} dibatalkan dan dicatat di audit.`);
                  }}
                  onDownloadReceipt={(r) => downloadReceiptPdf(r, settings)}
                />
              )}

              {dashView === 'penyaluran' && (
                <MustahikDistributionModule
                  effectiveRole={effectiveRole}
                  mustahikList={mustahikList}
                  distributions={distributions}
                  programs={programs}
                  balances={balances}
                  onSaveMustahik={async (input) => {
                    await saveMustahikRecord(input, currentUser);
                    await refreshAuthenticatedData(currentUser);
                    notify('Data mustahik berhasil disimpan.');
                  }}
                  onCreateDistribution={async (payload) => {
                    const created = await createDistributionRequest({
                      ...payload,
                      actor: currentUser,
                      existingCount: distributions.length,
                      balances,
                    });
                    await refreshAuthenticatedData(currentUser);
                    notify(`Pengajuan penyaluran ${created.distCode} berhasil dibuat.`);
                  }}
                  onTransitionDistribution={async (dist, nextStatus, notes, cancelReason) => {
                    const prog = programs.find((p) => p.id === dist.programId);
                    await transitionDistributionStatus({
                      dist,
                      nextStatus: nextStatus as DistributionStatus,
                      actor: currentUser,
                      notes,
                      cancelReason,
                      balances,
                      currentSummary: publicSummary,
                      program: prog,
                    });
                    await Promise.all([refreshAuthenticatedData(currentUser), refreshPublic()]);
                    notify(`Status penyaluran ${dist.distCode} diperbarui menjadi ${nextStatus}.`);
                  }}
                />
              )}

              {dashView === 'laporan' && (
                <ReportsView
                  settings={settings}
                  balances={balances}
                  ledger={ledger}
                  receipts={receipts}
                  distributions={distributions}
                />
              )}

              {dashView === 'riwayat_saya' && (
                <MuzakiHistoryView
                  receipts={muzakiOwnReceipts}
                  onDownloadReceipt={(r) => downloadReceiptPdf(r, settings)}
                  onGoPay={() => {
                    setAppMode('public');
                    setPublicTab('bayar');
                  }}
                />
              )}

              {dashView === 'pengaturan' && (
                <AdminSettingsView
                  settings={settings}
                  users={usersList}
                  programs={programs}
                  auditLogs={auditLogs}
                  onSaveSettings={async (next) => {
                    await updateSettingsParams(next, currentUser);
                    await Promise.all([refreshAuthenticatedData(currentUser), refreshPublic()]);
                    notify('Parameter ZIS berhasil diperbarui.');
                  }}
                  onUpdateUserRole={async (u, role, isActive) => {
                    await updateUserRoleByAdmin(u, role, isActive, currentUser);
                    await refreshAuthenticatedData(currentUser);
                    notify(`Hak akses ${u.displayName} diperbarui.`);
                  }}
                  onSaveProgram={async (p) => {
                    await saveProgramRecord(p, currentUser);
                    await Promise.all([refreshAuthenticatedData(currentUser), refreshPublic()]);
                    notify('Program ZIS berhasil disimpan.');
                  }}
                  onSeedSampleData={handleSeedDatabase}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
