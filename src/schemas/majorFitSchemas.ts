import { z } from 'zod';

/**
 * Stage 1: 가이드북(File Search)에서 추출한 대학·전공별 권장 과목 기준 검증 스키마
 */
export const UniversityMajorRequirementSchema = z.object({
  universityName: z.string().min(1),
  departmentName: z.string().min(1),
  foundInGuide: z.boolean(),
  coreRecommended: z.array(z.string()).default([]),
  recommended: z.array(z.string()).default([]),
  exactRuleText: z.string().default(''),
  sourceNote: z.string().optional().default(''),
});

export const Stage1RawResponseSchema = z.object({
  targetMajor: z.string().min(1),
  universities: z.array(UniversityMajorRequirementSchema).default([]),
  notes: z.string().optional().default(''),
});

export type Stage1RawResponse = z.infer<typeof Stage1RawResponseSchema>;

/**
 * Stage 1 Gemini Interactions API response_format.schema (JSON Schema)
 */
export const majorRequirementsJsonSchema = {
  type: 'object',
  properties: {
    targetMajor: {
      type: 'string',
      description: '조회한 희망 전공 계열 또는 학과명',
    },
    universities: {
      type: 'array',
      description: '업로드된 가이드북 PDF에서 근거가 확인된 대학별 권장 과목 목록',
      items: {
        type: 'object',
        properties: {
          universityName: { type: 'string', description: '대학명 (예: 서울대학교, 경희대학교)' },
          departmentName: { type: 'string', description: '모집단위/학과명 (예: 컴퓨터공학부)' },
          foundInGuide: {
            type: 'boolean',
            description: '가이드북 원문에서 해당 학과 기준을 직접 찾았으면 true, 없으면 false',
          },
          coreRecommended: {
            type: 'array',
            items: { type: 'string' },
            description:
              '핵심권장(필수권장) 과목 배열. 선택 조건이 있으면 "물리학Ⅱ, 화학Ⅱ 중 1과목 이상"처럼 규칙 문자열 그대로 기입',
          },
          recommended: {
            type: 'array',
            items: { type: 'string' },
            description:
              '권장(일반권장) 과목 배열. 선택 조건이 있으면 원문 조건 그대로 기입',
          },
          exactRuleText: {
            type: 'string',
            description: '가이드북 표/본문에 기재된 권장 과목 및 선택 조건 원문 요약',
          },
          sourceNote: {
            type: 'string',
            description: '가이드북 내 표 번호, 장절, 페이지 정보 등 위치 메모',
          },
        },
        required: [
          'universityName',
          'departmentName',
          'foundInGuide',
          'coreRecommended',
          'recommended',
          'exactRuleText',
        ],
      },
    },
    notes: {
      type: 'string',
      description: '가이드북 검색 시 특이사항 또는 미수록 안내',
    },
  },
  required: ['targetMajor', 'universities'],
} as const;

/**
 * Stage 2: Code Execution 검산 및 보완 수강 처방 결과 검증 스키마
 */
export const VerifiedUniversityMetricSchema = z.object({
  universityName: z.string().min(1),
  departmentName: z.string().min(1),
  verifiedCoreRate: z.number().min(0).max(100),
  verifiedOverallRate: z.number().min(0).max(100),
  statusLabel: z.string().min(1),
  keyAction: z.string().default(''),
});

export const CoursePrescriptionItemSchema = z.object({
  subject: z.string().min(1),
  priority: z.enum(['CRITICAL', 'RECOMMENDED']),
  route: z.enum(['IN_SCHOOL', 'JOINT_CURRICULUM', 'ONLINE_SCHOOL']),
  targetUniversities: z.array(z.string()).default([]),
  rationale: z.string().min(1),
  suggestedTiming: z.string().default('다음 학기'),
});

export const Stage2RawResponseSchema = z.object({
  verifiedMetrics: z.array(VerifiedUniversityMetricSchema).default([]),
  prescriptions: z.array(CoursePrescriptionItemSchema).default([]),
  counselingSummary: z.string().min(1),
  nextSemesterPlan: z.array(z.string()).default([]),
  alternativePathNote: z.string().default(''),
});

export type Stage2RawResponse = z.infer<typeof Stage2RawResponseSchema>;

/**
 * Stage 2 Gemini Interactions API response_format.schema (JSON Schema)
 */
export const majorFitPrescriptionJsonSchema = {
  type: 'object',
  properties: {
    verifiedMetrics: {
      type: 'array',
      description: 'Python code_execution으로 검산한 대학별 충족률 요약',
      items: {
        type: 'object',
        properties: {
          universityName: { type: 'string' },
          departmentName: { type: 'string' },
          verifiedCoreRate: { type: 'number' },
          verifiedOverallRate: { type: 'number' },
          statusLabel: { type: 'string', description: '예: 안정 충족 / 핵심 보완 필요 / 핵심 누락 주의' },
          keyAction: { type: 'string', description: '해당 대학 지원을 위한 핵심 1줄 행동 전략' },
        },
        required: [
          'universityName',
          'departmentName',
          'verifiedCoreRate',
          'verifiedOverallRate',
          'statusLabel',
          'keyAction',
        ],
      },
    },
    prescriptions: {
      type: 'array',
      description: '누락된 핵심권장/권장 과목별 구체적 보완 수강 처방',
      items: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          priority: { type: 'string', enum: ['CRITICAL', 'RECOMMENDED'] },
          route: {
            type: 'string',
            enum: ['IN_SCHOOL', 'JOINT_CURRICULUM', 'ONLINE_SCHOOL'],
            description: '교내 개설 과목이면 IN_SCHOOL, 미개설이면 JOINT_CURRICULUM 또는 ONLINE_SCHOOL',
          },
          targetUniversities: {
            type: 'array',
            items: { type: 'string' },
          },
          rationale: { type: 'string', description: '수강해야 하는 근거 및 대입 반영 효과' },
          suggestedTiming: { type: 'string', description: '권장 이수 시기 (예: 3학년 1학기 교내 선택)' },
        },
        required: [
          'subject',
          'priority',
          'route',
          'targetUniversities',
          'rationale',
          'suggestedTiming',
        ],
      },
    },
    counselingSummary: {
      type: 'string',
      description: '진로·진학 상담용 핵심 종합 소견 (3~4문장)',
    },
    nextSemesterPlan: {
      type: 'array',
      items: { type: 'string' },
      description: '다음 학기 수강신청 체크리스트 항목 (3~5개)',
    },
    alternativePathNote: {
      type: 'string',
      description: '미개설 과목 발생 시 시도교육청 공동교육과정·온라인학교 신청 및 세특 연계 전략',
    },
  },
  required: [
    'verifiedMetrics',
    'prescriptions',
    'counselingSummary',
    'nextSemesterPlan',
    'alternativePathNote',
  ],
} as const;
