import { describe, expect, it } from 'vitest';
import {
  aggregateUnmetSubjectDemand,
  evaluateStudentMajorFit,
  parseRequirementRule,
} from '../services/matcher/subjectMatcher';
import type {
  ClassBatchDiagnosisItem,
  UniversityMajorRequirement,
} from '../types/majorFit';

describe('subjectMatcher (2015↔2022 엄격 분할 판정 & 완료/예정 분리 대조)', () => {
  it('2022 개정 1:1 동등 과목(미적분Ⅱ ↔ 미적분, 물리학 ↔ 물리학Ⅰ)을 100% 충족으로 인정한다', () => {
    const requirements: UniversityMajorRequirement[] = [
      {
        universityName: '서울대학교',
        departmentName: '컴퓨터공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계'],
        recommended: ['물리학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, 확률과 통계 / 권장: 물리학Ⅰ',
      },
    ];

    const summary = evaluateStudentMajorFit({
      studentAnonId: 'S001',
      targetMajor: '컴퓨터공학',
      curriculum: '2022',
      studentSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '확률과 통계', '물리학'],
      requirements,
      schoolOfferedSubjects: ['미적분Ⅱ', '확률과 통계', '물리학'],
    });

    const snu = summary.universityResults[0];
    expect(snu.coreFulfillmentRate).toBe(100);
    expect(snu.overallFulfillmentRate).toBe(100);
    expect(snu.status).toBe('STRONG');
    expect(snu.coreEvaluations[0].matchedSubjects[0].matchedBy).toEqual(['미적분Ⅱ']);
    expect(snu.coreEvaluations[0].matchedSubjects[0].viaCurriculumMapping).toBe(true);
  });

  it('엄격 판정: 2015 물리학Ⅱ 요구 시 2022 분할 과목 1개(역학과 에너지)만 이수하면 50% 부분 충족, 2개 모두 이수하면 100% 완전 충족이다', () => {
    const requirements: UniversityMajorRequirement[] = [
      {
        universityName: '서울대학교',
        departmentName: '전기·정보공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅱ'],
        recommended: [],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅱ',
      },
    ];

    // 1과목만 이수: 미적분(1.0) + 물리학Ⅱ(0.5) = 1.5 / 2 = 75%
    const partial = evaluateStudentMajorFit({
      studentAnonId: 'S001',
      targetMajor: '반도체공학',
      curriculum: '2022',
      studentSubjects: ['미적분Ⅱ', '역학과 에너지'],
      requirements,
      schoolOfferedSubjects: ['미적분Ⅱ'],
    });

    const partialUniv = partial.universityResults[0];
    expect(partialUniv.coreEarnedCredits).toBe(1.5);
    expect(partialUniv.coreFulfillmentRate).toBe(75);
    expect(partialUniv.coreEvaluations[1].matched).toBe(false);
    expect(partialUniv.coreEvaluations[1].partialMatched).toBe(true);
    expect(partialUniv.coreEvaluations[1].creditScore).toBe(0.5);
    expect(partialUniv.coreEvaluations[1].missingSplitSiblings).toEqual(['전자기와 양자']);
    expect(partialUniv.jointOrOnlineCandidates).toContain('전자기와 양자');

    // 2과목 모두 이수: 미적분(1.0) + 물리학Ⅱ(1.0) = 2.0 / 2 = 100%
    const full = evaluateStudentMajorFit({
      studentAnonId: 'S001',
      targetMajor: '반도체공학',
      curriculum: '2022',
      studentSubjects: ['미적분Ⅱ', '역학과 에너지', '전자기와 양자'],
      requirements,
      schoolOfferedSubjects: ['미적분Ⅱ'],
    });
    expect(full.universityResults[0].coreFulfillmentRate).toBe(100);
    expect(full.universityResults[0].coreEvaluations[1].matched).toBe(true);
    expect(full.universityResults[0].partialCoreSubjects).toEqual([]);
  });

  it('"물리학Ⅱ, 화학Ⅱ 중 1과목 이상" 택1 조건도 분할 과목 엄격 판정을 정확히 적용한다', () => {
    const parsed = parseRequirementRule('물리학Ⅱ, 화학Ⅱ 중 1과목 이상');
    expect(parsed.subjects).toEqual(['물리학Ⅱ', '화학Ⅱ']);
    expect(parsed.minSelect).toBe(1);

    const requirements: UniversityMajorRequirement[] = [
      {
        universityName: '경희대학교',
        departmentName: '반도체공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅱ, 화학Ⅱ 중 1과목 이상'],
        recommended: [],
        exactRuleText: '핵심권장: 미적분, (물리학Ⅱ, 화학Ⅱ 중 1과목 이상)',
      },
    ];

    // 2022 화학Ⅱ 분할 1과목(물질과 에너지)만 이수 -> 택1 규칙 0.5점 -> 전체 (1 + 0.5)/2 = 75%
    const halfHit = evaluateStudentMajorFit({
      studentAnonId: 'S002',
      targetMajor: '반도체공학',
      curriculum: '2022',
      studentSubjects: ['미적분Ⅱ', '물질과 에너지'],
      requirements,
      schoolOfferedSubjects: ['미적분Ⅱ'],
    });
    expect(halfHit.universityResults[0].coreFulfillmentRate).toBe(75);
    expect(halfHit.universityResults[0].coreEvaluations[1].partialMatched).toBe(true);

    // 2022 화학Ⅱ 분할 2과목 모두 이수 -> 택1 규칙 1.0점 -> 전체 100%
    const fullHit2022 = evaluateStudentMajorFit({
      studentAnonId: 'S002',
      targetMajor: '반도체공학',
      curriculum: '2022',
      studentSubjects: ['미적분Ⅱ', '물질과 에너지', '화학 반응의 세계'],
      requirements,
      schoolOfferedSubjects: ['미적분Ⅱ'],
    });
    expect(fullHit2022.universityResults[0].coreFulfillmentRate).toBe(100);

    // 2015 화학Ⅱ 1과목 이수 -> 택1 규칙 1.0점 -> 전체 100%
    const fullHit2015 = evaluateStudentMajorFit({
      studentAnonId: 'S003',
      targetMajor: '반도체공학',
      curriculum: '2015',
      studentSubjects: ['미적분', '화학Ⅱ'],
      requirements,
      schoolOfferedSubjects: ['미적분'],
    });
    expect(fullHit2015.universityResults[0].coreFulfillmentRate).toBe(100);
  });

  it('이수 완료(completedSubjects)와 수강 예정(plannedSubjects) 충족률을 분리 계산한다', () => {
    const requirements: UniversityMajorRequirement[] = [
      {
        universityName: '성균관대학교',
        departmentName: '소프트웨어학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하'],
        recommended: [],
        exactRuleText: '핵심권장: 미적분, 기하',
      },
    ];

    const summary = evaluateStudentMajorFit({
      studentAnonId: 'S005',
      targetMajor: '컴퓨터공학',
      curriculum: '2022',
      studentSubjects: ['미적분Ⅱ'],
      plannedSubjects: ['기하'],
      requirements,
      schoolOfferedSubjects: ['미적분Ⅱ', '기하'],
    });

    expect(summary.completedOnlyAverageCoreRate).toBe(50);
    expect(summary.averageCoreRate).toBe(100);
    expect(summary.universityResults[0].coreEvaluations[1].matchedSubjects[0].fromPlannedOnly).toBe(true);
  });

  it('가이드북 미수록(NOT_IN_GUIDE) 분리 및 학급 미개설 과목 수요 집계가 정확히 동작한다', () => {
    const requirements: UniversityMajorRequirement[] = [
      {
        universityName: '고려대학교',
        departmentName: '반도체공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅱ'],
        recommended: ['기하'],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅱ / 권장: 기하',
      },
      {
        universityName: '미수록대학교',
        departmentName: '양자공학과',
        foundInGuide: false,
        coreRecommended: [],
        recommended: [],
        exactRuleText: '가이드북에 수록되지 않음',
      },
    ];

    const m1 = evaluateStudentMajorFit({
      studentAnonId: 'S001',
      targetMajor: '반도체공학',
      curriculum: '2015',
      studentSubjects: ['미적분'],
      requirements,
      schoolOfferedSubjects: ['미적분', '기하'],
    });
    const m2 = evaluateStudentMajorFit({
      studentAnonId: 'S002',
      targetMajor: '반도체공학',
      curriculum: '2015',
      studentSubjects: ['미적분'],
      requirements,
      schoolOfferedSubjects: ['미적분', '기하'],
    });

    expect(m1.universityResults[1].status).toBe('NOT_IN_GUIDE');
    expect(m1.averageCoreRate).toBe(50);

    const items: ClassBatchDiagnosisItem[] = [
      {
        row: { anonId: 'S001', curriculum: '2015', targetMajor: '반도체공학', subjects: ['미적분'] },
        localMatch: m1,
        riskLevel: 'HIGH_RISK',
        topPrioritySubject: '물리학Ⅱ',
        topPriorityRoute: 'JOINT_CURRICULUM',
        coreAverageRate: 50,
        missingCoreCount: 1,
      },
      {
        row: { anonId: 'S002', curriculum: '2015', targetMajor: '반도체공학', subjects: ['미적분'] },
        localMatch: m2,
        riskLevel: 'HIGH_RISK',
        topPrioritySubject: '물리학Ⅱ',
        topPriorityRoute: 'JOINT_CURRICULUM',
        coreAverageRate: 50,
        missingCoreCount: 1,
      },
    ];

    const demands = aggregateUnmetSubjectDemand(items);
    expect(demands[0]).toMatchObject({
      subject: '물리학Ⅱ',
      studentCount: 2,
      offeredInSchool: false,
    });
  });
});
