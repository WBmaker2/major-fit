export type CurriculumVersion = '2015' | '2022';

export type SubjectArea = '수학' | '과학' | '정보·공학' | '사회' | '국어·영어';

export interface SubjectEntry {
  canonicalId: string;
  area: SubjectArea;
  name2015: string;
  names2022: string[];
  aliases: string[];
  /** 고교학점제에서 주로 3학년/심화 단계에서 이수하는 진로선택/융합선택 여부 */
  isAdvanced?: boolean;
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
  /** 원문 규정 문자열 (예: "수학: 미적분, 기하 / 과학: 물리학Ⅱ, 화학Ⅱ 중 1과목 이상") */
  exactRuleText: string;
  /** 출처 메모 (페이지/표 번호 등) */
  sourceNote?: string;
}

export interface Stage1ExtractionResult {
  targetMajor: string;
  guidebookStoreName: string;
  extractedAt: string;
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
  targetMajor: string;
  /** 이수 완료 + 수강 예정 과목 목록 */
  completedSubjects: string[];
  /** 현재 학기 이후 수강 예정 과목 (선택 구분) */
  plannedSubjects?: string[];
  /** 교사 상담 메모 (로컬 전용) */
  counselorMemo?: string;
}

export interface RuleMatchEvaluation {
  rule: RequirementRule;
  matched: boolean;
  matchedSubjects: Array<{
    required: string;
    matchedBy: string;
    viaCurriculumMapping: boolean;
  }>;
  missingCandidates: string[];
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
  coreMatchedCount: number;
  coreFulfillmentRate: number; // 0 ~ 100
  recommendedTotalCount: number;
  recommendedMatchedCount: number;
  recommendedFulfillmentRate: number; // 0 ~ 100
  overallFulfillmentRate: number; // 0 ~ 100
  missingCoreSubjects: string[];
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
    canonicalId: string | null;
    canonicalName2015: string;
    equivalentNames2022: string[];
  }>;
  universityResults: UniversityMatchResult[];
  averageCoreRate: number;
  averageOverallRate: number;
  topMissingCoreSubjects: Array<{
    subject: string;
    missingCount: number;
    offeredInSchool: boolean;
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
