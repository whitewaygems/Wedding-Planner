import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const NETLIFY_SAME_ORIGIN_AUTH_HOST = 'weddingplannerbyjoi.netlify.app';
export const NETLIFY_CANONICAL_URL = `https://${NETLIFY_SAME_ORIGIN_AUTH_HOST}`;
const REDIRECT_PENDING_KEY = 'wedding_auth_redirect_pending_v1';

export const isSameOriginNetlifyHost =
  typeof window !== 'undefined' && window.location.hostname === NETLIFY_SAME_ORIGIN_AUTH_HOST;

export function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadOs;
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isIosBrowser() || /Android|Mobile/i.test(navigator.userAgent || '');
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;
}

export function hasPendingAuthRedirect(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearPendingAuthRedirect(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const resolvedFirebaseConfig = {
  ...firebaseConfig,
  authDomain: isSameOriginNetlifyHost ? NETLIFY_SAME_ORIGIN_AUTH_HOST : firebaseConfig.authDomain,
};

const app = initializeApp(resolvedFirebaseConfig);

const databaseId =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? firebaseConfig.firestoreDatabaseId
    : undefined;

export type FirestorePersistenceMode = 'persistent-multi' | 'persistent-single' | 'memory';

let persistenceMode: FirestorePersistenceMode = 'memory';

function initDbWithSettings(settings: Parameters<typeof initializeFirestore>[1]) {
  return databaseId
    ? initializeFirestore(app, settings, databaseId)
    : initializeFirestore(app, settings);
}

function createFirestoreInstance() {
  // Prefer multi-tab IndexedDB persistent cache so previously opened wedding data remains
  // readable offline and edits queue until reconnection.
  try {
    const inst = initDbWithSettings({
      experimentalAutoDetectLongPolling: true,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    persistenceMode = 'persistent-multi';
    return inst;
  } catch {
    try {
      const inst = initDbWithSettings({
        experimentalAutoDetectLongPolling: true,
        localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({}) }),
      });
      persistenceMode = 'persistent-single';
      return inst;
    } catch {
      try {
        const inst = initDbWithSettings({
          experimentalAutoDetectLongPolling: true,
          localCache: memoryLocalCache(),
        });
        persistenceMode = 'memory';
        return inst;
      } catch {
        persistenceMode = 'memory';
        return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
      }
    }
  }
}

export const db = createFirestoreInstance();
export const firestorePersistenceMode: FirestorePersistenceMode = persistenceMode;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('ไม่สามารถเชื่อมต่อฐานข้อมูล Firebase ได้ กรุณาตรวจสอบการตั้งค่า');
      return false;
    }
    // Permission denied on test/connection still confirms online connectivity
    return true;
  }
}

export function formatAuthError(error: unknown): string {
  const errObj = error as { code?: string; message?: string } | null;
  const code = errObj?.code || '';
  const message = errObj?.message || '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/missing-initial-state' || message.toLowerCase().includes('missing initial state')) {
    return `เบราว์เซอร์ปิดกั้นข้อมูลชั่วคราวระหว่างล็อกอิน กรุณาเปิดเว็บหลัก ${NETLIFY_CANONICAL_URL} โดยตรงใน Safari หรือ Chrome (ไม่ใช่โหมดไม่ระบุตัวตนหรือหน้าต่างตัวอย่าง) แล้วลองใหม่อีกครั้ง`;
  }
  if (code === 'auth/popup-closed-by-user' || message.includes('popup-closed-by-user')) {
    return 'คุณปิดหน้าต่างเข้าสู่ระบบ Google ก่อนดำเนินการเสร็จสิ้น กรุณาลองใหม่อีกครั้ง';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'มีหน้าต่างเข้าสู่ระบบ Google เปิดอยู่แล้ว กรุณารอสักครู่แล้วกดลองใหม่อีกครั้ง';
  }
  if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
    return 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัป (Pop-ups) ที่แถบที่อยู่ด้านบนของเบราว์เซอร์ หรือเปิดเว็บนี้ในแท็บใหม่แล้วลองอีกครั้ง';
  }
  if (code === 'auth/unauthorized-domain' || message.includes('unauthorized-domain')) {
    return `โดเมน "${hostname}" ยังไม่ได้รับอนุญาตใน Firebase Authentication กรุณาเพิ่มโดเมนนี้ที่ Firebase Console > Authentication > Settings > Authorized domains (รหัส: auth/unauthorized-domain)`;
  }
  if (code === 'auth/operation-not-allowed' || message.includes('operation-not-allowed')) {
    return 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Console กรุณาไปที่ Authentication > Sign-in method แล้วเปิดใช้ผู้ให้บริการ Google (รหัส: auth/operation-not-allowed)';
  }
  if (code === 'auth/network-request-failed') {
    return 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Google ได้ กรุณาตรวจสอบอินเทอร์เน็ตหรือปิดตัวบล็อกโฆษณา/ส่วนขยายชั่วคราวแล้วลองใหม่ (รหัส: auth/network-request-failed)';
  }
  if (code === 'auth/web-storage-unsupported' || code === 'auth/operation-not-supported-in-this-environment') {
    return 'เบราว์เซอร์ปิดกั้นคุกกี้หรือการจัดเก็บข้อมูลในกรอบหน้าต่างนี้ กรุณาเปิดแอปในแท็บเบราว์เซอร์ใหม่โดยตรง (ไม่ใช่โหมดไม่ระบุตัวตน) แล้วลองอีกครั้ง';
  }
  if (code === 'auth/internal-error') {
    return 'เกิดข้อผิดพลาดระหว่างเชื่อมต่อป๊อปอัป Google Sign-In กรุณาเปิดแอปในแท็บใหม่โดยตรงและอนุญาตคุกกี้บุคคลที่สาม/ป๊อปอัป แล้วลองอีกครั้ง (รหัส: auth/internal-error)';
  }
  const detail = code ? ` (${code})` : '';
  return `ไม่สามารถเข้าสู่ระบบด้วย Google ได้ในขณะนี้${detail} กรุณาอนุญาตป๊อปอัป หรือเปิดหน้านี้ในแท็บเบราว์เซอร์ใหม่แล้วลองอีกครั้ง`;
}

export async function completeRedirectSignIn() {
  try {
    return await getRedirectResult(auth);
  } finally {
    clearPendingAuthRedirect();
  }
}

export async function signInWithGoogle() {
  // On mobile/iOS browsers visiting the same-origin Netlify proxy host, use same-tab
  // signInWithRedirect directly so Safari/Chrome never lose window.opener via COOP or
  // trigger popup blockers, while keeping sessionStorage strictly first-party.
  if (isSameOriginNetlifyHost && isMobileBrowser() && !isStandalonePwa()) {
    try {
      window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
    } catch {
      // ignore storage errors
    }
    await signInWithRedirect(auth, googleProvider);
    return null;
  }

  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code || '';
    if (
      isSameOriginNetlifyHost &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/cancelled-popup-request')
    ) {
      try {
        window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
      } catch {
        // ignore storage errors
      }
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    console.error('Google Sign-In Error:', error);
    throw error;
  }
}

export async function signOutUser() {
  clearPendingAuthRedirect();
  return signOut(auth);
}

