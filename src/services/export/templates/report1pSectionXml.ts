import type { FitDiagnosisReport, SupplementRoute } from '../../../types/majorFit';
import { escapeXml } from './contentHpf';

const CONTENT_WIDTH = 48188; // A4(59528) - 좌우 여백 각 5670(20mm) = 48188 HWPUNIT

function formatRouteLabel(route: SupplementRoute): string {
  switch (route) {
    case 'IN_SCHOOL':
      return '교내 선택 보완';
    case 'JOINT_CURRICULUM':
      return '공동교육과정(거점학교)';
    case 'ONLINE_SCHOOL':
      return '시도 온라인학교';
  }
}

function paragraph(
  text: string,
  paraPrId = 0,
  charPrId = 0,
  extraRunPrefix = '',
): string {
  return `<hp:p paraPrIDRef="${paraPrId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
  ${extraRunPrefix}<hp:run charPrIDRef="${charPrId}"><hp:t>${escapeXml(text)}</hp:t></hp:run>
</hp:p>`;
}

function tableCell(params: {
  colAddr: number;
  rowAddr: number;
  width: number;
  text: string;
  borderFillId?: number;
  charPrId?: number;
  paraPrId?: number;
}): string {
  const borderFillId = params.borderFillId ?? 2;
  const charPrId = params.charPrId ?? 0;
  const paraPrId = params.paraPrId ?? 3;

  return `<hp:tc name="" header="0" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${borderFillId}">
  <hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">
    ${paragraph(params.text, paraPrId, charPrId)}
  </hp:subList>
  <hp:cellAddr colAddr="${params.colAddr}" rowAddr="${params.rowAddr}"/>
  <hp:cellSpan colSpan="1" rowSpan="1"/>
  <hp:cellSz width="${params.width}" height="1500"/>
  <hp:cellMargin left="180" right="180" top="110" bottom="110"/>
</hp:tc>`;
}

function buildTableXml(params: {
  id: number;
  colWidths: number[];
  headers: string[];
  rows: Array<Array<{ text: string; charPrId?: number; paraPrId?: number }>>;
}): string {
  const { id, colWidths, headers, rows } = params;
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  const rowCnt = 1 + rows.length;
  const colCnt = colWidths.length;

  const headerRowXml = `<hp:tr>
${headers
  .map((h, colIdx) =>
    tableCell({
      colAddr: colIdx,
      rowAddr: 0,
      width: colWidths[colIdx],
      text: h,
      borderFillId: 3,
      charPrId: 3,
      paraPrId: 1,
    }),
  )
  .join('\n')}
</hp:tr>`;

  const bodyRowsXml = rows
    .map(
      (cells, rowOffset) => `<hp:tr>
${cells
  .map((cell, colIdx) =>
    tableCell({
      colAddr: colIdx,
      rowAddr: rowOffset + 1,
      width: colWidths[colIdx],
      text: cell.text,
      borderFillId: 2,
      charPrId: cell.charPrId ?? 0,
      paraPrId: cell.paraPrId ?? 3,
    }),
  )
  .join('\n')}
</hp:tr>`,
    )
    .join('\n');

  return `<hp:p paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">
  <hp:run charPrIDRef="0">
    <hp:tbl id="${id}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${rowCnt}" colCnt="${colCnt}" cellSpacing="0" borderFillIDRef="2" noAdjust="0">
      <hp:sz width="${totalWidth}" widthRelTo="ABSOLUTE" height="${rowCnt * 1550}" heightRelTo="ABSOLUTE" protect="0"/>
      <hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>
      <hp:outMargin left="0" right="0" top="80" bottom="140"/>
      <hp:inMargin left="140" right="140" top="90" bottom="90"/>
      ${headerRowXml}
      ${bodyRowsXml}
    </hp:tbl>
  </hp:run>
</hp:p>`;
}

/**
 * A4 세로 1페이지 진학 상담 리포트 Contents/section0.xml 생성
 */
export function buildReport1pSectionXml(
  report: FitDiagnosisReport,
  includeLocalName: boolean,
): string {
  const studentLabel =
    includeLocalName && report.student.localDisplayName?.trim()
      ? `${report.student.localDisplayName.trim()} (${report.student.anonId})`
      : report.student.anonId;

  const formattedDate = new Date(report.createdAt).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  // 1. 대학별 충족 현황 표 행 구성 (1페이지 압축 수납을 위해 최대 6개 대학 표시)
  const univRows = report.localMatch.universityResults.slice(0, 6).map((u) => {
    if (!u.foundInGuide) {
      return [
        { text: u.universityName, charPrId: 3, paraPrId: 1 },
        { text: u.departmentName },
        { text: '가이드북 미수록', charPrId: 6, paraPrId: 1 },
        { text: '별도 모집요강 확인' },
        { text: '-', charPrId: 6, paraPrId: 1 },
      ];
    }

    const coreSummary =
      u.coreTotalCount === 0
        ? '핵심 지정 없음'
        : `${u.coreMatchedCount}/${u.coreTotalCount} 충족`;

    const missingText =
      u.missingCoreSubjects.length > 0
        ? `[핵심] ${u.missingCoreSubjects.join(', ')}`
        : u.missingRecommendedSubjects.length > 0
          ? `[권장] ${u.missingRecommendedSubjects.slice(0, 2).join(', ')}`
          : '누락 없음 (안정)';

    const rateCharPr =
      u.coreFulfillmentRate === 100
        ? 5
        : u.coreFulfillmentRate >= 50
          ? 3
          : 4;

    return [
      { text: u.universityName, charPrId: 3, paraPrId: 1 },
      { text: u.departmentName },
      { text: coreSummary, paraPrId: 1 },
      { text: missingText, charPrId: u.missingCoreSubjects.length > 0 ? 4 : 0 },
      { text: `${u.coreFulfillmentRate}%`, charPrId: rateCharPr, paraPrId: 1 },
    ];
  });

  const univTableXml = buildTableXml({
    id: 1001,
    colWidths: [8200, 10200, 7600, 16488, 5700], // 합계 48188
    headers: ['대학명', '모집단위 / 학과', '핵심권장 충족', '누락 · 보완 대상 과목', '충족률'],
    rows:
      univRows.length > 0
        ? univRows
        : [
            [
              { text: '-', paraPrId: 1 },
              { text: report.student.targetMajor },
              { text: '-', paraPrId: 1 },
              { text: '추출된 대학 기준 없음' },
              { text: '-', paraPrId: 1 },
            ],
          ],
  });

  // 2. 다음 학기 보완 수강 처방 표 (최대 4건 압축)
  const prescriptionRows = report.stage2.prescriptions.slice(0, 4).map((p) => [
    {
      text: p.priority === 'CRITICAL' ? '핵심 우선' : '권장 보완',
      charPrId: p.priority === 'CRITICAL' ? 4 : 3,
      paraPrId: 1,
    },
    { text: p.subject, charPrId: 3 },
    { text: formatRouteLabel(p.route), paraPrId: 1 },
    { text: `${p.targetUniversities.join(', ')} — ${p.rationale}` },
  ]);

  const prescriptionTableXml = buildTableXml({
    id: 1002,
    colWidths: [6800, 9200, 10600, 21588], // 합계 48188
    headers: ['우선순위', '보완 권장 과목', '이수 경로', '대상 대학 및 수강 근거'],
    rows:
      prescriptionRows.length > 0
        ? prescriptionRows
        : [
            [
              { text: '충족 완료', charPrId: 5, paraPrId: 1 },
              { text: '추가 필수 없음' },
              { text: '현행 유지', paraPrId: 1 },
              { text: '현재 이수·선택 과목 조합으로 핵심권장 과목을 모두 충족하였습니다.' },
            ],
          ],
  });

  // 3. 학생 메타 요약 박스 (2행 4열 표)
  const studentMetaTableXml = buildTableXml({
    id: 1000,
    colWidths: [7800, 16294, 7800, 16294], // 합계 48188
    headers: ['학생 식별', studentLabel, '희망 전공', report.student.targetMajor],
    rows: [
      [
        { text: '교육과정', charPrId: 3, paraPrId: 1 },
        { text: `${report.student.curriculum} 개정 교육과정` },
        { text: '평균 핵심충족률', charPrId: 3, paraPrId: 1 },
        {
          text: `${report.localMatch.averageCoreRate}% (전체 권장 ${report.localMatch.averageOverallRate}%)`,
          charPrId: report.localMatch.averageCoreRate >= 80 ? 5 : 4,
        },
      ],
      [
        { text: '이수·선택 과목', charPrId: 3, paraPrId: 1 },
        { text: report.student.completedSubjects.join(', ') || '미입력' },
        { text: '진단 일자', charPrId: 3, paraPrId: 1 },
        { text: formattedDate },
      ],
    ],
  });

  // 4. 가이드북 원문 출처 목록
  const citationsSummary =
    report.stage1.citations.length > 0
      ? report.stage1.citations
          .slice(0, 3)
          .map(
            (c, idx) =>
              `[${idx + 1}] ${c.fileName}${c.pageNumber ? ` (p.${c.pageNumber})` : ''} — ${c.source.slice(0, 90)}`,
          )
          .join(' | ')
      : report.stage1.isDemoData
        ? '체험용 샘플 기준 (실제 상담 시 대학·교육청 PDF 가이드북 업로드 기준 적용)'
        : '업로드된 File Search 가이드북 원문 기준';

  const counselorMemoText =
    report.student.counselorMemo?.trim() ||
    '________________________________________________________________________________';

  const secPrPrefix = `<hp:run charPrIDRef="0">
    <hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="8000" outlineShapeIDRef="0" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0">
      <hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/>
      <hp:startNum pageStartsOn="BOTH" page="0" pic="0" tbl="0" equation="0"/>
      <hp:visibility hideFirstHeader="0" hideFirstFooter="0" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/>
      <hp:pagePr landscape="WIDELY" width="59528" height="84188" gutterType="LEFT_ONLY">
        <hp:margin header="1417" footer="1417" gutter="0" left="5670" right="5670" top="3402" bottom="2835"/>
      </hp:pagePr>
      <hp:footNotePr/>
      <hp:endNotePr/>
      <hp:pageBorderFill type="BOTH" borderFillIDRef="1" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"/>
    </hp:secPr>
  </hp:run>`;

  const planBullets = report.stage2.nextSemesterPlan
    .slice(0, 4)
    .map((item, idx) => paragraph(`${idx + 1}. ${item}`, 3, 0))
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<hs:sec xmlns:ha="http://www.hancom.co.kr/schema/2011/app"
  xmlns:hp="http://www.hancom.co.kr/schema/2011/paragraph"
  xmlns:hs="http://www.hancom.co.kr/schema/2011/section"
  xmlns:hc="http://www.hancom.co.kr/schema/2011/core">
  ${paragraph('고교 진로·진학 교과 이수 적합성 진단 리포트 (1p)', 1, 1, secPrPrefix)}
  ${paragraph(`MajorFit 대학별 전공 연계 권장 과목 대조 결과 | 기준 너비 ${CONTENT_WIDTH}`, 1, 6)}
  ${studentMetaTableXml}
  ${paragraph('1. 희망 전공 대학별 핵심권장·권장 과목 충족 현황', 2, 2)}
  ${univTableXml}
  ${paragraph('2. 다음 학기 보완 수강 처방 (교내 개설 vs 공동교육과정·온라인학교)', 2, 2)}
  ${prescriptionTableXml}
  ${paragraph('3. 진학 상담 종합 소견 및 실행 체크리스트', 2, 2)}
  ${paragraph(report.stage2.counselingSummary, 0, 0)}
  ${planBullets}
  ${paragraph(`※ 미개설 과목 대안 안내: ${report.stage2.alternativePathNote}`, 3, 6)}
  ${paragraph(`4. 교사 상담 소견: ${counselorMemoText}`, 2, 0)}
  ${paragraph(`근거 출처(file_citation): ${citationsSummary}`, 3, 6)}
</hs:sec>`;
}
