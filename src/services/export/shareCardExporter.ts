import type {
  FitDiagnosisReport,
  ReportHeaderOptions,
  SemesterRoadmapItem,
  SetekBridgeSuggestion,
} from '../../types/majorFit';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ShareCardExportParams {
  report: FitDiagnosisReport;
  includeLocalName: boolean;
  headerOptions?: ReportHeaderOptions;
  roadmap?: SemesterRoadmapItem[];
  setekBridges?: SetekBridgeSuggestion[];
}

function getStudentLabel(
  report: FitDiagnosisReport,
  includeLocalName: boolean,
): string {
  if (includeLocalName && report.student.localDisplayName?.trim()) {
    return `${report.student.localDisplayName.trim()} (${report.student.anonId})`;
  }
  return report.student.anonId;
}

/**
 * 외부 네트워크 없이 모바일·PC 어디서나 즉시 열 수 있는 단일 자기완결형 HTML 상담 리포트를 생성합니다.
 */
export function buildStandaloneHtmlReport(params: ShareCardExportParams): string {
  const {
    report,
    includeLocalName,
    headerOptions,
    roadmap = [],
    setekBridges = [],
  } = params;

  const studentLabel = getStudentLabel(report, includeLocalName);
  const schoolName = headerOptions?.schoolName?.trim() || '';
  const gradeClass = headerOptions?.gradeClass?.trim() || '';
  const counselorName = headerOptions?.counselorName?.trim() || '';
  const formattedDate = new Date(report.createdAt).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const univRowsHtml = report.localMatch.universityResults
    .map((u) => {
      const statusColor =
        u.status === 'STRONG'
          ? '#047857'
          : u.status === 'CAUTION'
            ? '#b45309'
            : u.status === 'RISK'
              ? '#be123c'
              : '#475569';
      const missingText = !u.foundInGuide
        ? '가이드북 미수록'
        : u.missingCoreSubjects.length > 0 || u.partialCoreSubjects.length > 0
          ? [
              ...u.missingCoreSubjects.map((s) => `[누락] ${s}`),
              ...u.partialCoreSubjects.map((s) => `[부분] ${s}`),
            ].join(', ')
          : u.missingRecommendedSubjects.length > 0
            ? `[권장] ${u.missingRecommendedSubjects.slice(0, 2).join(', ')}`
            : '누락 없음 (안정)';

      return `<tr>
        <td><strong>${escapeHtml(u.universityName)}</strong><br><span class="muted">${escapeHtml(u.departmentName)}</span></td>
        <td style="text-align:center;font-weight:700;color:${statusColor}">${u.foundInGuide ? `${u.coreFulfillmentRate}%` : '-'}</td>
        <td style="text-align:center">${u.foundInGuide ? `${u.coreEarnedCredits}/${u.coreTotalCount}` : '-'}</td>
        <td>${escapeHtml(missingText)}</td>
      </tr>`;
    })
    .join('\n');

  const roadmapHtml =
    roadmap.length > 0
      ? `<section class="card">
          <h2>4학기 보완 수강 로드맵 (3-1학기 수시 마감 기준)</h2>
          <div class="grid-4">
            ${(['2-1', '2-2', '3-1', '3-2'] as const)
              .map((sem) => {
                const items = roadmap.filter((r) => r.semester === sem);
                const label =
                  sem === '3-1'
                    ? '3학년 1학기 (수시 마감)'
                    : sem === '3-2'
                      ? '3학년 2학기 (정시·면접)'
                      : `${sem.replace('-', '학년 ')}학기`;
                return `<div class="sem-box">
                  <div class="sem-title">${escapeHtml(label)}</div>
                  ${
                    items.length === 0
                      ? '<div class="muted">배치 과목 없음</div>'
                      : items
                          .map(
                            (it) =>
                              `<div class="chip ${it.priority === 'CRITICAL' ? 'chip-red' : 'chip-blue'}">${escapeHtml(it.subject)}</div>`,
                          )
                          .join('')
                  }
                </div>`;
              })
              .join('')}
          </div>
        </section>`
      : '';

  const setekHtml =
    setekBridges.length > 0
      ? `<section class="card">
          <h2>미이수 과목 → 교내 유사 과목 세특 탐구 브릿지</h2>
          ${setekBridges
            .map(
              (b) => `<div class="bridge-item">
                <div><strong>${escapeHtml(b.missingSubject)}</strong> → 교내 <strong>${escapeHtml(b.anchorSubject)}</strong> 세특 연계</div>
                <ul>${b.topics.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
              </div>`,
            )
            .join('')}
        </section>`
      : '';

  const signatureHtml = headerOptions?.includeSignatureLine
    ? `<div class="sig-row">
        <div>상담교사: ${escapeHtml(counselorName || '________________')} (서명)</div>
        <div>학생 · 보호자 확인: ________________ (서명)</div>
      </div>`
    : '';

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MajorFit 진학 상담 리포트 - ${escapeHtml(studentLabel)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 20px; background: #f8fafc; color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; line-height: 1.5; }
    .wrap { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 24px; }
    header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 8px; }
    h1 { margin: 0; font-size: 20px; color: #0f172a; }
    h2 { margin: 0 0 10px; font-size: 14px; color: #1e3a8a; }
    .sub { font-size: 12px; color: #475569; margin-top: 4px; }
    .meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; margin: 16px 0; }
    .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; font-size: 12px; }
    .meta-val { font-size: 15px; font-weight: 700; margin-top: 2px; color: #0f172a; }
    .card { margin-top: 16px; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    .muted { color: #64748b; font-size: 11px; }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; }
    .sem-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; font-size: 12px; }
    .sem-title { font-weight: 700; color: #1e293b; margin-bottom: 6px; font-size: 11px; }
    .chip { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; margin: 2px 3px 2px 0; }
    .chip-red { background: #fff1f2; color: #be123c; border: 1px solid #fecdd3; }
    .chip-blue { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .bridge-item { padding: 8px 0; border-top: 1px solid #f1f5f9; font-size: 12px; }
    .bridge-item:first-of-type { border-top: none; }
    .bridge-item ul { margin: 4px 0 0 18px; padding: 0; }
    .sig-row { margin-top: 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 12px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; }
    footer { margin-top: 16px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; }
    @media print { body { background: #fff; padding: 0; } .wrap { border: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>${escapeHtml(schoolName ? `[${schoolName}] 진로·진학 교과 이수 적합성 리포트` : '고교 진로·진학 교과 이수 적합성 리포트')}</h1>
        <div class="sub">${escapeHtml([gradeClass, `MajorFit (${report.student.curriculum} 개정 · 분할과목 엄격 판정)`].filter(Boolean).join(' · '))}</div>
      </div>
      <div class="sub">진단일 ${escapeHtml(formattedDate)}</div>
    </header>

    <div class="meta">
      <div class="meta-box">학생 식별<div class="meta-val">${escapeHtml(studentLabel)}</div></div>
      <div class="meta-box">희망 전공<div class="meta-val" style="color:#1e3a8a">${escapeHtml(report.student.targetMajor)}</div></div>
      <div class="meta-box">핵심권장 충족률 (예정 포함)<div class="meta-val">${report.localMatch.averageCoreRate}% <span class="muted">(완료 ${report.localMatch.completedOnlyAverageCoreRate}%)</span></div></div>
      <div class="meta-box">전체 권장 충족률<div class="meta-val">${report.localMatch.averageOverallRate}%</div></div>
    </div>

    <section class="card">
      <h2>1. 대학별 핵심권장·권장 과목 충족 현황</h2>
      <table>
        <thead>
          <tr><th>대학 · 모집단위</th><th style="text-align:center">핵심충족률</th><th style="text-align:center">핵심점수</th><th>누락 · 부분충족 과목</th></tr>
        </thead>
        <tbody>${univRowsHtml}</tbody>
      </table>
    </section>

    ${roadmapHtml}

    <section class="card">
      <h2>종합 진단 소견 &amp; 다음 학기 체크리스트</h2>
      <p style="font-size:13px;margin:0 0 8px">${escapeHtml(report.stage2.counselingSummary)}</p>
      <ol style="font-size:12px;margin:0 0 8px 18px;padding:0">
        ${report.stage2.nextSemesterPlan.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
      </ol>
      <div class="muted">※ ${escapeHtml(report.stage2.alternativePathNote)}</div>
    </section>

    ${setekHtml}
    ${signatureHtml}

    <footer>
      <strong>원문 근거(file_citation):</strong> ${escapeHtml(
        report.stage1.citations.length > 0
          ? report.stage1.citations
              .slice(0, 2)
              .map((c) => `${c.fileName}${c.pageNumber ? ` (p.${c.pageNumber})` : ''}`)
              .join(' / ')
          : '체험용 샘플 기준 (공식 가이드북 PDF 색인 권장)',
      )}
    </footer>
  </div>
</body>
</html>`;
}

/**
 * 모바일 메신저(카카오톡·하이클래스) 공유용 1장 고해상도 요약 카드 SVG 문자열을 생성합니다.
 */
export function buildSummaryCardSvg(params: ShareCardExportParams): string {
  const { report, includeLocalName, headerOptions, setekBridges = [] } = params;
  const studentLabel = getStudentLabel(report, includeLocalName);
  const schoolPrefix = headerOptions?.schoolName?.trim()
    ? `[${headerOptions.schoolName.trim()}] `
    : '';
  const dateStr = new Date(report.createdAt).toLocaleDateString('ko-KR');

  const univs = report.localMatch.universityResults.slice(0, 5);
  const prescriptions = report.stage2.prescriptions.slice(0, 4);
  const topBridge = setekBridges[0];

  const width = 960;
  const height = 1220;

  const univRowsSvg = univs
    .map((u, idx) => {
      const y = 335 + idx * 78;
      const barWidth = Math.round((Math.max(0, Math.min(100, u.coreFulfillmentRate)) / 100) * 260);
      const barColor =
        u.coreFulfillmentRate >= 85
          ? '#059669'
          : u.coreFulfillmentRate >= 60
            ? '#d97706'
            : '#e11d48';
      const missingSummary =
        u.missingCoreSubjects.length > 0
          ? `누락: ${u.missingCoreSubjects.slice(0, 2).join(', ')}`
          : u.partialCoreSubjects.length > 0
            ? `부분: ${u.partialCoreSubjects[0].slice(0, 28)}`
            : '핵심권장 안정 충족';

      return `
      <rect x="48" y="${y}" width="864" height="66" rx="12" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <text x="68" y="${y + 28}" font-size="18" font-weight="700" fill="#0f172a">${escapeHtml(u.universityName)} ${escapeHtml(u.departmentName.slice(0, 16))}</text>
      <text x="68" y="${y + 50}" font-size="13" fill="#475569">${escapeHtml(missingSummary.slice(0, 44))}</text>
      <rect x="570" y="${y + 24}" width="260" height="14" rx="7" fill="#e2e8f0"/>
      <rect x="570" y="${y + 24}" width="${barWidth}" height="14" rx="7" fill="${barColor}"/>
      <text x="892" y="${y + 37}" text-anchor="end" font-size="19" font-weight="700" fill="${barColor}">${u.foundInGuide ? `${u.coreFulfillmentRate}%` : '-'}</text>`;
    })
    .join('\n');

  const rxRowsSvg =
    prescriptions.length > 0
      ? prescriptions
          .map((p, idx) => {
            const y = 785 + idx * 54;
            const routeText =
              p.route === 'IN_SCHOOL'
                ? '교내 선택 보완'
                : p.route === 'JOINT_CURRICULUM'
                  ? '공동교육과정'
                  : '온라인학교';
            const badgeBg = p.priority === 'CRITICAL' ? '#ffe4e6' : '#fef3c7';
            const badgeText = p.priority === 'CRITICAL' ? '#be123c' : '#b45309';
            return `
            <rect x="48" y="${y}" width="864" height="44" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2"/>
            <rect x="62" y="${y + 10}" width="78" height="24" rx="12" fill="${badgeBg}"/>
            <text x="101" y="${y + 26}" text-anchor="middle" font-size="12" font-weight="700" fill="${badgeText}">${p.priority === 'CRITICAL' ? '핵심 우선' : '권장 보완'}</text>
            <text x="154" y="${y + 27}" font-size="16" font-weight="700" fill="#0f172a">${escapeHtml(p.subject)}</text>
            <text x="892" y="${y + 27}" text-anchor="end" font-size="13" font-weight="600" fill="#1d4ed8">${escapeHtml(routeText)} · ${escapeHtml(p.targetUniversities.slice(0, 2).join(', '))}</text>`;
          })
          .join('\n')
      : `<text x="64" y="815" font-size="16" font-weight="600" fill="#047857">핵심권장 누락 과목이 없습니다. 현재 수강 트랙을 유지하며 세특 심화 탐구에 집중하세요.</text>`;

  const bridgeBlock = topBridge
    ? `<rect x="48" y="1028" width="864" height="104" rx="12" fill="#eff6ff" stroke="#bfdbfe" stroke-width="1.5"/>
       <text x="68" y="1056" font-size="15" font-weight="700" fill="#1e3a8a">세특 탐구 브릿지 추천: ${escapeHtml(topBridge.missingSubject)} → 교내 ${escapeHtml(topBridge.anchorSubject)} 연계</text>
       <text x="68" y="1084" font-size="13" fill="#1e293b">• ${escapeHtml(topBridge.topics[0].slice(0, 62))}</text>
       <text x="68" y="1108" font-size="13" fill="#334155">• ${escapeHtml((topBridge.topics[1] ?? topBridge.tip).slice(0, 62))}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  <rect x="0" y="0" width="${width}" height="156" fill="#1e3a8a"/>
  <text x="48" y="56" font-size="15" font-weight="600" fill="#bfdbfe">${escapeHtml(schoolPrefix)}MajorFit 고교 진로·진학 교과 이수 적합성 요약 카드</text>
  <text x="48" y="102" font-size="30" font-weight="800" fill="#ffffff">${escapeHtml(studentLabel)} · ${escapeHtml(report.student.targetMajor)}</text>
  <text x="48" y="134" font-size="14" fill="#dbeafe">${escapeHtml(report.student.curriculum)} 개정 교육과정 (2022 분할과목 엄격 판정) · 진단일 ${escapeHtml(dateStr)}</text>

  <!-- 핵심 지표 3카드 -->
  <rect x="48" y="182" width="276" height="102" rx="14" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="68" y="214" font-size="14" font-weight="600" fill="#475569">핵심권장 충족률 (예정 포함)</text>
  <text x="68" y="260" font-size="36" font-weight="800" fill="#1d4ed8">${report.localMatch.averageCoreRate}%</text>

  <rect x="342" y="182" width="276" height="102" rx="14" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="362" y="214" font-size="14" font-weight="600" fill="#475569">이수 완료 기준 충족률</text>
  <text x="362" y="260" font-size="36" font-weight="800" fill="#0f172a">${report.localMatch.completedOnlyAverageCoreRate}%</text>

  <rect x="636" y="182" width="276" height="102" rx="14" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="656" y="214" font-size="14" font-weight="600" fill="#475569">전체 권장 충족률</text>
  <text x="656" y="260" font-size="36" font-weight="800" fill="#047857">${report.localMatch.averageOverallRate}%</text>

  <text x="48" y="320" font-size="18" font-weight="800" fill="#0f172a">1. 대학별 핵심권장 충족 현황</text>
  ${univRowsSvg}

  <text x="48" y="766" font-size="18" font-weight="800" fill="#0f172a">2. 우선 보완 수강 처방</text>
  ${rxRowsSvg}

  ${bridgeBlock}

  <text x="48" y="1182" font-size="12" fill="#64748b">MajorFit Zero-PII 진학 진단기 · 원문 가이드북 기준에 따라 최종 수강신청 전 학교 개설표 및 최신 모집요강을 확인하세요.</text>
</svg>`;
}

/**
 * 요약 카드 SVG를 2x 고해상도 PNG Blob으로 변환합니다 (브라우저 전용).
 */
export async function buildSummaryPngBlob(
  params: ShareCardExportParams,
): Promise<Blob> {
  const svgString = buildSummaryCardSvg(params);
  const svgBlob = new Blob([svgString], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('요약 카드 PNG 렌더링 중 이미지 로드 실패'));
      image.src = url;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = 960 * scale;
    canvas.height = 1220 * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D 컨텍스트를 생성할 수 없습니다.');

    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 960, 1220);
    ctx.drawImage(img, 0, 0, 960, 1220);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0),
    );
    if (!pngBlob) throw new Error('PNG Blob 변환에 실패했습니다.');
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
