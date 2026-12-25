import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Play,
  Plus,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_DEMO_MAJORS,
  SAMPLE_CLASS_BATCH_ROWS,
  SAMPLE_STUDENT_PRESETS,
} from '../constants/demoGuidebookData';
import {
  getSelectableSubjects,
  SUBJECT_AREAS,
} from '../constants/subjectEquivalenceMap';
import { buildSampleClassCsvTemplate } from '../services/export/classCounselCsvExporter';
import type {
  ClassBatchRow,
  CurriculumVersion,
  PrerequisiteWarning,
  StudentSubjectProfile,
} from '../types/majorFit';

interface StudentSubjectPickerProps {
  student: StudentSubjectProfile;
  prerequisiteWarnings: PrerequisiteWarning[];
  onChangeStudent: (next: StudentSubjectProfile) => void;
  onApplySmartPaste: (rawText: string, track: 'completed' | 'planned') => void;
  isDiagnosing: boolean;
  isBatchRunning: boolean;
  onRunDiagnosis: (options?: { forceRefreshStage1?: boolean }) => Promise<void>;
  onUploadClassCsv: (file: File) => Promise<void>;
  onRunSampleClassBatch: (rows: ClassBatchRow[]) => Promise<void>;
}

export function StudentSubjectPicker({
  student,
  prerequisiteWarnings,
  onChangeStudent,
  onApplySmartPaste,
  isDiagnosing,
  isBatchRunning,
  onRunDiagnosis,
  onUploadClassCsv,
  onRunSampleClassBatch,
}: StudentSubjectPickerProps) {
  const [inputMode, setInputMode] = useState<'single' | 'batch'>('single');
  const [subjectTrack, setSubjectTrack] = useState<'completed' | 'planned'>(
    'completed',
  );
  const [secondaryMajorDraft, setSecondaryMajorDraft] = useState('');
  const [customSubjectDraft, setCustomSubjectDraft] = useState('');
  const [showSmartPaste, setShowSmartPaste] = useState(false);
  const [smartPasteText, setSmartPasteText] = useState('');
  const csvInputRef = useRef<HTMLInputElement>(null);

  const selectableSubjects = getSelectableSubjects(student.curriculum);
  const completedSet = new Set(student.completedSubjects);
  const plannedList = student.plannedSubjects ?? [];
  const plannedSet = new Set(plannedList);
  const customList = student.customSubjects ?? [];
  const secondaryMajors = student.secondaryMajors ?? [];

  const toggleSubject = (name: string) => {
    if (subjectTrack === 'completed') {
      const nextCompleted = completedSet.has(name)
        ? student.completedSubjects.filter((s) => s !== name)
        : [...student.completedSubjects, name];
      const nextPlanned = plannedList.filter((s) => s !== name);
      onChangeStudent({
        ...student,
        completedSubjects: nextCompleted,
        plannedSubjects: nextPlanned,
      });
    } else {
      if (completedSet.has(name)) {
        onChangeStudent({
          ...student,
          completedSubjects: student.completedSubjects.filter((s) => s !== name),
          plannedSubjects: [...plannedList, name],
        });
        return;
      }
      const nextPlanned = plannedSet.has(name)
        ? plannedList.filter((s) => s !== name)
        : [...plannedList, name];
      onChangeStudent({
        ...student,
        plannedSubjects: nextPlanned,
      });
    }
  };

  const addCustomSubject = (raw: string) => {
    const clean = raw.trim();
    if (!clean || customList.includes(clean)) return;
    onChangeStudent({
      ...student,
      customSubjects: [...customList, clean],
    });
    setCustomSubjectDraft('');
  };

  const removeCustomSubject = (name: string) => {
    onChangeStudent({
      ...student,
      customSubjects: customList.filter((c) => c !== name),
    });
  };

  const addSecondaryMajor = (raw: string) => {
    const clean = raw.trim();
    if (!clean || clean === student.targetMajor.trim()) return;
    if (secondaryMajors.includes(clean) || secondaryMajors.length >= 2) return;
    onChangeStudent({
      ...student,
      secondaryMajors: [...secondaryMajors, clean],
    });
    setSecondaryMajorDraft('');
  };

  const removeSecondaryMajor = (major: string) => {
    onChangeStudent({
      ...student,
      secondaryMajors: secondaryMajors.filter((m) => m !== major),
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
                const isSelected =
                  student.anonId === preset.profile.anonId &&
                  student.targetMajor === preset.profile.targetMajor;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onChangeStudent({
                        ...preset.profile,
                        completedSubjects: [...preset.profile.completedSubjects],
                        plannedSubjects: [...(preset.profile.plannedSubjects ?? [])],
                        customSubjects: [...(preset.profile.customSubjects ?? [])],
                        secondaryMajors: [...(preset.profile.secondaryMajors ?? [])],
                        pinnedUniversities: [],
                      })
                    }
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

          {/* 1지망 희망 전공 (15개 계열 자동완성) */}
          <div>
            <label htmlFor="target-major" className="block text-[11px] font-medium text-slate-600">
              1지망 희망 전공 계열 / 학과 (샘플 15개 계열 내장)
            </label>
            <input
              id="target-major"
              type="text"
              list="all-majors-datalist"
              value={student.targetMajor}
              onChange={(e) =>
                onChangeStudent({
                  ...student,
                  targetMajor: e.target.value,
                  pinnedUniversities: [],
                })
              }
              placeholder="예: 반도체·전자공학, 약학·생명공학, 미디어·커뮤니케이션"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <datalist id="all-majors-datalist">
              {ALL_DEMO_MAJORS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {ALL_DEMO_MAJORS.slice(0, 8).map((major) => (
                <button
                  key={major}
                  type="button"
                  onClick={() =>
                    onChangeStudent({
                      ...student,
                      targetMajor: major,
                      pinnedUniversities: [],
                    })
                  }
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

          {/* 2·3지망 복수 비교 전공 */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-700">
              <span>2·3지망 동시 비교 전공 (최대 2개)</span>
              <span className="tabular-nums text-slate-400">
                {secondaryMajors.length}/2
              </span>
            </div>
            {secondaryMajors.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {secondaryMajors.map((maj, idx) => (
                  <span
                    key={maj}
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-900"
                  >
                    <span>
                      {idx + 2}지망: {maj}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSecondaryMajor(maj)}
                      aria-label={`${maj} 비교 전공 제거`}
                      className="rounded-full p-0.5 text-indigo-700 hover:bg-indigo-100"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {secondaryMajors.length < 2 && (
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  list="all-majors-datalist"
                  value={secondaryMajorDraft}
                  onChange={(e) => setSecondaryMajorDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSecondaryMajor(secondaryMajorDraft);
                    }
                  }}
                  placeholder="비교할 2·3지망 입력 (예: 수학과·통계학)"
                  aria-label="비교할 2·3지망 전공 입력"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!secondaryMajorDraft.trim()}
                  onClick={() => addSecondaryMajor(secondaryMajorDraft)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  추가
                </button>
              </div>
            )}
          </div>

          {/* 이수 완료 vs 수강 예정 2트랙 + Smart Paste */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSubjectTrack('completed')}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 font-semibold transition-colors ${
                    subjectTrack === 'completed'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  이수 완료 ({student.completedSubjects.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSubjectTrack('planned')}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 font-semibold transition-colors ${
                    subjectTrack === 'planned'
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarClock className="h-3 w-3" aria-hidden="true" />
                  수강 예정 ({plannedList.length})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSmartPaste((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                >
                  <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
                  붙여넣기 인식
                </button>
                {(student.completedSubjects.length > 0 ||
                  plannedList.length > 0 ||
                  customList.length > 0) && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeStudent({
                        ...student,
                        completedSubjects: [],
                        plannedSubjects: [],
                        customSubjects: [],
                      })
                    }
                    className="text-[11px] font-medium text-slate-500 hover:text-rose-700"
                  >
                    초기화
                  </button>
                )}
              </div>
            </div>

            {/* Smart Paste 패널 */}
            {showSmartPaste && (
              <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/50 p-2.5">
                <p className="text-[11px] text-blue-900">
                  NEIS·엑셀에서 복사한 수강 내역을 붙여넣으면 <strong>과목명만 로컬 추출</strong>하고
                  실명·학번·등급은 즉시 폐기합니다.
                </p>
                <textarea
                  rows={2}
                  value={smartPasteText}
                  onChange={(e) => setSmartPasteText(e.target.value)}
                  placeholder="예: 대수  4학점  A / 미적분Ⅰ  미적분Ⅱ  물리학  역학과 에너지"
                  className="w-full resize-none rounded-md border border-blue-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSmartPasteText('');
                      setShowSmartPaste(false);
                    }}
                    className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200/70"
                  >
                    닫기
                  </button>
                  <button
                    type="button"
                    disabled={!smartPasteText.trim()}
                    onClick={() => {
                      onApplySmartPaste(smartPasteText, subjectTrack);
                      setSmartPasteText('');
                      setShowSmartPaste(false);
                    }}
                    className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800 disabled:opacity-45"
                  >
                    {subjectTrack === 'completed' ? '완료 목록에 자동 체크' : '예정 목록에 자동 체크'}
                  </button>
                </div>
              </div>
            )}

            {/* 선수과목 위계 경고 배너 */}
            {prerequisiteWarnings.length > 0 && (
              <div
                role="alert"
                className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-950"
              >
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  교과 위계(선수과목 누락) 주의 ({prerequisiteWarnings.length}건)
                </div>
                {prerequisiteWarnings.map((w) => (
                  <div key={w.subject} className="leading-snug text-amber-900">
                    • <strong>{w.subject}</strong> 선택 시 선수과목{' '}
                    <span className="font-semibold underline">
                      {w.missingPrerequisites.join(', ')}
                    </span>{' '}
                    미포함 — {w.guidance}
                  </div>
                ))}
              </div>
            )}

            {/* 과목 체크박스 목록 */}
            <div className="max-h-64 space-y-3 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              {SUBJECT_AREAS.map((area) => {
                const items = selectableSubjects.filter((s) => s.area === area);
                return (
                  <div key={area} className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600">
                      {area}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((item) => {
                        const isCompleted = completedSet.has(item.displayName);
                        const isPlanned = plannedSet.has(item.displayName);
                        return (
                          <button
                            key={`${area}-${item.displayName}`}
                            type="button"
                            onClick={() => toggleSubject(item.displayName)}
                            aria-pressed={isCompleted || isPlanned}
                            title={
                              item.mappedHint
                                ? `${item.displayName} (${item.mappedHint})`
                                : item.displayName
                            }
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                              isCompleted
                                ? 'border-blue-700 bg-blue-700 text-white'
                                : isPlanned
                                  ? 'border-dashed border-sky-500 bg-sky-50 text-sky-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'
                            }`}
                          >
                            <span>{item.displayName}</span>
                            {isPlanned && (
                              <span className="rounded bg-sky-200/80 px-1 text-[10px] font-semibold text-sky-900">
                                예정
                              </span>
                            )}
                            {item.isSplitGroup && !isPlanned && (
                              <span
                                className={`text-[10px] ${
                                  isCompleted ? 'text-blue-100' : 'text-amber-600'
                                }`}
                                title="2022 분할 과목 (엄격 판정 대상)"
                              >
                                ½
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

            {/* 학교 특색 · 고시외 커스텀 과목 태그 */}
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-2.5">
              <div className="text-[11px] font-medium text-slate-600">
                학교 특색 · 전문교과 커스텀 과목 추가
              </div>
              {customList.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {customList.map((cs) => (
                    <span
                      key={cs}
                      className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-900"
                    >
                      {cs}
                      <button
                        type="button"
                        onClick={() => removeCustomSubject(cs)}
                        aria-label={`${cs} 커스텀 과목 제거`}
                        className="rounded-full p-0.5 hover:bg-teal-100"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customSubjectDraft}
                  onChange={(e) => setCustomSubjectDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomSubject(customSubjectDraft);
                    }
                  }}
                  placeholder="예: 선형대수학, 고급 생명과학 실험, 국제경제"
                  aria-label="커스텀 과목명 입력"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!customSubjectDraft.trim()}
                  onClick={() => addCustomSubject(customSubjectDraft)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  추가
                </button>
              </div>
            </div>
          </div>

          {/* 교사 상담 메모 */}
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
              placeholder="예: 3학년 1학기 전자기와 양자 공동교육과정 신청 안내 및 세특 연계 계획"
              className="mt-1 w-full resize-none rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* 실행 버튼 */}
          <button
            type="button"
            disabled={isDiagnosing}
            onClick={() => onRunDiagnosis({ forceRefreshStage1: false })}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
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
      ) : (
        <div className="mt-3 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-900">
              학급 30명 일괄 진단 &amp; 1p 리포트 일괄 ZIP
            </p>
            <p className="mt-1">
              익명번호(<code className="text-slate-800">S001~S035</code>)와 이수/수강예정
              과목 CSV를 올리면 전공당 Stage 1을 1회만 호출해 캐시하고, 위험 학생 선별·미개설
              과목 수요 집계·개별 <code className="text-slate-800">.hwpx</code> 일괄 ZIP을
              즉시 생성합니다.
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
