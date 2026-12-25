import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  FitDiagnosisReport,
  GuidebookDoc,
  Stage1ExtractionResult,
} from '../../types/majorFit';

const DB_NAME = 'major-fit-db';
const DB_VERSION = 1;

interface MajorFitDbSchema extends DBSchema {
  guidebooks: {
    key: string;
    value: GuidebookDoc;
  };
  majorCache: {
    key: string; // `${storeName}::${normalizedMajor}`
    value: {
      cacheKey: string;
      storeName: string;
      targetMajor: string;
      cachedAt: string;
      data: Stage1ExtractionResult;
    };
  };
  reports: {
    key: string;
    value: FitDiagnosisReport;
  };
}

let dbPromise: Promise<IDBPDatabase<MajorFitDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<MajorFitDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<MajorFitDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('guidebooks')) {
          db.createObjectStore('guidebooks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('majorCache')) {
          db.createObjectStore('majorCache', { keyPath: 'cacheKey' });
        }
        if (!db.objectStoreNames.contains('reports')) {
          db.createObjectStore('reports', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export function buildMajorCacheKey(storeName: string, targetMajor: string): string {
  return `${storeName}::${targetMajor.trim().toLowerCase()}`;
}

export async function listStoredGuidebooks(): Promise<GuidebookDoc[]> {
  const db = await getDb();
  const docs = await db.getAll('guidebooks');
  return docs.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export async function saveStoredGuidebook(doc: GuidebookDoc): Promise<void> {
  const db = await getDb();
  await db.put('guidebooks', doc);
}

export async function deleteStoredGuidebook(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('guidebooks', id);
}

export async function getCachedMajorExtraction(
  storeName: string,
  targetMajor: string,
): Promise<Stage1ExtractionResult | null> {
  const db = await getDb();
  const key = buildMajorCacheKey(storeName, targetMajor);
  const entry = await db.get('majorCache', key);
  if (!entry) return null;
  return { ...entry.data, fromCache: true };
}

export async function saveCachedMajorExtraction(
  storeName: string,
  result: Stage1ExtractionResult,
): Promise<void> {
  const db = await getDb();
  const cacheKey = buildMajorCacheKey(storeName, result.targetMajor);
  await db.put('majorCache', {
    cacheKey,
    storeName,
    targetMajor: result.targetMajor,
    cachedAt: new Date().toISOString(),
    data: { ...result, fromCache: false },
  });
}

export async function listCachedMajors(storeName?: string): Promise<string[]> {
  const db = await getDb();
  const all = await db.getAll('majorCache');
  return all
    .filter((item) => (!storeName ? true : item.storeName === storeName))
    .map((item) => item.targetMajor);
}

export async function clearMajorCache(): Promise<void> {
  const db = await getDb();
  await db.clear('majorCache');
}

export async function saveDiagnosisReport(report: FitDiagnosisReport): Promise<void> {
  const db = await getDb();
  await db.put('reports', report);
}

export async function listDiagnosisReports(): Promise<FitDiagnosisReport[]> {
  const db = await getDb();
  const all = await db.getAll('reports');
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30);
}

// LocalStorage settings (API Key, File Search Store Name, School Offered Subjects)
const LS_API_KEY = 'majorfit.geminiApiKey';
const LS_STORE_NAME = 'majorfit.fileSearchStoreName';
const LS_SCHOOL_SUBJECTS_PREFIX = 'majorfit.schoolOffered.';

export function loadApiKey(): string {
  try {
    return localStorage.getItem(LS_API_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      localStorage.removeItem(LS_API_KEY);
    } else {
      localStorage.setItem(LS_API_KEY, trimmed);
    }
  } catch {
    // ignore storage errors
  }
}

export function loadStoreName(): string {
  try {
    return localStorage.getItem(LS_STORE_NAME) ?? '';
  } catch {
    return '';
  }
}

export function saveStoreName(storeName: string): void {
  try {
    if (!storeName) {
      localStorage.removeItem(LS_STORE_NAME);
    } else {
      localStorage.setItem(LS_STORE_NAME, storeName);
    }
  } catch {
    // ignore
  }
}

export function loadSchoolOfferedSubjects(
  curriculum: '2015' | '2022',
  fallback: string[],
): string[] {
  try {
    const raw = localStorage.getItem(`${LS_SCHOOL_SUBJECTS_PREFIX}${curriculum}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}

export function saveSchoolOfferedSubjects(
  curriculum: '2015' | '2022',
  subjects: string[],
): void {
  try {
    localStorage.setItem(
      `${LS_SCHOOL_SUBJECTS_PREFIX}${curriculum}`,
      JSON.stringify(subjects),
    );
  } catch {
    // ignore
  }
}
