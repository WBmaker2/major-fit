import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  GitCompareArrows,
  Trash2,
  X,
} from 'lucide-react';
import type { FitDiagnosisReport } from '../types/majorFit';

interface CounselHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  reports: FitDiagnosisReport[];
  currentReportId: string;
  onSelectReport: (report: FitDiagnosisReport) => void;
  onDeleteReport: (id: string) => Promise<void>;
}

export function CounselHistoryDrawer({
  open,
  onClose,
  reports,
  currentReportId,
  onSelectReport,
  onDeleteReport,
}: CounselHistoryDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [compareBeforeId, setCompareBeforeId] = useState<string>('');
  const [compareAfterId, setCompareAfterId] = useState<string>('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) dialog.close();
      pressedOutside = false;
    };
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
    }
    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      }
    };
  }, [onClose]);

  // 기본 Before/After 선택 자동화 (최근 2건이 있을 때)
  useEffect(() => {
    if (!open || reports.length < 2) return;
    if (!compareAfterId) setCompareAfterId(reports[0].id);
    if (!compareBeforeId) setCompareBeforeId(reports[1].id);
  }, [open, reports, compareBeforeId, compareAfterId]);

  const comparison = useMemo(() => {
    const before = reports.find((r) => r.id === compareBeforeId);
    const after = reports.find((r) => r.id === compareAfterId);
    if (!before || !after || before.id === after.id) return null;

    const coreDelta =
      after.localMatch.averageCoreRate - before.localMatch.averageCoreRate;
    const overallDelta =
      after.localMatch.averageOverallRate - before.localMatch.averageOverallRate;

    const beforeSet = new Set([
      ...before.student.completedSubjects,
      ...(before.student.plannedSubjects ?? []),
    ]);
    const afterSet = new Set([
      ...after.student.completedSubjects,
      ...(after.student.plannedSubjects ?? []),
    ]);
    const addedSubjects = Array.from(afterSet).filter((s) => !beforeSet.has(s));
    const removedSubjects = Array.from(beforeSet).filter((s) => !afterSet.has(s));

    return {
      before,
      after,
      coreDelta,
      overallDelta,
      addedSubjects,
      removedSubjects,
    };
  }, [reports, compareBeforeId, compareAfterId]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="history-dialog-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <Clock className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h1 id="history-dialog-title" className="text-base font-semibold text-slate-900">
            상담 이력 &amp; 수강 정정 전/후(Before/After) 비교
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="상담 이력 닫기"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[calc(88vh-130px)] space-y-5 overflow-y-auto px-6 py-5">
        {/* Before / After 비교 카드 */}
        {reports.length >= 2 && (
          <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
              <GitCompareArrows className="h-4 w-4 text-blue-700" aria-hidden="true" />
              수강 정정 전/후 충족률 변화 비교
            </div>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <label className="text-[11px] font-medium text-slate-600">
                이전 상담 (Before)
                <select
                  value={compareBeforeId}
                  onChange={(e) => setCompareBeforeId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.student.anonId} · {r.student.targetMajor} ({r.localMatch.averageCoreRate}%) —{' '}
                      {new Date(r.createdAt).toLocaleString('ko-KR')}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[11px] font-medium text-slate-600">
                이후 상담 (After)
                <select
                  value={compareAfterId}
                  onChange={(e) => setCompareAfterId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.student.anonId} · {r.student.targetMajor} ({r.localMatch.averageCoreRate}%) —{' '}
                      {new Date(r.createdAt).toLocaleString('ko-KR')}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {comparison && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold tabular-nums">
                    <span className="text-slate-600">
                      핵심충족 {comparison.before.localMatch.averageCoreRate}%
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="text-slate-900">
                      {comparison.after.localMatch.averageCoreRate}%
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        comparison.coreDelta > 0
                          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                          : comparison.coreDelta < 0
                            ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {comparison.coreDelta > 0 ? `+${comparison.coreDelta}%p` : `${comparison.coreDelta}%p`}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    전체 권장 변화: {comparison.overallDelta > 0 ? `+${comparison.overallDelta}%p` : `${comparison.overallDelta}%p`}
                  </span>
                </div>

                {(comparison.addedSubjects.length > 0 ||
                  comparison.removedSubjects.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {comparison.addedSubjects.map((s) => (
                      <span
                        key={`add-${s}`}
                        className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200"
                      >
                        + {s}
                      </span>
                    ))}
                    {comparison.removedSubjects.map((s) => (
                      <span
                        key={`rem-${s}`}
                        className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-800 ring-1 ring-rose-200"
                      >
                        - {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* 저장된 상담 이력 목록 */}
        <section className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>저장된 최근 진단 이력 (로컬 IndexedDB)</span>
            <span className="tabular-nums text-slate-500">{reports.length}건</span>
          </div>

          {reports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              아직 저장된 진단 이력이 없습니다. 좌측에서 [전공 적합성 진단 실행]을 누르면 자동으로 보관됩니다.
            </div>
          ) : (
            <ul className="space-y-2">
              {reports.map((item) => {
                const isActive = item.id === currentReportId;
                return (
                  <li
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                      isActive
                        ? 'border-blue-300 bg-blue-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {item.student.anonId}
                        </span>
                        <span className="font-semibold text-blue-900">
                          {item.student.targetMajor}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {item.student.curriculum} 개정
                        </span>
                        <span className="font-bold tabular-nums text-slate-800">
                          핵심 {item.localMatch.averageCoreRate}%
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {new Date(item.createdAt).toLocaleString('ko-KR')} · 완료{' '}
                        {item.student.completedSubjects.length}과목 / 예정{' '}
                        {(item.student.plannedSubjects ?? []).length}과목
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectReport(item);
                          dialogRef.current?.close();
                        }}
                        className="rounded-md border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-50"
                      >
                        불러오기
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReport(item.id)}
                        aria-label="상담 이력 삭제"
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          닫기
        </button>
      </div>
    </dialog>
  );
}
