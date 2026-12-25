export type CurriculumVersion = '2015' | '2022';

export type SubjectArea =
  | '수학'
  | '과학'
  | '정보·공학'
  | '사회'
  | '국어·영어'
  | '제2외국어·교양';

export type SemesterSlot = '2-1' | '2-2' | '3-1' | '3-2';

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
   * 엄격 판정: 1과목=50%(PARTIAL_EQUIVALENT), 2과목 모두=100%(FULL_EQUIVALENT)
   */
  splitGroup?: boolean;
}

export interface GuidebookDoc {
  id: string;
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
  exactRuleText: string;
  subjects: string[];
  minSelect: number;
  area?: string;
}

export interface UniversityMajorRequirement {
  universityName: string;
  departmentName: string;
  foundInGuide: boolean;
  coreRecommended: string[];
  recommended: string[];
  exactRuleText: string;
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
  teacherVerified?: boolean;
  universities: UniversityMajorRequirement[];
  citations: FileCitationItem[];
  notes?: string;
}

export interface StudentSubjectProfile {
  /** API 전송용 익명 코드 (Zero-PII: 예 S001) */
  anonId: string;
  /** 교사 기기 로컬 전용 실명 (절대 API 전송 금지) */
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
  /** 학교 특색·전문교과 커스텀 과목 목록 */
  customSubjects?: string[];
  /** 목표 대학 핀 필터 (비어 있으면 전체 대학 표시) */
  pinnedUniversities?: string[];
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
  matched: boolean;
  partialMatched: boolean;
  creditScore: number;
  matchedSubjects: MatchedSubjectDetail[];
  missingCandidates: string[];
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
  coreMatchedCount: number;
  coreEarnedCredits: number;
  coreFulfillmentRate: number;
  completedOnlyCoreRate: number;
  recommendedTotalCount: number;
  recommendedMatchedCount: number;
  recommendedFulfillmentRate: number;
  overallFulfillmentRate: number;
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
  averageCoreRate: number;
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

export interface PrerequisiteWarning {
  subject: string;
  missingPrerequisites: string[];
  severity: 'REQUIRED_SEQUENCE' | 'RECOMMENDED_SEQUENCE';
  guidance: string;
}

export interface SetekBridgeSuggestion {
  missingSubject: string;
  anchorSubject: string;
  topics: string[];
  tip: string;
}

export interface SemesterRoadmapItem {
  id: string;
  subject: string;
  priority: 'CRITICAL' | 'RECOMMENDED';
  route: SupplementRoute;
  semester: SemesterSlot;
  targetUniversities: string[];
}

export interface GuidebookUniversityDiff {
  universityName: string;
  departmentName: string;
  changeType: 'ADDED_UNIV' | 'REMOVED_UNIV' | 'MODIFIED' | 'UNCHANGED';
  addedCore: string[];
  removedCore: string[];
  addedRecommended: string[];
  removedRecommended: string[];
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
