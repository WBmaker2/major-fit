import { describe, expect, it } from 'vitest';
import {
  buildClassCounselSummaryCsv,
  buildSampleClassCsvTemplate,
  buildUnmetDemandCsv,
  parseClassBatchCsv,
} from '../services/export/classCounselCsvExporter';
import {
  exportSchoolCurriculumJson,
  parseSchoolCurriculumJson,
} from '../services/storage/majorFitDb';

describe('classCounselCsvExporter & schoolCurriculum JSON 공유', () => {
  it('샘플 CSV 양식의 이수과목과 수강예정 컬럼을 정확히 파싱한다', () => {
    const template = buildSampleClassCsvTemplate();
    expect(template.startsWith('\uFEFF')).toBe(true);

    const rows = parseClassBatchCsv(template);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      anonId: 'S001',
      localDisplayName: '김민준',
      curriculum: '2022',
      targetMajor: '반도체·전자공학',
    });
    expect(rows[0].subjects).toContain('미적분Ⅱ');
    expect(rows[0].plannedSubjects).toEqual(['역학과 에너지', '기하']);
  });

  it('미개설 과목 수요 집계 CSV와 상담 요약 CSV가 UTF-8 BOM으로 직렬화된다', () => {
    const demandCsv = buildUnmetDemandCsv([
      {
        subject: '전자기와 양자',
        studentCount: 7,
        offeredInSchool: false,
        majors: ['반도체·전자공학', '기계공학'],
        studentAnonIds: ['S001', 'S005'],
      },
    ]);
    expect(demandCsv.startsWith('\uFEFF')).toBe(true);
    expect(demandCsv).toContain('전자기와 양자');
    expect(demandCsv).toContain('7명');
    expect(demandCsv).toContain('본교 미개설');

    const emptySummary = buildClassCounselSummaryCsv([], false);
    expect(emptySummary.startsWith('\uFEFF')).toBe(true);
  });

  it('학교 개설 과목표 JSON 내보내기/불러오기가 무손실 왕복 동작한다', () => {
    const json = exportSchoolCurriculumJson({
      schoolName: '미래고등학교',
      offered2015: ['미적분', '물리학Ⅰ'],
      offered2022: ['미적분Ⅱ', '물리학', '역학과 에너지'],
    });
    const parsed = parseSchoolCurriculumJson(json);
    expect(parsed.schoolName).toBe('미래고등학교');
    expect(parsed.offered2015).toEqual(['미적분', '물리학Ⅰ']);
    expect(parsed.offered2022).toEqual(['미적분Ⅱ', '물리학', '역학과 에너지']);
  });
});
