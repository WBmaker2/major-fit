import { AlertTriangle, CalendarRange } from 'lucide-react';
import type { SemesterRoadmapItem, SemesterSlot } from '../../types/majorFit';

interface SemesterRoadmapPanelProps {
  items: SemesterRoadmapItem[];
  onMoveSemester: (id: string, nextSemester: SemesterSlot) => void;
}

const SEMESTER_META: Array<{
  slot: SemesterSlot;
  title: string;
  subtitle: string;
  highlight?: boolean;
}> = [
  { slot: '2-1', title: '2학년 1학기', subtitle: '기초 일반선택 확보' },
  { slot: '2-2', title: '2학년 2학기', subtitle: '전공 연계 심화 진입' },
  {
    slot: '3-1',
    title: '3학년 1학기',
    subtitle: '수시 학생부 반영 마감',
    highlight: true,
  },
  { slot: '3-2', title: '3학년 2학기', subtitle: '면접 · 정시 대비 보강' },
];

export function SemesterRoadmapPanel({
  items,
  onMoveSemester,
}: SemesterRoadmapPanelProps) {
  if (items.length === 0) return null;

  const lateCriticalItems = items.filter(
    (it) => it.semester === '3-2' && it.priority === 'CRITICAL',
  );

  return (
    <section className="no-print rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">
            4학기 보완 수강 로드맵 (고1~고3 수강신청 지도용)
          </h3>
        </div>
        <span className="text-[11px] text-slate-500">
          각 과목의 학기를 드롭다운으로 재배치할 수 있습니다
        </span>
      </div>

      {lateCriticalItems.length > 0 && (
        <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            <strong>수시 학생부 반영 시점 주의:</strong> 핵심 우선 과목(
            {lateCriticalItems.map((i) => i.subject).join(', ')})이 3학년 2학기에 배치되어
            있습니다. 학생부종합전형 수시 지원을 목표로 한다면 <strong>3학년 1학기 이전</strong>으로
            앞당겨 이수하는 것이 유리합니다.
          </span>
        </div>
      )}

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {SEMESTER_META.map((meta) => {
          const slotItems = items.filter((it) => it.semester === meta.slot);
          return (
            <div
              key={meta.slot}
              className={`rounded-lg border p-3 ${
                meta.highlight
                  ? 'border-blue-300 bg-blue-50/40'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-900">
                  {meta.title}
                </span>
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600 ring-1 ring-slate-200">
                  {slotItems.length}과목
                </span>
              </div>
              <div
                className={`mt-0.5 text-[10px] font-medium ${
                  meta.highlight ? 'text-blue-800' : 'text-slate-500'
                }`}
              >
                {meta.subtitle}
              </div>

              <div className="mt-2.5 space-y-2">
                {slotItems.length === 0 ? (
                  <div className="rounded border border-dashed border-slate-200 bg-white/70 px-2 py-3 text-center text-[11px] text-slate-400">
                    배치 과목 없음
                  </div>
                ) : (
                  slotItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-slate-200 bg-white p-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-900">
                          {item.subject}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.2 text-[10px] font-semibold ${
                            item.priority === 'CRITICAL'
                              ? 'bg-rose-50 text-rose-800'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {item.priority === 'CRITICAL' ? '핵심' : '권장'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-slate-500">
                        <span>
                          {item.route === 'IN_SCHOOL'
                            ? '교내 개설'
                            : item.route === 'JOINT_CURRICULUM'
                              ? '공동교육과정'
                              : '온라인학교'}
                        </span>
                        <select
                          aria-label={`${item.subject} 이수 학기 변경`}
                          value={item.semester}
                          onChange={(e) =>
                            onMoveSemester(item.id, e.target.value as SemesterSlot)
                          }
                          className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] font-medium text-slate-700"
                        >
                          <option value="2-1">2-1</option>
                          <option value="2-2">2-2</option>
                          <option value="3-1">3-1(수시)</option>
                          <option value="3-2">3-2</option>
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
