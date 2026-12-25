import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { findDemoStage1ForMajor } from '../constants/demoGuidebookData';
import { buildClassBatchHwpxZipUint8Array } from '../services/export/batchHwpxZipExporter';
import { buildMajorFitHwpxUint8Array } from '../services/export/majorFitHwpxBuilder';
import { buildDeterministicPrescription } from '../services/gemini/majorFitPipeline';
import { evaluateStudentMajorFit } from '../services/matcher/subjectMatcher';
import type {
  ClassBatchDiagnosisItem,
  FitDiagnosisReport,
  Stage1ExtractionResult,
} from '../types/majorFit';

function createSampleReport(): FitDiagnosisReport {
  const stage1 = findDemoStage1ForMajor('반도체·전자공학');
  const localMatch = evaluateStudentMajorFit({
    studentAnonId: 'S001',
    targetMajor: '반도체·전자공학',
    curriculum: '2022',
    studentSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '화학'],
    plannedSubjects: ['역학과 에너지'],
    requirements: stage1.universities,
    schoolOfferedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '기하', '물리학', '화학'],
  });
  const stage2 = buildDeterministicPrescription(localMatch);

  return {
    id: 'test-report-1',
    createdAt: '2026-04-15T09:00:00.000Z',
    student: {
      anonId: 'S001',
      localDisplayName: '홍길동',
      curriculum: '2022',
      targetMajor: '반도체·전자공학',
      completedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '화학'],
      plannedSubjects: ['역학과 에너지'],
      counselorMemo: '물리학Ⅱ <전자기와 양자> & 공동교육과정 "신청" 확인',
    },
    schoolOfferedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '기하', '물리학', '화학'],
    stage1,
    localMatch,
    stage2,
  };
}

function assertFirstZipEntryIsStoredMimetype(bytes: Uint8Array) {
  expect(bytes[0]).toBe(0x50); // 'P'
  expect(bytes[1]).toBe(0x4b); // 'K'
  expect(bytes[2]).toBe(0x03);
  expect(bytes[3]).toBe(0x04);
  const compressionMethod = bytes[8] | (bytes[9] << 8);
  expect(compressionMethod).toBe(0); // STORE (무압축)
  const fileNameLength = bytes[26] | (bytes[27] << 8);
  const firstFileName = new TextDecoder().decode(
    bytes.slice(30, 30 + fileNameLength),
  );
  expect(firstFileName).toBe('mimetype');
}

describe('majorFitHwpxBuilder & batchHwpxZipExporter (1p HWPX 규격·공문서 헤더·일괄 ZIP)', () => {
  it('ZIP 첫 엔트리가 무압축(STORE) mimetype이고 디버그 문구 없이 유효한 표 XML을 생성한다', async () => {
    const report = createSampleReport();
    const bytes = await buildMajorFitHwpxUint8Array(report, {
      includeLocalName: false,
    });

    assertFirstZipEntryIsStoredMimetype(bytes);

    const zip = await JSZip.loadAsync(bytes);
    expect(await zip.file('mimetype')?.async('string')).toBe('application/hwp+zip');
    expect(zip.file('version.xml')).toBeTruthy();
    expect(zip.file('META-INF/container.xml')).toBeTruthy();
    expect(zip.file('Contents/content.hpf')).toBeTruthy();
    expect(zip.file('Contents/header.xml')).toBeTruthy();
    expect(zip.file('Contents/section0.xml')).toBeTruthy();

    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    expect(sectionXml).toContain('<hp:tbl');
    expect(sectionXml).toContain('width="59528" height="84188"');
    // 디버그 문자열이 완전히 제거되었는지 확인
    expect(sectionXml).not.toContain('기준 너비');
    // XML 특수문자 이스케이프 검증
    expect(sectionXml).toContain('&lt;전자기와 양자&gt; &amp; 공동교육과정 &quot;신청&quot;');
    // Zero-PII: includeLocalName=false일 때 로컬 실명 미포함
    expect(sectionXml).not.toContain('홍길동');
    expect(sectionXml).toContain('S001');
  });

  it('공문서 헤더 옵션(학교명·학년반·교사명·서명란)과 로컬 실명 결합을 정확히 반영한다', async () => {
    const report = createSampleReport();
    const bytes = await buildMajorFitHwpxUint8Array(report, {
      includeLocalName: true,
      headerOptions: {
        schoolName: '한국고등학교',
        gradeClass: '2학년 3반',
        counselorName: '김진학 교사',
        includeSignatureLine: true,
      },
    });
    const zip = await JSZip.loadAsync(bytes);
    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    expect(sectionXml).toContain('[한국고등학교] 진로·진학 교과 이수 적합성 진단 리포트');
    expect(sectionXml).toContain('2학년 3반 · 홍길동 (S001)');
    expect(sectionXml).toContain('김진학 교사');
    expect(sectionXml).toContain('학생/보호자');
  });

  it('학급 전체 일괄 ZIP은 요약 CSV와 모든 학생의 무압축 mimetype .hwpx를 정상 포장한다', async () => {
    const stage1 = findDemoStage1ForMajor('반도체·전자공학');
    const localMatch = evaluateStudentMajorFit({
      studentAnonId: 'S001',
      targetMajor: '반도체·전자공학',
      curriculum: '2022',
      studentSubjects: ['대수', '미적분Ⅱ', '물리학'],
      requirements: stage1.universities,
      schoolOfferedSubjects: ['대수', '미적분Ⅱ', '물리학'],
    });

    const items: ClassBatchDiagnosisItem[] = [
      {
        row: {
          anonId: 'S001',
          localDisplayName: '김민준',
          curriculum: '2022',
          targetMajor: '반도체·전자공학',
          subjects: ['대수', '미적분Ⅱ', '물리학'],
        },
        localMatch,
        riskLevel: 'HIGH_RISK',
        topPrioritySubject: '기하',
        topPriorityRoute: 'JOINT_CURRICULUM',
        coreAverageRate: localMatch.averageCoreRate,
        missingCoreCount: 2,
      },
      {
        row: {
          anonId: 'S002',
          localDisplayName: '이서연',
          curriculum: '2022',
          targetMajor: '반도체·전자공학',
          subjects: ['대수', '미적분Ⅱ', '물리학'],
        },
        localMatch,
        riskLevel: 'HIGH_RISK',
        topPrioritySubject: '기하',
        topPriorityRoute: 'JOINT_CURRICULUM',
        coreAverageRate: localMatch.averageCoreRate,
        missingCoreCount: 2,
      },
    ];

    const stage1Map = new Map<string, Stage1ExtractionResult>([
      ['반도체·전자공학', stage1],
    ]);

    const zipBytes = await buildClassBatchHwpxZipUint8Array({
      items,
      stage1ByMajor: stage1Map,
      schoolOffered2015: ['미적분'],
      schoolOffered2022: ['대수', '미적분Ⅱ', '물리학'],
      includeLocalName: false,
    });

    const outerZip = await JSZip.loadAsync(zipBytes);
    expect(outerZip.file('00_학급진학상담요약.csv')).toBeTruthy();

    const hwpxFiles = Object.keys(outerZip.files).filter((k) => k.endsWith('.hwpx'));
    expect(hwpxFiles).toHaveLength(2);

    for (const path of hwpxFiles) {
      const innerBytes = await outerZip.file(path)!.async('uint8array');
      assertFirstZipEntryIsStoredMimetype(innerBytes);
    }
  });
});
