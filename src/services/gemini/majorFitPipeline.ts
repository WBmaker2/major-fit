import {
  majorFitPrescriptionJsonSchema,
  majorRequirementsJsonSchema,
  Stage1RawResponseSchema,
  Stage2RawResponseSchema,
} from '../../schemas/majorFitSchemas';
import type {
  CoursePrescriptionItem,
  GuideYearFilter,
  LocalMatchSummary,
  Stage1ExtractionResult,
  Stage2PrescriptionResult,
  VerifiedUniversityMetric,
} from '../../types/majorFit';
import { createGeminiClient, withModelFallback } from './geminiClient';
import { extractFileCitationsFromInteraction } from './guidebookStoreService';

export function buildYearMetadataFilter(filter: GuideYearFilter): string | undefined {
  switch (filter) {
    case '2026+':
      return 'year>=2026';
    case '2025+':
      return 'year>=2025';
    default:
      return undefined;
  }
}

function extractJsonText(raw: string | null | undefined): string {
  if (!raw) throw new Error('모델 응답 텍스트가 비어 있습니다.');
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

/**
 * Stage 1: File Search Store에서 대학·전공별 핵심권장·권장 과목 + file_citation 단독 추출
 * - 공식 제약 준수: tools에는 file_search 단독만 지정 (code_execution/google_search 결합 금지)
 * - metadata_filter 지원: 기준 연도(예: year>=2026) 등 필터 적용 가능
 */
export async function runStage1ExtractRequirements(params: {
  apiKey: string;
  guidebookStoreName: string;
  targetMajor: string;
  metadataFilter?: string;
  preferredUniversities?: string[];
  onStatus?: (message: string) => void;
}): Promise<Stage1ExtractionResult> {
  const {
    apiKey,
    guidebookStoreName,
    targetMajor,
    metadataFilter,
    preferredUniversities,
    onStatus,
  } = params;
  const ai = createGeminiClient(apiKey);

  const univHint =
    preferredUniversities && preferredUniversities.length > 0
      ? `\n우선 확인 대상 대학: ${preferredUniversities.join(', ')} (단, 가이드북에 수록된 다른 관련 대학도 함께 추출)`
      : '';

  const prompt = `희망 전공 계열/학과: "${targetMajor}"${univHint}

업로드된 대학별 전공 연계 교과이수 가이드북 PDF에서 "${targetMajor}"과 관련된 대학별 핵심권장 과목(coreRecommended)과 권장 과목(recommended)을 빠짐없이 추출해 JSON으로 정리해줘.

[엄격한 준수 규칙]
1. 가이드북에 명시되지 않은 대학이나 과목은 절대 추측하거나 날조하지 말 것. 가이드북에 없다면 foundInGuide: false로 표기할 것.
2. 선택 조건이 있는 경우(예: "물리학Ⅱ, 화학Ⅱ 중 1과목 이상", "미적분, 기하 중 택1") coreRecommended 또는 recommended 배열 항목에 조건 원문을 그대로 유지할 것.
3. exactRuleText에는 해당 대학·학과의 수학·과학·사회 등 교과군별 이수 기준 원문을 요약 없이 정확히 기록할 것.
4. sourceNote에는 표 번호, 단과대학명, 페이지 등 근거 위치를 짧게 기록할 것.`;

  onStatus?.(
    `Stage 1: 가이드북 File Search${metadataFilter ? ` (${metadataFilter})` : ''}에서 "${targetMajor}" 권장 과목 추출 중...`,
  );

  const fileSearchTool = {
    type: 'file_search' as const,
    file_search_store_names: [guidebookStoreName],
    ...(metadataFilter ? { metadata_filter: metadataFilter } : {}),
  };

  const { result: interaction } = await withModelFallback(
    async (model) =>
      ai.interactions.create({
        model,
        input: prompt,
        tools: [fileSearchTool],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: majorRequirementsJsonSchema,
        },
        generation_config: {
          thinking_level: 'minimal',
        },
      }),
    (fromModel, toModel) =>
      onStatus?.(`요청 한도 감지(${fromModel}) → ${toModel} 모델로 자동 전환 중...`),
  );

  const rawJson = extractJsonText(interaction.output_text);
  const parsed = Stage1RawResponseSchema.parse(JSON.parse(rawJson));
  const citations = extractFileCitationsFromInteraction(interaction);

  return {
    targetMajor: parsed.targetMajor || targetMajor,
    guidebookStoreName,
    extractedAt: new Date().toISOString(),
    metadataFilter,
    fromCache: false,
    isDemoData: false,
    universities: parsed.universities,
    citations,
    notes: parsed.notes || undefined,
  };
}

/**
 * Zero-PII Stage 2 전송 payload를 조립합니다 (실명·상담메모·성적 절대 미포함).
 */
export function buildStage2ZeroPiiPayload(params: {
  studentAnonId: string;
  targetMajor: string;
  schoolOfferedSubjects: string[];
  stage1: Stage1ExtractionResult;
  localMatch: LocalMatchSummary;
}) {
  const { studentAnonId, targetMajor, schoolOfferedSubjects, stage1, localMatch } = params;
  return {
    studentAnonId,
    targetMajor,
    curriculum: localMatch.curriculum,
    normalizedStudentSubjects: localMatch.normalizedSubjects.map((s) => ({
      raw: s.raw,
      source: s.source,
      canonical2015: s.canonicalName2015,
      equivalent2022: s.equivalentNames2022,
    })),
    schoolOfferedSubjects,
    extractedRequirements: stage1.universities.map((u) => ({
      universityName: u.universityName,
      departmentName: u.departmentName,
      foundInGuide: u.foundInGuide,
      coreRecommended: u.coreRecommended,
      recommended: u.recommended,
      exactRuleText: u.exactRuleText,
    })),
    localMatchResult: {
      averageCoreRate: localMatch.averageCoreRate,
      completedOnlyAverageCoreRate: localMatch.completedOnlyAverageCoreRate,
      averageOverallRate: localMatch.averageOverallRate,
      topMissingCoreSubjects: localMatch.topMissingCoreSubjects,
      universities: localMatch.universityResults.map((u) => ({
        universityName: u.universityName,
        departmentName: u.departmentName,
        foundInGuide: u.foundInGuide,
        coreMatchedCount: u.coreMatchedCount,
        coreEarnedCredits: u.coreEarnedCredits,
        coreTotalCount: u.coreTotalCount,
        coreFulfillmentRate: u.coreFulfillmentRate,
        completedOnlyCoreRate: u.completedOnlyCoreRate,
        recommendedMatchedCount: u.recommendedMatchedCount,
        recommendedTotalCount: u.recommendedTotalCount,
        overallFulfillmentRate: u.overallFulfillmentRate,
        missingCoreSubjects: u.missingCoreSubjects,
        partialCoreSubjects: u.partialCoreSubjects,
        missingRecommendedSubjects: u.missingRecommendedSubjects,
        inSchoolSupplementCandidates: u.inSchoolSupplementCandidates,
        jointOrOnlineCandidates: u.jointOrOnlineCandidates,
      })),
    },
  };
}

/**
 * Stage 2: Python code_execution으로 충족률 검산 및 보완 수강 처방 JSON 생성
 * - 공식 제약 준수: tools에는 code_execution 단독만 지정 (file_search 결합 금지)
 * - Zero-PII 원칙: 학생 실명·내신 성적·교사 메모는 절대 전송하지 않음
 */
export async function runStage2CodeExecutionPrescription(params: {
  apiKey: string;
  studentAnonId: string;
  targetMajor: string;
  schoolOfferedSubjects: string[];
  stage1: Stage1ExtractionResult;
  localMatch: LocalMatchSummary;
  onStatus?: (message: string) => void;
}): Promise<Stage2PrescriptionResult> {
  const {
    apiKey,
    studentAnonId,
    targetMajor,
    schoolOfferedSubjects,
    stage1,
    localMatch,
    onStatus,
  } = params;

  const ai = createGeminiClient(apiKey);
  const zeroPiiPayload = buildStage2ZeroPiiPayload({
    studentAnonId,
    targetMajor,
    schoolOfferedSubjects,
    stage1,
    localMatch,
  });

  const prompt = `익명 학생(${studentAnonId})의 이수 완료·수강 예정 과목과 대학별 권장 과목 대조 결과(2022 분할 과목 50%/100% 엄격 판정 적용)를 바탕으로
Python code_execution을 실행해 대학별 핵심권장 충족률과 전체 권장 충족률을 정밀 검산하고,
누락되거나 부분 충족(예: 역학과 에너지만 이수하고 전자기와 양자 미이수)된 과목을
① 우리 학교 개설 과목(schoolOfferedSubjects)에서 보완할 수 있는지(route: "IN_SCHOOL"),
② 우리 학교 미개설 과목이라 시도교육청 공동교육과정(route: "JOINT_CURRICULUM") 또는 온라인학교(route: "ONLINE_SCHOOL")로 이수해야 하는지
구체적이고 현실적인 고교 진학 상담용 수강 전략을 JSON으로 작성해줘.

[작성 규칙]
- 반드시 Python 코드를 실행해 각 대학별 충족률(coreEarnedCredits / coreTotalCount * 100)과 누락 과목 빈도 우선순위를 검산할 것.
- foundInGuide가 false인 대학은 verifiedMetrics에 포함하되 statusLabel을 "가이드북 미수록"으로 표기할 것.
- counselingSummary는 교사가 학생·학부모에게 그대로 읽어줄 수 있는 따뜻하고 명확한 3~4문장 한국어로 작성할 것.

입력 데이터(Zero-PII):
${JSON.stringify(zeroPiiPayload)}`;

  onStatus?.('Stage 2: Python Code Execution으로 충족률 검산 및 보완 수강 처방 생성 중...');

  const { result: interaction } = await withModelFallback(
    async (model) =>
      ai.interactions.create({
        model,
        input: prompt,
        tools: [{ type: 'code_execution' }],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: majorFitPrescriptionJsonSchema,
        },
        generation_config: {
          thinking_level: 'medium',
        },
      }),
    (fromModel, toModel) =>
      onStatus?.(`요청 한도 감지(${fromModel}) → ${toModel} 모델로 자동 전환 중...`),
  );

  let usedCodeExecution = false;
  const execResults: string[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'code_execution_call') {
      usedCodeExecution = true;
    } else if (step.type === 'code_execution_result') {
      usedCodeExecution = true;
      const resultText = (step as { result?: string }).result;
      if (typeof resultText === 'string' && resultText.trim()) {
        execResults.push(resultText.trim().slice(0, 600));
      }
    }
  }

  const rawJson = extractJsonText(interaction.output_text);
  const parsed = Stage2RawResponseSchema.parse(JSON.parse(rawJson));

  return {
    studentAnonId,
    targetMajor,
    generatedAt: new Date().toISOString(),
    usedCodeExecution,
    codeExecutionSummary:
      execResults.length > 0
        ? execResults.join('\n')
        : usedCodeExecution
          ? 'Python 샌드박스 검산 완료'
          : undefined,
    verifiedMetrics: parsed.verifiedMetrics,
    prescriptions: parsed.prescriptions,
    counselingSummary: parsed.counselingSummary,
    nextSemesterPlan: parsed.nextSemesterPlan,
    alternativePathNote: parsed.alternativePathNote,
  };
}

/**
 * API 키 미입력(체험 모드) 또는 로컬 즉시 검산 시 사용하는 결정론적 처방 빌더
 */
export function buildDeterministicPrescription(
  localMatch: LocalMatchSummary,
): Stage2PrescriptionResult {
  const verifiedMetrics: VerifiedUniversityMetric[] = localMatch.universityResults.map(
    (u) => {
      if (!u.foundInGuide) {
        return {
          universityName: u.universityName,
          departmentName: u.departmentName,
          verifiedCoreRate: 0,
          verifiedOverallRate: 0,
          statusLabel: '가이드북 미수록',
          keyAction: '최신 모집요강 또는 대학 입학처 안내 자료 별도 확인 필요',
        };
      }
      const statusLabel =
        u.status === 'STRONG'
          ? '핵심권장 안정 충족'
          : u.status === 'CAUTION'
            ? '부분 보완 필요'
            : '핵심 누락 주의';

      let keyAction = '현재 선택 과목 조합으로 교과 이수 적합성 우수';
      if (u.missingCoreSubjects.length > 0) {
        keyAction = `핵심권장 누락(${u.missingCoreSubjects.join(', ')}) 우선 보완 필요`;
      } else if (u.partialCoreSubjects.length > 0) {
        keyAction = `2022 분할 과목 부분 충족(${u.partialCoreSubjects[0]}) — 잔여 분할 과목 추가 권장`;
      } else if (u.missingRecommendedSubjects.length > 0) {
        keyAction = `권장 과목(${u.missingRecommendedSubjects.slice(0, 2).join(', ')}) 추가 이수 시 경쟁력 상승`;
      }

      return {
        universityName: u.universityName,
        departmentName: u.departmentName,
        verifiedCoreRate: u.coreFulfillmentRate,
        verifiedOverallRate: u.overallFulfillmentRate,
        statusLabel,
        keyAction,
      };
    },
  );

  // 누락 및 분할 잔여 과목별 대상 대학 매핑
  const subjectToUnivs = new Map<
    string,
    { univs: Set<string>; isCore: boolean; inSchool: boolean; isSplitSibling: boolean }
  >();

  for (const u of localMatch.universityResults) {
    if (!u.foundInGuide) continue;
    const inSchoolSet = new Set(u.inSchoolSupplementCandidates);

    const collect = (
      evals: typeof u.coreEvaluations,
      isCore: boolean,
    ) => {
      for (const ev of evals) {
        if (ev.matched) continue;
        const targets =
          ev.partialMatched && ev.missingSplitSiblings.length > 0
            ? ev.missingSplitSiblings.map((s) => ({ name: s, split: true }))
            : ev.missingCandidates.map((s) => ({ name: s, split: false }));

        for (const item of targets) {
          const prev = subjectToUnivs.get(item.name);
          if (prev) {
            prev.univs.add(u.universityName);
            if (isCore) prev.isCore = true;
            if (item.split) prev.isSplitSibling = true;
          } else {
            subjectToUnivs.set(item.name, {
              univs: new Set<string>([u.universityName]),
              isCore,
              inSchool: inSchoolSet.has(item.name),
              isSplitSibling: item.split,
            });
          }
        }
      }
    };

    collect(u.coreEvaluations, true);
    collect(u.recommendedEvaluations, false);
  }

  const prescriptions: CoursePrescriptionItem[] = Array.from(subjectToUnivs.entries())
    .sort((a, b) => {
      if (a[1].isCore !== b[1].isCore) return a[1].isCore ? -1 : 1;
      return b[1].univs.size - a[1].univs.size;
    })
    .slice(0, 6)
    .map(([subject, info], index) => {
      const targetUniversities = Array.from(info.univs);
      const route = info.inSchool
        ? 'IN_SCHOOL'
        : index % 2 === 0
          ? 'JOINT_CURRICULUM'
          : 'ONLINE_SCHOOL';
      const splitHint = info.isSplitSibling
        ? ' (2022 분할 과목 완전 동등 충족을 위한 잔여 과목)'
        : '';

      return {
        subject,
        priority: info.isCore ? 'CRITICAL' : 'RECOMMENDED',
        route,
        targetUniversities,
        rationale: info.inSchool
          ? `${targetUniversities.join(', ')} 지원 시 ${info.isCore ? '핵심권장' : '권장'} 대상${splitHint}이며 본교 교육과정에 개설되어 있어 교내 수강신청으로 보완 가능합니다.`
          : `${targetUniversities.join(', ')} 지원 시 ${info.isCore ? '핵심권장' : '권장'} 대상${splitHint}이나 본교 미개설이므로 시도교육청 ${route === 'JOINT_CURRICULUM' ? '공동교육과정(거점학교)' : '온라인학교'} 이수가 권장됩니다.`,
        suggestedTiming: info.inSchool
          ? '다음 학기 본교 수강신청 변경 기간'
          : '다음 학기 교육청 공동교육과정·온라인학교 모집 일정',
      };
    });

  const criticalCount = prescriptions.filter((p) => p.priority === 'CRITICAL').length;
  const externalCount = prescriptions.filter((p) => p.route !== 'IN_SCHOOL').length;
  const plannedGain = localMatch.averageCoreRate - localMatch.completedOnlyAverageCoreRate;

  const plannedClause =
    plannedGain > 0
      ? ` 현재 이수 완료 기준(${localMatch.completedOnlyAverageCoreRate}%) 대비 수강 예정 과목을 모두 이수하면 ${localMatch.averageCoreRate}%(+${plannedGain}%p)로 상승합니다.`
      : '';

  const counselingSummary =
    criticalCount === 0
      ? `${localMatch.studentAnonId} 학생은 "${localMatch.targetMajor}" 계열 주요 대학의 핵심권장 과목을 평균 ${localMatch.averageCoreRate}%로 안정 충족하고 있습니다.${plannedClause} 현재 트랙을 유지하며 전공 연계 심화 세특 탐구에 집중하는 전략을 권장합니다.`
      : `${localMatch.studentAnonId} 학생의 "${localMatch.targetMajor}" 계열 평균 핵심권장 충족률은 엄격 판정 기준 ${localMatch.averageCoreRate}%이며, 총 ${criticalCount}개 핵심 보완(분할 잔여 포함) 과목이 도출되었습니다.${plannedClause} ${
          externalCount > 0
            ? `이 중 ${externalCount}개 과목은 본교 미개설 상태이므로 시도교육청 공동교육과정·온라인학교 신청 일정을 선제적으로 확인해야 합니다.`
            : '보완 대상 과목은 모두 본교 개설 과목이므로 다음 학기 수강 정정 기간에 우선 반영해 주세요.'
        }`;

  const nextSemesterPlan =
    prescriptions.length === 0
      ? [
          '현재 이수 완료 및 수강 예정 과목 조합 유지 및 최종 확정',
          '이수 중인 핵심권장 과목 세특에 전공 연계 심화 탐구 보고서 반영',
          '목표 대학 최신 입학전형 시행계획 및 모집단위 변경 사항 점검',
        ]
      : prescriptions.slice(0, 4).map((p) =>
          p.route === 'IN_SCHOOL'
            ? `[교내 선택] "${p.subject}" 수강신청 반영 (${p.targetUniversities.join(', ')} 대비)`
            : `[교외 보완] "${p.subject}" ${p.route === 'JOINT_CURRICULUM' ? '공동교육과정' : '온라인학교'} 신청 일정 확인 (${p.targetUniversities.join(', ')} 대비)`,
        );

  const alternativePathNote =
    externalCount > 0
      ? '학교 미개설 과목은 시도교육청 고교학점제 포털(공동교육과정·온라인학교)에서 신청하여 이수할 수 있으며, 시간표 충돌 등으로 이수가 어려운 경우 교내 유사 교과 세특·창의적 체험활동에서 해당 단원 핵심 개념 탐구 기록을 보완하는 것이 유리합니다.'
      : '보완이 필요한 과목이 모두 교내에 개설되어 있어 공동교육과정 없이 본교 교육과정 내에서 완결성 있는 트랙 구성이 가능합니다.';

  const localLogLines = verifiedMetrics.map(
    (m) =>
      `${m.universityName} ${m.departmentName}: 핵심 ${m.verifiedCoreRate}% / 전체 ${m.verifiedOverallRate}% (${m.statusLabel})`,
  );

  return {
    studentAnonId: localMatch.studentAnonId,
    targetMajor: localMatch.targetMajor,
    generatedAt: new Date().toISOString(),
    usedCodeExecution: false,
    codeExecutionSummary: `[로컬 결정론적 엄격 매처 검산 로그]\n${localLogLines.join('\n')}`,
    verifiedMetrics,
    prescriptions,
    counselingSummary,
    nextSemesterPlan,
    alternativePathNote,
  };
}
