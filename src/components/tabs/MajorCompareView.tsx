import { ArrowRight, Layers, Sparkles } from 'lucide-react';
import type { MultiMajorComparisonItem } from '../../types/majorFit';

interface MajorCompareViewProps {
  items: MultiMajorComparisonItem[];
  sharedCoreSubjects: Array<{ subject: string; majorCount: number }>;
  onSwitchPrimaryMajor: (major: string) => void;
}

export function MajorCompareView({
  items,
  sharedCoreSubjects,
  onSwitchPrimaryMajor,
}: MajorCompareViewProps) {
  if (items.length <= 1) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">
            복수 희망 전공 (1~3지망) 실시간 What-If 비교
          </h3>
        </div>
        <span className="text-[11px] text-slate-500">
          좌측 과목 체크 변경 시 각 지망 충족률이 실시간 갱신됩니다
        </span>
      </div>

      {/* 지망별 충족률 비교 카드 */}
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {items.map((item) => {
          const plannedGain =
            item.averageCoreRate - item.completedOnlyAverageCoreRate;
          const isPrimary = item.rank === 1;
          return (
            <div
              key={item.major}
              className={`flex flex-col justify-between rounded-lg border p-3 ${
                isPrimary
                  ? 'border-blue-300 bg-blue-50/40'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isPrimary
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {item.rank}지망
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {item.universityCount}개 대학 기준
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900">
                  {item.major}
                </div>

                <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                  <span
                    className={`text-lg font-bold ${
                      item.averageCoreRate >= 85
                        ? 'text-emerald-700'
                        : item.averageCoreRate >= 60
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {item.averageCoreRate}%
                  </span>
                  <span className="text-[11px] text-slate-500">
                    완료 {item.completedOnlyAverageCoreRate}%
                    {plannedGain > 0 ? ` (+${plannedGain}%p 예정)` : ''}
                  </span>
                </div>

                <div className="mt-2 text-[11px] text-slate-600">
                  {item.missingCoreSubjects.length > 0 ? (
                    <span>
                      핵심 보완:{' '}
                      <strong className="font-semibold text-rose-700">
                        {item.missingCoreSubjects.join(', ')}
                      </strong>
                    </span>
                  ) : (
                    <span className="font-medium text-emerald-700">
                      핵심권장 누락 없음
                    </span>
                  )}
                </div>
              </div>

              {!isPrimary && (
                <button
                  type="button"
                  onClick={() => onSwitchPrimaryMajor(item.major)}
                  className="mt-3 inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                >
                  1지망으로 전환 진단
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* 공통 교집합 핵심권장 과목 */}
      {sharedCoreSubjects.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/50 px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-900">
            <Sparkles className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
            복수 지망 공통 핵심 과목:
          </span>
          {sharedCoreSubjects.map((s) => (
            <span
              key={s.subject}
              className="rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-900"
            >
              {s.subject}{' '}
              <span className="font-normal text-indigo-600">
                ({s.majorCount}개 지망)
              </span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
