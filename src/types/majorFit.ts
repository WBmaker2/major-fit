export type CurriculumVersion = '2015' | '2022';

export type SubjectArea =
  | '수학'
  | '과학'
  | '정보·공학'
  | '사회'
  | '국어·영어'
  | '제2외국어·교양';

export interface SubjectEntry {
  canonicalId: string;
  area: SubjectArea;
  name2015: string;
  names2022: string[];
  aliases: string[];
  /** 고교학점제 심화 진로선택/융합선택 여부 */
  isAdvanced?: boolean;
  /**
   * 2015 개정 1과목이 2022 개정 2과목으로 분할된 경우 true
   * (예: 물리학Ⅱ -> 역학과 에너지 + 전자기와 양자)
   * 엄격 판정 기준: 2022 학생이 1과목만 이수 시 50%(PARTIAL_EQUIVALENT), 2과목 모두 이수 시 100%(FULL_EQUIVALENT)
   */
  splitGroup?: boolean;
}

export interface GuidebookDoc {
  id: string;
  /** File Search Store 내부 document 리소스명 (예: fileSearchStores/.../documents/...) */
  documentName: string;
  displayName: string;
  fileName: string;
  sizeBytes: number;
  year: number;
  issuer: string;
  uploadedAt: string;
  status: 'ACTIVE' | 'INDEXING' | 'FAILED';
}

export interface FileCitationItem {
  fileName: string;
  source: string;
  documentUri?: string;
  pageNumber?: number;
  mediaId?: string;
  startIndex?: number;
  endIndex?: number;
}

export interface RequirementRule {
  /** 표시용 원문 규칙 텍스트 (예: "물리학Ⅱ, 화학Ⅱ 중 1과목 이상" 또는 "미적분") */
  exactRuleText: string;
  /** 후보 과목 목록 */
  subjects: string[];
  /** 최소 이수 필요 과목 수 (기본값: subjects.length, 택1이면 1, 택2면 2) */
  minSelect: number;
  /** 교과 영역 참고 */
  area?: string;
}

export interface UniversityMajorRequirement {
  universityName: string;
  departmentName: string;
  /** 가이드북에 실제 근거가 존재하는지 여부 (환각 방지) */
  foundInGuide: boolean;
  /** 핵심권장 과목 목록 (단일 과목 또는 택N 규칙 문자열) */
  coreRecommended: string[];
  /** 권장 과목 목록 (단일 과목 또는 택N 규칙 문자열) */
  recommended: string[];
  /** 원문 규정 문자열 */
  exactRuleText: string;
  /** 출처 메모 (페이지/표 번호 등) */
  sourceNote?: string;
}

export type GuideYearFilter = 'ALL' | '2026+' | '2025+';

export interface Stage1ExtractionResult {
  targetMajor: string;
  guidebookStoreName: string;
  extractedAt: string;
  metadataFilter?: string;
  fromCache?: boolean;
  isDemoData?: boolean;
  universities: UniversityMajorRequirement[];
  citations: FileCitationItem[];
  notes?: string;
}

export interface StudentSubjectProfile {
  /** API 전송용 익명 코드 (Zero-PII: 예 S001) */
  anonId: string;
  /** 교사 기기 로컬 전용 실명 (절대 API 전송 금지, 리포트/CSV 출력 시 로컬 재결합용) */
  localDisplayName?: string;
  curriculum: CurriculumVersion;
  /** 1지망 희망 전공 */
  targetMajor: string;
  /** 2·3지망 비교용 복수 희망 전공 (최대 2개 추가) */
  secondaryMajors?: string[];
  /** 이수 완료 과목 목록 (확정) */
  completedSubjects: string[];
  /** 수강 예정 과목 목록 (정정 가능) */
  plannedSubjects?: string[];
  /** 교사 상담 메모 (로컬 전용) */
  counselorMemo?: string;
}

export type EquivalenceMatchLevel =
  | 'EXACT'
  | 'FULL_EQUIVALENT'
  | 'PARTIAL_EQUIVALENT'
  | 'NONE';

export interface MatchedSubjectDetail {
  required: string;
  matchedBy: string[];
  viaCurriculumMapping: boolean;
  equivalenceLevel: EquivalenceMatchLevel;
  creditScore: number; // 0, 0.5, 1
  fromPlannedOnly: boolean;
  missingSplitSiblings: string[];
}

export interface RuleMatchEvaluation {
  rule: RequirementRule;
  /** creditScore >= 1 (완전 충족) */
  matched: boolean;
  /** 0 < creditScore < 1 (2022 분할 과목 1개만 이수 등 부분 충족) */
  partialMatched: boolean;
  /** 0 ~ 1 정밀 충족 점수 (엄격 판정 적용) */
  creditScore: number;
  matchedSubjects: MatchedSubjectDetail[];
  missingCandidates: string[];
  /** 분할 과목 중 추가로 이수해야 완전 동등이 되는 잔여 과목 */
  missingSplitSiblings: string[];
  remainingCount: number;
}

export type UniversityFitStatus = 'STRONG' | 'CAUTION' | 'RISK' | 'NOT_IN_GUIDE';

export interface UniversityMatchResult {
  universityName: string;
  departmentName: string;
  foundInGuide: boolean;
  status: UniversityFitStatus;
  exactRuleText: string;
  sourceNote?: string;
  coreEvaluations: RuleMatchEvaluation[];
  recommendedEvaluations: RuleMatchEvaluation[];
  coreTotalCount: number;
  coreMatchedCount: number; // 완전 충족 개수
  coreEarnedCredits: number; // 부분 충족(0.5) 포함 합산 점수
  coreFulfillmentRate: number; // 0 ~ 100 (완료+예정 기준, 엄격 판정)
  completedOnlyCoreRate: number; // 0 ~ 100 (이수 완료 과목만 기준)
  recommendedTotalCount: number;
  recommendedMatchedCount: number;
  recommendedFulfillmentRate: number; // 0 ~ 100
  overallFulfillmentRate: number; // 0 ~ 100
  missingCoreSubjects: string[];
  partialCoreSubjects: string[];
  missingRecommendedSubjects: string[];
  inSchoolSupplementCandidates: string[];
  jointOrOnlineCandidates: string[];
}

export interface LocalMatchSummary {
  studentAnonId: string;
  targetMajor: string;
  curriculum: CurriculumVersion;
  normalizedSubjects: Array<{
    raw: string;
    source: 'COMPLETED' | 'PLANNED';
    canonicalId: string | null;
    canonicalName2015: string;
    equivalentNames2022: string[];
  }>;
  universityResults: UniversityMatchResult[];
  /** 이수 완료 + 수강 예정 합산 핵심권장 평균 충족률 */
  averageCoreRate: number;
  /** 이수 완료 과목만 기준 핵심권장 평균 충족률 */
  completedOnlyAverageCoreRate: number;
  averageOverallRate: number;
  topMissingCoreSubjects: Array<{
    subject: string;
    missingCount: number;
    offeredInSchool: boolean;
    isPartialSplitSibling?: boolean;
  }>;
}

export type SupplementRoute = 'IN_SCHOOL' | 'JOINT_CURRICULUM' | 'ONLINE_SCHOOL';

export interface CoursePrescriptionItem {
  subject: string;
  priority: 'CRITICAL' | 'RECOMMENDED';
  route: SupplementRoute;
  targetUniversities: string[];
  rationale: string;
  suggestedTiming: string;
}

export interface VerifiedUniversityMetric {
  universityName: string;
  departmentName: string;
  verifiedCoreRate: number;
  verifiedOverallRate: number;
  statusLabel: string;
  keyAction: string;
}

export interface Stage2PrescriptionResult {
  studentAnonId: string;
  targetMajor: string;
  generatedAt: string;
  usedCodeExecution: boolean;
  codeExecutionSummary?: string;
  verifiedMetrics: VerifiedUniversityMetric[];
  prescriptions: CoursePrescriptionItem[];
  counselingSummary: string;
  nextSemesterPlan: string[];
  alternativePathNote: string;
}

export interface ReportHeaderOptions {
  schoolName: string;
  gradeClass: string;
  counselorName: string;
  includeSignatureLine: boolean;
}

export interface FitDiagnosisReport {
  id: string;
  createdAt: string;
  student: StudentSubjectProfile;
  schoolOfferedSubjects: string[];
  stage1: Stage1ExtractionResult;
  localMatch: LocalMatchSummary;
  stage2: Stage2PrescriptionResult;
}

export interface ClassBatchRow {
  anonId: string;
  localDisplayName?: string;
  curriculum: CurriculumVersion;
  targetMajor: string;
  subjects: string[];
  plannedSubjects?: string[];
}

export interface ClassBatchDiagnosisItem {
  row: ClassBatchRow;
  localMatch: LocalMatchSummary;
  riskLevel: 'SAFE' | 'CAUTION' | 'HIGH_RISK' | 'NO_GUIDE';
  topPrioritySubject: string;
  topPriorityRoute: SupplementRoute | 'NONE';
  coreAverageRate: number;
  missingCoreCount: number;
}

export interface UnmetSubjectDemand {
  subject: string;
  studentCount: number;
  offeredInSchool: boolean;
  majors: string[];
  studentAnonIds: string[];
}

export interface MultiMajorComparisonItem {
  major: string;
  rank: number;
  averageCoreRate: number;
  completedOnlyAverageCoreRate: number;
  averageOverallRate: number;
  missingCoreSubjects: string[];
  universityCount: number;
  isDemoData: boolean;
}
