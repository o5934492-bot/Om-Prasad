import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CropOrderRecord, EmailScanReport, FarmerProfile, MarketplaceListing, PumpDevice, SuccessStory } from '../types/agri';

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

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
  path: string | null,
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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function syncUserToFirestore(user: FarmerProfile): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const publicPath = `users_public/${fbUser.uid}`;
  try {
    await setDoc(
      doc(db, 'users_public', fbUser.uid),
      {
        uid: fbUser.uid,
        displayName: user.name,
        role: user.role,
        district: user.district || '',
        state: user.state || '',
        photoUrl: user.photoUrl || '',
        verifiedIdentity: true,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  const privatePath = `users/${fbUser.uid}/private/profile`;
  try {
    await setDoc(
      doc(db, 'users', fbUser.uid, 'private', 'profile'),
      {
        uid: fbUser.uid,
        email: fbUser.email || user.email || '',
        emailVerified: true,
        phone: user.phone || '',
        authProvider: user.authProvider === 'apple' ? 'apple' : 'google',
        role: user.role,
        name: user.name,
        state: user.state || '',
        district: user.district || '',
        village: user.village || '',
        preferredLanguage: user.preferredLanguage || 'en',
        landArea: Number(user.landArea ?? 0),
        landUnit: user.landUnit || 'acre',
        soilType: user.soilType || '',
        waterSource: user.waterSource || '',
        farmingMethod: user.farmingMethod || 'mixed',
        photoUrl: user.photoUrl || '',
        onboardingCompleted: Boolean(user.onboardingCompleted),
        createdAt: user.createdAt || new Date().toISOString(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function publishVerifiedListingToFirestore(
  listing: MarketplaceListing,
): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified || !listing.aiSurvey?.passed) return;

  const path = `marketplace/${listing.id}`;
  try {
    await setDoc(doc(db, 'marketplace', listing.id), {
      id: listing.id,
      sellerId: fbUser.uid,
      sellerName: listing.sellerName,
      sellerPhotoUrl: listing.sellerPhotoUrl || '',
      sellerVerified: true,
      crop: listing.crop,
      quantityQuintals: listing.quantityQuintals,
      pricePerQuintal: listing.pricePerQuintal,
      qualityGrade: listing.qualityGrade,
      location: listing.location,
      availableFrom: listing.availableFrom,
      description: listing.description,
      imageUrl: listing.imageUrl || '',
      status: listing.status,
      aiSurveyPassed: true,
      aiSurveySummary: listing.aiSurvey.summary.slice(0, 390),
      createdAt: listing.createdAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createOrderInFirestore(
  order: CropOrderRecord,
  listing: MarketplaceListing,
): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified || listing.sellerId === fbUser.uid) return;

  const path = `marketplace/${listing.id}/orders/${order.id}`;
  try {
    await setDoc(doc(db, 'marketplace', listing.id, 'orders', order.id), {
      id: order.id,
      listingId: listing.id,
      buyerId: fbUser.uid,
      buyerName: order.buyerName,
      sellerId: listing.sellerId,
      crop: listing.crop,
      quantityQuintals: order.quantityQuintals,
      totalInr: order.totalInr,
      deliveryMode: order.deliveryMode,
      note: order.note || '',
      status: 'Requested',
      createdAt: order.createdAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchSuccessStoriesFromFirestore(): Promise<SuccessStory[]> {
  const path = 'success_stories';
  try {
    const q = query(
      collection(db, 'success_stories'),
      where('verified', '==', true),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SuccessStory);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishSuccessStoryToFirestore(story: SuccessStory): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const isAdminEmail = (fbUser.email || '').toLowerCase() === 'o5934492@gmail.com';
  const path = `success_stories/${story.id}`;
  try {
    await setDoc(doc(db, 'success_stories', story.id), {
      id: story.id,
      farmerName: story.farmerName,
      farmerPhotoUrl: story.farmerPhotoUrl || '',
      crop: story.crop,
      region: story.region,
      state: story.state,
      district: story.district,
      farmSizeAcres: Number(story.farmSizeAcres || 1),
      title: story.title,
      quote: story.quote,
      farmingPractice: story.farmingPractice || 'Precision Agronomy',
      aiToolUsed: story.aiToolUsed || 'KISAN SETU',
      yieldBeforeQtlPerAcre: Number(story.yieldBeforeQtlPerAcre),
      yieldAfterQtlPerAcre: Number(story.yieldAfterQtlPerAcre),
      incomeChangePct: Number(story.incomeChangePct),
      waterSavedPct: Number(story.waterSavedPct),
      year: story.year || String(new Date().getFullYear()),
      verifiedSource: story.verifiedSource || 'Farmer Verified Submission',
      verified: isAdminEmail,
      createdByUserId: fbUser.uid,
      createdAt: story.createdAt || new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncPumpToFirestore(pump: PumpDevice): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}/pump_devices/${pump.id}`;
  try {
    await setDoc(
      doc(db, 'users', fbUser.uid, 'pump_devices', pump.id),
      {
        id: pump.id,
        userId: fbUser.uid,
        name: pump.name,
        fieldName: pump.fieldName,
        wifiSsid: pump.wifiSsid,
        controllerType: pump.controllerType,
        endpointUrl: pump.endpointUrl,
        relayPin: Number(pump.relayPin),
        horsePower: Number(pump.horsePower),
        autoShutoffMinutes: Number(pump.autoShutoffMinutes),
        dryRunCutoffMins: Number(pump.dryRunCutoffMins),
        status: pump.status,
        lastStartedAt: pump.lastStartedAt || '',
        autoShutoffAt: pump.autoShutoffAt || '',
        totalRuntimeMinutes: Number(pump.totalRuntimeMinutes || 0),
        createdAt: pump.createdAt || new Date().toISOString(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePumpFromFirestore(pumpId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}/pump_devices/${pumpId}`;
  try {
    await deleteDoc(doc(db, 'users', fbUser.uid, 'pump_devices', pumpId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncEmailScanToFirestore(report: EmailScanReport): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}/email_scans/${report.id}`;
  try {
    await setDoc(doc(db, 'users', fbUser.uid, 'email_scans', report.id), {
      id: report.id,
      userId: fbUser.uid,
      senderName: (report.senderName || '').slice(0, 120),
      senderEmail: (report.senderEmail || '').slice(0, 180),
      subject: (report.subject || 'Untitled Email').slice(0, 240),
      bodyPreview: (report.bodyPreview || '').slice(0, 400),
      verdict: report.verdict,
      riskScore: Number(report.riskScore || 0),
      category: (report.category || 'Safe Agricultural Notice').slice(0, 80),
      summary: (report.summary || '').slice(0, 600),
      replyGuidance: (report.replyGuidance || '').slice(0, 400),
      source: report.source === 'gemini-ai' ? 'gemini-ai' : 'heuristic',
      createdAt: report.createdAt || new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEmailScanFromFirestore(scanId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}/email_scans/${scanId}`;
  try {
    await deleteDoc(doc(db, 'users', fbUser.uid, 'email_scans', scanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}


