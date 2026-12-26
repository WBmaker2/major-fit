import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  FitDiagnosisReport,
  GuidebookDoc,
  ReportHeaderOptions,
  Stage1ExtractionResult,
  UniversityMajorRequirement,
} from '../../types/majorFit';

const DB_NAME = 'major-fit-db';
const DB_VERSION = 2;

export interface TeacherOverrideRecord {
  overrideKey: string; // `${storeName || 'demo'}::${normalizedMajor}`
  storeName: string;
  targetMajor: string;
  updatedAt: string;
  universities: UniversityMajorRequirement[];
  note?: string;
}

interface MajorFitDbSchema extends DBSchema {
  guidebooks: {
    key: string;
    value: GuidebookDoc;
  };
  majorCache: {
    key: string;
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
  overrides: {
    key: string;
    value: TeacherOverrideRecord;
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
        if (!db.objectStoreNames.contains('overrides')) {
          db.createObjectStore('overrides', { keyPath: 'overrideKey' });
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

export function buildOverrideKey(storeName: string, targetMajor: string): string {
  return `${storeName || 'demo'}::${targetMajor.trim().toLowerCase()}`;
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

// 교사 검증 오버라이드 CRUD
export async function getTeacherMajorOverride(
  storeName: string,
  targetMajor: string,
): Promise<TeacherOverrideRecord | null> {
  const db = await getDb();
  const key = buildOverrideKey(storeName, targetMajor);
  return (await db.get('overrides', key)) ?? null;
}

export async function saveTeacherMajorOverride(params: {
  storeName: string;
  targetMajor: string;
  universities: UniversityMajorRequirement[];
  note?: string;
}): Promise<TeacherOverrideRecord> {
  const db = await getDb();
  const record: TeacherOverrideRecord = {
    overrideKey: buildOverrideKey(params.storeName, params.targetMajor),
    storeName: params.storeName || 'demo',
    targetMajor: params.targetMajor.trim(),
    updatedAt: new Date().toISOString(),
    universities: params.universities,
    note: params.note,
  };
  await db.put('overrides', record);
  return record;
}

export async function deleteTeacherMajorOverride(
  storeName: string,
  targetMajor: string,
): Promise<void> {
  const db = await getDb();
  await db.delete('overrides', buildOverrideKey(storeName, targetMajor));
}

export async function listTeacherOverrides(): Promise<TeacherOverrideRecord[]> {
  const db = await getDb();
  return db.getAll('overrides');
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

export function saveApiKey(apiKey: string, doNotPersist = false): void {
  try {
    const trimmed = apiKey.trim();
    if (doNotPersist || !trimmed) {
      localStorage.removeItem(LS_API_KEY);
    } else {
      localStorage.setItem(LS_API_KEY, trimmed);
    }
  } catch {
    // ignore
  }
}

export function clearStoredApiKey(): void {
  try {
    localStorage.removeItem(LS_API_KEY);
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

/**
 * 교사 PC 교체·이관용 전체 로컬 데이터 백업 번들 (보안상 API 키는 절대 포함하지 않음)
 */
export interface FullLocalBackupBundle {
  schemaVersion: 'majorfit-full-backup-v1';
  exportedAt: string;
  storeName?: string;
  schoolOffered2015: string[];
  schoolOffered2022: string[];
  reportHeaderOptions: ReportHeaderOptions;
  guidebooks: GuidebookDoc[];
  overrides: TeacherOverrideRecord[];
  reports: FitDiagnosisReport[];
}

export function serializeFullLocalBackup(
  bundle: Omit<FullLocalBackupBundle, 'schemaVersion' | 'exportedAt'>,
): string {
  const payload: FullLocalBackupBundle = {
    schemaVersion: 'majorfit-full-backup-v1',
    exportedAt: new Date().toISOString(),
    ...bundle,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseFullLocalBackup(rawText: string): FullLocalBackupBundle {
  const parsed = JSON.parse(rawText) as Partial<FullLocalBackupBundle>;
  if (
    !parsed ||
    parsed.schemaVersion !== 'majorfit-full-backup-v1' ||
    !Array.isArray(parsed.schoolOffered2015) ||
    !Array.isArray(parsed.schoolOffered2022)
  ) {
    throw new Error('유효한 MajorFit 전체 백업 JSON 파일이 아닙니다.');
  }
  return {
    schemaVersion: 'majorfit-full-backup-v1',
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    storeName: typeof parsed.storeName === 'string' ? parsed.storeName : '',
    schoolOffered2015: parsed.schoolOffered2015.map(String),
    schoolOffered2022: parsed.schoolOffered2022.map(String),
    reportHeaderOptions:
      parsed.reportHeaderOptions ?? { ...DEFAULT_REPORT_HEADER_OPTIONS },
    guidebooks: Array.isArray(parsed.guidebooks) ? parsed.guidebooks : [],
    overrides: Array.isArray(parsed.overrides) ? parsed.overrides : [],
    reports: Array.isArray(parsed.reports) ? parsed.reports : [],
  };
}

export async function exportFullLocalBackupFromDb(params: {
  storeName: string;
  schoolOffered2015: string[];
  schoolOffered2022: string[];
  reportHeaderOptions: ReportHeaderOptions;
}): Promise<string> {
  const [guidebooks, overrides, reports] = await Promise.all([
    listStoredGuidebooks(),
    listTeacherOverrides(),
    listDiagnosisReports(),
  ]);
  return serializeFullLocalBackup({
    storeName: params.storeName,
    schoolOffered2015: params.schoolOffered2015,
    schoolOffered2022: params.schoolOffered2022,
    reportHeaderOptions: params.reportHeaderOptions,
    guidebooks,
    overrides,
    reports,
  });
}

export async function restoreFullLocalBackupToDb(
  bundle: FullLocalBackupBundle,
): Promise<void> {
  const db = await getDb();
  await replaceStoredGuidebooks(bundle.guidebooks);

  const txOverride = db.transaction('overrides', 'readwrite');
  await txOverride.store.clear();
  for (const ov of bundle.overrides) {
    await txOverride.store.put(ov);
  }
  await txOverride.done;

  const txReports = db.transaction('reports', 'readwrite');
  await txReports.store.clear();
  for (const rep of bundle.reports) {
    await txReports.store.put(rep);
  }
  await txReports.done;
}
