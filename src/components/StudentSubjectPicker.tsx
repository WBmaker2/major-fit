import { useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Play,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  SAMPLE_CLASS_BATCH_ROWS,
  SAMPLE_STUDENT_PRESETS,
} from '../constants/demoGuidebookData';
import {
  getSelectableSubjects,
  POPULAR_MAJORS,
  SUBJECT_AREAS,
} from '../constants/subjectEquivalenceMap';
import { buildSampleClassCsvTemplate } from '../services/export/classCounselCsvExporter';
import type {
  ClassBatchRow,
  CurriculumVersion,
  StudentSubjectProfile,
} from '../types/majorFit';

interface StudentSubjectPickerProps {
  student: StudentSubjectProfile;
  onChangeStudent: (next: StudentSubjectProfile) => void;
  isDiagnosing: boolean;
  isBatchRunning: boolean;
  onRunDiagnosis: (options?: { forceRefreshStage1?: boolean }) => Promise<void>;
  onUploadClassCsv: (file: File) => Promise<void>;
  onRunSampleClassBatch: (rows: ClassBatchRow[]) => Promise<void>;
}

export function StudentSubjectPicker({
  student,
  onChangeStudent,
  isDiagnosing,
  isBatchRunning,
  onRunDiagnosis,
  onUploadClassCsv,
  onRunSampleClassBatch,
}: StudentSubjectPickerProps) {
  const [inputMode, setInputMode] = useState<'single' | 'batch'>('single');
  const csvInputRef = useRef<HTMLInputElement>(null);

  const selectableSubjects = getSelectableSubjects(student.curriculum);
  const selectedSet = new Set(student.completedSubjects);

  const toggleSubject = (name: string) => {
    const nextSubjects = selectedSet.has(name)
      ? student.completedSubjects.filter((s) => s !== name)
      : [...student.completedSubjects, name];
    onChangeStudent({
      ...student,
      completedSubjects: nextSubjects,
    });
  };

  const switchCurriculum = (nextCurr: CurriculumVersion) => {
    if (nextCurr === student.curriculum) return;
    onChangeStudent({
      ...student,
      curriculum: nextCurr,
    });
  };

  const handleDownloadCsvTemplate = () => {
    const csv = buildSampleClassCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MajorFit_학급과목_입력양식.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadClassCsv(file);
    if (csvInputRef.current) csvInputRef.current.value = '';
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            익명 학생 과목 &amp; 희망 전공 입력
          </h2>
        </div>
        <div className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setInputMode('single')}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
              inputMode === 'single'
                ? 'bg-white text-blue-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            단건 상담
          </button>
          <button
            type="button"
            onClick={() => setInputMode('batch')}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
              inputMode === 'batch'
                ? 'bg-white text-blue-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            학급 CSV
          </button>
        </div>
      </div>

      {inputMode === 'single' ? (
        <div className="mt-3 space-y-3.5">
          {/* 빠른 가상 학생 프리셋 */}
          <div>
            <div className="mb-1.5 text-[11px] font-medium text-slate-500">
              상담 시나리오 프리셋
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SAMPLE_STUDENT_PRESETS.map((preset) => {
                const isSelected = student.anonId === preset.profile.anonId &&
                  student.targetMajor === preset.profile.targetMajor;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeStudent({ ...preset.profile })}
                    title={preset.description}
                    className={`truncate rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'border-blue-300 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 익명 코드 / 로컬 실명 / 교육과정 */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="anon-id" className="block text-[11px] font-medium text-slate-600">
                익명 코드 (API용)
              </label>
              <input
                id="anon-id"
                type="text"
                value={student.anonId}
                onChange={(e) =>
                  onChangeStudent({ ...student, anonId: e.target.value })
                }
                placeholder="S001"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="local-name" className="block text-[11px] font-medium text-slate-600">
                로컬 실명 (미전송)
              </label>
              <input
                id="local-name"
                type="text"
                value={student.localDisplayName ?? ''}
                onChange={(e) =>
                  onChangeStudent({
                    ...student,
                    localDisplayName: e.target.value,
                  })
                }
                placeholder="출력 시만 결합"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-600">
                교육과정
              </span>
              <div className="mt-1 grid grid-cols-2 rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => switchCurriculum('2022')}
                  className={`rounded-md py-1 font-medium transition-colors ${
                    student.curriculum === '2022'
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  2022
                </button>
                <button
                  type="button"
                  onClick={() => switchCurriculum('2015')}
                  className={`rounded-md py-1 font-medium transition-colors ${
                    student.curriculum === '2015'
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  2015
                </button>
              </div>
            </div>
          </div>

          {/* 희망 전공 */}
          <div>
            <label htmlFor="target-major" className="block text-[11px] font-medium text-slate-600">
              희망 전공 계열 / 학과
            </label>
            <input
              id="target-major"
              type="text"
              value={student.targetMajor}
              onChange={(e) =>
                onChangeStudent({ ...student, targetMajor: e.target.value })
              }
              placeholder="예: 반도체·전자공학, 컴퓨터공학, 의예과"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {POPULAR_MAJORS.slice(0, 6).map((major) => (
                <button
                  key={major}
                  type="button"
                  onClick={() => onChangeStudent({ ...student, targetMajor: major })}
                  className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                    student.targetMajor === major
                      ? 'border-blue-300 bg-blue-50 font-semibold text-blue-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {major}
                </button>
              ))}
            </div>
          </div>

          {/* 과목 체크박스 */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                이수 완료 · 선택 예정 과목 ({student.completedSubjects.length}과목)
              </span>
              {student.completedSubjects.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeStudent({ ...student, completedSubjects: [] })
                  }
                  className="text-[11px] font-medium text-slate-500 hover:text-rose-700"
                >
                  선택 초기화
                </button>
              )}
            </div>

            <div className="max-h-72 space-y-3 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              {SUBJECT_AREAS.map((area) => {
                const items = selectableSubjects.filter((s) => s.area === area);
                return (
                  <div key={area} className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600">
                      {area}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((item) => {
                        const checked = selectedSet.has(item.displayName);
                        return (
                          <button
                            key={`${area}-${item.displayName}`}
                            type="button"
                            onClick={() => toggleSubject(item.displayName)}
                            aria-pressed={checked}
                            title={item.mappedHint || item.displayName}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                              checked
                                ? 'border-blue-600 bg-blue-700 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'
                            }`}
                          >
                            <span>{item.displayName}</span>
                            {item.mappedHint && (
                              <span
                                className={`text-[10px] ${
                                  checked ? 'text-blue-100' : 'text-slate-400'
                                }`}
                              >
                                ↔
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500">
              ↔ 표시 과목은 2015↔2022 개정 교육과정 동등 과목(예: 미적분Ⅱ ↔ 미적분, 역학과 에너지 ↔ 물리학Ⅱ)으로 자동 정규화 대조됩니다.
            </p>
          </div>

          {/* 교사 상담 메모 (로컬 전용) */}
          <div>
            <label htmlFor="counselor-memo" className="block text-[11px] font-medium text-slate-600">
              교사 상담 소견 메모 (1p 리포트 하단 반영 · API 미전송)
            </label>
            <textarea
              id="counselor-memo"
              rows={2}
              value={student.counselorMemo ?? ''}
              onChange={(e) =>
                onChangeStudent({ ...student, counselorMemo: e.target.value })
              }
              placeholder="예: 3학년 1학기 물리학Ⅱ 공동교육과정 신청 안내 및 세특 연계 계획"
              className="mt-1 w-full resize-none rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* 실행 버튼 */}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isDiagnosing}
              onClick={() => onRunDiagnosis({ forceRefreshStage1: false })}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDiagnosing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  2단계 파이프라인 진단 중...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  전공 적합성 진단 실행
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-900">
              학급 30명 일괄 진단 (전공 기준 캐시 절약)
            </p>
            <p className="mt-1">
              익명번호(<code className="text-slate-800">S001~S035</code>)와 과목 목록이 담긴 CSV를 올리면
              전공당 Stage 1을 1회만 호출해 IndexedDB에 캐시하고 전 학급의 핵심권장 누락 위험 학생을
              즉시 선별합니다.
            </p>
          </div>

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileChange}
            className="hidden"
          />

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={isBatchRunning}
              onClick={() => csvInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              {isBatchRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  학급 일괄 대조 실행 중...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                  학급 CSV 업로드 &amp; 일괄 진단
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                입력 CSV 양식
              </button>
              <button
                type="button"
                disabled={isBatchRunning}
                onClick={() => onRunSampleClassBatch(SAMPLE_CLASS_BATCH_ROWS)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                샘플 8명 실행
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
