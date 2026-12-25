import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Eye,
  FileSearch,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  PencilLine,
  Pin,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  FitDiagnosisReport,
  MultiMajorComparisonItem,
  UniversityFitStatus,
} from '../../types/majorFit';
import { MajorCompareView } from './MajorCompareView';

interface UniversityMatrixTabProps {
  report: FitDiagnosisReport;
  isLiveMode: boolean;
  isDiagnosing: boolean;
  pinnedUniversities: string[];
  mediaPreviews: Record<string, string>;
  loadingMediaId: string | null;
  multiMajorItems: MultiMajorComparisonItem[];
  sharedCoreSubjects: Array<{ subject: string; majorCount: number }>;
  onTogglePinUniversity: (universityName: string) => void;
  onClearPinnedUniversities: () => void;
  onApplyPinnedDiagnosis: () => Promise<void>;
  onOpenOverrideEditor: () => void;
  onSwitchPrimaryMajor: (major: string) => void;
  onLoadCitationMedia: (mediaId: string) => Promise<void>;
  onForceRefreshStage1: () => Promise<void>;
}

function getStatusBadge(status: UniversityFitStatus) {
  switch (status) {
    case 'STRONG':
      return {
        label: '핵심 안정 충족',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        Icon: CheckCircle2,
      };
    case 'CAUTION':
      return {
        label: '부분 보완 필요',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
        Icon: AlertTriangle,
      };
    case 'RISK':
      return {
        label: '핵심 누락 경고',
        className: 'bg-rose-50 text-rose-800 border-rose-200',
        Icon: XCircle,
      };
    case 'NOT_IN_GUIDE':
      return {
        label: '가이드북 미수록',
        className: 'bg-slate-100 text-slate-600 border-slate-200',
        Icon: HelpCircle,
      };
  }
}

export function UniversityMatrixTab({
  report,
  isLiveMode,
  isDiagnosing,
  pinnedUniversities,
  mediaPreviews,
  loadingMediaId,
  multiMajorItems,
  sharedCoreSubjects,
  onTogglePinUniversity,
  onClearPinnedUniversities,
  onApplyPinnedDiagnosis,
  onOpenOverrideEditor,
  onSwitchPrimaryMajor,
  onLoadCitationMedia,
  onForceRefreshStage1,
}: UniversityMatrixTabProps) {
  const { localMatch, stage1, student } = report;
  const topMissing = localMatch.topMissingCoreSubjects[0];
  const plannedGain =
    localMatch.averageCoreRate - localMatch.completedOnlyAverageCoreRate;

  const allUniversityNames = Array.from(
    new Set(stage1.universities.map((u) => u.universityName)),
  );
  const pinnedSet = new Set(pinnedUniversities);

  const visibleUniversityResults =
    pinnedUniversities.length > 0
      ? localMatch.universityResults.filter((u) => pinnedSet.has(u.universityName))
      : localMatch.universityResults;

  return (
    <div className="space-y-5">
      {/* 진단 요약 스트립 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <div>
            <span className="text-slate-500">진단 대상 (2022 분할과목 엄격 판정)</span>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">
              {student.anonId} · {student.targetMajor}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({student.curriculum} 개정)
              </span>
            </p>
          </div>
          <div className="border-l border-slate-200 pl-4">
            <span className="text-slate-500">핵심권장 충족률 (예정 포함)</span>
            <p
              className={`mt-0.5 text-sm font-bold tabular-nums ${
                localMatch.averageCoreRate >= 85
                  ? 'text-emerald-700'
                  : localMatch.averageCoreRate >= 60
                    ? 'text-amber-700'
                    : 'text-rose-700'
              }`}
            >
              {localMatch.averageCoreRate}%
              <span className="ml-1.5 text-[11px] font-medium text-slate-500">
                (완료 {localMatch.completedOnlyAverageCoreRate}%
                {plannedGain > 0 ? `, +${plannedGain}%p` : ''})
              </span>
            </p>
          </div>
          <div className="border-l border-slate-200 pl-4">
            <span className="text-slate-500">전체 권장</span>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-800">
              {localMatch.averageOverallRate}%
            </p>
          </div>
          <div className="border-l border-slate-200 pl-4">
            <span className="text-slate-500">최우선 보완 대상</span>
            <p className="mt-0.5 text-sm font-semibold text-rose-700">
              {topMissing
                ? `${topMissing.subject} (${topMissing.missingCount}개 대학${topMissing.isPartialSplitSibling ? '·분할잔여' : ''})`
                : '핵심 누락 없음'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stage1.teacherVerified && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              교사 검증 확정
            </span>
          )}
          {stage1.metadataFilter && (
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-800">
              필터: {stage1.metadataFilter}
            </span>
          )}
          {stage1.fromCache && !stage1.teacherVerified && (
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-800">
              전공 기준 캐시 사용
            </span>
          )}
          {stage1.isDemoData && !stage1.teacherVerified && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
              체험용 샘플 기준
            </span>
          )}
          <button
            type="button"
            onClick={onOpenOverrideEditor}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            기준 보정 · 신구대조
          </button>
          {isLiveMode && (
            <button
              type="button"
              disabled={isDiagnosing}
              onClick={onForceRefreshStage1}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isDiagnosing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              가이드북 재검색
            </button>
          )}
        </div>
      </div>

      {/* 목표 대학 핀(Pin) 필터 바 */}
      {allUniversityNames.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <Pin className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              목표 대학 집중 핀
            </span>
            {allUniversityNames.map((univName) => {
              const pinned = pinnedSet.has(univName);
              return (
                <button
                  key={univName}
                  type="button"
                  onClick={() => onTogglePinUniversity(univName)}
                  aria-pressed={pinned}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    pinned
                      ? 'border-blue-600 bg-blue-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300'
                  }`}
                >
                  {univName}
                </button>
              );
            })}
          </div>

          {pinnedUniversities.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onApplyPinnedDiagnosis}
                className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
              >
                핀 대학만으로 리포트 갱신
              </button>
              <button
                type="button"
                onClick={onClearPinnedUniversities}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
              >
                전체 보기
              </button>
            </div>
          )}
        </div>
      )}

      {/* 복수 희망 전공 (1~3지망) 실시간 비교 */}
      <MajorCompareView
        items={multiMajorItems}
        sharedCoreSubjects={sharedCoreSubjects}
        onSwitchPrimaryMajor={onSwitchPrimaryMajor}
      />

      {/* 대학별 충족 매트릭스 카드 목록 */}
      <div className="space-y-3">
        {(visibleUniversityResults.length > 0
          ? visibleUniversityResults
          : localMatch.universityResults
        ).map((univ) => {
          const badge = getStatusBadge(univ.status);
          const StatusIcon = badge.Icon;

          return (
            <article
              key={`${univ.universityName}-${univ.departmentName}`}
              className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {univ.universityName}
                    </h3>
                    <span className="text-sm font-medium text-slate-600">
                      {univ.departmentName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                    >
                      <StatusIcon className="h-3 w-3" aria-hidden="true" />
                      {badge.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    원문 기준: {univ.exactRuleText}
                    {univ.sourceNote ? ` (${univ.sourceNote})` : ''}
                  </p>
                </div>

                {univ.foundInGuide && (
                  <div className="flex shrink-0 items-center gap-3 text-right tabular-nums">
                    <div>
                      <div className="text-[11px] text-slate-500">
                        핵심권장 (완료 {univ.completedOnlyCoreRate}%)
                      </div>
                      <div
                        className={`text-base font-bold ${
                          univ.coreFulfillmentRate === 100
                            ? 'text-emerald-700'
                            : univ.coreFulfillmentRate >= 60
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {univ.coreFulfillmentRate}%
                        <span className="ml-1 text-xs font-normal text-slate-400">
                          ({univ.coreEarnedCredits}/{univ.coreTotalCount})
                        </span>
                      </div>
                    </div>
                    <div className="border-l border-slate-200 pl-3">
                      <div className="text-[11px] text-slate-500">전체 권장</div>
                      <div className="text-base font-semibold text-slate-800">
                        {univ.overallFulfillmentRate}%
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {univ.foundInGuide && (
                <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 md:grid-cols-2">
                  {/* 핵심권장 과목 */}
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-700">
                      핵심권장 과목
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {univ.coreEvaluations.length === 0 ? (
                        <span className="text-xs text-slate-400">별도 지정 없음</span>
                      ) : (
                        univ.coreEvaluations.map((ev, idx) => {
                          const mappedVia = ev.matchedSubjects.find(
                            (m) => m.viaCurriculumMapping,
                          );
                          const plannedOnly =
                            ev.matchedSubjects.length > 0 &&
                            ev.matchedSubjects.every((m) => m.fromPlannedOnly);

                          const chipStyle = ev.matched
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : ev.partialMatched
                              ? 'border-amber-300 bg-amber-50 text-amber-900'
                              : 'border-rose-200 bg-rose-50 text-rose-800';

                          return (
                            <span
                              key={`core-${idx}-${ev.rule.exactRuleText}`}
                              title={
                                ev.partialMatched
                                  ? `2022 분할 과목 부분 충족(${Math.round(ev.creditScore * 100)}%) — 잔여 필요: ${ev.missingSplitSiblings.join(', ')}`
                                  : mappedVia
                                    ? `2015↔2022 동등 매핑 인정: ${mappedVia.matchedBy.join(' + ')}`
                                    : ev.rule.exactRuleText
                              }
                              className={`inline-flex flex-wrap items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${chipStyle}`}
                            >
                              {ev.matched ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              ) : ev.partialMatched ? (
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{ev.rule.exactRuleText}</span>

                              {ev.partialMatched && (
                                <span className="rounded bg-amber-200/80 px-1 text-[10px] font-bold text-amber-950">
                                  50% · 잔여: {ev.missingSplitSiblings.join(', ')}
                                </span>
                              )}

                              {!ev.partialMatched && mappedVia && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1 text-[10px] text-emerald-900">
                                  <ArrowRightLeft className="h-2.5 w-2.5" aria-hidden="true" />
                                  {mappedVia.matchedBy.join('+')}
                                </span>
                              )}

                              {plannedOnly && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1 text-[10px] font-semibold text-sky-900">
                                  <CalendarClock className="h-2.5 w-2.5" aria-hidden="true" />
                                  예정
                                </span>
                              )}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* 권장 과목 */}
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-700">
                      권장 과목
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {univ.recommendedEvaluations.length === 0 ? (
                        <span className="text-xs text-slate-400">별도 지정 없음</span>
                      ) : (
                        univ.recommendedEvaluations.map((ev, idx) => {
                          const mappedVia = ev.matchedSubjects.find(
                            (m) => m.viaCurriculumMapping,
                          );
                          const plannedOnly =
                            ev.matchedSubjects.length > 0 &&
                            ev.matchedSubjects.every((m) => m.fromPlannedOnly);

                          return (
                            <span
                              key={`rec-${idx}-${ev.rule.exactRuleText}`}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                                ev.matched
                                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {ev.matched ? (
                                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                              <span>{ev.rule.exactRuleText}</span>
                              {ev.partialMatched && (
                                <span className="rounded bg-amber-200/80 px-1 text-[10px] font-bold text-amber-950">
                                  50%
                                </span>
                              )}
                              {!ev.partialMatched && mappedVia && (
                                <span className="rounded bg-emerald-100 px-1 text-[10px] text-emerald-900">
                                  {mappedVia.matchedBy.join('+')}
                                </span>
                              )}
                              {plannedOnly && (
                                <span className="rounded bg-sky-100 px-1 text-[10px] font-semibold text-sky-900">
                                  예정
                                </span>
                              )}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* 가이드북 원문 출처 */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              가이드북 원문 출처 (file_citation &amp; 표 이미지 근거)
            </h3>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            총 {stage1.citations.length}건 인용
          </span>
        </div>

        {stage1.notes && (
          <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {stage1.notes}
          </p>
        )}

        {stage1.citations.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            표시할 가이드북 원문 인용이 없습니다. 좌측 서고에 공식 대학 가이드북 PDF를 색인하면 원문 발췌와 표 이미지(media_id)가 자동 연결됩니다.
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {stage1.citations.map((cit, idx) => {
              const previewUrl = cit.mediaId ? mediaPreviews[cit.mediaId] : undefined;
              const isLoadingImg = cit.mediaId && loadingMediaId === cit.mediaId;

              return (
                <div
                  key={`${cit.fileName}-${cit.pageNumber ?? idx}-${idx}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <BookOpen className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                      <span>{cit.fileName}</span>
                      {cit.pageNumber && (
                        <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 tabular-nums">
                          p.{cit.pageNumber}
                        </span>
                      )}
                    </div>

                    {cit.mediaId && (
                      <button
                        type="button"
                        disabled={Boolean(isLoadingImg)}
                        onClick={() => onLoadCitationMedia(cit.mediaId!)}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                      >
                        {isLoadingImg ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <ImageIcon className="h-3 w-3" aria-hidden="true" />
                        )}
                        {previewUrl ? '표 이미지 로드됨' : '원문 표 이미지 보기 (media_id)'}
                      </button>
                    )}
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                    {cit.source}
                  </p>

                  {previewUrl && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white p-2">
                      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span>File Search 멀티모달 표/페이지 스냅샷 ({cit.mediaId})</span>
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          새 탭 확대
                        </a>
                      </div>
                      <img
                        src={previewUrl}
                        alt={`${cit.fileName} 원문 표 이미지`}
                        className="max-h-72 w-full rounded object-contain"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
