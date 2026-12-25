import { useRef, useState } from 'react';
import {
  BookOpenCheck,
  Database,
  FileText,
  HardDrive,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { StoreQuotaSummary } from '../services/gemini/guidebookStoreService';
import type { GuidebookDoc } from '../types/majorFit';

interface GuidebookVaultPanelProps {
  hasApiKey: boolean;
  quota: StoreQuotaSummary;
  guidebooks: GuidebookDoc[];
  cachedMajors: string[];
  isUploading: boolean;
  onUploadPdf: (
    file: File,
    meta: { displayName: string; year: number; issuer: string },
  ) => Promise<void>;
  onDeleteDoc: (doc: GuidebookDoc) => Promise<void>;
  onResetCache: () => Promise<void>;
  onOpenSettings: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function GuidebookVaultPanel({
  hasApiKey,
  quota,
  guidebooks,
  cachedMajors,
  isUploading,
  onUploadPdf,
  onDeleteDoc,
  onResetCache,
  onOpenSettings,
}: GuidebookVaultPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [year, setYear] = useState<number>(2026);
  const [issuer, setIssuer] = useState<string>('서울대·경희대 등');
  const [displayName, setDisplayName] = useState<string>('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadPdf(file, {
      displayName: displayName.trim() || file.name.replace(/\.pdf$/i, ''),
      year,
      issuer,
    });
    setDisplayName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpenCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            대학 권장 과목 가이드북 서고
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            guidebooks.length > 0 && hasApiKey
              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
          }`}
        >
          <Database className="h-3 w-3" aria-hidden="true" />
          {guidebooks.length > 0 && hasApiKey
            ? `File Search ${guidebooks.length}권 색인`
            : '체험 샘플 기준 동작 중'}
        </span>
      </div>

      {/* 1GB 무료 용량 게이지 */}
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <HardDrive className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            영구 File Search Store (무료 1 GB)
          </span>
          <span className="font-semibold tabular-nums text-slate-800">
            {formatBytes(quota.sizeBytes)} / 1.00 GB ({quota.usagePercent}%)
          </span>
        </div>
        <div
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuenow={quota.usagePercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="가이드북 서고 무료 1GB 용량 사용률"
        >
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-200"
            style={{ width: `${Math.max(quota.sizeBytes > 0 ? 2 : 0, quota.usagePercent)}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          48시간 만료 없이 영구 보관 · <code className="text-slate-700">gemini-embedding-2</code> 멀티모달 표·텍스트 자동 색인
        </p>
      </div>

      {/* PDF 업로드 입력 */}
      <div className="mt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="guide-year" className="block text-[11px] font-medium text-slate-600">
              기준 연도
            </label>
            <input
              id="guide-year"
              type="number"
              min={2022}
              max={2032}
              value={year}
              onChange={(e) => setYear(Number(e.target.value) || 2026)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="guide-issuer" className="block text-[11px] font-medium text-slate-600">
              발행 대학 / 교육청
            </label>
            <input
              id="guide-issuer"
              type="text"
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              placeholder="예: 경희대, 서울시교육청"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="가이드북 별칭 (비워두면 PDF 파일명 사용)"
          aria-label="가이드북 별칭"
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
          className="hidden"
        />

        {hasApiKey ? (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                PDF 색인 업로드 중...
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                대학 권장 과목 가이드북 PDF 영구 색인
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-800"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            API 키 연결 후 실제 대학 PDF 가이드북 색인하기
          </button>
        )}
      </div>

      {/* 색인된 문서 목록 */}
      {guidebooks.length > 0 && (
        <ul className="mt-3 space-y-1.5" aria-label="색인된 가이드북 PDF 목록">
          {guidebooks.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                  <span className="truncate font-medium text-slate-900">
                    {doc.displayName}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                  <span>{doc.year}학년도</span>
                  <span>·</span>
                  <span className="truncate">{doc.issuer}</span>
                  <span>·</span>
                  <span>{formatBytes(doc.sizeBytes)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteDoc(doc)}
                aria-label={`${doc.displayName} 삭제`}
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 전공별 로컬 캐시 상태 */}
      {cachedMajors.length > 0 && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
          <span className="truncate">
            전공 기준 캐시 {cachedMajors.length}건 ({cachedMajors.slice(0, 2).join(', ')}
            {cachedMajors.length > 2 ? ' 외' : ''})
          </span>
          <button
            type="button"
            onClick={onResetCache}
            className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-500 hover:text-slate-900"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            캐시 비우기
          </button>
        </div>
      )}
    </section>
  );
}
