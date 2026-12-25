import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findDemoStage1ForMajor } from '../constants/demoGuidebookData';
import { evaluateStudentMajorFit } from '../services/matcher/subjectMatcher';

const createInteractionMock = vi.fn();

vi.mock('../services/gemini/geminiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/gemini/geminiClient')>();
  return {
    ...actual,
    createGeminiClient: () => ({
      interactions: {
        create: createInteractionMock,
      },
    }),
  };
});

import {
  buildStage2ZeroPiiPayload,
  buildYearMetadataFilter,
  runStage1ExtractRequirements,
  runStage2CodeExecutionPrescription,
} from '../services/gemini/majorFitPipeline';

describe('majorFitPipeline (2단계 도구 분리 제약 · metadata_filter · Zero-PII 회귀 테스트)', () => {
  beforeEach(() => {
    createInteractionMock.mockReset();
  });

  it('Stage 1은 file_search 단독 도구와 metadata_filter를 전달하며 code_execution을 결합하지 않는다', async () => {
    createInteractionMock.mockResolvedValueOnce({
      output_text: JSON.stringify({
        targetMajor: '반도체공학',
        universities: [
          {
            universityName: '서울대학교',
            departmentName: '전기·정보공학부',
            foundInGuide: true,
            coreRecommended: ['미적분', '물리학Ⅱ'],
            recommended: ['기하'],
            exactRuleText: '핵심권장: 미적분, 물리학Ⅱ',
            sourceNote: '표 3-1',
          },
        ],
      }),
      steps: [],
    });

    const filter = buildYearMetadataFilter('2026+');
    expect(filter).toBe('year>=2026');

    const res = await runStage1ExtractRequirements({
      apiKey: 'test-key',
      guidebookStoreName: 'fileSearchStores/store-demo',
      targetMajor: '반도체공학',
      metadataFilter: filter,
    });

    expect(res.universities).toHaveLength(1);
    expect(createInteractionMock).toHaveBeenCalledTimes(1);

    const callArg = createInteractionMock.mock.calls[0][0];
    expect(callArg.model).toBe('gemini-3.5-flash-lite');
    expect(callArg.tools).toEqual([
      {
        type: 'file_search',
        file_search_store_names: ['fileSearchStores/store-demo'],
        metadata_filter: 'year>=2026',
      },
    ]);
    // 도구 결합 금지 제약 확인
    expect(callArg.tools.some((t: { type: string }) => t.type === 'code_execution')).toBe(false);
    // 구형 파라미터 미사용 확인
    expect(callArg.generation_config).toEqual({ thinking_level: 'minimal' });
  });

  it('Stage 2는 code_execution 단독 도구만 사용하고 Zero-PII payload에 실명·상담메모를 절대 포함하지 않는다', async () => {
    const stage1 = findDemoStage1ForMajor('반도체·전자공학');
    const localMatch = evaluateStudentMajorFit({
      studentAnonId: 'S099',
      targetMajor: '반도체·전자공학',
      curriculum: '2022',
      studentSubjects: ['미적분Ⅱ', '물리학'],
      plannedSubjects: ['역학과 에너지'],
      requirements: stage1.universities,
      schoolOfferedSubjects: ['미적분Ⅱ', '물리학'],
    });

    const payload = buildStage2ZeroPiiPayload({
      studentAnonId: 'S099',
      targetMajor: '반도체·전자공학',
      schoolOfferedSubjects: ['미적분Ⅱ', '물리학'],
      stage1,
      localMatch,
    });

    const serialized = JSON.stringify(payload);
    expect(serialized).toContain('S099');
    expect(serialized).not.toContain('localDisplayName');
    expect(serialized).not.toContain('counselorMemo');

    createInteractionMock.mockResolvedValueOnce({
      output_text: JSON.stringify({
        verifiedMetrics: [
          {
            universityName: '서울대학교',
            departmentName: '전기·정보공학부',
            verifiedCoreRate: 50,
            verifiedOverallRate: 40,
            statusLabel: '핵심 누락 주의',
            keyAction: '기하 및 전자기와 양자 보완 필요',
          },
        ],
        prescriptions: [
          {
            subject: '전자기와 양자',
            priority: 'CRITICAL',
            route: 'JOINT_CURRICULUM',
            targetUniversities: ['서울대학교'],
            rationale: '물리학Ⅱ 완전 충족을 위한 분할 과목 보완',
            suggestedTiming: '3학년 1학기 공동교육과정',
          },
        ],
        counselingSummary: '핵심 보완이 필요합니다.',
        nextSemesterPlan: ['전자기와 양자 공동교육과정 신청'],
        alternativePathNote: '미개설 시 온라인학교 활용',
      }),
      steps: [
        { type: 'code_execution_call', arguments: { code: 'print(50)' } },
        { type: 'code_execution_result', result: '50' },
      ],
    });

    const res = await runStage2CodeExecutionPrescription({
      apiKey: 'test-key',
      studentAnonId: 'S099',
      targetMajor: '반도체·전자공학',
      schoolOfferedSubjects: ['미적분Ⅱ', '물리학'],
      stage1,
      localMatch,
    });

    expect(res.usedCodeExecution).toBe(true);
    expect(res.codeExecutionSummary).toBe('50');

    const callArg = createInteractionMock.mock.calls[0][0];
    expect(callArg.tools).toEqual([{ type: 'code_execution' }]);
    expect(callArg.tools.some((t: { type: string }) => t.type === 'file_search')).toBe(false);
    expect(callArg.generation_config).toEqual({ thinking_level: 'medium' });
  });
});
