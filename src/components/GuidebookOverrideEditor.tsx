import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  GitCompareArrows,
  PencilLine,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { diffMajorRequirements } from '../services/matcher/guidebookDiffService';
import type {
  Stage1ExtractionResult,
  UniversityMajorRequirement,
} from '../types/majorFit';

interface GuidebookOverrideEditorProps {
  open: boolean;
  onClose: () => void;
  stage1: Stage1ExtractionResult;
  baselineUniversities: UniversityMajorRequirement[];
  onSaveOverride: (
    universities: UniversityMajorRequirement[],
    note?: string,
  ) => Promise<void>;
  onResetOverride: () => Promise<void>;
}

interface EditableRow {
  id: string;
  universityName: string;
  departmentName: string;
  coreText: string;
  recText: string;
  sourceNote: string;
}

function toEditableRows(list: UniversityMajorRequirement[]): EditableRow[] {
  return list.map((u, idx) => ({
    id: `${idx}-${u.universityName}-${u.departmentName}`,
    universityName: u.universityName,
    departmentName: u.departmentName,
    coreText: u.coreRecommended.join(', '),
    recText: u.recommended.join(', '),
    sourceNote: u.sourceNote ?? '',
  }));
}

function splitRuleCsv(raw: string): string[] {
  return raw
    .split(/[;\n]+/)
    .flatMap((part) => {
      // "물리학Ⅱ, 화학Ⅱ 중 1과목 이상"처럼 내부 쉼표가 규칙인 경우 보존
      if (/중\s*\d+\s*과목|중\s*택\s*\d+|택\s*\d+/.test(part)) {
        return [part.trim()];
      }
      return part.split(',').map((s) => s.trim());
    })
    .filter(Boolean);
}

export function GuidebookOverrideEditor({
  open,
  onClose,
  stage1,
  baselineUniversities,
  onSaveOverride,
  onResetOverride,
}: GuidebookOverrideEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'edit' | 'diff'>('edit');
  const [rows, setRows] = useState<EditableRow[]>(() =>
    toEditableRows(stage1.universities),
  );
  const [note, setNote] = useState(
    stage1.notes ?? '교사 검증 및 최신 대학 입학처 공지 반영',
  );

  useEffect(() => {
    if (open) {
      setRows(toEditableRows(stage1.universities));
      setNote(stage1.notes ?? '교사 검증 및 최신 대학 입학처 공지 반영');
    }
  }, [open, stage1]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCloseEvt = () => onClose();
    dialog.addEventListener('close', onCloseEvt);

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
      dialog.removeEventListener('close', onCloseEvt);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      }
    };
  }, [onClose]);

  const draftUniversities = useMemo<UniversityMajorRequirement[]>(() => {
    return rows
      .filter((r) => r.universityName.trim() && r.departmentName.trim())
      .map((r) => {
        const core = splitRuleCsv(r.coreText);
        const rec = splitRuleCsv(r.recText);
        return {
          universityName: r.universityName.trim(),
          departmentName: r.departmentName.trim(),
          foundInGuide: true,
          coreRecommended: core,
          recommended: rec,
          exactRuleText: `핵심권장: ${core.join(', ') || '없음'} / 권장: ${rec.join(', ') || '없음'}`,
          sourceNote: r.sourceNote.trim() || '교사 검증 확정 기준',
        };
      });
  }, [rows]);

  const diffs = useMemo(
    () => diffMajorRequirements(baselineUniversities, draftUniversities),
    [baselineUniversities, draftUniversities],
  );

  const handleSave = async () => {
    await onSaveOverride(draftUniversities, note);
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="override-editor-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <PencilLine className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h1 id="override-editor-title" className="text-base font-semibold text-slate-900">
            전공 기준 교사 검증 보정 &amp; 신구대조 ({stage1.targetMajor})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="보정 편집기 닫기"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* 모드 전환 */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-2.5">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-semibold ${
              mode === 'edit'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            대학 기준 수동 보정
          </button>
          <button
            type="button"
            onClick={() => setMode('diff')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-semibold ${
              mode === 'diff'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            원본 대비 신구대조 (Diff)
          </button>
        </div>

        {stage1.teacherVerified && (
          <button
            type="button"
            onClick={async () => {
              await onResetOverride();
              dialogRef.current?.close();
            }}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            원본 기준으로 복원
          </button>
        )}
      </div>

      <div className="max-h-[calc(88vh-195px)] space-y-4 overflow-y-auto px-6 py-4">
        {mode === 'edit' ? (
          <>
            <p className="text-xs leading-relaxed text-slate-600">
              AI가 추출했거나 샘플에 포함된 대학별 핵심권장·권장 과목을 교사가 직접 보정해
              IndexedDB에 고정 저장할 수 있습니다. 선택 규칙(예:{' '}
              <code className="rounded bg-slate-100 px-1">물리학Ⅱ, 화학Ⅱ 중 1과목 이상</code>)은
              세미콜론(<code className="rounded bg-slate-100 px-1">;</code>)으로 구분해 입력하세요.
            </p>

            <div className="space-y-3">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.universityName}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id
                              ? { ...r, universityName: e.target.value }
                              : r,
                          ),
                        )
                      }
                      placeholder="대학명 (예: 연세대학교)"
                      className="w-1/3 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                    />
                    <input
                      type="text"
                      value={row.departmentName}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id
                              ? { ...r, departmentName: e.target.value }
                              : r,
                          ),
                        )
                      }
                      placeholder="모집단위 / 학과"
                      className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => prev.filter((r) => r.id !== row.id))
                      }
                      aria-label="대학 행 삭제"
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-[11px] font-medium text-slate-600">
                      핵심권장 과목 (쉼표 또는 세미콜론 구분)
                      <input
                        type="text"
                        value={row.coreText}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, coreText: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="예: 미적분; 물리학Ⅱ, 화학Ⅱ 중 1과목 이상"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-medium text-slate-600">
                      권장 과목
                      <input
                        type="text"
                        value={row.recText}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, recText: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="예: 기하, 화학Ⅰ"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  {
                    id: `new-${Date.now()}`,
                    universityName: '',
                    departmentName: stage1.targetMajor,
                    coreText: '',
                    recText: '',
                    sourceNote: '교사 직접 추가',
                  },
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100/60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              대학 기준 행 추가
            </button>

            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                검증 메모 (출처 연도 · 입학처 변경 공지 등)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-600">
              원본 가이드북 기준 대비 현재 편집안의 변경점(신설·완화·추가/삭제 대학)을 신구대조로
              확인합니다.
            </p>
            {diffs.map((d) => (
              <div
                key={`${d.universityName}-${d.departmentName}`}
                className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {d.universityName} · {d.departmentName}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      d.changeType === 'UNCHANGED'
                        ? 'bg-slate-100 text-slate-600'
                        : d.changeType === 'ADDED_UNIV'
                          ? 'bg-emerald-50 text-emerald-800'
                          : d.changeType === 'REMOVED_UNIV'
                            ? 'bg-rose-50 text-rose-800'
                            : 'bg-blue-50 text-blue-800'
                    }`}
                  >
                    {d.changeType === 'UNCHANGED'
                      ? '변경 없음'
                      : d.changeType === 'ADDED_UNIV'
                        ? '대학 신설'
                        : d.changeType === 'REMOVED_UNIV'
                          ? '대학 제외'
                          : '과목 변경됨'}
                  </span>
                </div>
                {d.changeType !== 'UNCHANGED' && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {d.addedCore.map((s) => (
                      <span
                        key={`ac-${s}`}
                        className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200"
                      >
                        + [핵심] {s}
                      </span>
                    ))}
                    {d.removedCore.map((s) => (
                      <span
                        key={`rc-${s}`}
                        className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200"
                      >
                        - [핵심] {s}
                      </span>
                    ))}
                    {d.addedRecommended.map((s) => (
                      <span
                        key={`ar-${s}`}
                        className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-blue-800 ring-1 ring-blue-200"
                      >
                        + [권장] {s}
                      </span>
                    ))}
                    {d.removedRecommended.map((s) => (
                      <span
                        key={`rr-${s}`}
                        className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200"
                      >
                        - [권장] {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          취소
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          교사 검증 기준으로 확정 저장
        </button>
      </div>
    </dialog>
  );
}
