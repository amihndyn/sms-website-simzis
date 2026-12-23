export type UserRole = 'admin' | 'amil' | 'pimpinan' | 'muzaki';

export type AsnafCategory =
  | 'fakir'
  | 'miskin'
  | 'amil'
  | 'muallaf'
  | 'riqab'
  | 'gharimin'
  | 'fisabilillah'
  | 'ibnu_sabil';

export type FundCategory =
  | 'zakat_fitrah'
  | 'zakat_maal'
  | 'zakat_penghasilan'
  | 'zakat_emas'
  | 'zakat_perdagangan'
  | 'infak'
  | 'sedekah';

export type LedgerBucket = 'zakat' | 'infak_sedekah' | 'amil';

export type PaymentMethod = 'tunai' | 'transfer' | 'qris' | 'beras';

export type ReceiptStatus = 'menunggu_verifikasi' | 'terverifikasi' | 'dibatalkan';

export type DistributionStatus =
  | 'diajukan'
  | 'diverifikasi'
  | 'disetujui'
  | 'dicairkan'
  | 'ditolak'
  | 'dibatalkan';

export type SurveyStatus = 'menunggu' | 'layak' | 'tidak_layak';

export interface ZisSettings {
  id: string;
  institutionName: string;
  institutionAddress: string;
  institutionPhone: string;
  nisabGoldGrams: number;
  goldPricePerGram: number;
  ricePricePerKg: number;
  fitrahRiceKg: number;
  zakatRatePercent: number;
  amilSharePercent: number;
  bankInfo: string;
  qrisLabel: string;
  updatedAt: string;
  updatedBy: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  photoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivateContact {
  email: string;
  phone?: string;
  address?: string;
  updatedAt: string;
}

export interface Program {
  id: string;
  title: string;
  fundType: 'zakat' | 'infak_sedekah';
  category: string;
  description: string;
  targetAmount: number;
  collectedAmount: number;
  distributedAmount: number;
  status: 'aktif' | 'selesai';
  createdAt: string;
  updatedAt: string;
}

export interface Muzaki {
  id: string;
  ownerUid?: string;
  fullName: string;
  phone?: string;
  email?: string;
  address?: string;
  muzakiType: 'individu' | 'lembaga' | 'wali_murid';
  totalContributionIdr: number;
  createdAt: string;
  updatedAt: string;
}

export interface Mustahik {
  id: string;
  fullName: string;
  maskedName: string;
  nikMasked?: string;
  asnafCategory: AsnafCategory;
  phone?: string;
  address?: string;
  familyDependents?: number;
  surveyStatus: SurveyStatus;
  surveyNotes?: string;
  surveyedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  userId: string;
  muzakiId?: string;
  muzakiName: string;
  fundCategory: FundCategory;
  ledgerBucket: 'zakat' | 'infak_sedekah';
  programId?: string;
  programTitle?: string;
  paymentMethod: PaymentMethod;
  amountIdr: number;
  riceKg: number;
  amilAllocationIdr: number;
  netFundIdr: number;
  notes?: string;
  proofUrl?: string;
  status: ReceiptStatus;
  cancelReason?: string;
  verifiedBy?: string;
  txDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface Distribution {
  id: string;
  distCode: string;
  mustahikId: string;
  mustahikName: string;
  maskedRecipient: string;
  asnafCategory: AsnafCategory;
  programId?: string;
  programTitle?: string;
  ledgerBucket: LedgerBucket;
  amountIdr: number;
  riceKg: number;
  purpose: string;
  status: DistributionStatus;
  requestedBy: string;
  verifiedBy?: string;
  approvedBy?: string;
  disbursedBy?: string;
  approvalNotes?: string;
  disbursementDocUrl?: string;
  cancelReason?: string;
  txDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface FundBalance {
  id: string;
  bucket: LedgerBucket;
  label: string;
  totalInIdr: number;
  totalOutIdr: number;
  currentBalanceIdr: number;
  riceInKg: number;
  riceOutKg: number;
  riceStockKg: number;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  txDate: string;
  bucket: LedgerBucket;
  direction: 'masuk' | 'keluar' | 'koreksi_batal';
  amountIdr: number;
  riceKg: number;
  referenceType: 'receipt' | 'distribution';
  referenceId: string;
  referenceCode: string;
  description: string;
  actorUid: string;
  createdAt: string;
}

export interface PublicSummary {
  id: string;
  totalCollectedIdr: number;
  totalDistributedIdr: number;
  totalRiceCollectedKg: number;
  totalRiceDistributedKg: number;
  zakatBalanceIdr: number;
  infakBalanceIdr: number;
  amilBalanceIdr: number;
  muzakiCount: number;
  mustahikCount: number;
  updatedAt: string;
}

export interface PublicTransparencyItem {
  id: string;
  txDate: string;
  maskedRecipient: string;
  asnafCategory: AsnafCategory;
  programTitle: string;
  ledgerBucket: LedgerBucket;
  amountIdr: number;
  riceKg: number;
  status: 'dicairkan' | 'dibatalkan';
  createdAt: string;
}

export interface ScheduleItem {
  id: string;
  title: string;
  date: string;
  time: string;
  category: 'survei' | 'pencairan' | 'rapat' | 'pengumpulan';
  createdBy: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  reason?: string;
  summary: string;
  createdAt: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin Sistem',
  amil: 'Petugas Amil',
  pimpinan: 'Pimpinan Lembaga',
  muzaki: 'Muzaki / Donatur',
};

export const ASNAF_LABELS: Record<AsnafCategory, string> = {
  fakir: 'Fakir',
  miskin: 'Miskin',
  amil: 'Amil',
  muallaf: 'Muallaf',
  riqab: 'Riqab',
  gharimin: 'Gharimin',
  fisabilillah: 'Fisabilillah',
  ibnu_sabil: 'Ibnu Sabil',
};

export const FUND_CATEGORY_LABELS: Record<FundCategory, string> = {
  zakat_fitrah: 'Zakat Fitrah',
  zakat_maal: 'Zakat Maal',
  zakat_penghasilan: 'Zakat Penghasilan',
  zakat_emas: 'Zakat Emas & Perak',
  zakat_perdagangan: 'Zakat Perdagangan',
  infak: 'Infak',
  sedekah: 'Sedekah',
};

export const BUCKET_LABELS: Record<LedgerBucket, string> = {
  zakat: 'Dana Zakat',
  infak_sedekah: 'Dana Infak & Sedekah',
  amil: 'Dana Hak Amil',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  tunai: 'Tunai di Konter',
  transfer: 'Transfer Bank',
  qris: 'QRIS Lembaga',
  beras: 'Beras Fitrah (kg)',
};

export const RECEIPT_STATUS_LABELS: Record<ReceiptStatus, string> = {
  menunggu_verifikasi: 'Menunggu Verifikasi',
  terverifikasi: 'Terverifikasi',
  dibatalkan: 'Dibatalkan',
};

export const DISTRIBUTION_STATUS_LABELS: Record<DistributionStatus, string> = {
  diajukan: 'Diajukan Amil',
  diverifikasi: 'Terverifikasi',
  disetujui: 'Disetujui Pimpinan',
  dicairkan: 'Sudah Dicairkan',
  ditolak: 'Ditolak Pimpinan',
  dibatalkan: 'Dibatalkan',
};

export const SURVEY_STATUS_LABELS: Record<SurveyStatus, string> = {
  menunggu: 'Menunggu Survei',
  layak: 'Layak Menerima',
  tidak_layak: 'Belum Layak',
};
