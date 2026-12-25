import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  FitDiagnosisReport,
  GuidebookDoc,
  ReportHeaderOptions,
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
    key: string; // `${storeName}::${normalizedMajor}::${metadataFilter || 'ALL'}`
    value: {
      cacheKey: string;
      storeName: string;
      targetMajor: string;
      metadataFilter?: string;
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

export function buildMajorCacheKey(
  storeName: string,
  targetMajor: string,
  metadataFilter?: string,
): string {
  return `${storeName}::${targetMajor.trim().toLowerCase()}::${metadataFilter?.trim() || 'ALL'}`;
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

export async function replaceStoredGuidebooks(docs: GuidebookDoc[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('guidebooks', 'readwrite');
  await tx.store.clear();
  for (const doc of docs) {
    await tx.store.put(doc);
  }
  await tx.done;
}

export async function deleteStoredGuidebook(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('guidebooks', id);
}

export async function getCachedMajorExtraction(
  storeName: string,
  targetMajor: string,
  metadataFilter?: string,
): Promise<Stage1ExtractionResult | null> {
  const db = await getDb();
  const key = buildMajorCacheKey(storeName, targetMajor, metadataFilter);
  const entry = await db.get('majorCache', key);
  if (!entry) return null;
  return { ...entry.data, fromCache: true };
}

export async function saveCachedMajorExtraction(
  storeName: string,
  result: Stage1ExtractionResult,
): Promise<void> {
  const db = await getDb();
  const cacheKey = buildMajorCacheKey(
    storeName,
    result.targetMajor,
    result.metadataFilter,
  );
  await db.put('majorCache', {
    cacheKey,
    storeName,
    targetMajor: result.targetMajor,
    metadataFilter: result.metadataFilter,
    cachedAt: new Date().toISOString(),
    data: { ...result, fromCache: false },
  });
}

export async function listCachedMajors(storeName?: string): Promise<string[]> {
  const db = await getDb();
  const all = await db.getAll('majorCache');
  const labels = all
    .filter((item) => (!storeName ? true : item.storeName === storeName))
    .map((item) =>
      item.metadataFilter
        ? `${item.targetMajor} (${item.metadataFilter})`
        : item.targetMajor,
    );
  return Array.from(new Set(labels));
}

export async function clearMajorCache(): Promise<void> {
  const db = await getDb();
  await db.clear('majorCache');
}

export async function saveDiagnosisReport(report: FitDiagnosisReport): Promise<void> {
  const db = await getDb();
  await db.put('reports', report);
}

export async function deleteDiagnosisReport(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('reports', id);
}

export async function listDiagnosisReports(): Promise<FitDiagnosisReport[]> {
  const db = await getDb();
  const all = await db.getAll('reports');
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40);
}

// LocalStorage settings
const LS_API_KEY = 'majorfit.geminiApiKey';
const LS_STORE_NAME = 'majorfit.fileSearchStoreName';
const LS_SCHOOL_SUBJECTS_PREFIX = 'majorfit.schoolOffered.';
const LS_REPORT_HEADER = 'majorfit.reportHeaderOptions';

export const DEFAULT_REPORT_HEADER_OPTIONS: ReportHeaderOptions = {
  schoolName: '',
  gradeClass: '',
  counselorName: '',
  includeSignatureLine: false,
};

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
    if (!trimmed) localStorage.removeItem(LS_API_KEY);
    else localStorage.setItem(LS_API_KEY, trimmed);
  } catch {
    // ignore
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
    if (!storeName.trim()) localStorage.removeItem(LS_STORE_NAME);
    else localStorage.setItem(LS_STORE_NAME, storeName.trim());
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

export function loadReportHeaderOptions(): ReportHeaderOptions {
  try {
    const raw = localStorage.getItem(LS_REPORT_HEADER);
    if (!raw) return { ...DEFAULT_REPORT_HEADER_OPTIONS };
    const parsed = JSON.parse(raw) as Partial<ReportHeaderOptions>;
    return {
      schoolName: typeof parsed.schoolName === 'string' ? parsed.schoolName : '',
      gradeClass: typeof parsed.gradeClass === 'string' ? parsed.gradeClass : '',
      counselorName:
        typeof parsed.counselorName === 'string' ? parsed.counselorName : '',
      includeSignatureLine: Boolean(parsed.includeSignatureLine),
    };
  } catch {
    return { ...DEFAULT_REPORT_HEADER_OPTIONS };
  }
}

export function saveReportHeaderOptions(options: ReportHeaderOptions): void {
  try {
    localStorage.setItem(LS_REPORT_HEADER, JSON.stringify(options));
  } catch {
    // ignore
  }
}

export interface SchoolCurriculumBundle {
  schemaVersion: 'majorfit-school-curriculum-v1';
  exportedAt: string;
  schoolName?: string;
  offered2015: string[];
  offered2022: string[];
}

export function exportSchoolCurriculumJson(params: {
  schoolName?: string;
  offered2015: string[];
  offered2022: string[];
}): string {
  const payload: SchoolCurriculumBundle = {
    schemaVersion: 'majorfit-school-curriculum-v1',
    exportedAt: new Date().toISOString(),
    schoolName: params.schoolName?.trim() || undefined,
    offered2015: params.offered2015,
    offered2022: params.offered2022,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseSchoolCurriculumJson(rawText: string): SchoolCurriculumBundle {
  const parsed = JSON.parse(rawText) as Partial<SchoolCurriculumBundle>;
  if (
    !parsed ||
    !Array.isArray(parsed.offered2015) ||
    !Array.isArray(parsed.offered2022)
  ) {
    throw new Error(
      '유효한 MajorFit 학교 교육과정 JSON 형식이 아닙니다. (offered2015, offered2022 배열 필요)',
    );
  }
  return {
    schemaVersion: 'majorfit-school-curriculum-v1',
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    schoolName: typeof parsed.schoolName === 'string' ? parsed.schoolName : undefined,
    offered2015: parsed.offered2015.map(String),
    offered2022: parsed.offered2022.map(String),
  };
}
