import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  findDemoStage1ForMajor,
  SAMPLE_CLASS_BATCH_ROWS,
  SAMPLE_STUDENT_PRESETS,
} from '../constants/demoGuidebookData';
import {
  DEFAULT_SCHOOL_OFFERED_2015,
  DEFAULT_SCHOOL_OFFERED_2022,
} from '../constants/subjectEquivalenceMap';
import { buildClassBatchHwpxZipBlob } from '../services/export/batchHwpxZipExporter';
import {
  buildClassCounselSummaryCsv,
  buildUnmetDemandCsv,
  parseClassBatchCsv,
} from '../services/export/classCounselCsvExporter';
import {
  buildMajorFitHwpxBlob,
  getMajorFitHwpxFilename,
} from '../services/export/majorFitHwpxBuilder';
import {
  deleteRemoteStoreDocument,
  downloadCitationMediaAsUrl,
  ensureGuidebookStore,
  fetchStoreQuota,
  FREE_STORE_LIMIT_BYTES,
  listRemoteStoreDocuments,
  uploadGuidebookPdf,
  type StoreQuotaSummary,
} from '../services/gemini/guidebookStoreService';
import {
  buildDeterministicPrescription,
  buildYearMetadataFilter,
  runStage1ExtractRequirements,
  runStage2CodeExecutionPrescription,
} from '../services/gemini/majorFitPipeline';
import {
  aggregateUnmetSubjectDemand,
  evaluateStudentMajorFit,
} from '../services/matcher/subjectMatcher';
import {
  clearMajorCache,
  deleteDiagnosisReport,
  deleteStoredGuidebook,
  exportSchoolCurriculumJson,
  getCachedMajorExtraction,
  listCachedMajors,
  listDiagnosisReports,
  listStoredGuidebooks,
  loadApiKey,
  loadReportHeaderOptions,
  loadSchoolOfferedSubjects,
  loadStoreName,
  parseSchoolCurriculumJson,
  replaceStoredGuidebooks,
  saveApiKey,
  saveCachedMajorExtraction,
  saveDiagnosisReport,
  saveReportHeaderOptions,
  saveSchoolOfferedSubjects,
  saveStoreName,
  saveStoredGuidebook,
} from '../services/storage/majorFitDb';
import type {
  ClassBatchDiagnosisItem,
  ClassBatchRow,
  CurriculumVersion,
  FitDiagnosisReport,
  GuidebookDoc,
  GuideYearFilter,
  MultiMajorComparisonItem,
  ReportHeaderOptions,
  Stage1ExtractionResult,
  StudentSubjectProfile,
} from '../types/majorFit';

export type WorkspaceTab = 'matrix' | 'prescription' | 'classTable';

function buildInitialReport(
  profile: StudentSubjectProfile,
  schoolOfferedSubjects: string[],
): FitDiagnosisReport {
  const stage1 = findDemoStage1ForMajor(profile.targetMajor);
  const localMatch = evaluateStudentMajorFit({
    studentAnonId: profile.anonId,
    targetMajor: profile.targetMajor,
    curriculum: profile.curriculum,
    studentSubjects: profile.completedSubjects,
    plannedSubjects: profile.plannedSubjects ?? [],
    requirements: stage1.universities,
    schoolOfferedSubjects,
  });
  const stage2 = buildDeterministicPrescription(localMatch);
  return {
    id: `demo-${Date.now()}`,
    createdAt: new Date().toISOString(),
    student: profile,
    schoolOfferedSubjects,
    stage1,
    localMatch,
    stage2,
  };
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function useMajorFit() {
  const [apiKey, setApiKeyState] = useState<string>(() => loadApiKey());
  const [storeName, setStoreNameState] = useState<string>(() => loadStoreName());
  const [storeQuota, setStoreQuota] = useState<StoreQuotaSummary | null>(null);
  const [guidebooks, setGuidebooks] = useState<GuidebookDoc[]>([]);
  const [cachedMajors, setCachedMajors] = useState<string[]>([]);
  const [recentReports, setRecentReports] = useState<FitDiagnosisReport[]>([]);
  const [guideYearFilter, setGuideYearFilter] = useState<GuideYearFilter>('ALL');

  const [schoolOffered2015, setSchoolOffered2015] = useState<string[]>(() =>
    loadSchoolOfferedSubjects('2015', DEFAULT_SCHOOL_OFFERED_2015),
  );
  const [schoolOffered2022, setSchoolOffered2022] = useState<string[]>(() =>
    loadSchoolOfferedSubjects('2022', DEFAULT_SCHOOL_OFFERED_2022),
  );
  const [reportHeaderOptions, setReportHeaderOptionsState] =
    useState<ReportHeaderOptions>(() => loadReportHeaderOptions());

  const [student, setStudent] = useState<StudentSubjectProfile>(
    () => SAMPLE_STUDENT_PRESETS[0].profile,
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('matrix');
  const [includeLocalNameInExport, setIncludeLocalNameInExport] = useState(false);

  const [report, setReport] = useState<FitDiagnosisReport>(() =>
    buildInitialReport(
      SAMPLE_STUDENT_PRESETS[0].profile,
      loadSchoolOfferedSubjects('2022', DEFAULT_SCHOOL_OFFERED_2022),
    ),
  );

  // 전공별 Stage1 메모리 맵 (학급 일괄 ZIP 및 복수 전공 What-If 실시간 비교용)
  const stage1MapRef = useRef<Map<string, Stage1ExtractionResult>>(new Map());
  const [stage1Version, setStage1Version] = useState(0);

  const [classRows, setClassRows] = useState<ClassBatchRow[]>(SAMPLE_CLASS_BATCH_ROWS);
  const [classResults, setClassResults] = useState<ClassBatchDiagnosisItem[]>([]);

  const [isUploading, setIsUploading] = useState(false);
  const [isSyncingStore, setIsSyncingStore] = useState(false);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchZipProgress, setBatchZipProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const [mediaPreviews, setMediaPreviews] = useState<Record<string, string>>({});
  const [loadingMediaId, setLoadingMediaId] = useState<string | null>(null);

  const activeSchoolOffered = useMemo(
    () => (student.curriculum === '2015' ? schoolOffered2015 : schoolOffered2022),
    [student.curriculum, schoolOffered2015, schoolOffered2022],
  );

  const metadataFilter = useMemo(
    () => buildYearMetadataFilter(guideYearFilter),
    [guideYearFilter],
  );

  const isLiveMode = Boolean(apiKey.trim() && storeName && guidebooks.length > 0);
  const hasApiKey = Boolean(apiKey.trim());

  // 초기 IndexedDB 로드
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [docs, majors, reports] = await Promise.all([
          listStoredGuidebooks(),
          listCachedMajors(storeName || undefined),
          listDiagnosisReports(),
        ]);
        if (!mounted) return;
        setGuidebooks(docs);
        setCachedMajors(majors);
        setRecentReports(reports);
      } catch {
        // IndexedDB 비활성 환경 방어
      }
    })();
    return () => {
      mounted = false;
    };
  }, [storeName]);

  // API 키 + Store가 있으면 원격 용량 조회
  useEffect(() => {
    if (!apiKey.trim() || !storeName) {
      setStoreQuota(null);
      return;
    }
    let cancelled = false;
    fetchStoreQuota(apiKey, storeName)
      .then((quota) => {
        if (!cancelled) setStoreQuota(quota);
      })
      .catch(() => {
        // 네트워크/키 오류 시 로컬 합산 표시로 폴백
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey, storeName, guidebooks.length]);

  const effectiveQuota = useMemo<StoreQuotaSummary>(() => {
    if (storeQuota) return storeQuota;
    const localSize = guidebooks.reduce((acc, d) => acc + d.sizeBytes, 0);
    return {
      storeName: storeName || '미연결 (로컬 체험 모드)',
      displayName: 'major-fit-university-guidebooks',
      sizeBytes: localSize,
      limitBytes: FREE_STORE_LIMIT_BYTES,
      usagePercent: Math.min(
        100,
        Math.round((localSize / FREE_STORE_LIMIT_BYTES) * 1000) / 10,
      ),
      activeDocumentsCount: guidebooks.filter((g) => g.status === 'ACTIVE').length,
      pendingDocumentsCount: 0,
      failedDocumentsCount: 0,
    };
  }, [storeQuota, guidebooks, storeName]);

  const updateApiKey = useCallback((nextKey: string) => {
    const trimmed = nextKey.trim();
    setApiKeyState(trimmed);
    saveApiKey(trimmed);
    setErrorMessage('');
  }, []);

  const updateSchoolOffered = useCallback(
    (curriculum: CurriculumVersion, subjects: string[]) => {
      if (curriculum === '2015') {
        setSchoolOffered2015(subjects);
      } else {
        setSchoolOffered2022(subjects);
      }
      saveSchoolOfferedSubjects(curriculum, subjects);
    },
    [],
  );

  const updateReportHeaderOptions = useCallback((next: ReportHeaderOptions) => {
    setReportHeaderOptionsState(next);
    saveReportHeaderOptions(next);
  }, []);

  // 원격 File Search Store 동기화 (다른 기기/브라우저에서 기존 Store 재연결 지원)
  const syncRemoteStore = useCallback(
    async (overrideStoreName?: string) => {
      setErrorMessage('');
      if (!apiKey.trim()) {
        setErrorMessage(
          '원격 서고를 동기화하려면 먼저 상단 [API 설정]에서 API 키를 입력해 주세요.',
        );
        return;
      }
      const targetStore = (overrideStoreName ?? storeName).trim();
      if (!targetStore) {
        setErrorMessage('연결할 File Search Store ID가 없습니다. PDF를 먼저 업로드하거나 Store ID를 입력해 주세요.');
        return;
      }

      setIsSyncingStore(true);
      try {
        setStatusMessage(`원격 File Search Store(${targetStore}) 문서 목록을 동기화하는 중...`);
        const [quota, remoteDocs] = await Promise.all([
          fetchStoreQuota(apiKey, targetStore),
          listRemoteStoreDocuments(apiKey, targetStore),
        ]);

        if (targetStore !== storeName) {
          setStoreNameState(targetStore);
          saveStoreName(targetStore);
        }
        setStoreQuota(quota);

        const existingMap = new Map(guidebooks.map((g) => [g.documentName, g]));
        const syncedDocs: GuidebookDoc[] = remoteDocs.map((rd) => {
          const prev = existingMap.get(rd.documentName);
          return {
            id: prev?.id ?? crypto.randomUUID(),
            documentName: rd.documentName,
            displayName: rd.displayName || prev?.displayName || '가이드북 PDF',
            fileName: prev?.fileName ?? `${rd.displayName}.pdf`,
            sizeBytes: rd.sizeBytes || prev?.sizeBytes || 0,
            year: prev?.year ?? new Date(rd.createTime).getFullYear(),
            issuer: prev?.issuer ?? '원격 동기화 문서',
            uploadedAt: rd.createTime || prev?.uploadedAt || new Date().toISOString(),
            status: rd.state.includes('FAIL')
              ? 'FAILED'
              : rd.state.includes('PENDING')
                ? 'INDEXING'
                : 'ACTIVE',
          };
        });

        await replaceStoredGuidebooks(syncedDocs);
        setGuidebooks(syncedDocs);
        setStatusMessage(
          `원격 서고 동기화 완료: 총 ${syncedDocs.length}권의 가이드북 문서를 불러왔습니다.`,
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? `원격 서고 동기화 실패: ${err.message}`
            : '원격 서고 동기화 중 오류가 발생했습니다.',
        );
      } finally {
        setIsSyncingStore(false);
      }
    },
    [apiKey, storeName, guidebooks],
  );

  // 가이드북 PDF 업로드 & File Search Store 색인
  const uploadGuidebook = useCallback(
    async (file: File, meta: { displayName: string; year: number; issuer: string }) => {
      setErrorMessage('');
      if (!apiKey.trim()) {
        setErrorMessage(
          'PDF를 File Search Store에 색인하려면 먼저 상단 [API 설정]에서 Google AI Studio API 키를 입력해 주세요.',
        );
        return;
      }

      setIsUploading(true);
      try {
        setStatusMessage('File Search Store 연결 확인 중...');
        const store = await ensureGuidebookStore(apiKey, storeName || undefined);
        if (store.storeName !== storeName) {
          setStoreNameState(store.storeName);
          saveStoreName(store.storeName);
        }

        const doc = await uploadGuidebookPdf({
          apiKey,
          storeName: store.storeName,
          file,
          displayName: meta.displayName.trim() || file.name.replace(/\.pdf$/i, ''),
          year: meta.year,
          issuer: meta.issuer.trim() || '대학/교육청',
          onProgress: (text) => setStatusMessage(text),
        });

        await saveStoredGuidebook(doc);
        const updatedDocs = await listStoredGuidebooks();
        setGuidebooks(updatedDocs);

        const refreshedQuota = await fetchStoreQuota(apiKey, store.storeName).catch(
          () => null,
        );
        if (refreshedQuota) setStoreQuota(refreshedQuota);

        setStatusMessage(`"${doc.displayName}" 가이드북 색인이 완료되었습니다.`);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : '가이드북 업로드 중 오류가 발생했습니다.',
        );
      } finally {
        setIsUploading(false);
      }
    },
    [apiKey, storeName],
  );

  const removeGuidebook = useCallback(
    async (doc: GuidebookDoc) => {
      setErrorMessage('');
      try {
        if (apiKey.trim() && doc.documentName.startsWith('fileSearchStores/')) {
          await deleteRemoteStoreDocument(apiKey, doc.documentName).catch(() => undefined);
        }
        await deleteStoredGuidebook(doc.id);
        const updatedDocs = await listStoredGuidebooks();
        setGuidebooks(updatedDocs);
        setStatusMessage(`"${doc.displayName}" 문서를 서고에서 제거했습니다.`);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : '문서 삭제 중 오류가 발생했습니다.',
        );
      }
    },
    [apiKey],
  );

  const resetMajorCache = useCallback(async () => {
    await clearMajorCache();
    stage1MapRef.current.clear();
    setStage1Version((v) => v + 1);
    setCachedMajors([]);
    setStatusMessage('저장된 전공별 가이드북 기준 캐시를 초기화했습니다.');
  }, []);

  /**
   * 전공 기준 추출 (IndexedDB 캐시 우선 → 미스 시 Stage 1 file_search 단독 + metadata_filter)
   */
  const resolveStage1ForMajor = useCallback(
    async (
      targetMajor: string,
      forceRefresh = false,
    ): Promise<Stage1ExtractionResult> => {
      const normalizedKey = targetMajor.trim();

      if (apiKey.trim() && storeName && guidebooks.length > 0) {
        if (!forceRefresh) {
          const cached = await getCachedMajorExtraction(
            storeName,
            normalizedKey,
            metadataFilter,
          );
          if (cached) {
            stage1MapRef.current.set(normalizedKey, cached);
            setStage1Version((v) => v + 1);
            setStatusMessage(
              `캐시된 "${normalizedKey}" 가이드북 기준을 재사용합니다. (API 호출 절약)`,
            );
            return cached;
          }
        }

        const fresh = await runStage1ExtractRequirements({
          apiKey,
          guidebookStoreName: storeName,
          targetMajor: normalizedKey,
          metadataFilter,
          onStatus: (msg) => setStatusMessage(msg),
        });
        await saveCachedMajorExtraction(storeName, fresh);
        stage1MapRef.current.set(normalizedKey, fresh);
        setStage1Version((v) => v + 1);
        setCachedMajors(await listCachedMajors(storeName));
        return fresh;
      }

      const demo = findDemoStage1ForMajor(normalizedKey);
      stage1MapRef.current.set(normalizedKey, demo);
      setStage1Version((v) => v + 1);
      return demo;
    },
    [apiKey, storeName, guidebooks.length, metadataFilter],
  );

  /**
   * 단건 학생 진학 적합성 진단 실행 (2단계 분리 파이프라인 + 복수 전공 기준 캐싱)
   */
  const runDiagnosis = useCallback(
    async (options?: {
      forceRefreshStage1?: boolean;
      overrideProfile?: StudentSubjectProfile;
    }) => {
      const targetProfile = options?.overrideProfile ?? student;
      const targetSchoolOffered =
        targetProfile.curriculum === '2015' ? schoolOffered2015 : schoolOffered2022;

      if (!targetProfile.targetMajor.trim()) {
        setErrorMessage('희망 전공 계열 또는 학과명을 입력해 주세요.');
        return;
      }

      setErrorMessage('');
      setIsDiagnosing(true);

      try {
        // 1. Stage 1: 1지망 가이드북 기준 확보 (캐시 또는 File Search 단독 + 연도 필터)
        const stage1 = await resolveStage1ForMajor(
          targetProfile.targetMajor,
          Boolean(options?.forceRefreshStage1),
        );

        // 2·3지망 기준도 캐시/추출 확보 (비교 패널 정확도 보장)
        for (const secMajor of targetProfile.secondaryMajors ?? []) {
          if (secMajor.trim() && secMajor.trim() !== targetProfile.targetMajor.trim()) {
            await resolveStage1ForMajor(secMajor.trim(), false).catch(() => undefined);
          }
        }

        // 2. 로컬 결정론적 정규화 & 엄격 대조 (완료 + 예정 분리 계산)
        setStatusMessage('2015↔2022 개정 분할 과목 엄격 대조 및 충족률 산출 중...');
        const localMatch = evaluateStudentMajorFit({
          studentAnonId: targetProfile.anonId || 'S001',
          targetMajor: targetProfile.targetMajor,
          curriculum: targetProfile.curriculum,
          studentSubjects: targetProfile.completedSubjects,
          plannedSubjects: targetProfile.plannedSubjects ?? [],
          requirements: stage1.universities,
          schoolOfferedSubjects: targetSchoolOffered,
        });

        // 3. Stage 2: API 키 연결 시 Python code_execution 단독 호출, 미연결 시 로컬 처방
        let stage2 = buildDeterministicPrescription(localMatch);
        if (apiKey.trim()) {
          try {
            stage2 = await runStage2CodeExecutionPrescription({
              apiKey,
              studentAnonId: targetProfile.anonId || 'S001',
              targetMajor: targetProfile.targetMajor,
              schoolOfferedSubjects: targetSchoolOffered,
              stage1,
              localMatch,
              onStatus: (msg) => setStatusMessage(msg),
            });
          } catch (stage2Err) {
            setErrorMessage(
              `Stage 2 Code Execution 호출이 지연/실패하여 로컬 정밀 대조 결과로 표시합니다: ${
                stage2Err instanceof Error ? stage2Err.message : '알 수 없는 오류'
              }`,
            );
          }
        }

        const nextReport: FitDiagnosisReport = {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          student: {
            ...targetProfile,
            completedSubjects: [...targetProfile.completedSubjects],
            plannedSubjects: [...(targetProfile.plannedSubjects ?? [])],
            secondaryMajors: [...(targetProfile.secondaryMajors ?? [])],
          },
          schoolOfferedSubjects: [...targetSchoolOffered],
          stage1,
          localMatch,
          stage2,
        };

        setReport(nextReport);
        await saveDiagnosisReport(nextReport).catch(() => undefined);
        setRecentReports(await listDiagnosisReports().catch(() => []));
        setStatusMessage(
          stage1.isDemoData
            ? `"${targetProfile.targetMajor}" 체험 샘플 기준 진단 완료 (2022 분할과목 엄격 판정 적용)`
            : `"${targetProfile.targetMajor}" 공식 가이드북 근거 대조 완료`,
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : '적합성 진단 중 오류가 발생했습니다.',
        );
      } finally {
        setIsDiagnosing(false);
      }
    },
    [student, schoolOffered2015, schoolOffered2022, resolveStage1ForMajor, apiKey],
  );

  /**
   * 복수 희망 전공(1~3지망) 실시간 비교 & What-If 시뮬레이션 데이터
   * 학생의 완료/예정 과목 체크가 바뀔 때마다 즉시 재계산됩니다.
   */
  const multiMajorComparison = useMemo<{
    items: MultiMajorComparisonItem[];
    sharedCoreSubjects: Array<{ subject: string; majorCount: number }>;
  }>(() => {
    // stage1Version을 의존성에 포함해 새 Stage1 로드 시 재계산
    void stage1Version;
    const majors = Array.from(
      new Set(
        [student.targetMajor, ...(student.secondaryMajors ?? [])]
          .map((m) => m.trim())
          .filter(Boolean),
      ),
    ).slice(0, 3);

    const coreFreqAcrossMajors = new Map<string, number>();

    const items: MultiMajorComparisonItem[] = majors.map((major, idx) => {
      const stage1 =
        (major === report.stage1.targetMajor ? report.stage1 : undefined) ??
        stage1MapRef.current.get(major) ??
        findDemoStage1ForMajor(major);

      const match = evaluateStudentMajorFit({
        studentAnonId: student.anonId || 'S001',
        targetMajor: major,
        curriculum: student.curriculum,
        studentSubjects: student.completedSubjects,
        plannedSubjects: student.plannedSubjects ?? [],
        requirements: stage1.universities,
        schoolOfferedSubjects: activeSchoolOffered,
      });

      const uniqueCoreInThisMajor = new Set<string>();
      for (const u of stage1.universities) {
        if (!u.foundInGuide) continue;
        for (const c of u.coreRecommended) uniqueCoreInThisMajor.add(c);
      }
      for (const c of uniqueCoreInThisMajor) {
        coreFreqAcrossMajors.set(c, (coreFreqAcrossMajors.get(c) ?? 0) + 1);
      }

      return {
        major,
        rank: idx + 1,
        averageCoreRate: match.averageCoreRate,
        completedOnlyAverageCoreRate: match.completedOnlyAverageCoreRate,
        averageOverallRate: match.averageOverallRate,
        missingCoreSubjects: match.topMissingCoreSubjects
          .slice(0, 3)
          .map((m) => m.subject),
        universityCount: stage1.universities.filter((u) => u.foundInGuide).length,
        isDemoData: Boolean(stage1.isDemoData),
      };
    });

    const sharedCoreSubjects = Array.from(coreFreqAcrossMajors.entries())
      .filter(([, count]) => count >= Math.min(2, majors.length))
      .map(([subject, majorCount]) => ({ subject, majorCount }))
      .sort((a, b) => b.majorCount - a.majorCount || a.subject.localeCompare(b.subject, 'ko'));

    return { items, sharedCoreSubjects };
  }, [
    student.anonId,
    student.curriculum,
    student.targetMajor,
    student.secondaryMajors,
    student.completedSubjects,
    student.plannedSubjects,
    activeSchoolOffered,
    report.stage1,
    stage1Version,
  ]);

  // 학급 일괄 진단 (전공당 Stage 1 1회만 호출 후 캐시 재사용)
  const runClassBatchDiagnosis = useCallback(
    async (rowsOverride?: ClassBatchRow[]) => {
      const targetRows = rowsOverride ?? classRows;
      if (targetRows.length === 0) return;

      setErrorMessage('');
      setIsBatchRunning(true);
      try {
        const uniqueMajors = Array.from(
          new Set(targetRows.map((r) => r.targetMajor.trim()).filter(Boolean)),
        );
        const majorMap = new Map<string, Stage1ExtractionResult>();

        for (let i = 0; i < uniqueMajors.length; i += 1) {
          const major = uniqueMajors[i];
          setStatusMessage(
            `학급 일괄 진단: 전공 기준 확보 중 (${i + 1}/${uniqueMajors.length} — ${major})`,
          );
          const stage1 = await resolveStage1ForMajor(major, false);
          majorMap.set(major, stage1);
        }

        const evaluated: ClassBatchDiagnosisItem[] = targetRows.map((row) => {
          const stage1 =
            majorMap.get(row.targetMajor.trim()) ??
            findDemoStage1ForMajor(row.targetMajor);
          const offered =
            row.curriculum === '2015' ? schoolOffered2015 : schoolOffered2022;
          const localMatch = evaluateStudentMajorFit({
            studentAnonId: row.anonId,
            targetMajor: row.targetMajor,
            curriculum: row.curriculum,
            studentSubjects: row.subjects,
            plannedSubjects: row.plannedSubjects ?? [],
            requirements: stage1.universities,
            schoolOfferedSubjects: offered,
          });

          const hasGuide = localMatch.universityResults.some((u) => u.foundInGuide);
          const topMissing = localMatch.topMissingCoreSubjects[0];
          const missingCoreCount = localMatch.topMissingCoreSubjects.length;

          let riskLevel: ClassBatchDiagnosisItem['riskLevel'] = 'SAFE';
          if (!hasGuide) riskLevel = 'NO_GUIDE';
          else if (localMatch.averageCoreRate < 60) riskLevel = 'HIGH_RISK';
          else if (localMatch.averageCoreRate < 100) riskLevel = 'CAUTION';

          return {
            row,
            localMatch,
            riskLevel,
            topPrioritySubject: topMissing ? topMissing.subject : '핵심 누락 없음',
            topPriorityRoute: topMissing
              ? topMissing.offeredInSchool
                ? 'IN_SCHOOL'
                : 'JOINT_CURRICULUM'
              : 'NONE',
            coreAverageRate: localMatch.averageCoreRate,
            missingCoreCount,
          };
        });

        setClassResults(evaluated);
        setStatusMessage(
          `학급 전체 ${evaluated.length}명 진단 완료 (전공 ${uniqueMajors.length}개 기준 캐시 활용)`,
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : '학급 일괄 진단 중 오류가 발생했습니다.',
        );
      } finally {
        setIsBatchRunning(false);
      }
    },
    [classRows, resolveStage1ForMajor, schoolOffered2015, schoolOffered2022],
  );

  // 초기 진입 시 샘플 학급 결과 준비
  useEffect(() => {
    if (classResults.length === 0 && classRows.length > 0) {
      const evaluated: ClassBatchDiagnosisItem[] = classRows.map((row) => {
        const stage1 = findDemoStage1ForMajor(row.targetMajor);
        const offered =
          row.curriculum === '2015' ? schoolOffered2015 : schoolOffered2022;
        const localMatch = evaluateStudentMajorFit({
          studentAnonId: row.anonId,
          targetMajor: row.targetMajor,
          curriculum: row.curriculum,
          studentSubjects: row.subjects,
          plannedSubjects: row.plannedSubjects ?? [],
          requirements: stage1.universities,
          schoolOfferedSubjects: offered,
        });
        const hasGuide = localMatch.universityResults.some((u) => u.foundInGuide);
        const topMissing = localMatch.topMissingCoreSubjects[0];
        let riskLevel: ClassBatchDiagnosisItem['riskLevel'] = 'SAFE';
        if (!hasGuide) riskLevel = 'NO_GUIDE';
        else if (localMatch.averageCoreRate < 60) riskLevel = 'HIGH_RISK';
        else if (localMatch.averageCoreRate < 100) riskLevel = 'CAUTION';

        return {
          row,
          localMatch,
          riskLevel,
          topPrioritySubject: topMissing ? topMissing.subject : '핵심 누락 없음',
          topPriorityRoute: topMissing
            ? topMissing.offeredInSchool
              ? 'IN_SCHOOL'
              : 'JOINT_CURRICULUM'
            : 'NONE',
          coreAverageRate: localMatch.averageCoreRate,
          missingCoreCount: localMatch.topMissingCoreSubjects.length,
        };
      });
      setClassResults(evaluated);
    }
  }, [classResults.length, classRows, schoolOffered2015, schoolOffered2022]);

  // 학급 미개설/누락 과목 수요 집계
  const unmetDemands = useMemo(
    () => aggregateUnmetSubjectDemand(classResults),
    [classResults],
  );

  const importClassCsvFile = useCallback(
    async (file: File) => {
      setErrorMessage('');
      try {
        const text = await file.text();
        const rows = parseClassBatchCsv(text);
        if (rows.length === 0) {
          setErrorMessage('CSV에서 유효한 학생 행을 찾지 못했습니다. 컬럼 헤더를 확인해 주세요.');
          return;
        }
        setClassRows(rows);
        setActiveTab('classTable');
        await runClassBatchDiagnosis(rows);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'CSV 파싱 중 오류가 발생했습니다.',
        );
      }
    },
    [runClassBatchDiagnosis],
  );

  const loadCitationMedia = useCallback(
    async (mediaId: string) => {
      if (mediaPreviews[mediaId]) return;
      if (!apiKey.trim()) {
        setErrorMessage('원문 표 이미지(media_id)를 불러오려면 API 키가 필요합니다.');
        return;
      }
      setLoadingMediaId(mediaId);
      setErrorMessage('');
      try {
        const { objectUrl } = await downloadCitationMediaAsUrl(apiKey, mediaId);
        setMediaPreviews((prev) => ({ ...prev, [mediaId]: objectUrl }));
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? `표 이미지 로드 실패: ${err.message}`
            : '표 이미지를 불러오지 못했습니다.',
        );
      } finally {
        setLoadingMediaId(null);
      }
    },
    [apiKey, mediaPreviews],
  );

  const downloadHwpxReport = useCallback(async () => {
    const blob = await buildMajorFitHwpxBlob(report, {
      includeLocalName: includeLocalNameInExport,
      headerOptions: reportHeaderOptions,
    });
    const filename = getMajorFitHwpxFilename(report, includeLocalNameInExport);
    triggerBrowserDownload(blob, filename);
    setStatusMessage(`1페이지 상담 리포트("${filename}")를 내려받았습니다.`);
  }, [report, includeLocalNameInExport, reportHeaderOptions]);

  const downloadClassCsv = useCallback(() => {
    const csv = buildClassCounselSummaryCsv(classResults, includeLocalNameInExport);
    triggerBrowserDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `MajorFit_학급진학상담요약_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    setStatusMessage('학급 진학 상담 요약 CSV(UTF-8 BOM)를 내려받았습니다.');
  }, [classResults, includeLocalNameInExport]);

  const downloadUnmetDemandCsv = useCallback(() => {
    const csv = buildUnmetDemandCsv(unmetDemands);
    triggerBrowserDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `MajorFit_미개설과목_수요집계_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    setStatusMessage('학급/학년 미개설 과목 수요 집계 CSV를 내려받았습니다.');
  }, [unmetDemands]);

  const downloadBatchHwpxZip = useCallback(async () => {
    if (classResults.length === 0) return;
    setErrorMessage('');
    setBatchZipProgress({ current: 0, total: classResults.length });
    try {
      const blob = await buildClassBatchHwpxZipBlob({
        items: classResults,
        stage1ByMajor: stage1MapRef.current,
        schoolOffered2015,
        schoolOffered2022,
        includeLocalName: includeLocalNameInExport,
        headerOptions: reportHeaderOptions,
        onProgress: (current, total) => setBatchZipProgress({ current, total }),
      });
      const filename = `MajorFit_학급1p리포트_일괄_${new Date().toISOString().slice(0, 10)}.zip`;
      triggerBrowserDownload(blob, filename);
      setStatusMessage(
        `학급 전체 ${classResults.length}명 개별 .hwpx 리포트 및 요약 CSV 일괄 ZIP("${filename}")을 내려받았습니다.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `일괄 ZIP 생성 실패: ${err.message}`
          : '일괄 ZIP 생성 중 오류가 발생했습니다.',
      );
    } finally {
      setBatchZipProgress(null);
    }
  }, [
    classResults,
    schoolOffered2015,
    schoolOffered2022,
    includeLocalNameInExport,
    reportHeaderOptions,
  ]);

  const openStudentFromClassTable = useCallback(
    async (item: ClassBatchDiagnosisItem) => {
      const profile: StudentSubjectProfile = {
        anonId: item.row.anonId,
        localDisplayName: item.row.localDisplayName,
        curriculum: item.row.curriculum,
        targetMajor: item.row.targetMajor,
        completedSubjects: [...item.row.subjects],
        plannedSubjects: [...(item.row.plannedSubjects ?? [])],
      };
      setStudent(profile);
      setActiveTab('matrix');
      await runDiagnosis({ overrideProfile: profile });
    },
    [runDiagnosis],
  );

  // 상담 이력 선택 & 삭제
  const selectReportFromHistory = useCallback((hist: FitDiagnosisReport) => {
    setReport(hist);
    setStudent({ ...hist.student });
    setActiveTab('matrix');
    setStatusMessage(
      `${hist.student.anonId} (${hist.student.targetMajor}) 상담 이력을 불러왔습니다.`,
    );
  }, []);

  const removeReportFromHistory = useCallback(async (id: string) => {
    await deleteDiagnosisReport(id).catch(() => undefined);
    setRecentReports(await listDiagnosisReports().catch(() => []));
  }, []);

  // 학교 개설 과목표 JSON 공유
  const exportSchoolCurriculumFile = useCallback(() => {
    const json = exportSchoolCurriculumJson({
      schoolName: reportHeaderOptions.schoolName,
      offered2015: schoolOffered2015,
      offered2022: schoolOffered2022,
    });
    const safeSchool =
      reportHeaderOptions.schoolName.trim().replace(/[\\/:*?"<>|\s]+/g, '_') ||
      '우리학교';
    triggerBrowserDownload(
      new Blob([json], { type: 'application/json;charset=utf-8;' }),
      `MajorFit_${safeSchool}_개설과목표.json`,
    );
    setStatusMessage('학교 개설 과목표 JSON 파일을 내보냈습니다. 학년 교사들과 공유하세요.');
  }, [reportHeaderOptions.schoolName, schoolOffered2015, schoolOffered2022]);

  const importSchoolCurriculumFile = useCallback(async (file: File) => {
    setErrorMessage('');
    try {
      const text = await file.text();
      const bundle = parseSchoolCurriculumJson(text);
      setSchoolOffered2015(bundle.offered2015);
      setSchoolOffered2022(bundle.offered2022);
      saveSchoolOfferedSubjects('2015', bundle.offered2015);
      saveSchoolOfferedSubjects('2022', bundle.offered2022);
      if (bundle.schoolName) {
        setReportHeaderOptionsState((prev) => {
          const next = { ...prev, schoolName: bundle.schoolName! };
          saveReportHeaderOptions(next);
          return next;
        });
      }
      setStatusMessage(
        `${bundle.schoolName ? `"${bundle.schoolName}" ` : ''}학교 개설 과목표를 불러왔습니다. (2015: ${bundle.offered2015.length}과목, 2022: ${bundle.offered2022.length}과목)`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : '학교 개설 과목표 JSON 불러오기에 실패했습니다.',
      );
    }
  }, []);

  return {
    apiKey,
    hasApiKey,
    isLiveMode,
    storeName,
    effectiveQuota,
    guidebooks,
    cachedMajors,
    recentReports,
    guideYearFilter,
    setGuideYearFilter,
    schoolOffered2015,
    schoolOffered2022,
    activeSchoolOffered,
    reportHeaderOptions,
    updateReportHeaderOptions,
    student,
    setStudent,
    activeTab,
    setActiveTab,
    includeLocalNameInExport,
    setIncludeLocalNameInExport,
    report,
    multiMajorComparison,
    classRows,
    classResults,
    unmetDemands,
    isUploading,
    isSyncingStore,
    isDiagnosing,
    isBatchRunning,
    batchZipProgress,
    statusMessage,
    errorMessage,
    setErrorMessage,
    mediaPreviews,
    loadingMediaId,
    updateApiKey,
    updateSchoolOffered,
    syncRemoteStore,
    uploadGuidebook,
    removeGuidebook,
    resetMajorCache,
    runDiagnosis,
    runClassBatchDiagnosis,
    importClassCsvFile,
    loadCitationMedia,
    downloadHwpxReport,
    downloadClassCsv,
    downloadUnmetDemandCsv,
    downloadBatchHwpxZip,
    openStudentFromClassTable,
    selectReportFromHistory,
    removeReportFromHistory,
    exportSchoolCurriculumFile,
    importSchoolCurriculumFile,
  };
}
