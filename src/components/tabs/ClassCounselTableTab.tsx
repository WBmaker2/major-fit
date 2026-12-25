import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Download,
  Filter,
  FolderArchive,
  Loader2,
  Search,
  XCircle,
} from 'lucide-react';
import type {
  ClassBatchDiagnosisItem,
  UnmetSubjectDemand,
} from '../../types/majorFit';

interface ClassCounselTableTabProps {
  items: ClassBatchDiagnosisItem[];
  unmetDemands: UnmetSubjectDemand[];
  includeLocalName: boolean;
  batchZipProgress: { current: number; total: number } | null;
  onToggleIncludeLocalName: (next: boolean) => void;
  onDownloadCsv: () => void;
  onDownloadDemandCsv: () => void;
  onDownloadBatchZip: () => Promise<void>;
  onInspectStudent: (item: ClassBatchDiagnosisItem) => Promise<void>;
}

type RiskFilter = 'ALL' | 'HIGH_RISK' | 'CAUTION' | 'SAFE';

export function ClassCounselTableTab({
  items,
  unmetDemands,
  includeLocalName,
  batchZipProgress,
  onToggleIncludeLocalName,
  onDownloadCsv,
  onDownloadDemandCsv,
  onDownloadBatchZip,
  onInspectStudent,
}: ClassCounselTableTabProps) {
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    return {
      total: items.length,
      highRisk: items.filter((i) => i.riskLevel === 'HIGH_RISK').length,
      caution: items.filter((i) => i.riskLevel === 'CAUTION').length,
      safe: items.filter((i) => i.riskLevel === 'SAFE').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (riskFilter !== 'ALL' && item.riskLevel !== riskFilter) return false;
      if (!q) return true;
      return (
        item.row.anonId.toLowerCase().includes(q) ||
        (item.row.localDisplayName ?? '').toLowerCase().includes(q) ||
        item.row.targetMajor.toLowerCase().includes(q) ||
        item.topPrioritySubject.toLowerCase().includes(q)
      );
    });
  }, [items, riskFilter, query]);

  const unofferedDemands = unmetDemands.filter((d) => !d.offeredInSchool);

  return (
    <div className="space-y-4">
      {/* 상단 요약 및 필터·일괄 출력 바 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 inline-flex items-center gap-1 font-semibold text-slate-700">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            위험군 필터
          </span>
          {(
            [
              { id: 'ALL', label: `전체 ${counts.total}` },
              { id: 'HIGH_RISK', label: `핵심 누락 위험 ${counts.highRisk}` },
              { id: 'CAUTION', label: `부분 보완 ${counts.caution}` },
              { id: 'SAFE', label: `안정 충족 ${counts.safe}` },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setRiskFilter(btn.id)}
              aria-pressed={riskFilter === btn.id}
              className={`rounded-full border px-2.5 py-1 font-medium tabular-nums transition-colors ${
                riskFilter === btn.id
                  ? 'border-blue-600 bg-blue-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={includeLocalName}
              onChange={(e) => onToggleIncludeLocalName(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
            />
            출력물에 로컬 실명 포함
          </label>
          <button
            type="button"
            disabled={items.length === 0 || Boolean(batchZipProgress)}
            onClick={onDownloadBatchZip}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
          >
            {batchZipProgress ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                일괄 ZIP 생성 ({batchZipProgress.current}/{batchZipProgress.total})
              </>
            ) : (
              <>
                <FolderArchive className="h-3.5 w-3.5" aria-hidden="true" />
                학급 1p .hwpx 일괄 ZIP
              </>
            )}
          </button>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={onDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            학급 상담 CSV
          </button>
        </div>
      </div>

      {/* 학급·학년 미개설 / 누락 과목 수요 집계 패널 */}
      {unmetDemands.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-violet-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                학급 핵심권장 누락 · 본교 미개설 과목 수요 집계
              </h3>
              <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-800 ring-1 ring-violet-200 tabular-nums">
                미개설 {unofferedDemands.length}과목
              </span>
            </div>
            <button
              type="button"
              onClick={onDownloadDemandCsv}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              수요 집계 CSV
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            공동교육과정 거점학교 신청 및 차년도 본교 선택과목 편성 수요 조사 기초 자료로 활용할 수 있습니다.
          </p>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {unmetDemands.slice(0, 6).map((demand) => (
              <div
                key={demand.subject}
                className={`rounded-lg border p-2.5 text-xs ${
                  demand.offeredInSchool
                    ? 'border-slate-200 bg-slate-50/70'
                    : 'border-violet-200 bg-violet-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{demand.subject}</span>
                  <span className="font-bold tabular-nums text-blue-800">
                    {demand.studentCount}명 필요
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-1 text-[11px]">
                  <span
                    className={`rounded px-1.5 py-0.5 font-medium ${
                      demand.offeredInSchool
                        ? 'bg-blue-50 text-blue-800'
                        : 'bg-violet-100 text-violet-900'
                    }`}
                  >
                    {demand.offeredInSchool ? '교내 개설 (지도 필요)' : '본교 미개설 (공동/온라인)'}
                  </span>
                  <span className="truncate text-slate-500">
                    {demand.majors.slice(0, 2).join(', ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 검색 입력 */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="익명코드, 희망 전공, 최우선 보완 과목으로 검색..."
          aria-label="학급 상담 요약표 검색"
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />
      </div>

      {/* 반응형 접근성 데이터 테이블 (Modern Web Guidance) */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="class-counsel-table-caption"
        className="mf-table-wrapper rounded-xl border border-slate-200 bg-white"
      >
        <table className="mf-table text-left text-xs">
          <caption id="class-counsel-table-caption" className="sr-only">
            학급 전체 진학 상담 교과 이수 적합성 요약표
          </caption>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-700">
              <th scope="col" className="border-b border-slate-200 px-3 py-2.5">
                학생 코드
              </th>
              <th scope="col" className="border-b border-slate-200 px-3 py-2.5">
                희망 전공
              </th>
              <th scope="col" className="border-b border-slate-200 px-3 py-2.5 text-center">
                상태
              </th>
              <th scope="col" className="border-b border-slate-200 px-3 py-2.5 text-right">
                평균 핵심충족률
              </th>
              <th scope="col" className="border-b border-slate-200 px-3 py-2.5">
                최우선 보완 과목 · 경로
              </th>
              <th scope="col" className="border-b border-slate-200 px-3 py-2.5 text-right">
                상세 상담
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  조건에 해당하는 학생이 없습니다. 필터를 변경하거나 좌측에서 학급 CSV를 업로드해 주세요.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const displayId =
                  includeLocalName && item.row.localDisplayName
                    ? `${item.row.anonId} (${item.row.localDisplayName})`
                    : item.row.anonId;

                return (
                  <tr
                    key={`${item.row.anonId}-${item.row.targetMajor}`}
                    className="transition-colors hover:bg-slate-50"
                  >
                    <th
                      scope="row"
                      className="whitespace-nowrap bg-white px-3 py-2.5 font-semibold text-slate-900"
                    >
                      {displayId}
                      <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                        {item.row.curriculum}
                      </span>
                    </th>
                    <td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-800">
                      {item.row.targetMajor}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      {item.riskLevel === 'SAFE' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          안정
                        </span>
                      )}
                      {item.riskLevel === 'CAUTION' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          보완
                        </span>
                      )}
                      {item.riskLevel === 'HIGH_RISK' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-200">
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                          위험
                        </span>
                      )}
                      {item.riskLevel === 'NO_GUIDE' && (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          미수록
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums text-slate-900">
                      {item.coreAverageRate}%
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`font-medium ${
                          item.topPriorityRoute === 'NONE'
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {item.topPrioritySubject}
                      </span>
                      {item.topPriorityRoute !== 'NONE' && (
                        <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {item.topPriorityRoute === 'IN_SCHOOL'
                            ? '교내 보완'
                            : '공동/온라인'}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectStudent(item)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                      >
                        1p 진단
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
