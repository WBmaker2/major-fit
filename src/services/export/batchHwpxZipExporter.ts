import JSZip from 'jszip';
import { findDemoStage1ForMajor } from '../../constants/demoGuidebookData';
import type {
  ClassBatchDiagnosisItem,
  FitDiagnosisReport,
  ReportHeaderOptions,
  Stage1ExtractionResult,
} from '../../types/majorFit';
import { buildDeterministicPrescription } from '../gemini/majorFitPipeline';
import { buildClassCounselSummaryCsv } from './classCounselCsvExporter';
import {
  buildMajorFitHwpxUint8Array,
  getMajorFitHwpxFilename,
} from './majorFitHwpxBuilder';

export interface BuildBatchZipParams {
  items: ClassBatchDiagnosisItem[];
  stage1ByMajor: Map<string, Stage1ExtractionResult>;
  schoolOffered2015: string[];
  schoolOffered2022: string[];
  includeLocalName: boolean;
  headerOptions?: ReportHeaderOptions;
  onProgress?: (current: number, total: number) => void;
}

/**
 * 학급 전체 학생(예: 30명)의 개별 1페이지 .hwpx 리포트와 요약 CSV를
 * 하나의 .zip 아카이브로 일괄 생성합니다.
 */
export async function buildClassBatchHwpxZipUint8Array(
  params: BuildBatchZipParams,
): Promise<Uint8Array> {
  const {
    items,
    stage1ByMajor,
    schoolOffered2015,
    schoolOffered2022,
    includeLocalName,
    headerOptions,
    onProgress,
  } = params;

  const bundleZip = new JSZip();
  const createdAt = new Date().toISOString();

  // 1. 학급 상담 요약 CSV 동봉
  const summaryCsv = buildClassCounselSummaryCsv(items, includeLocalName);
  bundleZip.file('00_학급진학상담요약.csv', summaryCsv);

  // 2. 학생별 개별 1p .hwpx 리포트 생성 및 추가
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const stage1 =
      stage1ByMajor.get(item.row.targetMajor.trim()) ??
      findDemoStage1ForMajor(item.row.targetMajor);
    const stage2 = buildDeterministicPrescription(item.localMatch);

    const report: FitDiagnosisReport = {
      id: `batch-${item.row.anonId}-${i}`,
      createdAt,
      student: {
        anonId: item.row.anonId,
        localDisplayName: item.row.localDisplayName,
        curriculum: item.row.curriculum,
        targetMajor: item.row.targetMajor,
        completedSubjects: item.row.subjects,
        plannedSubjects: item.row.plannedSubjects ?? [],
      },
      schoolOfferedSubjects:
        item.row.curriculum === '2015' ? schoolOffered2015 : schoolOffered2022,
      stage1,
      localMatch: item.localMatch,
      stage2,
    };

    const hwpxBytes = await buildMajorFitHwpxUint8Array(report, {
      includeLocalName,
      headerOptions,
    });
    const fileName = getMajorFitHwpxFilename(report, includeLocalName);
    bundleZip.file(`학생별_1p리포트/${fileName}`, hwpxBytes, {
      compression: 'STORE',
    });

    onProgress?.(i + 1, items.length);
  }

  return bundleZip.generateAsync({ type: 'uint8array' });
}

export async function buildClassBatchHwpxZipBlob(
  params: BuildBatchZipParams,
): Promise<Blob> {
  const bytes = await buildClassBatchHwpxZipUint8Array(params);
  return new Blob([bytes.slice().buffer], { type: 'application/zip' });
}
