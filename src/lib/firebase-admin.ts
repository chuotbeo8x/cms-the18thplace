import type { App, AppOptions, ServiceAccount } from 'firebase-admin/app';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';

function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const rawJsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJsonEnv) {
    const rawJson = stripSurroundingQuotes(rawJsonEnv);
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
      projectId: stripSurroundingQuotes(projectId),
      clientEmail: stripSurroundingQuotes(clientEmail),
      privateKey: stripSurroundingQuotes(privateKeyRaw).replace(/\\n/g, '\n'),
    };
  }
  return null;
}

export function getFirebaseProjectId(): string | null {
  const sa = parseServiceAccountFromEnv();
  if (sa?.projectId) return sa.projectId;
  const direct = process.env.FIREBASE_PROJECT_ID?.trim() || process.env.GCLOUD_PROJECT?.trim();
  return direct ? stripSurroundingQuotes(direct) : null;
}

export function getStorageBucketName(): string | null {
  const explicit = process.env.FIREBASE_STORAGE_BUCKET?.trim();
  if (explicit) return stripSurroundingQuotes(explicit).replace(/^gs:\/\//i, '');
  return null;
}

export function isFirebaseConfigured(): boolean {
  if (parseServiceAccountFromEnv()) return true;
  if (process.env.FIRESTORE_EMULATOR_HOST?.trim() && getFirebaseProjectId()) return true;
  // Vercel does not provide GCP Application Default Credentials (ADC) metadata.
  if (!process.env.VERCEL && (process.env.FIREBASE_USE_ADC === 'true' || Boolean(process.env.K_SERVICE))) {
    return true;
  }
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

export async function getFirebaseApp(): Promise<App | null> {
  if (!isFirebaseConfigured()) return null;

  const { cert, getApp, getApps, initializeApp } = await import('firebase-admin/app');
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

export async function getFirestoreDb(): Promise<Firestore | null> {
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getFirestore } = await import('firebase-admin/firestore');
  return getFirestore(app);
}

export async function getStorageBucket() {
  const app = await getFirebaseApp();
  const bucketName = getStorageBucketName();
  if (!app || !bucketName) return null;
  const { getStorage } = await import('firebase-admin/storage');
  return getStorage(app).bucket(bucketName);
}

export async function getFirebaseAuth(): Promise<Auth | null> {
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getAuth } = await import('firebase-admin/auth');
  return getAuth(app);
}
