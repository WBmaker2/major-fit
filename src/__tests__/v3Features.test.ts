import { describe, expect, it } from 'vitest';
import {
  ALL_DEMO_MAJORS,
  findDemoStage1ForMajor,
} from '../constants/demoGuidebookData';
import {
  buildStandaloneHtmlReport,
  buildSummaryCardSvg,
} from '../services/export/shareCardExporter';
import { buildDeterministicPrescription } from '../services/gemini/majorFitPipeline';
import { diffMajorRequirements } from '../services/matcher/guidebookDiffService';
import { validateSubjectPrerequisites } from '../services/matcher/prerequisiteValidator';
import {
  buildInitialSemesterRoadmap,
  buildSetekBridgeSuggestions,
} from '../services/matcher/setekBridgeService';
import { parseSubjectsFromPastedText } from '../services/matcher/smartSubjectParser';
import { evaluateStudentMajorFit } from '../services/matcher/subjectMatcher';
import {
  parseFullLocalBackup,
  serializeFullLocalBackup,
} from '../services/storage/majorFitDb';
import type { FitDiagnosisReport } from '../types/majorFit';

describe('MajorFit v3.0 핵심 기능 회귀 테스트', () => {
  it('Smart Paste는 NEIS/엑셀 복사 텍스트에서 과목명만 추출하고 실명·성적·학번을 즉시 폐기한다 (Zero-PII)', () => {
    const rawNeisPaste = `
      20315\t김철수\t1등급
      대수\t4학점\tA
      미적분Ⅰ\t4\tA
      미적분Ⅱ\t4\tB
      물리학\t4\tA
      역학과 에너지\t3\tP
      홍길동\t98점
    `;

    const result = parseSubjectsFromPastedText(rawNeisPaste, '2022');
    expect(result.matchedSubjects).toEqual(
      expect.arrayContaining(['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '역학과 에너지']),
    );
    expect(result.matchedSubjects).not.toContain('김철수');
    expect(result.matchedSubjects).not.toContain('홍길동');
    expect(result.sanitizedPiiStripped).toBe(true);
    expect(result.unrecognizedTokensCount).toBeGreaterThan(0);
  });

  it('선수과목 위계 검증기는 선수과목 미이수 선택을 탐지하고 정상 위계에서는 경고 0건을 반환한다', () => {
    const warnings = validateSubjectPrerequisites({
      curriculum: '2022',
      completedSubjects: ['대수'],
      plannedSubjects: ['미적분Ⅱ', '역학과 에너지'],
    });

    expect(warnings.length).toBeGreaterThanOrEqual(2);
    expect(warnings.some((w) => w.missingPrerequisites.includes('미적분Ⅰ'))).toBe(true);
    expect(warnings.some((w) => w.missingPrerequisites.includes('물리학'))).toBe(true);

    const clean = validateSubjectPrerequisites({
      curriculum: '2022',
      completedSubjects: ['대수', '미적분Ⅰ', '물리학'],
      plannedSubjects: ['미적분Ⅱ', '역학과 에너지'],
    });
    expect(clean).toEqual([]);
  });

  it('미이수 과목 세특 브릿지와 4학기 수강 로드맵(핵심 과목 3-1 수시 마감 이전 배치)을 생성한다', () => {
    const stage1 = findDemoStage1ForMajor('반도체·전자공학');
    const localMatch = evaluateStudentMajorFit({
      studentAnonId: 'S001',
      targetMajor: '반도체·전자공학',
      curriculum: '2022',
      studentSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '정보'],
      plannedSubjects: ['역학과 에너지'],
      requirements: stage1.universities,
      schoolOfferedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '기하', '물리학', '정보'],
    });
    const stage2 = buildDeterministicPrescription(localMatch);

    const bridges = buildSetekBridgeSuggestions({
      localMatch,
      studentSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '정보', '역학과 에너지'],
    });
    expect(bridges.length).toBeGreaterThan(0);
    expect(bridges.some((b) => b.missingSubject === '전자기와 양자' && b.anchorSubject === '물리학')).toBe(
      true,
    );

    const roadmap = buildInitialSemesterRoadmap(stage2.prescriptions);
    expect(roadmap.length).toBe(stage2.prescriptions.length);
    const criticalSlots = roadmap
      .filter((r) => r.priority === 'CRITICAL')
      .map((r) => r.semester);
    // 핵심 우선 과목은 모두 3-1(수시 마감) 이전에 배치되어야 함
    expect(criticalSlots.every((s) => s === '2-2' || s === '3-1')).toBe(true);
  });

  it('가이드북 신구대조(Diff)는 대학 추가/제외 및 핵심·권장 과목 변경을 정확히 계산한다', () => {
    const older = findDemoStage1ForMajor('컴퓨터공학·소프트웨어').universities;
    const newer = [
      {
        ...older[0],
        coreRecommended: ['미적분', '확률과 통계', '기하'], // 기하 핵심권장 신설
        recommended: ['물리학Ⅰ', '정보'], // 기하 권장 제거
      },
      {
        universityName: '한양대학교',
        departmentName: '컴퓨터소프트웨어학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하'],
        recommended: ['정보'],
        exactRuleText: '핵심권장: 미적분, 기하',
      },
    ];

    const diffs = diffMajorRequirements(older, newer);
    const snuDiff = diffs.find((d) => d.universityName === '서울대학교');
    expect(snuDiff?.changeType).toBe('MODIFIED');
    expect(snuDiff?.addedCore).toEqual(['기하']);
    expect(snuDiff?.removedRecommended).toEqual(['기하']);

    const hyuDiff = diffs.find((d) => d.universityName === '한양대학교');
    expect(hyuDiff?.changeType).toBe('ADDED_UNIV');

    const removedDiff = diffs.find((d) => d.universityName === '경희대학교');
    expect(removedDiff?.changeType).toBe('REMOVED_UNIV');
  });

  it('단일 HTML 리포트 및 PNG용 요약 SVG 카드는 Zero-PII 기본값, XSS 이스케이프, 4학기 로드맵·세특 브릿지를 포함한다', () => {
    const stage1 = findDemoStage1ForMajor('반도체·전자공학');
    const localMatch = evaluateStudentMajorFit({
      studentAnonId: 'S007',
      targetMajor: '반도체·전자공학',
      curriculum: '2022',
      studentSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학'],
      plannedSubjects: ['역학과 에너지'],
      requirements: stage1.universities,
      schoolOfferedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학'],
    });
    const stage2 = buildDeterministicPrescription(localMatch);
    const report: FitDiagnosisReport = {
      id: 'r-share-1',
      createdAt: '2026-05-01T00:00:00.000Z',
      student: {
        anonId: 'S007',
        localDisplayName: '비밀실명<script>',
        curriculum: '2022',
        targetMajor: '반도체·전자공학',
        completedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학'],
        plannedSubjects: ['역학과 에너지'],
      },
      schoolOfferedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학'],
      stage1,
      localMatch,
      stage2,
    };

    const bridges = buildSetekBridgeSuggestions({
      localMatch,
      studentSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '역학과 에너지'],
    });
    const roadmap = buildInitialSemesterRoadmap(stage2.prescriptions);

    const html = buildStandaloneHtmlReport({
      report,
      includeLocalName: false,
      headerOptions: {
        schoolName: '한빛고등학교',
        gradeClass: '2학년 1반',
        counselorName: '박상담 교사',
        includeSignatureLine: true,
      },
      roadmap,
      setekBridges: bridges,
    });
    expect(html).toContain('[한빛고등학교]');
    expect(html).toContain('4학기 보완 수강 로드맵');
    expect(html).toContain('세특 탐구 브릿지');
    expect(html).not.toContain('비밀실명');

    const svg = buildSummaryCardSvg({
      report,
      includeLocalName: true,
      headerOptions: {
        schoolName: '한빛고등학교',
        gradeClass: '2학년 1반',
        counselorName: '박상담 교사',
        includeSignatureLine: false,
      },
      setekBridges: bridges,
    });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('비밀실명&lt;script&gt; (S007)');
    expect(svg).toContain('세특 탐구 브릿지 추천');
  });

  it('체험 샘플 데이터는 15개 계열 이상을 커버하며 전체 로컬 백업 JSON이 API 키 없이 무손실 왕복된다', () => {
    expect(ALL_DEMO_MAJORS.length).toBeGreaterThanOrEqual(15);
    expect(findDemoStage1ForMajor('약학과').universities.length).toBeGreaterThan(0);
    expect(findDemoStage1ForMajor('심리학과').universities.length).toBeGreaterThan(0);

    const backupJson = serializeFullLocalBackup({
      storeName: 'fileSearchStores/school-1',
      schoolOffered2015: ['미적분'],
      schoolOffered2022: ['대수', '미적분Ⅱ'],
      reportHeaderOptions: {
        schoolName: '테스트고',
        gradeClass: '2-1',
        counselorName: '교사A',
        includeSignatureLine: true,
      },
      guidebooks: [],
      overrides: [],
      reports: [],
    });

    expect(backupJson).not.toContain('apiKey');
    const restored = parseFullLocalBackup(backupJson);
    expect(restored.storeName).toBe('fileSearchStores/school-1');
    expect(restored.reportHeaderOptions.schoolName).toBe('테스트고');
  });
});
