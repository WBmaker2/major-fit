import {
  majorFitPrescriptionJsonSchema,
  majorRequirementsJsonSchema,
  Stage1RawResponseSchema,
  Stage2RawResponseSchema,
} from '../../schemas/majorFitSchemas';
import type {
  CoursePrescriptionItem,
  LocalMatchSummary,
  Stage1ExtractionResult,
  Stage2PrescriptionResult,
  VerifiedUniversityMetric,
} from '../../types/majorFit';
import { createGeminiClient, withModelFallback } from './geminiClient';
import { extractFileCitationsFromInteraction } from './guidebookStoreService';

function extractJsonText(raw: string | null | undefined): string {
  if (!raw) throw new Error('모델 응답 텍스트가 비어 있습니다.');
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

/**
 * Stage 1: File Search Store에서 대학·전공별 핵심권장·권장 과목 + file_citation 단독 추출
 * - 공식 제약 준수: tools에는 file_search 단독만 지정 (code_execution/google_search 결합 금지)
 * - generation_config.thinking_level = "minimal" (구형 temperature/top_p 미사용)
 */
export async function runStage1ExtractRequirements(params: {
  apiKey: string;
  guidebookStoreName: string;
  targetMajor: string;
  preferredUniversities?: string[];
  onStatus?: (message: string) => void;
}): Promise<Stage1ExtractionResult> {
  const { apiKey, guidebookStoreName, targetMajor, preferredUniversities, onStatus } = params;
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

  onStatus?.(`Stage 1: 가이드북 File Search에서 "${targetMajor}" 권장 과목 추출 중...`);

  const { result: interaction } = await withModelFallback(
    async (model) =>
      ai.interactions.create({
        model,
        input: prompt,
        tools: [
          {
            type: 'file_search',
            file_search_store_names: [guidebookStoreName],
          },
        ],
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
    fromCache: false,
    isDemoData: false,
    universities: parsed.universities,
    citations,
    notes: parsed.notes || undefined,
  };
}

/**
 * Stage 2: Python code_execution으로 충족률 검산 및 보완 수강 처방 JSON 생성
 * - 공식 제약 준수: tools에는 code_execution 단독만 지정 (file_search 결합 금지)
 * - Zero-PII 원칙: 학생 실명·내신 성적은 절대 전송하지 않고 익명 ID와 과목명만 전송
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

  // Zero-PII payload: 오직 익명 코드, 정규화된 과목명, 학교 개설 과목, 가이드북 기준, 로컬 매칭 수치만 전달
  const zeroPiiPayload = {
    studentAnonId,
    targetMajor,
    curriculum: localMatch.curriculum,
    normalizedStudentSubjects: localMatch.normalizedSubjects.map((s) => ({
      raw: s.raw,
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
      averageOverallRate: localMatch.averageOverallRate,
      topMissingCoreSubjects: localMatch.topMissingCoreSubjects,
      universities: localMatch.universityResults.map((u) => ({
        universityName: u.universityName,
        departmentName: u.departmentName,
        foundInGuide: u.foundInGuide,
        coreMatchedCount: u.coreMatchedCount,
        coreTotalCount: u.coreTotalCount,
        coreFulfillmentRate: u.coreFulfillmentRate,
        recommendedMatchedCount: u.recommendedMatchedCount,
        recommendedTotalCount: u.recommendedTotalCount,
        overallFulfillmentRate: u.overallFulfillmentRate,
        missingCoreSubjects: u.missingCoreSubjects,
        missingRecommendedSubjects: u.missingRecommendedSubjects,
        inSchoolSupplementCandidates: u.inSchoolSupplementCandidates,
        jointOrOnlineCandidates: u.jointOrOnlineCandidates,
      })),
    },
  };

  const prompt = `익명 학생(${studentAnonId})의 이수·선택 예정 과목과 대학별 권장 과목 대조 결과를 바탕으로
Python code_execution을 실행해 대학별 핵심권장 충족률과 전체 권장 충족률을 100% 정밀 검산하고,
누락된 핵심권장/권장 과목을
① 우리 학교 개설 과목(schoolOfferedSubjects)에서 보완할 수 있는지(route: "IN_SCHOOL"),
② 우리 학교 미개설 과목이라 시도교육청 공동교육과정(route: "JOINT_CURRICULUM") 또는 온라인학교(route: "ONLINE_SCHOOL")로 이수해야 하는지
구체적이고 현실적인 고교 진학 상담용 수강 전략을 JSON으로 작성해줘.

[작성 규칙]
- 반드시 Python 코드를 실행해 각 대학별 충족률과 누락 과목 빈도 우선순위를 검산할 것.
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

  // code_execution 실제 실행 여부 및 결과 요약 추출
  let usedCodeExecution = false;
  const execResults: string[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'code_execution_call') {
      usedCodeExecution = true;
    } else if (step.type === 'code_execution_result') {
      usedCodeExecution = true;
      const resultText = (step as { result?: string }).result;
      if (typeof resultText === 'string' && resultText.trim()) {
        execResults.push(resultText.trim().slice(0, 300));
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

  // 누락 과목별 대상 대학 매핑
  const subjectToUnivs = new Map<
    string,
    { univs: Set<string>; isCore: boolean; inSchool: boolean }
  >();

  for (const u of localMatch.universityResults) {
    if (!u.foundInGuide) continue;
    const inSchoolSet = new Set(u.inSchoolSupplementCandidates);

    for (const ev of u.coreEvaluations) {
      if (ev.matched) continue;
      for (const cand of ev.missingCandidates) {
        const prev = subjectToUnivs.get(cand) ?? {
          univs: new Set<string>(),
          isCore: true,
          inSchool: inSchoolSet.has(cand),
        };
        prev.univs.add(u.universityName);
        prev.isCore = true;
        subjectToUnivs.set(cand, prev);
      }
    }

    for (const ev of u.recommendedEvaluations) {
      if (ev.matched) continue;
      for (const cand of ev.missingCandidates) {
        if (subjectToUnivs.has(cand)) {
          subjectToUnivs.get(cand)!.univs.add(u.universityName);
        } else {
          subjectToUnivs.set(cand, {
            univs: new Set<string>([u.universityName]),
            isCore: false,
            inSchool: inSchoolSet.has(cand),
          });
        }
      }
    }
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
      return {
        subject,
        priority: info.isCore ? 'CRITICAL' : 'RECOMMENDED',
        route,
        targetUniversities,
        rationale: info.inSchool
          ? `${targetUniversities.join(', ')} 지원 시 ${info.isCore ? '핵심권장' : '권장'} 과목이며 본교 교육과정에 개설되어 있어 교내 수강신청으로 즉시 보완 가능합니다.`
          : `${targetUniversities.join(', ')} 지원 시 ${info.isCore ? '핵심권장' : '권장'} 과목이나 본교 미개설 과목이므로 시도교육청 ${route === 'JOINT_CURRICULUM' ? '공동교육과정(거점학교)' : '온라인학교'} 수강이 권장됩니다.`,
        suggestedTiming: info.inSchool
          ? '다음 학기 본교 수강신청 변경 기간'
          : '다음 학기 교육청 공동교육과정·온라인학교 모집 일정',
      };
    });

  const criticalCount = prescriptions.filter((p) => p.priority === 'CRITICAL').length;
  const externalCount = prescriptions.filter((p) => p.route !== 'IN_SCHOOL').length;

  const counselingSummary =
    criticalCount === 0
      ? `${localMatch.studentAnonId} 학생은 "${localMatch.targetMajor}" 계열 주요 대학의 핵심권장 과목을 평균 ${localMatch.averageCoreRate}%로 안정적으로 충족하고 있습니다. 현재 이수 계획을 유지하면서 진로 선택 과목 세특(세부능력 및 특기사항)의 전공 연계 심화 탐구에 집중하면 학생부종합전형 경쟁력을 극대화할 수 있습니다.`
      : `${localMatch.studentAnonId} 학생의 "${localMatch.targetMajor}" 계열 평균 핵심권장 충족률은 ${localMatch.averageCoreRate}%로, 총 ${criticalCount}개 핵심 보완 후보 과목이 확인되었습니다. ${
          externalCount > 0
            ? `이 중 ${externalCount}개 과목은 본교 미개설 상태이므로 시도교육청 공동교육과정 또는 온라인학교를 통해 선제적으로 이수 계획을 수립할 필요가 있습니다.`
            : '누락 과목은 모두 본교 개설 과목이므로 다음 학기 수강 정정 기간에 우선 반영하시길 권장합니다.'
        }`;

  const nextSemesterPlan =
    prescriptions.length === 0
      ? [
          '현재 선택 과목 조합 유지 및 수강신청 최종 확정 확인',
          '이수 중인 핵심권장 과목 세특에 전공 연계 심화 탐구 보고서 반영',
          '목표 대학 최신 입학전형 시행계획 및 학과별 변경 사항 최종 점검',
        ]
      : prescriptions.slice(0, 4).map((p) =>
          p.route === 'IN_SCHOOL'
            ? `[교내 선택] "${p.subject}" 수강신청 반영 (${p.targetUniversities.join(', ')} 대비)`
            : `[교외 보완] "${p.subject}" ${p.route === 'JOINT_CURRICULUM' ? '공동교육과정' : '온라인학교'} 신청 일정 확인 (${p.targetUniversities.join(', ')} 대비)`,
        );

  const alternativePathNote =
    externalCount > 0
      ? '학교 미개설 과목은 시도교육청 고교학점제 포털(공동교육과정·온라인학교)에서 신청하여 이수할 수 있으며, 시간표 충돌 등으로 이수가 불가능한 경우 교내 유사 교과 세특·창의적 체험활동에서 해당 단원 핵심 개념 탐구 기록을 남기는 것이 대입 서류평가에 유리합니다.'
      : '필요 과목이 모두 교내에 개설되어 있어 공동교육과정 없이 본교 교육과정 내에서 완결성 있는 이수 트랙을 구성할 수 있습니다.';

  return {
    studentAnonId: localMatch.studentAnonId,
    targetMajor: localMatch.targetMajor,
    generatedAt: new Date().toISOString(),
    usedCodeExecution: false,
    codeExecutionSummary: '로컬 결정론적 대조 엔진(subjectMatcher) 검산 완료 (API 키 연결 시 Gemini Code Execution 추가 검산 활성화)',
    verifiedMetrics,
    prescriptions,
    counselingSummary,
    nextSemesterPlan,
    alternativePathNote,
  };
}
