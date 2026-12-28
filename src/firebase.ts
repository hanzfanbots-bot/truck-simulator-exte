import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  FBUMPER_CATALOG,
  LIVERY_CATALOG,
  RBUMPER_CATALOG,
  STROBO_CATALOG,
  TELOLET_CATALOG,
  VELG_CATALOG,
} from './game/catalog';
import {
  ChassisId,
  FBumperId,
  LiveryId,
  PlayerSave,
  RBumperId,
  RouteId,
  StroboId,
  TeloletId,
  TruckConfig,
  VelgId,
} from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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

// Startup connectivity test (does not block UI)
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export type AuthType = 'google' | 'guest';

export interface AuthSession {
  id: string;
  name: string;
  authType: AuthType;
  photoURL: string | null;
  isCloudUser: boolean;
}

export function createLocalGuestSession(preferredName?: string): AuthSession {
  const storageKey = 'exte_gank_guest_id';
  let guestId = '';
  try {
    guestId = sessionStorage.getItem(storageKey) || '';
    if (!guestId) {
      guestId = `guest_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(storageKey, guestId);
    }
  } catch {
    guestId = `guest_${Math.random().toString(36).slice(2, 10)}`;
  }
  const suffix = guestId.slice(-4).toUpperCase();
  const cleanName = (preferredName || '').trim().slice(0, 24);
  return {
    id: guestId,
    name: cleanName && cleanName !== 'Sopir Exte' ? cleanName : `Tamu ${suffix}`,
    authType: 'guest',
    photoURL: null,
    isCloudUser: false,
  };
}

export function sessionFromFirebaseUser(user: User, fallbackName?: string): AuthSession {
  const isAnon = user.isAnonymous;
  const rawName = isAnon
    ? fallbackName || `Tamu ${user.uid.slice(0, 4).toUpperCase()}`
    : user.displayName || 'Sopir Google';
  return {
    id: user.uid,
    name: rawName.trim().slice(0, 24) || 'Sopir Exte',
    authType: isAnon ? 'guest' : 'google',
    photoURL: isAnon ? null : user.photoURL,
    isCloudUser: true,
  };
}

export async function loginWithGoogle(): Promise<AuthSession> {
  const res = await signInWithPopup(auth, googleProvider);
  return sessionFromFirebaseUser(res.user);
}

export async function loginAsGuest(fallbackName?: string): Promise<{
  session: AuthSession;
  anonymousEnabled: boolean;
}> {
  try {
    const res = await signInAnonymously(auth);
    return {
      session: sessionFromFirebaseUser(res.user, fallbackName),
      anonymousEnabled: true,
    };
  } catch {
    // Graceful fallback so Guest players can still join real-time WebSocket rooms immediately
    return {
      session: createLocalGuestSession(fallbackName),
      anonymousEnabled: false,
    };
  }
}

export async function logoutAccount(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
}

function clampStr(val: string, maxLen: number, fallback: string): string {
  const clean = val.trim().slice(0, maxLen);
  return clean || fallback;
}

function clampPart(val: string, fallback: string): string {
  const clean = val.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  return clean || fallback;
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function sanitizeRoute(val: string): RouteId {
  if (val === 'pantura' || val === 'tol' || val === 'kota_malam' || val === 'pegunungan') return val;
  return 'pantura';
}

function sanitizeChassis(val: string): ChassisId {
  if (val === 'bak_terpal' || val === 'box_kargo' || val === 'sdd_jumbo') return val;
  return 'bak_terpal';
}

export interface CloudPlayerData {
  playerName: string;
  money: number;
  totalDistanceKm: number;
  teloletCount: number;
  olengBonusCount: number;
  selectedRoute: RouteId;
  truck: TruckConfig;
}

export async function loadCloudProfile(userId: string): Promise<CloudPlayerData | null> {
  const path = `players/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'players', userId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      playerName: clampStr(String(d.playerName || 'Sopir Exte'), 32, 'Sopir Exte'),
      money: clampNum(Number(d.money), 0, 100000000),
      totalDistanceKm: clampNum(Number(d.totalDistanceKm), 0, 1000000),
      teloletCount: clampNum(Number(d.teloletCount), 0, 1000000),
      olengBonusCount: clampNum(Number(d.olengBonusCount), 0, 1000000),
      selectedRoute: sanitizeRoute(String(d.selectedRoute || 'pantura')),
      truck: {
        livery: (LIVERY_CATALOG.some((i) => i.id === d.livery) ? d.livery : 'canter_kuning') as LiveryId,
        chassis: sanitizeChassis(String(d.chassis || 'bak_terpal')),
        frontBumper: (FBUMPER_CATALOG.some((i) => i.id === d.frontBumper) ? d.frontBumper : 'patriot') as FBumperId,
        rearBumper: (RBUMPER_CATALOG.some((i) => i.id === d.rearBumper) ? d.rearBumper : 'led_bar') as RBumperId,
        strobo: (STROBO_CATALOG.some((i) => i.id === d.strobo) ? d.strobo : 'polisi') as StroboId,
        velg: (VELG_CATALOG.some((i) => i.id === d.velg) ? d.velg : 'alcoa_chrome') as VelgId,
        telolet: (TELOLET_CATALOG.some((i) => i.id === d.telolet) ? d.telolet : 'basuri_v3') as TeloletId,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProfile(
  session: AuthSession,
  save: PlayerSave
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!session.isCloudUser || !currentUser || currentUser.uid !== session.id) return;
  const uid = currentUser.uid;
  const playerPath = `players/${uid}`;
  const boardPath = `leaderboard/${uid}`;

  try {
    const ref = doc(db, 'players', uid);
    const existing = await getDoc(ref);
    const common = {
      ownerId: uid,
      playerName: clampStr(save.playerName || session.name, 32, 'Sopir Exte'),
      authType: session.authType,
      money: clampNum(Math.round(save.money), 0, 100000000),
      totalDistanceKm: clampNum(Number(save.totalDistanceKm.toFixed(3)), 0, 1000000),
      teloletCount: clampNum(Math.round(save.teloletCount), 0, 1000000),
      olengBonusCount: clampNum(Math.round(save.olengBonusCount), 0, 1000000),
      selectedRoute: sanitizeRoute(save.selectedRoute),
      livery: clampPart(save.truck.livery, 'canter_kuning'),
      chassis: sanitizeChassis(save.truck.chassis),
      frontBumper: clampPart(save.truck.frontBumper, 'patriot'),
      rearBumper: clampPart(save.truck.rearBumper, 'led_bar'),
      strobo: clampPart(save.truck.strobo, 'polisi'),
      velg: clampPart(save.truck.velg, 'alcoa_chrome'),
      telolet: clampPart(save.truck.telolet, 'basuri_v3'),
      updatedAt: serverTimestamp(),
    };

    if (existing.exists()) {
      await setDoc(ref, { ...common, createdAt: existing.data().createdAt }, { merge: false });
    } else {
      await setDoc(ref, { ...common, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }

  try {
    await setDoc(doc(db, 'leaderboard', uid), {
      ownerId: uid,
      playerName: clampStr(save.playerName || session.name, 32, 'Sopir Exte'),
      authType: session.authType,
      livery: clampPart(save.truck.livery, 'canter_kuning'),
      chassis: sanitizeChassis(save.truck.chassis),
      totalDistanceKm: clampNum(Number(save.totalDistanceKm.toFixed(3)), 0, 1000000),
      teloletCount: clampNum(Math.round(save.teloletCount), 0, 1000000),
      olengBonusCount: clampNum(Math.round(save.olengBonusCount), 0, 1000000),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, boardPath);
  }
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  authType: AuthType;
  livery: string;
  chassis: ChassisId;
  totalDistanceKm: number;
  teloletCount: number;
  olengBonusCount: number;
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      orderBy('totalDistanceKm', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        playerName: String(d.playerName || 'Sopir Exte'),
        authType: d.authType === 'google' ? 'google' : 'guest',
        livery: String(d.livery || 'canter_kuning'),
        chassis: sanitizeChassis(String(d.chassis || 'bak_terpal')),
        totalDistanceKm: Number(d.totalDistanceKm || 0),
        teloletCount: Number(d.teloletCount || 0),
        olengBonusCount: Number(d.olengBonusCount || 0),
      };
    });
  } catch {
    return [];
  }
}
