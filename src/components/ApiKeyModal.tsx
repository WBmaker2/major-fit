import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MonitorOff,
  PlugZap,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  testGeminiApiKey,
  type ApiKeyTestResult,
} from '../services/gemini/geminiClient';

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  isPublicPcMode: boolean;
  onSaveApiKey: (key: string, doNotPersist: boolean) => void;
  onClearApiKey: () => void;
}

export function ApiKeyModal({
  open,
  onClose,
  apiKey,
  isPublicPcMode,
  onSaveApiKey,
  onClearApiKey,
}: ApiKeyModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draftKey, setDraftKey] = useState(apiKey);
  const [doNotPersist, setDoNotPersist] = useState(isPublicPcMode);
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ApiKeyTestResult | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (open) {
      setDraftKey(apiKey);
      setDoNotPersist(isPublicPcMode);
      setTestResult(null);
      setSavedNotice(false);
    }
  }, [open, apiKey, isPublicPcMode]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Safari fallback for closedby="any" light dismiss (Modern Web Guidance)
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

  const handleTestKey = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await testGeminiApiKey(draftKey);
      setTestResult(res);
    } finally {
      setIsTesting(false);
    }
  };

  const handleApply = () => {
    onSaveApiKey(draftKey, doNotPersist);
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      dialogRef.current?.close();
    }, 600);
  };

  const handleClear = () => {
    setDraftKey('');
    setTestResult(null);
    onClearApiKey();
  };

  return (
    <dialog
      ref={dialogRef}
      className="mf-apikey-dialog"
      aria-labelledby="apikey-modal-title"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {/* 헤더 */}
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-blue-200">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h1 id="apikey-modal-title" className="text-base font-bold text-slate-900">
              Gemini API 키 설정 (BYOK)
            </h1>
            <p className="text-[11px] text-slate-500">
              대학 가이드북 PDF File Search · Python Code Execution 연동
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="API 키 설정 창 닫기"
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* 본문 */}
      <div className="space-y-4 px-5 py-4">
        {/* 1. API 키 생성 바로가기 배너 */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-blue-950">
              API 키가 없으신가요? Google AI Studio에서 무료로 발급할 수 있습니다.
            </p>
            <p className="text-[11px] text-blue-800">
              Google 로그인 → Create API key → 복사 후 아래 입력란에 붙여넣기
            </p>
          </div>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
          >
            API 키 발급받기
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        {/* 2. API 키 입력 + 표시/숨기기 + 연결 테스트 */}
        <div className="space-y-2">
          <label
            htmlFor="modal-gemini-api-key"
            className="block text-xs font-semibold text-slate-800"
          >
            Google AI Studio API 키
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                id="modal-gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => {
                  setDraftKey(e.target.value);
                  if (testResult) setTestResult(null);
                }}
                placeholder="AIzaSy..."
                autoComplete="off"
                spellCheck={false}
                autoFocus
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'API 키 숨기기' : 'API 키 표시'}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <button
              type="button"
              disabled={isTesting || !draftKey.trim()}
              onClick={handleTestKey}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isTesting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" aria-hidden="true" />
                  테스트 중...
                </>
              ) : (
                <>
                  <PlugZap className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  연결 테스트
                </>
              )}
            </button>
          </div>

          {/* 연결 테스트 결과 피드백 */}
          {testResult && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              )}
              <span className="leading-relaxed font-medium">{testResult.message}</span>
            </div>
          )}
        </div>

        {/* 3. 공용 PC 미저장 체크박스 */}
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950 transition-colors hover:bg-amber-50">
          <input
            type="checkbox"
            checked={doNotPersist}
            onChange={(e) => setDoNotPersist(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-amber-400 text-blue-700"
          />
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 font-semibold text-amber-950">
              <MonitorOff className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              공용 PC 사용 중 — 브라우저에 API 키를 저장하지 않음
            </div>
            <p className="text-[11px] leading-relaxed text-amber-900/90">
              체크하면 <code className="rounded bg-amber-100 px-1">localStorage</code>에 키를
              저장하지 않고(기존 저장 키도 즉시 삭제) 현재 브라우저 탭 메모리에만 임시 보관합니다.
              탭을 닫거나 새로고침하면 키가 완전히 사라집니다.
            </p>
          </div>
        </label>

        {/* 4. Zero-PII 보안 안내 */}
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-[11px] text-emerald-900">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Zero-PII 원칙:</strong> API 키는 Google 서버로 직접 통신하며, 학생 실명·내신
            등급·상담 메모는 전송되지 않고 익명 코드와 과목명만 전달됩니다.
          </p>
        </div>
      </div>

      {/* 하단 액션 바 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <div>
          {apiKey && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              저장된 키 삭제
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            취소
          </button>
          <button
            type="button"
            disabled={!draftKey.trim()}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savedNotice ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                적용 완료
              </>
            ) : doNotPersist ? (
              '이번 세션에만 임시 적용'
            ) : (
              'API 키 저장 및 적용'
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
}
