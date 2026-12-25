import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { findDemoStage1ForMajor } from '../constants/demoGuidebookData';
import { buildMajorFitHwpxUint8Array } from '../services/export/majorFitHwpxBuilder';
import { buildDeterministicPrescription } from '../services/gemini/majorFitPipeline';
import { evaluateStudentMajorFit } from '../services/matcher/subjectMatcher';
import type { FitDiagnosisReport } from '../types/majorFit';

function createSampleReport(): FitDiagnosisReport {
  const stage1 = findDemoStage1ForMajor('반도체·전자공학');
  const localMatch = evaluateStudentMajorFit({
    studentAnonId: 'S001',
    targetMajor: '반도체·전자공학',
    curriculum: '2022',
    studentSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '화학'],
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
      counselorMemo: '물리학Ⅱ <역학과 에너지> & 공동교육과정 "신청" 확인',
    },
    schoolOfferedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '기하', '물리학', '화학'],
    stage1,
    localMatch,
    stage2,
  };
}

describe('majorFitHwpxBuilder (1페이지 진학 상담 리포트 .hwpx 규격 검증)', () => {
  it('ZIP 첫 번째 엔트리가 무압축(STORE) mimetype이며 필수 OWPML 파일과 표 XML을 포함한다', async () => {
    const report = createSampleReport();
    const bytes = await buildMajorFitHwpxUint8Array(report, {
      includeLocalName: false,
    });

    // 1. ZIP 로컬 파일 헤더(PK\x03\x04)에서 첫 번째 엔트리 이름 및 압축 방식(STORE=0) 바이트 검증
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const compressionMethod = bytes[8] | (bytes[9] << 8);
    expect(compressionMethod).toBe(0); // 0 = STORE (무압축)

    const fileNameLength = bytes[26] | (bytes[27] << 8);
    const firstFileName = new TextDecoder().decode(
      bytes.slice(30, 30 + fileNameLength),
    );
    expect(firstFileName).toBe('mimetype');

    // 2. JSZip으로 내부 엔트리 구조 및 XML 검증
    const zip = await JSZip.loadAsync(bytes);
    expect(await zip.file('mimetype')?.async('string')).toBe('application/hwp+zip');
    expect(zip.file('version.xml')).toBeTruthy();
    expect(zip.file('META-INF/container.xml')).toBeTruthy();
    expect(zip.file('Contents/content.hpf')).toBeTruthy();
    expect(zip.file('Contents/header.xml')).toBeTruthy();
    expect(zip.file('Contents/section0.xml')).toBeTruthy();

    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    // 표(<hp:tbl>) 및 A4 페이지 설정 포함 확인
    expect(sectionXml).toContain('<hp:tbl');
    expect(sectionXml).toContain('width="59528" height="84188"');
    // XML 특수문자 이스케이프 검증
    expect(sectionXml).toContain('&lt;역학과 에너지&gt; &amp; 공동교육과정 &quot;신청&quot;');
    // Zero-PII: includeLocalName=false일 때 로컬 실명 미포함 확인
    expect(sectionXml).not.toContain('홍길동');
    expect(sectionXml).toContain('S001');
  });

  it('includeLocalName: true 옵션 선택 시 로컬 실명을 리포트에 재결합한다', async () => {
    const report = createSampleReport();
    const bytes = await buildMajorFitHwpxUint8Array(report, {
      includeLocalName: true,
    });
    const zip = await JSZip.loadAsync(bytes);
    const sectionXml = await zip.file('Contents/section0.xml')!.async('string');
    expect(sectionXml).toContain('홍길동 (S001)');
  });
});
