import JSZip from 'jszip';
import type {
  FitDiagnosisReport,
  ReportHeaderOptions,
} from '../../types/majorFit';
import {
  buildContainerXml,
  buildVersionXml,
  MIMETYPE_CONTENT,
} from './templates/containerXml';
import { buildContentHpf } from './templates/contentHpf';
import { buildHeaderXml } from './templates/headerXml';
import { buildReport1pSectionXml } from './templates/report1pSectionXml';

export interface BuildHwpxOptions {
  includeLocalName?: boolean;
  headerOptions?: ReportHeaderOptions;
}

/**
 * OWPML(.hwpx) 규격을 준수하는 1페이지 진학 상담 리포트 ZIP 객체를 생성합니다.
 * - 핵심 규격: `mimetype`을 반드시 첫 번째 엔트리 + 무압축(STORE)으로 기록
 */
export function createMajorFitHwpxZip(
  report: FitDiagnosisReport,
  options: BuildHwpxOptions = {},
): JSZip {
  const includeLocalName = options.includeLocalName ?? false;
  const zip = new JSZip();

  // 1. mimetype 최우선 무압축(STORE) 기록 (OWPML/EPUB 컨테이너 필수 규격)
  zip.file('mimetype', MIMETYPE_CONTENT, { compression: 'STORE' });

  // 2. 메타 및 버전 파일
  zip.file('version.xml', buildVersionXml(), { compression: 'DEFLATE' });
  zip.file('META-INF/container.xml', buildContainerXml(), {
    compression: 'DEFLATE',
  });

  // 3. 패키지 매니페스트, 헤더 스타일, 1페이지 본문 섹션
  const docTitle = `${report.student.anonId}_${report.student.targetMajor}_교과이수적합성리포트`;
  zip.file(
    'Contents/content.hpf',
    buildContentHpf({
      title: docTitle,
      creator:
        options.headerOptions?.schoolName?.trim() ||
        'MajorFit 진학 상담 진단기',
      createdIso: report.createdAt,
    }),
    { compression: 'DEFLATE' },
  );
  zip.file('Contents/header.xml', buildHeaderXml(), {
    compression: 'DEFLATE',
  });
  zip.file(
    'Contents/section0.xml',
    buildReport1pSectionXml(report, includeLocalName, options.headerOptions),
    { compression: 'DEFLATE' },
  );

  return zip;
}

export async function buildMajorFitHwpxUint8Array(
  report: FitDiagnosisReport,
  options: BuildHwpxOptions = {},
): Promise<Uint8Array> {
  const zip = createMajorFitHwpxZip(report, options);
  return zip.generateAsync({
    type: 'uint8array',
    mimeType: MIMETYPE_CONTENT,
  });
}

export async function buildMajorFitHwpxBlob(
  report: FitDiagnosisReport,
  options: BuildHwpxOptions = {},
): Promise<Blob> {
  const bytes = await buildMajorFitHwpxUint8Array(report, options);
  return new Blob([bytes.slice().buffer], { type: MIMETYPE_CONTENT });
}

export function getMajorFitHwpxFilename(
  report: FitDiagnosisReport,
  includeLocalName = false,
): string {
  const nameToken =
    includeLocalName && report.student.localDisplayName?.trim()
      ? `${report.student.anonId}_${report.student.localDisplayName.trim()}`
      : report.student.anonId;
  const safeMajor = report.student.targetMajor.replace(/[\\/:*?"<>|\s]+/g, '_');
  const dateStr = new Date(report.createdAt).toISOString().slice(0, 10);
  return `MajorFit_${nameToken}_${safeMajor}_${dateStr}.hwpx`;
}
