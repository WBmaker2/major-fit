import Papa from 'papaparse';
import type {
  ClassBatchDiagnosisItem,
  ClassBatchRow,
  CurriculumVersion,
  SupplementRoute,
} from '../../types/majorFit';

function pickField(record: Record<string, string>, keys: string[]): string {
  for (const key of keys) {
    if (record[key] !== undefined && String(record[key]).trim() !== '') {
      return String(record[key]).trim();
    }
  }
  return '';
}

/**
 * 교사가 업로드한 학급 일괄 CSV를 파싱해 익명 학생 행 목록으로 변환합니다.
 * - 지원 컬럼명:
 *   익명번호 / anonId / 학번코드
 *   이름 / 학생명 / 실명 / localDisplayName (로컬 전용, API 미전송)
 *   교육과정 / curriculum (2015 또는 2022)
 *   희망전공 / 전공 / targetMajor
 *   이수과목 / 선택과목 / 과목목록 / subjects (쉼표/세미콜론/파이프 구분)
 */
export function parseClassBatchCsv(csvText: string): ClassBatchRow[] {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const parsed = Papa.parse<Record<string, string>>(cleaned, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const rows: ClassBatchRow[] = [];
  parsed.data.forEach((raw, idx) => {
    const anonId =
      pickField(raw, ['익명번호', '익명코드', 'anonId', 'ID', '번호']) ||
      `S${String(idx + 1).padStart(3, '0')}`;
    const localDisplayName = pickField(raw, [
      '이름',
      '학생명',
      '실명',
      '로컬실명',
      'localDisplayName',
    ]);
    const curriculumRaw = pickField(raw, ['교육과정', '개정', 'curriculum']);
    const curriculum: CurriculumVersion = curriculumRaw.includes('2015')
      ? '2015'
      : '2022';
    const targetMajor =
      pickField(raw, ['희망전공', '전공', '희망학과', 'targetMajor']) ||
      '컴퓨터공학·소프트웨어';
    const subjectsRaw = pickField(raw, [
      '이수과목',
      '선택과목',
      '과목목록',
      '과목',
      'subjects',
    ]);

    const subjects = subjectsRaw
      .split(/[;,|]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (subjects.length === 0 && !targetMajor) return;

    rows.push({
      anonId,
      localDisplayName: localDisplayName || undefined,
      curriculum,
      targetMajor,
      subjects,
    });
  });

  return rows;
}

function formatRouteText(route: SupplementRoute | 'NONE'): string {
  switch (route) {
    case 'IN_SCHOOL':
      return '교내 선택 보완';
    case 'JOINT_CURRICULUM':
      return '공동교육과정 추천';
    case 'ONLINE_SCHOOL':
      return '온라인학교 추천';
    case 'NONE':
      return '추가 보완 없음';
  }
}

function formatRiskLabel(level: ClassBatchDiagnosisItem['riskLevel']): string {
  switch (level) {
    case 'SAFE':
      return '안정 충족';
    case 'CAUTION':
      return '부분 보완';
    case 'HIGH_RISK':
      return '핵심 누락 위험';
    case 'NO_GUIDE':
      return '가이드북 미수록';
  }
}

/**
 * 학급 전체 진학 상담 요약표를 UTF-8 BOM CSV로 직렬화합니다.
 */
export function buildClassCounselSummaryCsv(
  items: ClassBatchDiagnosisItem[],
  includeLocalName: boolean,
): string {
  const data = items.map((item) => {
    const idCol =
      includeLocalName && item.row.localDisplayName
        ? `${item.row.anonId} (${item.row.localDisplayName})`
        : item.row.anonId;

    return {
      익명번호: idCol,
      교육과정: `${item.row.curriculum} 개정`,
      희망전공: item.row.targetMajor,
      진단상태: formatRiskLabel(item.riskLevel),
      평균핵심충족률: `${item.coreAverageRate}%`,
      누락핵심과목수: item.missingCoreCount,
      최우선보완과목: item.topPrioritySubject,
      추천보완경로: formatRouteText(item.topPriorityRoute),
      이수선택과목목록: item.row.subjects.join('; '),
    };
  });

  const csvBody = Papa.unparse(data, { quotes: true });
  return `\uFEFF${csvBody}`;
}

/**
 * 교사가 바로 내려받아 편집할 수 있는 학급 일괄 입력 CSV 양식 문자열
 */
export function buildSampleClassCsvTemplate(): string {
  const sample = [
    {
      익명번호: 'S001',
      이름: '김민준',
      교육과정: '2022',
      희망전공: '반도체·전자공학',
      이수과목: '대수; 미적분Ⅰ; 미적분Ⅱ; 확률과 통계; 물리학; 화학; 정보',
    },
    {
      익명번호: 'S002',
      이름: '이서연',
      교육과정: '2022',
      희망전공: '컴퓨터공학·소프트웨어',
      이수과목: '대수; 미적분Ⅰ; 미적분Ⅱ; 확률과 통계; 기하; 물리학; 정보',
    },
    {
      익명번호: 'S003',
      이름: '박지후',
      교육과정: '2015',
      희망전공: '의예과·치의예과',
      이수과목: '수학Ⅰ; 수학Ⅱ; 미적분; 확률과 통계; 화학Ⅰ; 생명과학Ⅰ',
    },
  ];
  return `\uFEFF${Papa.unparse(sample, { quotes: true })}`;
}
