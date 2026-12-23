import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserRole } from '../types/zis';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const BOOTSTRAP_ADMIN_EMAIL = 'amihndyn@gmail.com';

export interface RoleAccountPreset {
  role: UserRole;
  title: string;
  displayName: string;
  email: string;
  defaultPassword: string;
  description: string;
}

export const ROLE_ACCOUNT_PRESETS: RoleAccountPreset[] = [
  {
    role: 'admin',
    title: 'Admin Sistem',
    displayName: 'H. Ahmad Sulaiman (Admin)',
    email: 'admin@sditalikhlas.sch.id',
    defaultPassword: 'AdminZIS2026!',
    description: 'Mengelola pengguna, parameter nisab/emas/beras, program, dan seluruh data.',
  },
  {
    role: 'amil',
    title: 'Petugas Amil',
    displayName: 'Ust. Abdullah (Amil)',
    email: 'amil@sditalikhlas.sch.id',
    defaultPassword: 'AmilZIS2026!',
    description: 'Mencatat penerimaan, memverifikasi bukti transfer, dan menyalurkan dana.',
  },
  {
    role: 'pimpinan',
    title: 'Pimpinan Lembaga',
    displayName: 'KH. Zulkifli (Pimpinan)',
    email: 'pimpinan@sditalikhlas.sch.id',
    defaultPassword: 'PimpinanZIS2026!',
    description: 'Memantau ringkasan dasbor dan menyetujui pengajuan penyaluran.',
  },
  {
    role: 'muzaki',
    title: 'Muzaki / Donatur',
    displayName: 'Bpk. Ridwan Kurniawan',
    email: 'muzaki@sditalikhlas.sch.id',
    defaultPassword: 'MuzakiZIS2026!',
    description: 'Menunaikan ZIS, melihat riwayat donasi, dan mengunduh kuitansi PDF.',
  },
];

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Koneksi Firebase sedang offline. Periksa konfigurasi Firebase Anda.');
      return false;
    }
    return true;
  }
}
