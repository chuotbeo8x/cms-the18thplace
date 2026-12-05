import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type AppOptions,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const jsonText = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const projectId = String(parsed.project_id ?? parsed.projectId ?? '').trim();
      const clientEmail = String(parsed.client_email ?? parsed.clientEmail ?? '').trim();
      const privateKey = String(parsed.private_key ?? parsed.privateKey ?? '').replace(/\\n/g, '\n');
      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
    } catch {
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (projectId && clientEmail && privateKeyRaw) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
    };
  }
  return null;
}

export function getFirebaseProjectId(): string | null {
  const sa = parseServiceAccountFromEnv();
  if (sa?.projectId) return sa.projectId;
  const direct = process.env.FIREBASE_PROJECT_ID?.trim() || process.env.GCLOUD_PROJECT?.trim();
  return direct || null;
}

export function getStorageBucketName(): string | null {
  const explicit = process.env.FIREBASE_STORAGE_BUCKET?.trim();
  if (explicit) return explicit.replace(/^gs:\/\//i, '');
  return null;
}

export function isFirebaseConfigured(): boolean {
  if (parseServiceAccountFromEnv()) return true;
  if (process.env.FIRESTORE_EMULATOR_HOST?.trim() && getFirebaseProjectId()) return true;
  if (process.env.FIREBASE_USE_ADC === 'true' || Boolean(process.env.K_SERVICE)) return true;
  return false;
}

export function isFirebaseStorageConfigured(): boolean {
  return isFirebaseConfigured() && Boolean(getStorageBucketName());
}

export function getFirebaseBackendLabel(): 'firestore' | 'local_file' {
  return isFirebaseConfigured() ? 'firestore' : 'local_file';
}

export function getStorageBackendLabel(): 'firebase_storage' | 'local_uploads' {
  return isFirebaseStorageConfigured() ? 'firebase_storage' : 'local_uploads';
}

export function getFirebaseApp(): App | null {
  if (!isFirebaseConfigured()) return null;
  if (getApps().length > 0) return getApp();

  const sa = parseServiceAccountFromEnv();
  const projectId = getFirebaseProjectId() ?? undefined;
  const storageBucket = getStorageBucketName() ?? undefined;

  const options: AppOptions = {};
  if (sa) {
    options.credential = cert(sa);
    options.projectId = sa.projectId;
  } else if (projectId) {
    options.projectId = projectId;
  }
  if (storageBucket) {
    options.storageBucket = storageBucket;
  }

  return initializeApp(options);
}

export function getFirestoreDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  return getFirestore(app);
}

export function getStorageBucket() {
  const app = getFirebaseApp();
  const bucketName = getStorageBucketName();
  if (!app || !bucketName) return null;
  return getStorage(app).bucket(bucketName);
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  return getAuth(app);
}
