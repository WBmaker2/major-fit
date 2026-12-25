import {
  AlertTriangle,
  BookMarked,
  Building2,
  CheckCircle2,
  Code2,
  FileCode2,
  FileDown,
  FileSignature,
  Globe,
  ImageDown,
  Loader2,
  Printer,
  School,
  Sparkles,
} from 'lucide-react';
import type {
  CoursePrescriptionItem,
  FitDiagnosisReport,
  ReportHeaderOptions,
  SemesterRoadmapItem,
  SemesterSlot,
  SetekBridgeSuggestion,
  SupplementRoute,
} from '../../types/majorFit';
import { SemesterRoadmapPanel } from './SemesterRoadmapPanel';

interface Prescription1pTabProps {
  report: FitDiagnosisReport;
  includeLocalName: boolean;
  headerOptions: ReportHeaderOptions;
  semesterRoadmap: SemesterRoadmapItem[];
  setekBridges: SetekBridgeSuggestion[];
  isExportingPng: boolean;
  onMoveRoadmapSemester: (id: string, nextSemester: SemesterSlot) => void;
  onToggleIncludeLocalName: (next: boolean) => void;
  onChangeHeaderOptions: (next: ReportHeaderOptions) => void;
  onDownloadHwpx: () => Promise<void>;
  onDownloadHtml: () => void;
  onDownloadPng: () => Promise<void>;
}

function getRouteMeta(route: SupplementRoute) {
  switch (route) {
    case 'IN_SCHOOL':
      return {
        label: '교내 개설 선택 보완',
        badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
        Icon: School,
      };
    case 'JOINT_CURRICULUM':
      return {
        label: '공동교육과정 (거점학교)',
        badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
        Icon: Building2,
      };
    case 'ONLINE_SCHOOL':
      return {
        label: '시도교육청 온라인학교',
        badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
        Icon: Globe,
      };
  }
}

function PrescriptionCard({ item }: { item: CoursePrescriptionItem }) {
  const route = getRouteMeta(item.route);
  const RouteIcon = route.Icon;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              item.priority === 'CRITICAL'
                ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
            }`}
          >
            {item.priority === 'CRITICAL' ? '핵심 우선' : '권장 보완'}
          </span>
          <span className="text-sm font-bold text-slate-900">{item.subject}</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${route.badgeClass}`}
        >
          <RouteIcon className="h-3 w-3" aria-hidden="true" />
          {route.label}
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        {item.rationale}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>대상 대학: {item.targetUniversities.join(', ') || '-'}</span>
        <span className="font-medium text-slate-700">권장 시기: {item.suggestedTiming}</span>
      </div>
    </div>
  );
}

export function Prescription1pTab({
  report,
  includeLocalName,
  headerOptions,
  semesterRoadmap,
  setekBridges,
  isExportingPng,
  onMoveRoadmapSemester,
  onToggleIncludeLocalName,
  onChangeHeaderOptions,
  onDownloadHwpx,
  onDownloadHtml,
  onDownloadPng,
}: Prescription1pTabProps) {
  const { stage2, localMatch, student, stage1 } = report;

  const inSchoolItems = stage2.prescriptions.filter((p) => p.route === 'IN_SCHOOL');
  const externalItems = stage2.prescriptions.filter((p) => p.route !== 'IN_SCHOOL');

  const mismatchCount = stage2.verifiedMetrics.filter((vm) => {
    const local = localMatch.universityResults.find(
      (u) =>
        u.universityName === vm.universityName &&
        u.departmentName === vm.departmentName,
    );
    return (
      local &&
      local.foundInGuide &&
      Math.abs(local.coreFulfillmentRate - vm.verifiedCoreRate) > 1
    );
  }).length;

  const studentDisplayLabel =
    includeLocalName && student.localDisplayName?.trim()
      ? `${student.localDisplayName.trim()} (${student.anonId})`
      : student.anonId;

  const formattedDate = new Date(report.createdAt).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const plannedList = student.plannedSubjects ?? [];
  const schoolHeader = headerOptions.schoolName.trim();
  const gradeClass = headerOptions.gradeClass.trim();
  const counselorName = headerOptions.counselorName.trim();

  return (
    <div className="space-y-5">
      {/* 출력 액션 바 (인쇄 제외) */}
      <div className="no-print space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                stage2.usedCodeExecution
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              {stage2.usedCodeExecution
                ? 'Gemini Python Code Execution 검산 완료'
                : '로컬 결정론적 엄격 매처 검산 완료'}
            </span>

            {mismatchCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                교차 검산 차이 {mismatchCount}건
              </span>
            )}

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={includeLocalName}
                onChange={(e) => onToggleIncludeLocalName(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
              />
              로컬 실명 재결합
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDownloadHwpx}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              1p 리포트 .hwpx
            </button>
            <button
              type="button"
              disabled={isExportingPng}
              onClick={onDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-50"
            >
              {isExportingPng ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              PNG 요약 카드
            </button>
            <button
              type="button"
              onClick={onDownloadHtml}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              단일 HTML
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              A4 인쇄
            </button>
          </div>
        </div>

        {/* 공문서 헤더 & 서명란 옵션 */}
        <div className="border-t border-slate-200 pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              <FileSignature className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              공문서 헤더 · 서명란 옵션 (.hwpx / HTML / PNG / A4 인쇄 동시 반영)
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={headerOptions.includeSignatureLine}
                onChange={(e) =>
                  onChangeHeaderOptions({
                    ...headerOptions,
                    includeSignatureLine: e.target.checked,
                  })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
              />
              하단 교사·학부모 서명란 포함
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={headerOptions.schoolName}
              onChange={(e) =>
                onChangeHeaderOptions({
                  ...headerOptions,
                  schoolName: e.target.value,
                })
              }
              placeholder="학교명 (예: 한국고등학교)"
              aria-label="리포트 헤더 학교명"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <input
              type="text"
              value={headerOptions.gradeClass}
              onChange={(e) =>
                onChangeHeaderOptions({
                  ...headerOptions,
                  gradeClass: e.target.value,
                })
              }
              placeholder="학년/반 (예: 2학년 3반)"
              aria-label="리포트 헤더 학년 반"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <input
              type="text"
              value={headerOptions.counselorName}
              onChange={(e) =>
                onChangeHeaderOptions({
                  ...headerOptions,
                  counselorName: e.target.value,
                })
              }
              placeholder="상담교사명 (예: 김진학 교사)"
              aria-label="리포트 상담교사명"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Stage 2 Python 검산 결과 & 로그 아코디언 */}
        {(stage2.codeExecutionSummary || stage2.verifiedMetrics.length > 0) && (
          <details className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-700 select-none">
              Stage 2 교차 검산 지표 및 실행 로그 보기 ({stage2.verifiedMetrics.length}개 대학)
            </summary>
            <div className="mt-2.5 space-y-2 border-t border-slate-100 pt-2.5">
              {stage2.verifiedMetrics.length > 0 && (
                <ul className="space-y-1">
                  {stage2.verifiedMetrics.map((vm) => (
                    <li
                      key={`${vm.universityName}-${vm.departmentName}`}
                      className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="font-medium text-slate-800">
                        {vm.universityName} {vm.departmentName} —{' '}
                        <span className="text-slate-600">{vm.keyAction}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-blue-800">
                        검산 핵심 {vm.verifiedCoreRate}% / 전체 {vm.verifiedOverallRate}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {stage2.codeExecutionSummary && (
                <pre className="max-h-36 overflow-auto rounded bg-slate-900 p-2.5 text-[11px] leading-relaxed text-slate-100">
                  {stage2.codeExecutionSummary}
                </pre>
              )}
            </div>
          </details>
        )}
      </div>

      {/* 4학기 보완 수강 로드맵 (고1~고3) */}
      <SemesterRoadmapPanel
        items={semesterRoadmap}
        onMoveSemester={onMoveRoadmapSemester}
      />

      {/* 보완 수강 처방 (교내 vs 공동교육과정/온라인학교) - 화면용 */}
      <div className="no-print grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <School className="h-4 w-4 text-blue-700" aria-hidden="true" />
              교내 개설 보완 수강 추천
            </h3>
            <span className="text-xs font-medium tabular-nums text-slate-500">
              {inSchoolItems.length}건
            </span>
          </div>
          <div className="mt-3 space-y-2.5">
            {inSchoolItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-white p-3.5 text-xs text-slate-500">
                교내 추가 수강이 필요한 누락 과목이 없습니다.
              </div>
            ) : (
              inSchoolItems.map((item) => (
                <PrescriptionCard key={`in-${item.subject}`} item={item} />
              ))
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Building2 className="h-4 w-4 text-violet-700" aria-hidden="true" />
              공동교육과정 · 온라인학교 보완
            </h3>
            <span className="text-xs font-medium tabular-nums text-slate-500">
              {externalItems.length}건
            </span>
          </div>
          <div className="mt-3 space-y-2.5">
            {externalItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-white p-3.5 text-xs text-slate-500">
                우리 학교 미개설로 인해 외부 보완이 필요한 과목이 없습니다.
              </div>
            ) : (
              externalItems.map((item) => (
                <PrescriptionCard key={`ext-${item.subject}`} item={item} />
              ))
            )}
          </div>
        </section>
      </div>

      {/* 미이수 과목 -> 교내 유사 과목 세특 탐구 브릿지 */}
      {setekBridges.length > 0 && (
        <section className="no-print rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-indigo-950">
              <BookMarked className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              미이수 과목 → 교내 유사 과목 세특(심화 탐구) 브릿지
            </h3>
            <span className="text-[11px] font-medium text-indigo-700">
              이수 불가 시 학생부 서류 보완 가이드
            </span>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {setekBridges.map((bridge) => (
              <div
                key={`${bridge.missingSubject}-${bridge.anchorSubject}`}
                className="rounded-lg border border-indigo-200/80 bg-white p-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                  <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-800">
                    미이수: {bridge.missingSubject}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-800">
                    교내 {bridge.anchorSubject} 세특 연계
                  </span>
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-700">
                  {bridge.topics.map((topic, idx) => (
                    <li key={idx} className="leading-snug">
                      {topic}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  {bridge.tip}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* A4 1페이지 진학 상담 리포트 인쇄 미리보기 시트 */}
      <section
        aria-label="1페이지 A4 상담 리포트 미리보기"
        className="print-only-sheet rounded-xl border border-slate-300 bg-white p-6 shadow-xs"
      >
        <header className="border-b-2 border-slate-900 pb-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-950">
                {schoolHeader
                  ? `[${schoolHeader}] 진로·진학 교과 이수 적합성 진단 리포트`
                  : '고교 진로·진학 교과 이수 적합성 진단 리포트'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {gradeClass ? `${gradeClass} · ` : ''}대학별 전공 연계 권장 과목 대조 및 보완 수강 처방 (2022 분할과목 엄격 판정)
              </p>
            </div>
            <span className="text-xs font-medium tabular-nums text-slate-600">
              진단일 {formattedDate}
            </span>
          </div>
        </header>

        {/* 학생 정보 요약 표 */}
        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-300 bg-slate-300 text-xs sm:grid-cols-4">
          <div className="bg-slate-100 px-3 py-2 font-semibold text-slate-700">학생 식별</div>
          <div className="bg-white px-3 py-2 font-semibold text-slate-900">
            {gradeClass ? `${gradeClass} · ${studentDisplayLabel}` : studentDisplayLabel}
          </div>
          <div className="bg-slate-100 px-3 py-2 font-semibold text-slate-700">희망 전공</div>
          <div className="bg-white px-3 py-2 font-semibold text-blue-900">
            {student.targetMajor}
          </div>
          <div className="bg-slate-100 px-3 py-2 font-semibold text-slate-700">적용 교육과정</div>
          <div className="bg-white px-3 py-2 text-slate-800">{student.curriculum} 개정</div>
          <div className="bg-slate-100 px-3 py-2 font-semibold text-slate-700">평균 핵심충족률</div>
          <div className="bg-white px-3 py-2 font-bold tabular-nums text-slate-900">
            {plannedList.length > 0
              ? `예상 ${localMatch.averageCoreRate}% (완료 ${localMatch.completedOnlyAverageCoreRate}%)`
              : `핵심 ${localMatch.averageCoreRate}% · 전체 ${localMatch.averageOverallRate}%`}
          </div>
        </div>

        <div className="mt-2.5 space-y-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <div>
            <span className="font-semibold text-slate-900">이수 완료: </span>
            {student.completedSubjects.join(', ') || '미입력'}
          </div>
          {plannedList.length > 0 && (
            <div>
              <span className="font-semibold text-sky-900">수강 예정: </span>
              {plannedList.join(', ')}
            </div>
          )}
        </div>

        {/* 대학별 충족 현황 표 */}
        <div className="mt-4">
          <h3 className="mb-1.5 text-xs font-bold text-slate-900">
            1. 대학별 핵심권장·권장 과목 충족 현황
          </h3>
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2.5 py-1.5 text-left font-semibold">
                  대학명
                </th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-left font-semibold">
                  모집단위 / 학과
                </th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-center font-semibold">
                  핵심점수
                </th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-left font-semibold">
                  누락 · 부분충족 과목
                </th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-center font-semibold">
                  충족률
                </th>
              </tr>
            </thead>
            <tbody>
              {localMatch.universityResults.slice(0, 6).map((u) => (
                <tr key={`${u.universityName}-${u.departmentName}`}>
                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-900">
                    {u.universityName}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-slate-700">
                    {u.departmentName}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-center tabular-nums text-slate-800">
                    {u.foundInGuide
                      ? `${u.coreEarnedCredits}/${u.coreTotalCount}`
                      : '미수록'}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-slate-700">
                    {!u.foundInGuide ? (
                      '모집요강 별도 확인'
                    ) : u.missingCoreSubjects.length > 0 || u.partialCoreSubjects.length > 0 ? (
                      <span className="font-medium text-rose-700">
                        {[
                          u.missingCoreSubjects.length > 0
                            ? `[누락] ${u.missingCoreSubjects.join(', ')}`
                            : '',
                          u.partialCoreSubjects.length > 0
                            ? `[부분] ${u.partialCoreSubjects.join(', ')}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' / ')}
                      </span>
                    ) : u.missingRecommendedSubjects.length > 0 ? (
                      <span>[권장] {u.missingRecommendedSubjects.slice(0, 2).join(', ')}</span>
                    ) : (
                      <span className="font-medium text-emerald-700">누락 없음</span>
                    )}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-center font-bold tabular-nums">
                    {u.foundInGuide ? `${u.coreFulfillmentRate}%` : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 종합 소견 및 다음 학기 체크리스트 */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <h3 className="flex items-center gap-1 text-xs font-bold text-slate-900">
              <Sparkles className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              2. 종합 진단 소견
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {stage2.counselingSummary}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              ※ {stage2.alternativePathNote}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <h3 className="flex items-center gap-1 text-xs font-bold text-slate-900">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              3. 다음 학기 수강 보완 &amp; 세특 브릿지
            </h3>
            <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
              {stage2.nextSemesterPlan.slice(0, 3).map((step, idx) => (
                <li key={idx} className="leading-snug">
                  {idx + 1}. {step}
                </li>
              ))}
            </ul>
            {setekBridges[0] && (
              <p className="mt-2 border-t border-slate-200 pt-1.5 text-[11px] text-indigo-900">
                <strong>세특 연계 추천:</strong> {setekBridges[0].missingSubject} → 교내{' '}
                {setekBridges[0].anchorSubject} ({setekBridges[0].topics[0]})
              </p>
            )}
          </div>
        </div>

        {/* 교사 상담 소견란 */}
        <div className="mt-4 rounded-lg border border-slate-300 p-3 text-xs">
          <div className="font-bold text-slate-900">4. 교사 상담 소견</div>
          <p className="mt-1 min-h-8 whitespace-pre-wrap text-slate-700">
            {student.counselorMemo?.trim() ||
              '학생·학부모 상담 시 추가 확인 사항 및 수강 정정 메모란'}
          </p>
        </div>

        {/* 선택적 공문서 상담 확인 서명란 */}
        {headerOptions.includeSignatureLine && (
          <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-300 bg-slate-300 text-xs">
            <div className="flex items-center justify-between bg-white px-3 py-2">
              <span className="font-semibold text-slate-700">상담교사 확인</span>
              <span className="text-slate-900">
                {counselorName || '________________'} (서명)
              </span>
            </div>
            <div className="flex items-center justify-between bg-white px-3 py-2">
              <span className="font-semibold text-slate-700">학생 · 보호자 확인</span>
              <span className="text-slate-900">________________ (서명)</span>
            </div>
          </div>
        )}

        <footer className="mt-3 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
          <strong>원문 근거(file_citation):</strong>{' '}
          {stage1.citations.length > 0
            ? stage1.citations
                .slice(0, 2)
                .map(
                  (c) =>
                    `${c.fileName}${c.pageNumber ? ` (p.${c.pageNumber})` : ''}`,
                )
                .join(' / ')
            : '체험용 샘플 기준 (실제 상담 시 공식 대학 가이드북 PDF 업로드 권장)'}
        </footer>
      </section>
    </div>
  );
}
