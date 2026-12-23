import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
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
} from '../data/seedData';
import {
  AsnafCategory,
  AuditLog,
  Distribution,
  DistributionStatus,
  FundBalance,
  FundCategory,
  LedgerBucket,
  LedgerEntry,
  Mustahik,
  Muzaki,
  PaymentMethod,
  Program,
  PublicSummary,
  PublicTransparencyItem,
  Receipt,
  ScheduleItem,
  UserPrivateContact,
  UserProfile,
  UserRole,
  ZisSettings,
} from '../types/zis';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  ROLE_ACCOUNT_PRESETS,
  auth,
  db,
  handleFirestoreError,
} from './firebase';
import {
  generateDistCode,
  generateReceiptNumber,
  maskPersonName,
  todayIsoDate,
} from './format';

const ASNAF_LIST: AsnafCategory[] = [
  'fakir',
  'miskin',
  'amil',
  'muallaf',
  'riqab',
  'gharimin',
  'fisabilillah',
  'ibnu_sabil',
];

function resolveRoleForEmail(email: string | null | undefined): {
  role: UserRole;
  defaultDisplayName: string;
} {
  const normalized = (email || '').trim().toLowerCase();
  if (normalized === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return { role: 'admin', defaultDisplayName: 'Admin Utama' };
  }
  const preset = ROLE_ACCOUNT_PRESETS.find((p) => p.email.toLowerCase() === normalized);
  if (preset) {
    return { role: preset.role, defaultDisplayName: preset.displayName };
  }
  return {
    role: 'muzaki',
    defaultDisplayName: normalized ? normalized.split('@')[0] : 'Muzaki ZIS',
  };
}

export async function loginWithRoleCredentials(
  email: string,
  password: string,
  autoProvisionPreset = true
): Promise<UserProfile> {
  const trimmedEmail = email.trim().toLowerCase();
  let fbUser: User;
  try {
    const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
    fbUser = cred.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const preset = ROLE_ACCOUNT_PRESETS.find((p) => p.email.toLowerCase() === trimmedEmail);
    if (
      autoProvisionPreset &&
      preset &&
      password === preset.defaultPassword &&
      (code === 'auth/user-not-found' || code === 'auth/invalid-credential')
    ) {
      const created = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      await updateProfile(created.user, { displayName: preset.displayName });
      fbUser = created.user;
    } else {
      throw err;
    }
  }
  return ensureUserProfile(fbUser);
}

export async function registerMuzakiAccount(
  fullName: string,
  email: string,
  password: string
): Promise<UserProfile> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  await updateProfile(cred.user, { displayName: fullName.trim() });
  return ensureUserProfile(cred.user, fullName.trim());
}

export async function ensureUserProfile(
  user: User,
  overrideDisplayName?: string
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const now = new Date().toISOString();
    const resolved = resolveRoleForEmail(user.email);

    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      const contactRef = doc(db, 'users', user.uid, 'private', 'contact');
      await setDoc(
        contactRef,
        {
          email: user.email || `${user.uid}@sditalikhlas.sch.id`,
          updatedAt: now,
        },
        { merge: true }
      );
      return existing;
    }

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: overrideDisplayName || user.displayName || resolved.defaultDisplayName,
      role: resolved.role,
      isActive: true,
      photoUrl: user.photoURL || '',
      createdAt: now,
      updatedAt: now,
    };

    const contactData: UserPrivateContact = {
      email: user.email || `${user.uid}@sditalikhlas.sch.id`,
      phone: '',
      address: '',
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(userRef, newProfile);
    batch.set(doc(db, 'users', user.uid, 'private', 'contact'), contactData);
    await batch.commit();

    return newProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function seedSampleData(actor: UserProfile): Promise<void> {
  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'settings', 'zis_params'), DEFAULT_SETTINGS);
    SAMPLE_PROGRAMS.forEach((p) => batch.set(doc(db, 'programs', p.id), p));
    SAMPLE_MUZAKI.forEach((m) => batch.set(doc(db, 'muzaki', m.id), m));
    SAMPLE_MUSTAHIK.forEach((m) => batch.set(doc(db, 'mustahik', m.id), m));
    SAMPLE_RECEIPTS.forEach((r) => batch.set(doc(db, 'receipts', r.id), r));
    SAMPLE_DISTRIBUTIONS.forEach((d) => batch.set(doc(db, 'distributions', d.id), d));
    SAMPLE_BALANCES.forEach((b) => batch.set(doc(db, 'fund_balances', b.id), b));
    SAMPLE_LEDGER.forEach((l) => batch.set(doc(db, 'ledger_entries', l.id), l));
    batch.set(doc(db, 'public_stats', 'summary'), SAMPLE_PUBLIC_SUMMARY);
    SAMPLE_PUBLIC_TRANSPARENCY.forEach((t) =>
      batch.set(doc(db, 'public_transparency', t.id), t)
    );
    SAMPLE_SCHEDULES.forEach((s) => batch.set(doc(db, 'schedules', s.id), s));
    SAMPLE_AUDIT_LOGS.forEach((a) => batch.set(doc(db, 'audit_logs', a.id), a));

    const seedLogId = `aud_seed_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', seedLogId), {
      id: seedLogId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'SEED_SAMPLE_DATA',
      targetCollection: 'system',
      targetId: 'all',
      reason: 'Memuat data contoh resmi UPZ SDIT Al-Ikhlas',
      summary: 'Data contoh program, muzaki, 8 asnaf mustahik, penerimaan, penyaluran, dan pembukuan berhasil dimuat.',
      createdAt: new Date().toISOString(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed_batch');
  }
}

export async function fetchPublicSnapshot(): Promise<{
  settings: ZisSettings;
  programs: Program[];
  summary: PublicSummary;
  transparencyItems: PublicTransparencyItem[];
  isSeeded: boolean;
}> {
  try {
    const settingsSnap = await getDoc(doc(db, 'settings', 'zis_params'));
    const programsSnap = await getDocs(query(collection(db, 'programs'), limit(20)));
    const summarySnap = await getDoc(doc(db, 'public_stats', 'summary'));
    const transSnap = await getDocs(
      query(collection(db, 'public_transparency'), orderBy('createdAt', 'desc'), limit(40))
    );

    const isSeeded = settingsSnap.exists() || !programsSnap.empty;

    return {
      settings: settingsSnap.exists()
        ? ({ id: settingsSnap.id, ...settingsSnap.data() } as ZisSettings)
        : DEFAULT_SETTINGS,
      programs: programsSnap.empty
        ? SAMPLE_PROGRAMS
        : programsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Program)),
      summary: summarySnap.exists()
        ? ({ id: summarySnap.id, ...summarySnap.data() } as PublicSummary)
        : SAMPLE_PUBLIC_SUMMARY,
      transparencyItems: transSnap.empty
        ? SAMPLE_PUBLIC_TRANSPARENCY
        : transSnap.docs.map((d) => ({ id: d.id, ...d.data() } as PublicTransparencyItem)),
      isSeeded,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'public_snapshot');
  }
}

export async function fetchStaffDashboardData(): Promise<{
  settings: ZisSettings;
  programs: Program[];
  muzakiList: Muzaki[];
  mustahikList: Mustahik[];
  receipts: Receipt[];
  distributions: Distribution[];
  balances: FundBalance[];
  ledger: LedgerEntry[];
  schedules: ScheduleItem[];
  auditLogs: AuditLog[];
  users: UserProfile[];
}> {
  try {
    const [
      settingsSnap,
      programsSnap,
      muzakiSnap,
      mustahikSnap,
      receiptsSnap,
      distSnap,
      balSnap,
      ledgerSnap,
      schedSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'settings', 'zis_params')),
      getDocs(query(collection(db, 'programs'), limit(50))),
      getDocs(query(collection(db, 'muzaki'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'mustahik'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'receipts'), orderBy('createdAt', 'desc'), limit(150))),
      getDocs(query(collection(db, 'distributions'), orderBy('createdAt', 'desc'), limit(150))),
      getDocs(query(collection(db, 'fund_balances'), limit(10))),
      getDocs(query(collection(db, 'ledger_entries'), orderBy('createdAt', 'desc'), limit(200))),
      getDocs(query(collection(db, 'schedules'), orderBy('date', 'asc'), limit(30))),
    ]);

    let auditLogs: AuditLog[] = [];
    let users: UserProfile[] = [];
    try {
      const [auditSnap, usersSnap] = await Promise.all([
        getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'users'), limit(100))),
      ]);
      auditLogs = auditSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog));
      users = usersSnap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile));
    } catch {
      // Amil role may not have list access to audit_logs / users
    }

    return {
      settings: settingsSnap.exists()
        ? ({ id: settingsSnap.id, ...settingsSnap.data() } as ZisSettings)
        : DEFAULT_SETTINGS,
      programs: programsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Program)),
      muzakiList: muzakiSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Muzaki)),
      mustahikList: mustahikSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Mustahik)),
      receipts: receiptsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Receipt)),
      distributions: distSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Distribution)),
      balances: balSnap.docs.map((d) => ({ id: d.id, ...d.data() } as FundBalance)),
      ledger: ledgerSnap.docs.map((d) => ({ id: d.id, ...d.data() } as LedgerEntry)),
      schedules: schedSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ScheduleItem)),
      auditLogs,
      users,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'staff_dashboard');
  }
}

export async function fetchMuzakiReceipts(uid: string): Promise<Receipt[]> {
  try {
    const q = query(
      collection(db, 'receipts'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Receipt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'receipts');
  }
}

export function resolveLedgerBucket(fundCategory: FundCategory): 'zakat' | 'infak_sedekah' {
  return fundCategory.startsWith('zakat') ? 'zakat' : 'infak_sedekah';
}

export async function createReceiptRecord(params: {
  actor: UserProfile;
  muzakiName: string;
  muzakiPhone?: string;
  muzakiEmail?: string;
  fundCategory: FundCategory;
  program?: Program;
  paymentMethod: PaymentMethod;
  amountIdr: number;
  riceKg: number;
  notes?: string;
  proofUrl?: string;
  autoVerify: boolean;
  settings: ZisSettings;
  existingReceiptsCount: number;
  currentBalances: FundBalance[];
  currentSummary: PublicSummary;
}): Promise<Receipt> {
  try {
    const now = new Date().toISOString();
    const txDate = todayIsoDate();
    const receiptId = `rec_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const receiptNumber = generateReceiptNumber(params.existingReceiptsCount + 1);
    const bucket = resolveLedgerBucket(params.fundCategory);

    // Amil allocation applies on verified monetary receipts
    const amilShare =
      params.paymentMethod === 'beras'
        ? 0
        : Math.round((params.amountIdr * params.settings.amilSharePercent) / 100);
    const netFund = params.paymentMethod === 'beras' ? 0 : Math.max(0, params.amountIdr - amilShare);

    const status = params.autoVerify ? 'terverifikasi' : 'menunggu_verifikasi';

    const receipt: Receipt = {
      id: receiptId,
      receiptNumber,
      userId: params.actor.uid,
      muzakiName: params.muzakiName.trim(),
      fundCategory: params.fundCategory,
      ledgerBucket: bucket,
      programId: params.program?.id || '',
      programTitle: params.program?.title || 'Dana Umum ZIS SDIT Al-Ikhlas',
      paymentMethod: params.paymentMethod,
      amountIdr: params.paymentMethod === 'beras' ? 0 : Math.round(params.amountIdr),
      riceKg: params.paymentMethod === 'beras' ? Number(params.riceKg) : 0,
      amilAllocationIdr: amilShare,
      netFundIdr: netFund,
      notes: params.notes || '',
      proofUrl: params.proofUrl || '',
      status,
      verifiedBy: params.autoVerify ? params.actor.displayName : '',
      txDate,
      createdAt: now,
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'receipts', receiptId), receipt);

    // Also create/link Muzaki entry when staff records or donor submits
    const muzakiId = `muz_${params.actor.uid.slice(0, 10)}_${Date.now().toString().slice(-4)}`;
    const newMuzaki: Muzaki = {
      id: muzakiId,
      ownerUid: params.actor.uid,
      fullName: params.muzakiName.trim(),
      phone: params.muzakiPhone || '',
      email: params.muzakiEmail || '',
      address: '',
      muzakiType: 'individu',
      totalContributionIdr: params.autoVerify ? receipt.amountIdr : 0,
      createdAt: now,
      updatedAt: now,
    };
    batch.set(doc(db, 'muzaki', muzakiId), newMuzaki);

    if (params.autoVerify) {
      applyReceiptToBalancesBatch(
        batch,
        receipt,
        params.actor,
        params.currentBalances,
        params.currentSummary,
        params.program
      );
    }

    if (params.actor.role !== 'muzaki') {
      const logId = `aud_${Date.now()}`;
      batch.set(doc(db, 'audit_logs', logId), {
        id: logId,
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: params.actor.role,
        action: params.autoVerify ? 'CREATE_VERIFIED_RECEIPT' : 'CREATE_RECEIPT',
        targetCollection: 'receipts',
        targetId: receiptId,
        summary: `Mencatat penerimaan ${receiptNumber} (${receipt.muzakiName}) sebesar ${
          receipt.paymentMethod === 'beras' ? `${receipt.riceKg} kg beras` : `Rp${receipt.amountIdr}`
        }.`,
        createdAt: now,
      });
    }

    await batch.commit();
    return receipt;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'receipts');
  }
}

function applyReceiptToBalancesBatch(
  batch: ReturnType<typeof writeBatch>,
  receipt: Receipt,
  actor: UserProfile,
  currentBalances: FundBalance[],
  currentSummary: PublicSummary,
  program?: Program
) {
  const now = new Date().toISOString();
  const bucketBal = currentBalances.find((b) => b.bucket === receipt.ledgerBucket) || {
    id: receipt.ledgerBucket,
    bucket: receipt.ledgerBucket,
    label: receipt.ledgerBucket === 'zakat' ? 'Dana Zakat (8 Asnaf)' : 'Dana Infak & Sedekah',
    totalInIdr: 0,
    totalOutIdr: 0,
    currentBalanceIdr: 0,
    riceInKg: 0,
    riceOutKg: 0,
    riceStockKg: 0,
    updatedAt: now,
  };

  const amilBal = currentBalances.find((b) => b.bucket === 'amil') || {
    id: 'amil',
    bucket: 'amil' as LedgerBucket,
    label: 'Dana Hak Amil',
    totalInIdr: 0,
    totalOutIdr: 0,
    currentBalanceIdr: 0,
    riceInKg: 0,
    riceOutKg: 0,
    riceStockKg: 0,
    updatedAt: now,
  };

  const updatedBucket: FundBalance = {
    ...bucketBal,
    totalInIdr: bucketBal.totalInIdr + receipt.netFundIdr,
    currentBalanceIdr: bucketBal.currentBalanceIdr + receipt.netFundIdr,
    riceInKg: bucketBal.riceInKg + receipt.riceKg,
    riceStockKg: bucketBal.riceStockKg + receipt.riceKg,
    updatedAt: now,
  };
  batch.set(doc(db, 'fund_balances', receipt.ledgerBucket), updatedBucket);

  const ledgerIdMain = `led_${Date.now()}_m`;
  batch.set(doc(db, 'ledger_entries', ledgerIdMain), {
    id: ledgerIdMain,
    txDate: receipt.txDate,
    bucket: receipt.ledgerBucket,
    direction: 'masuk',
    amountIdr: receipt.netFundIdr,
    riceKg: receipt.riceKg,
    referenceType: 'receipt',
    referenceId: receipt.id,
    referenceCode: receipt.receiptNumber,
    description: `Penerimaan ${receipt.fundCategory.replace('_', ' ')} — ${receipt.muzakiName}`,
    actorUid: actor.uid,
    createdAt: now,
  });

  if (receipt.amilAllocationIdr > 0) {
    const updatedAmil: FundBalance = {
      ...amilBal,
      totalInIdr: amilBal.totalInIdr + receipt.amilAllocationIdr,
      currentBalanceIdr: amilBal.currentBalanceIdr + receipt.amilAllocationIdr,
      updatedAt: now,
    };
    batch.set(doc(db, 'fund_balances', 'amil'), updatedAmil);

    const ledgerIdAmil = `led_${Date.now()}_a`;
    batch.set(doc(db, 'ledger_entries', ledgerIdAmil), {
      id: ledgerIdAmil,
      txDate: receipt.txDate,
      bucket: 'amil',
      direction: 'masuk',
      amountIdr: receipt.amilAllocationIdr,
      riceKg: 0,
      referenceType: 'receipt',
      referenceId: receipt.id,
      referenceCode: receipt.receiptNumber,
      description: `Alokasi Hak Amil dari ${receipt.receiptNumber}`,
      actorUid: actor.uid,
      createdAt: now,
    });
  }

  if (program && program.id) {
    batch.update(doc(db, 'programs', program.id), {
      collectedAmount: program.collectedAmount + receipt.amountIdr,
      updatedAt: now,
    });
  }

  const nextSummary: PublicSummary = {
    ...currentSummary,
    totalCollectedIdr: currentSummary.totalCollectedIdr + receipt.amountIdr,
    totalRiceCollectedKg: currentSummary.totalRiceCollectedKg + receipt.riceKg,
    zakatBalanceIdr:
      receipt.ledgerBucket === 'zakat'
        ? currentSummary.zakatBalanceIdr + receipt.netFundIdr
        : currentSummary.zakatBalanceIdr,
    infakBalanceIdr:
      receipt.ledgerBucket === 'infak_sedekah'
        ? currentSummary.infakBalanceIdr + receipt.netFundIdr
        : currentSummary.infakBalanceIdr,
    amilBalanceIdr: currentSummary.amilBalanceIdr + receipt.amilAllocationIdr,
    updatedAt: now,
  };
  batch.set(doc(db, 'public_stats', 'summary'), nextSummary);
}

export async function verifyPendingReceipt(
  receipt: Receipt,
  actor: UserProfile,
  currentBalances: FundBalance[],
  currentSummary: PublicSummary,
  program?: Program
): Promise<void> {
  if (receipt.status !== 'menunggu_verifikasi') {
    throw new Error('Hanya transaksi berstatus Menunggu Verifikasi yang dapat diverifikasi.');
  }
  try {
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    batch.update(doc(db, 'receipts', receipt.id), {
      status: 'terverifikasi',
      verifiedBy: actor.displayName,
      updatedAt: now,
    });

    applyReceiptToBalancesBatch(batch, receipt, actor, currentBalances, currentSummary, program);

    const logId = `aud_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'VERIFY_RECEIPT',
      targetCollection: 'receipts',
      targetId: receipt.id,
      summary: `Memverifikasi bukti penerimaan ${receipt.receiptNumber} (${receipt.muzakiName}).`,
      createdAt: now,
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `receipts/${receipt.id}`);
  }
}

export async function cancelReceiptWithReason(
  receipt: Receipt,
  reason: string,
  actor: UserProfile,
  currentBalances: FundBalance[],
  currentSummary: PublicSummary
): Promise<void> {
  if (!reason || reason.trim().length < 5) {
    throw new Error('Alasan pembatalan wajib diisi minimal 5 karakter untuk jejak audit.');
  }
  if (receipt.status === 'dibatalkan') {
    throw new Error('Transaksi ini sudah dibatalkan sebelumnya.');
  }

  try {
    const now = new Date().toISOString();
    const batch = writeBatch(db);

    batch.update(doc(db, 'receipts', receipt.id), {
      status: 'dibatalkan',
      cancelReason: reason.trim(),
      updatedAt: now,
    });

    if (receipt.status === 'terverifikasi') {
      const bucketBal = currentBalances.find((b) => b.bucket === receipt.ledgerBucket);
      const amilBal = currentBalances.find((b) => b.bucket === 'amil');

      if (bucketBal) {
        batch.set(doc(db, 'fund_balances', receipt.ledgerBucket), {
          ...bucketBal,
          totalInIdr: Math.max(0, bucketBal.totalInIdr - receipt.netFundIdr),
          currentBalanceIdr: Math.max(0, bucketBal.currentBalanceIdr - receipt.netFundIdr),
          riceInKg: Math.max(0, bucketBal.riceInKg - receipt.riceKg),
          riceStockKg: Math.max(0, bucketBal.riceStockKg - receipt.riceKg),
          updatedAt: now,
        });
      }

      if (amilBal && receipt.amilAllocationIdr > 0) {
        batch.set(doc(db, 'fund_balances', 'amil'), {
          ...amilBal,
          totalInIdr: Math.max(0, amilBal.totalInIdr - receipt.amilAllocationIdr),
          currentBalanceIdr: Math.max(0, amilBal.currentBalanceIdr - receipt.amilAllocationIdr),
          updatedAt: now,
        });
      }

      const ledgerId = `led_${Date.now()}_rev`;
      batch.set(doc(db, 'ledger_entries', ledgerId), {
        id: ledgerId,
        txDate: todayIsoDate(),
        bucket: receipt.ledgerBucket,
        direction: 'koreksi_batal',
        amountIdr: receipt.netFundIdr,
        riceKg: receipt.riceKg,
        referenceType: 'receipt',
        referenceId: receipt.id,
        referenceCode: receipt.receiptNumber,
        description: `Pembatalan ${receipt.receiptNumber}: ${reason.trim()}`,
        actorUid: actor.uid,
        createdAt: now,
      });

      batch.set(doc(db, 'public_stats', 'summary'), {
        ...currentSummary,
        totalCollectedIdr: Math.max(0, currentSummary.totalCollectedIdr - receipt.amountIdr),
        totalRiceCollectedKg: Math.max(0, currentSummary.totalRiceCollectedKg - receipt.riceKg),
        zakatBalanceIdr:
          receipt.ledgerBucket === 'zakat'
            ? Math.max(0, currentSummary.zakatBalanceIdr - receipt.netFundIdr)
            : currentSummary.zakatBalanceIdr,
        infakBalanceIdr:
          receipt.ledgerBucket === 'infak_sedekah'
            ? Math.max(0, currentSummary.infakBalanceIdr - receipt.netFundIdr)
            : currentSummary.infakBalanceIdr,
        amilBalanceIdr: Math.max(0, currentSummary.amilBalanceIdr - receipt.amilAllocationIdr),
        updatedAt: now,
      });
    }

    const logId = `aud_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CANCEL_RECEIPT',
      targetCollection: 'receipts',
      targetId: receipt.id,
      reason: reason.trim(),
      summary: `Membatalkan penerimaan ${receipt.receiptNumber} (${receipt.muzakiName}) dengan alasan: ${reason.trim()}`,
      createdAt: now,
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `receipts/${receipt.id}`);
  }
}

export async function saveMustahikRecord(
  input: Omit<Mustahik, 'id' | 'maskedName' | 'createdAt' | 'updatedAt'> & { id?: string },
  actor: UserProfile
): Promise<Mustahik> {
  try {
    const now = new Date().toISOString();
    const id = input.id || `mus_${Date.now()}`;
    const record: Mustahik = {
      id,
      fullName: input.fullName.trim(),
      maskedName: maskPersonName(input.fullName),
      nikMasked: input.nikMasked || '',
      asnafCategory: input.asnafCategory,
      phone: input.phone || '',
      address: input.address || '',
      familyDependents: Number(input.familyDependents || 1),
      surveyStatus: input.surveyStatus,
      surveyNotes: input.surveyNotes || '',
      surveyedBy: input.surveyStatus === 'menunggu' ? '-' : actor.displayName,
      createdAt: now,
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'mustahik', id), record, { merge: true });

    const logId = `aud_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: input.id ? 'UPDATE_MUSTAHIK' : 'CREATE_MUSTAHIK',
      targetCollection: 'mustahik',
      targetId: id,
      summary: `${input.id ? 'Memperbarui' : 'Menambahkan'} mustahik ${record.fullName} (Asnaf: ${record.asnafCategory}, Survei: ${record.surveyStatus}).`,
      createdAt: now,
    });

    await batch.commit();
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'mustahik');
  }
}

export async function createDistributionRequest(params: {
  mustahik: Mustahik;
  program?: Program;
  ledgerBucket: LedgerBucket;
  amountIdr: number;
  riceKg: number;
  purpose: string;
  actor: UserProfile;
  existingCount: number;
  balances: FundBalance[];
}): Promise<Distribution> {
  // Business Rule: Zakat only for 8 Asnaf with surveyStatus === 'layak'
  if (params.ledgerBucket === 'zakat') {
    if (!ASNAF_LIST.includes(params.mustahik.asnafCategory)) {
      throw new Error('Penyaluran Dana Zakat hanya diperbolehkan untuk kategori 8 Asnaf.');
    }
    if (params.mustahik.surveyStatus !== 'layak') {
      throw new Error(
        `Mustahik "${params.mustahik.fullName}" belum berstatus Layak pada survei kelayakan.`
      );
    }
  }

  // Business Rule: Never exceed fund balance
  const bucketBal = params.balances.find((b) => b.bucket === params.ledgerBucket);
  const availIdr = bucketBal?.currentBalanceIdr || 0;
  const availRice = bucketBal?.riceStockKg || 0;

  if (params.amountIdr > availIdr) {
    throw new Error(
      `Nominal pengajuan (Rp${params.amountIdr.toLocaleString('id-ID')}) melebihi saldo pos dana tersedia (Rp${availIdr.toLocaleString('id-ID')}).`
    );
  }
  if (params.riceKg > availRice) {
    throw new Error(
      `Jumlah beras (${params.riceKg} kg) melebihi stok beras tersedia (${availRice} kg).`
    );
  }

  try {
    const now = new Date().toISOString();
    const id = `dist_${Date.now()}`;
    const distCode = generateDistCode(params.existingCount + 1);

    const dist: Distribution = {
      id,
      distCode,
      mustahikId: params.mustahik.id,
      mustahikName: params.mustahik.fullName,
      maskedRecipient: params.mustahik.maskedName,
      asnafCategory: params.mustahik.asnafCategory,
      programId: params.program?.id || '',
      programTitle: params.program?.title || 'Penyaluran Reguler SDIT Al-Ikhlas',
      ledgerBucket: params.ledgerBucket,
      amountIdr: Math.round(params.amountIdr),
      riceKg: Number(params.riceKg),
      purpose: params.purpose.trim(),
      status: 'diajukan',
      requestedBy: params.actor.displayName,
      txDate: todayIsoDate(),
      createdAt: now,
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'distributions', id), dist);

    const logId = `aud_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: 'CREATE_DISTRIBUTION',
      targetCollection: 'distributions',
      targetId: id,
      summary: `Mengajukan penyaluran ${distCode} kepada ${dist.mustahikName} (${dist.asnafCategory}) dari pos ${dist.ledgerBucket}.`,
      createdAt: now,
    });

    await batch.commit();
    return dist;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'distributions');
  }
}

export async function transitionDistributionStatus(params: {
  dist: Distribution;
  nextStatus: DistributionStatus;
  actor: UserProfile;
  notes?: string;
  cancelReason?: string;
  disbursementDocUrl?: string;
  balances: FundBalance[];
  currentSummary: PublicSummary;
  program?: Program;
}): Promise<void> {
  const { dist, nextStatus, actor } = params;
  const now = new Date().toISOString();

  if (nextStatus === 'dibatalkan' && (!params.cancelReason || params.cancelReason.trim().length < 5)) {
    throw new Error('Alasan pembatalan wajib diisi minimal 5 karakter.');
  }

  const bucketBal = params.balances.find((b) => b.bucket === dist.ledgerBucket);
  if (nextStatus === 'dicairkan') {
    if (!bucketBal || dist.amountIdr > bucketBal.currentBalanceIdr) {
      throw new Error('Saldo pos dana tidak mencukupi untuk mencairkan pengajuan ini.');
    }
    if (dist.riceKg > bucketBal.riceStockKg) {
      throw new Error('Stok beras tidak mencukupi untuk mencairkan pengajuan ini.');
    }
  }

  try {
    const batch = writeBatch(db);
    const updatePayload: Partial<Distribution> = {
      status: nextStatus,
      updatedAt: now,
    };

    if (nextStatus === 'diverifikasi') {
      updatePayload.verifiedBy = actor.displayName;
      if (params.notes) updatePayload.approvalNotes = params.notes;
    } else if (nextStatus === 'disetujui' || nextStatus === 'ditolak') {
      updatePayload.approvedBy = actor.displayName;
      if (params.notes) updatePayload.approvalNotes = params.notes;
    } else if (nextStatus === 'dicairkan') {
      updatePayload.disbursedBy = actor.displayName;
      updatePayload.txDate = todayIsoDate();
      if (params.disbursementDocUrl) {
        updatePayload.disbursementDocUrl = params.disbursementDocUrl;
      }
      if (params.notes) updatePayload.approvalNotes = params.notes;
    } else if (nextStatus === 'dibatalkan') {
      updatePayload.cancelReason = params.cancelReason?.trim();
    }

    batch.update(doc(db, 'distributions', dist.id), updatePayload);

    if (nextStatus === 'dicairkan' && bucketBal) {
      batch.set(doc(db, 'fund_balances', dist.ledgerBucket), {
        ...bucketBal,
        totalOutIdr: bucketBal.totalOutIdr + dist.amountIdr,
        currentBalanceIdr: Math.max(0, bucketBal.currentBalanceIdr - dist.amountIdr),
        riceOutKg: bucketBal.riceOutKg + dist.riceKg,
        riceStockKg: Math.max(0, bucketBal.riceStockKg - dist.riceKg),
        updatedAt: now,
      });

      const ledId = `led_${Date.now()}_out`;
      batch.set(doc(db, 'ledger_entries', ledId), {
        id: ledId,
        txDate: todayIsoDate(),
        bucket: dist.ledgerBucket,
        direction: 'keluar',
        amountIdr: dist.amountIdr,
        riceKg: dist.riceKg,
        referenceType: 'distribution',
        referenceId: dist.id,
        referenceCode: dist.distCode,
        description: `Pencairan ${dist.asnafCategory} (${dist.mustahikName}): ${dist.purpose}`,
        actorUid: actor.uid,
        createdAt: now,
      });

      if (params.program && params.program.id) {
        batch.update(doc(db, 'programs', params.program.id), {
          distributedAmount: params.program.distributedAmount + dist.amountIdr,
          updatedAt: now,
        });
      }

      const pubId = `pub_${dist.id}`;
      batch.set(doc(db, 'public_transparency', pubId), {
        id: pubId,
        txDate: todayIsoDate(),
        maskedRecipient: dist.maskedRecipient,
        asnafCategory: dist.asnafCategory,
        programTitle: dist.programTitle || 'Penyaluran ZIS SDIT Al-Ikhlas',
        ledgerBucket: dist.ledgerBucket,
        amountIdr: dist.amountIdr,
        riceKg: dist.riceKg,
        status: 'dicairkan',
        createdAt: now,
      });

      batch.set(doc(db, 'public_stats', 'summary'), {
        ...params.currentSummary,
        totalDistributedIdr: params.currentSummary.totalDistributedIdr + dist.amountIdr,
        totalRiceDistributedKg: params.currentSummary.totalRiceDistributedKg + dist.riceKg,
        zakatBalanceIdr:
          dist.ledgerBucket === 'zakat'
            ? Math.max(0, params.currentSummary.zakatBalanceIdr - dist.amountIdr)
            : params.currentSummary.zakatBalanceIdr,
        infakBalanceIdr:
          dist.ledgerBucket === 'infak_sedekah'
            ? Math.max(0, params.currentSummary.infakBalanceIdr - dist.amountIdr)
            : params.currentSummary.infakBalanceIdr,
        amilBalanceIdr:
          dist.ledgerBucket === 'amil'
            ? Math.max(0, params.currentSummary.amilBalanceIdr - dist.amountIdr)
            : params.currentSummary.amilBalanceIdr,
        updatedAt: now,
      });
    }

    // Reverse if cancelling an already-disbursed distribution
    if (nextStatus === 'dibatalkan' && dist.status === 'dicairkan' && bucketBal) {
      batch.set(doc(db, 'fund_balances', dist.ledgerBucket), {
        ...bucketBal,
        totalOutIdr: Math.max(0, bucketBal.totalOutIdr - dist.amountIdr),
        currentBalanceIdr: bucketBal.currentBalanceIdr + dist.amountIdr,
        riceOutKg: Math.max(0, bucketBal.riceOutKg - dist.riceKg),
        riceStockKg: bucketBal.riceStockKg + dist.riceKg,
        updatedAt: now,
      });

      const ledId = `led_${Date.now()}_rev_out`;
      batch.set(doc(db, 'ledger_entries', ledId), {
        id: ledId,
        txDate: todayIsoDate(),
        bucket: dist.ledgerBucket,
        direction: 'koreksi_batal',
        amountIdr: dist.amountIdr,
        riceKg: dist.riceKg,
        referenceType: 'distribution',
        referenceId: dist.id,
        referenceCode: dist.distCode,
        description: `Pembatalan pencairan ${dist.distCode}: ${params.cancelReason}`,
        actorUid: actor.uid,
        createdAt: now,
      });
    }

    const logId = `aud_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: `DIST_${nextStatus.toUpperCase()}`,
      targetCollection: 'distributions',
      targetId: dist.id,
      reason: params.cancelReason || params.notes || '',
      summary: `Mengubah status penyaluran ${dist.distCode} menjadi ${nextStatus}.`,
      createdAt: now,
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `distributions/${dist.id}`);
  }
}

export async function updateSettingsParams(
  nextSettings: ZisSettings,
  actor: UserProfile
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    batch.set(doc(db, 'settings', 'zis_params'), {
      ...nextSettings,
      updatedAt: now,
      updatedBy: actor.displayName,
    });

    const logId = `aud_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_SETTINGS',
      targetCollection: 'settings',
      targetId: 'zis_params',
      summary: `Memperbarui parameter ZIS: Emas Rp${nextSettings.goldPricePerGram}/g, Beras Rp${nextSettings.ricePricePerKg}/kg, Amil ${nextSettings.amilSharePercent}%.`,
      createdAt: now,
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/zis_params');
  }
}

export async function updateUserRoleByAdmin(
  targetUser: UserProfile,
  nextRole: UserRole,
  isActive: boolean,
  actor: UserProfile
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUser.uid), {
      role: nextRole,
      isActive,
      updatedAt: now,
    });

    const logId = `aud_${Date.now()}`;
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CHANGE_USER_ROLE',
      targetCollection: 'users',
      targetId: targetUser.uid,
      summary: `Mengubah hak akses ${targetUser.displayName} menjadi ${nextRole} (${isActive ? 'Aktif' : 'Nonaktif'}).`,
      createdAt: now,
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function saveProgramRecord(
  program: Omit<Program, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  actor: UserProfile
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const id = program.id || `prog_${Date.now()}`;
    await setDoc(
      doc(db, 'programs', id),
      {
        ...program,
        id,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    const logId = `aud_${Date.now()}`;
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'SAVE_PROGRAM',
      targetCollection: 'programs',
      targetId: id,
      summary: `Menyimpan program ZIS "${program.title}".`,
      createdAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'programs');
  }
}

export async function saveScheduleRecord(
  item: Omit<ScheduleItem, 'id' | 'createdAt' | 'createdBy'>,
  actor: UserProfile
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const id = `sch_${Date.now()}`;
    await setDoc(doc(db, 'schedules', id), {
      id,
      ...item,
      createdBy: actor.uid,
      createdAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'schedules');
  }
}

export async function updateReceiptByDocUpdate(id: string, data: Record<string, unknown>) {
  await updateDoc(doc(db, 'receipts', id), data);
}
