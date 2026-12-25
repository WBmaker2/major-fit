import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  KeyRound,
  RotateCcw,
  School,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_SCHOOL_OFFERED_2015,
  DEFAULT_SCHOOL_OFFERED_2022,
  getSelectableSubjects,
  SUBJECT_AREAS,
} from '../constants/subjectEquivalenceMap';
import type { CurriculumVersion } from '../types/majorFit';

interface ApiSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  schoolOffered2015: string[];
  schoolOffered2022: string[];
  onSaveSchoolOffered: (curriculum: CurriculumVersion, subjects: string[]) => void;
  onExportSchoolCurriculum: () => void;
  onImportSchoolCurriculum: (file: File) => Promise<void>;
}

export function ApiSettingsDialog({
  open,
  onClose,
  apiKey,
  onSaveApiKey,
  schoolOffered2015,
  schoolOffered2022,
  onSaveSchoolOffered,
  onExportSchoolCurriculum,
  onImportSchoolCurriculum,
}: ApiSettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [draftKey, setDraftKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [editCurriculum, setEditCurriculum] = useState<CurriculumVersion>('2022');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftKey(apiKey);
  }, [apiKey, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any" light dismiss (Modern Web Guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, [onClose]);

  const currentOffered =
    editCurriculum === '2015' ? schoolOffered2015 : schoolOffered2022;
  const offeredSet = new Set(currentOffered);
  const selectable = getSelectableSubjects(editCurriculum);

  const toggleOffered = (name: string) => {
    const next = offeredSet.has(name)
      ? currentOffered.filter((s) => s !== name)
      : [...currentOffered, name];
    onSaveSchoolOffered(editCurriculum, next);
  };

  const resetDefaults = () => {
    onSaveSchoolOffered(
      editCurriculum,
      editCurriculum === '2015'
        ? [...DEFAULT_SCHOOL_OFFERED_2015]
        : [...DEFAULT_SCHOOL_OFFERED_2022],
    );
  };

  const handleSaveKey = () => {
    onSaveApiKey(draftKey);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportSchoolCurriculum(file);
    if (jsonInputRef.current) jsonInputRef.current.value = '';
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-dialog-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h1 id="settings-dialog-title" className="text-base font-semibold text-slate-900">
            Gemini API 키 및 우리 학교 개설 과목 설정
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="설정 창 닫기"
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[calc(88vh-130px)] space-y-6 overflow-y-auto px-6 py-5">
        {/* 1. BYOK API Key */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="gemini-api-key-input" className="text-sm font-semibold text-slate-900">
              Google AI Studio API 키 (BYOK)
            </label>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
            >
              무료 API 키 발급 바로가기
            </a>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="gemini-api-key-input"
              type={showKey ? 'text' : 'password'}
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIzaSy... (브라우저 localStorage에만 저장)"
              autoComplete="off"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {showKey ? '숨기기' : '표시'}
            </button>
            <button
              type="button"
              onClick={handleSaveKey}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800"
            >
              {savedNotice ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  저장됨
                </>
              ) : (
                '키 저장'
              )}
            </button>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <div className="space-y-1 leading-relaxed">
              <p className="font-semibold">Zero-PII 개인정보 보호 원칙 적용</p>
              <p>
                API 키는 교사 기기의 브라우저(localStorage)에만 저장되며, Gemini API(
                <code className="rounded bg-emerald-100 px-1 py-0.5">gemini-3.5-flash-lite</code>)에는
                학생 실명·내신 등급·상담 메모가 절대 전송되지 않고 오직 익명 코드(예: S001)와 과목명 목록만 전달됩니다.
              </p>
            </div>
          </div>
        </section>

        {/* 2. 우리 학교 개설 과목 설정 + JSON 팀 공유 */}
        <section className="space-y-3 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <School className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">
                우리 학교 교육과정 개설 과목표
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEditCurriculum('2022')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    editCurriculum === '2022'
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  2022 개정
                </button>
                <button
                  type="button"
                  onClick={() => setEditCurriculum('2015')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    editCurriculum === '2015'
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  2015 개정
                </button>
              </div>
              <button
                type="button"
                onClick={resetDefaults}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                일반고 기본값
              </button>
            </div>
          </div>

          {/* 학교 교육과정 JSON 공유 바 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs">
            <span className="text-blue-900">
              진로부장이 학교 개설 과목표를 JSON으로 내보내 전 학년 담임교사와 공유할 수 있습니다.
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <input
                ref={jsonInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={onExportSchoolCurriculum}
                className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-50"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                JSON 내보내기
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
              >
                <Upload className="h-3 w-3" aria-hidden="true" />
                JSON 불러오기
              </button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600">
            체크 해제된 과목이 학생에게 누락된 경우, 보완 처방에서 자동으로{' '}
            <strong className="font-semibold text-slate-800">
              시도교육청 공동교육과정 · 온라인학교 추천 대상
            </strong>
            으로 분류됩니다. (현재 {currentOffered.length}개 개설 선택)
          </p>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            {SUBJECT_AREAS.map((area) => {
              const items = selectable.filter((s) => s.area === area);
              return (
                <div key={area} className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">{area}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((item) => {
                      const active = offeredSet.has(item.displayName);
                      return (
                        <button
                          key={`${area}-${item.displayName}`}
                          type="button"
                          onClick={() => toggleOffered(item.displayName)}
                          aria-pressed={active}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-blue-300 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-800'
                          }`}
                        >
                          {item.displayName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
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
