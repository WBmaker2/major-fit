import { describe, expect, it } from 'vitest';
import {
  evaluateStudentMajorFit,
  parseRequirementRule,
} from '../services/matcher/subjectMatcher';
import type { UniversityMajorRequirement } from '../types/majorFit';

describe('subjectMatcher (2015↔2022 정규화 & 택N 조건 결정론적 대조)', () => {
  it('2022 개정 미적분Ⅱ 이수 학생을 2015 개정 가이드북의 미적분 핵심권장 충족으로 정확히 인정한다', () => {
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
    expect(snu.missingCoreSubjects).toEqual([]);

    const calculusEval = snu.coreEvaluations[0];
    expect(calculusEval.matched).toBe(true);
    expect(calculusEval.matchedSubjects[0].matchedBy).toBe('미적분Ⅱ');
    expect(calculusEval.matchedSubjects[0].viaCurriculumMapping).toBe(true);
  });

  it('"물리학Ⅱ, 화학Ⅱ 중 1과목 이상" 조건은 1과목만 이수해도 100% 충족으로 계산한다', () => {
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

    // 2022 개정 '물질과 에너지'(=화학Ⅱ 동등) 1과목만 이수한 경우
    const summary = evaluateStudentMajorFit({
      studentAnonId: 'S002',
      targetMajor: '반도체공학',
      curriculum: '2022',
      studentSubjects: ['미적분Ⅱ', '물질과 에너지'],
      requirements,
      schoolOfferedSubjects: ['미적분Ⅱ'],
    });

    const khu = summary.universityResults[0];
    expect(khu.coreMatchedCount).toBe(2);
    expect(khu.coreTotalCount).toBe(2);
    expect(khu.coreFulfillmentRate).toBe(100);
    expect(khu.missingCoreSubjects).toEqual([]);
  });

  it('"중 택2" 조건은 1과목만 이수하면 미충족, 2과목 이상 이수하면 충족으로 판정한다', () => {
    const rule = parseRequirementRule('물리학Ⅰ, 화학Ⅰ, 생명과학Ⅰ 중 택2');
    expect(rule.minSelect).toBe(2);
    expect(rule.subjects).toHaveLength(3);

    const requirements: UniversityMajorRequirement[] = [
      {
        universityName: '연세대학교',
        departmentName: '시스템생물학과',
        foundInGuide: true,
        coreRecommended: ['물리학Ⅰ, 화학Ⅰ, 생명과학Ⅰ 중 택2'],
        recommended: [],
        exactRuleText: '물리학Ⅰ, 화학Ⅰ, 생명과학Ⅰ 중 택2',
      },
    ];

    const partial = evaluateStudentMajorFit({
      studentAnonId: 'S003',
      targetMajor: '생명공학',
      curriculum: '2022',
      studentSubjects: ['생명과학'],
      requirements,
      schoolOfferedSubjects: ['화학', '생명과학'],
    });
    expect(partial.universityResults[0].coreFulfillmentRate).toBe(0);
    expect(partial.universityResults[0].coreEvaluations[0].remainingCount).toBe(1);

    const full = evaluateStudentMajorFit({
      studentAnonId: 'S003',
      targetMajor: '생명공학',
      curriculum: '2022',
      studentSubjects: ['화학', '생명과학'],
      requirements,
      schoolOfferedSubjects: ['화학', '생명과학'],
    });
    expect(full.universityResults[0].coreFulfillmentRate).toBe(100);
  });

  it('가이드북 미수록(NOT_IN_GUIDE) 대학과 학교 미개설 과목을 정확히 구분한다', () => {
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

    const summary = evaluateStudentMajorFit({
      studentAnonId: 'S004',
      targetMajor: '반도체공학',
      curriculum: '2015',
      studentSubjects: ['미적분'],
      requirements,
      schoolOfferedSubjects: ['미적분', '기하'], // 물리학Ⅱ는 학교 미개설
    });

    expect(summary.universityResults[1].status).toBe('NOT_IN_GUIDE');
    // 평균 핵심 충족률은 foundInGuide === true인 대학(고려대 50%)만 집계
    expect(summary.averageCoreRate).toBe(50);

    const ku = summary.universityResults[0];
    expect(ku.inSchoolSupplementCandidates).toContain('기하');
    expect(ku.jointOrOnlineCandidates).toContain('물리학Ⅱ');
  });
});
