import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  findDemoStage1ForMajor,
  SAMPLE_CLASS_BATCH_ROWS,
  SAMPLE_STUDENT_PRESETS,
} from '../constants/demoGuidebookData';
import {
  DEFAULT_SCHOOL_OFFERED_2015,
  DEFAULT_SCHOOL_OFFERED_2022,
} from '../constants/subjectEquivalenceMap';
import {
  buildClassCounselSummaryCsv,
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
  uploadGuidebookPdf,
  type StoreQuotaSummary,
} from '../services/gemini/guidebookStoreService';
import {
  buildDeterministicPrescription,
  runStage1ExtractRequirements,
  runStage2CodeExecutionPrescription,
} from '../services/gemini/majorFitPipeline';
import { evaluateStudentMajorFit } from '../services/matcher/subjectMatcher';
import {
  clearMajorCache,
  deleteStoredGuidebook,
  getCachedMajorExtraction,
  listCachedMajors,
  listDiagnosisReports,
  listStoredGuidebooks,
  loadApiKey,
  loadSchoolOfferedSubjects,
  loadStoreName,
  saveApiKey,
  saveCachedMajorExtraction,
  saveDiagnosisReport,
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

export function useMajorFit() {
  const [apiKey, setApiKeyState] = useState<string>(() => loadApiKey());
  const [storeName, setStoreNameState] = useState<string>(() => loadStoreName());
  const [storeQuota, setStoreQuota] = useState<StoreQuotaSummary | null>(null);
  const [guidebooks, setGuidebooks] = useState<GuidebookDoc[]>([]);
  const [cachedMajors, setCachedMajors] = useState<string[]>([]);
  const [recentReports, setRecentReports] = useState<FitDiagnosisReport[]>([]);

  const [schoolOffered2015, setSchoolOffered2015] = useState<string[]>(() =>
    loadSchoolOfferedSubjects('2015', DEFAULT_SCHOOL_OFFERED_2015),
  );
  const [schoolOffered2022, setSchoolOffered2022] = useState<string[]>(() =>
    loadSchoolOfferedSubjects('2022', DEFAULT_SCHOOL_OFFERED_2022),
  );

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

  const [classRows, setClassRows] = useState<ClassBatchRow[]>(SAMPLE_CLASS_BATCH_ROWS);
  const [classResults, setClassResults] = useState<ClassBatchDiagnosisItem[]>([]);

  const [isUploading, setIsUploading] = useState(false);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const [mediaPreviews, setMediaPreviews] = useState<Record<string, string>>({});
  const [loadingMediaId, setLoadingMediaId] = useState<string | null>(null);

  const activeSchoolOffered = useMemo(
    () => (student.curriculum === '2015' ? schoolOffered2015 : schoolOffered2022),
    [student.curriculum, schoolOffered2015, schoolOffered2022],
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

  // 로컬 바이트 합산 기반 1GB 용량 게이지 계산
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
    setCachedMajors([]);
    setStatusMessage('저장된 전공별 가이드북 기준 캐시를 초기화했습니다.');
  }, []);

  /**
   * 전공 기준 추출 (IndexedDB 캐시 우선 → 미스 시 Stage 1 file_search 단독 호출, API 미연결 시 샘플 기준)
   */
  const resolveStage1ForMajor = useCallback(
    async (
      targetMajor: string,
      forceRefresh = false,
    ): Promise<Stage1ExtractionResult> => {
      if (apiKey.trim() && storeName && guidebooks.length > 0) {
        if (!forceRefresh) {
          const cached = await getCachedMajorExtraction(storeName, targetMajor);
          if (cached) {
            setStatusMessage(`캐시된 "${targetMajor}" 가이드북 기준을 재사용합니다. (API 호출 절약)`);
            return cached;
          }
        }

        const fresh = await runStage1ExtractRequirements({
          apiKey,
          guidebookStoreName: storeName,
          targetMajor,
          onStatus: (msg) => setStatusMessage(msg),
        });
        await saveCachedMajorExtraction(storeName, fresh);
        setCachedMajors(await listCachedMajors(storeName));
        return fresh;
      }

      return findDemoStage1ForMajor(targetMajor);
    },
    [apiKey, storeName, guidebooks.length],
  );

  /**
   * 단건 학생 진학 적합성 진단 실행
   * Stage 1(file_search 단독/캐시) → 로컬 정규화·매칭(subjectMatcher) → Stage 2(code_execution 단독 또는 로컬 폴백)
   */
  const runDiagnosis = useCallback(
    async (options?: { forceRefreshStage1?: boolean; overrideProfile?: StudentSubjectProfile }) => {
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
        // 1. Stage 1: 가이드북 기준 확보 (캐시 또는 File Search 단독 호출)
        const stage1 = await resolveStage1ForMajor(
          targetProfile.targetMajor,
          Boolean(options?.forceRefreshStage1),
        );

        // 2. 로컬 결정론적 정규화 & 과목 대조 (2015↔2022 동등성 + 택N 규칙 100% 정확 계산)
        setStatusMessage('2015↔2022 개정 과목명 정규화 및 결정론적 충족률 대조 중...');
        const localMatch = evaluateStudentMajorFit({
          studentAnonId: targetProfile.anonId || 'S001',
          targetMajor: targetProfile.targetMajor,
          curriculum: targetProfile.curriculum,
          studentSubjects: targetProfile.completedSubjects,
          requirements: stage1.universities,
          schoolOfferedSubjects: targetSchoolOffered,
        });

        // 3. Stage 2: API 키가 있으면 Python code_execution 단독 호출, 없으면 로컬 결정론적 처방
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
            // Stage 2 호출 실패 시에도 로컬 매칭/처방 결과로 안전 폴백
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
          student: { ...targetProfile },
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
            ? `"${targetProfile.targetMajor}" 체험 샘플 기준 진단 완료 (PDF 업로드 시 실제 가이드북 기준 적용)`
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
            requirements: stage1.universities,
            schoolOfferedSubjects: offered,
          });

          const hasGuide = localMatch.universityResults.some((u) => u.foundInGuide);
          const topMissing = localMatch.topMissingCoreSubjects[0];
          const missingCoreCount = localMatch.topMissingCoreSubjects.length;

          let riskLevel: ClassBatchDiagnosisItem['riskLevel'] = 'SAFE';
          if (!hasGuide) {
            riskLevel = 'NO_GUIDE';
          } else if (localMatch.averageCoreRate < 60) {
            riskLevel = 'HIGH_RISK';
          } else if (localMatch.averageCoreRate < 100) {
            riskLevel = 'CAUTION';
          }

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

  // 초기 진입 시 샘플 학급 결과도 바로 준비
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

  // media_id 원문 표 이미지 미리보기 로드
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

  // 1p 리포트 .hwpx 다운로드
  const downloadHwpxReport = useCallback(async () => {
    const blob = await buildMajorFitHwpxBlob(report, {
      includeLocalName: includeLocalNameInExport,
    });
    const filename = getMajorFitHwpxFilename(report, includeLocalNameInExport);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage(`1페이지 상담 리포트("${filename}")를 내려받았습니다.`);
  }, [report, includeLocalNameInExport]);

  // 학급 상담 요약 CSV 다운로드
  const downloadClassCsv = useCallback(() => {
    const csv = buildClassCounselSummaryCsv(classResults, includeLocalNameInExport);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MajorFit_학급진학상담요약_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('학급 진학 상담 요약 CSV(UTF-8 BOM)를 내려받았습니다.');
  }, [classResults, includeLocalNameInExport]);

  // 학급표에서 특정 학생 선택해 단건 상담으로 전환
  const openStudentFromClassTable = useCallback(
    async (item: ClassBatchDiagnosisItem) => {
      const profile: StudentSubjectProfile = {
        anonId: item.row.anonId,
        localDisplayName: item.row.localDisplayName,
        curriculum: item.row.curriculum,
        targetMajor: item.row.targetMajor,
        completedSubjects: [...item.row.subjects],
      };
      setStudent(profile);
      setActiveTab('matrix');
      await runDiagnosis({ overrideProfile: profile });
    },
    [runDiagnosis],
  );

  return {
    apiKey,
    hasApiKey,
    isLiveMode,
    storeName,
    effectiveQuota,
    guidebooks,
    cachedMajors,
    recentReports,
    schoolOffered2015,
    schoolOffered2022,
    activeSchoolOffered,
    student,
    setStudent,
    activeTab,
    setActiveTab,
    includeLocalNameInExport,
    setIncludeLocalNameInExport,
    report,
    classRows,
    classResults,
    isUploading,
    isDiagnosing,
    isBatchRunning,
    statusMessage,
    errorMessage,
    setErrorMessage,
    mediaPreviews,
    loadingMediaId,
    updateApiKey,
    updateSchoolOffered,
    uploadGuidebook,
    removeGuidebook,
    resetMajorCache,
    runDiagnosis,
    runClassBatchDiagnosis,
    importClassCsvFile,
    loadCitationMedia,
    downloadHwpxReport,
    downloadClassCsv,
    openStudentFromClassTable,
  };
}
