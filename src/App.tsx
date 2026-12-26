import { useRef, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Compass,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutGrid,
  School,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ApiSettingsDialog } from './components/ApiSettingsDialog';
import { CounselHistoryDrawer } from './components/CounselHistoryDrawer';
import { GuidebookOverrideEditor } from './components/GuidebookOverrideEditor';
import { GuidebookVaultPanel } from './components/GuidebookVaultPanel';
import { StudentSubjectPicker } from './components/StudentSubjectPicker';
import { ClassCounselTableTab } from './components/tabs/ClassCounselTableTab';
import { Prescription1pTab } from './components/tabs/Prescription1pTab';
import { UniversityMatrixTab } from './components/tabs/UniversityMatrixTab';
import { findDemoStage1ForMajor } from './constants/demoGuidebookData';
import { useMajorFit, type WorkspaceTab } from './hooks/useMajorFit';

const TABS: Array<{ id: WorkspaceTab; label: string; Icon: typeof LayoutGrid }> = [
  { id: 'matrix', label: '대학×과목 충족 매트릭스', Icon: LayoutGrid },
  { id: 'prescription', label: '수강 보완 처방 & 1p 리포트', Icon: FileText },
  { id: 'classTable', label: '학급 전체 진학 상담표', Icon: FileSpreadsheet },
];

export function App() {
  const mf = useMajorFit();
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [overrideEditorOpen, setOverrideEditorOpen] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = TABS.findIndex((t) => t.id === mf.activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (currentIndex + 1) % TABS.length;
      mf.setActiveTab(TABS[next].id);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (currentIndex - 1 + TABS.length) % TABS.length;
      mf.setActiveTab(TABS[prev].id);
      tabRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      mf.setActiveTab(TABS[0].id);
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = TABS.length - 1;
      mf.setActiveTab(TABS[last].id);
      tabRefs.current[last]?.focus();
    }
  };

  const baselineUniversities = findDemoStage1ForMajor(
    mf.report.stage1.targetMajor,
  ).universities;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 상단 컴팩트 앱 바 */}
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-900 text-white">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-950">
                  MajorFit
                </h1>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  고교 진로·진학 교과 이수 적합성 진단기
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Gemini 3.5 Flash-Lite 2단계 분리 파이프라인 (File Search → Code Execution)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
              title="학생 실명·내신 성적·상담 메모는 API로 절대 전송되지 않습니다."
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Zero-PII 보호
            </span>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              상담 이력
              {mf.recentReports.length > 0 && (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] font-bold tabular-nums text-slate-700">
                  {mf.recentReports.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setApiKeyModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                mf.hasApiKey
                  ? mf.isPublicPcMode
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100'
                  : 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {mf.hasApiKey
                ? mf.isPublicPcMode
                  ? 'API 임시 연결 (미저장)'
                  : 'API 연결됨'
                : 'API 키 입력'}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <School className="h-3.5 w-3.5" aria-hidden="true" />
              학교 과목 · 백업
            </button>
          </div>
        </div>
      </header>

      {/* 상태 / 에러 배너 */}
      {(mf.errorMessage || mf.statusMessage) && (
        <div className="no-print mx-auto max-w-[1440px] px-4 pt-3 sm:px-6">
          {mf.errorMessage && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <span>{mf.errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => mf.setErrorMessage('')}
                aria-label="오류 안내 닫기"
                className="rounded p-0.5 text-rose-700 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          {mf.statusMessage && !mf.errorMessage && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-medium text-blue-900"
            >
              {mf.statusMessage}
            </div>
          )}
        </div>
      )}

      {/* 2-Column 메인 워크스페이스 */}
      <main className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(340px,36%)_1fr] lg:items-start">
        {/* 좌측 패널 */}
        <aside className="no-print space-y-4">
          <GuidebookVaultPanel
            hasApiKey={mf.hasApiKey}
            storeName={mf.storeName}
            quota={mf.effectiveQuota}
            guidebooks={mf.guidebooks}
            cachedMajors={mf.cachedMajors}
            guideYearFilter={mf.guideYearFilter}
            isUploading={mf.isUploading}
            isSyncingStore={mf.isSyncingStore}
            onChangeYearFilter={mf.setGuideYearFilter}
            onSyncRemoteStore={mf.syncRemoteStore}
            onUploadPdf={mf.uploadGuidebook}
            onDeleteDoc={mf.removeGuidebook}
            onResetCache={mf.resetMajorCache}
            onOpenSettings={() => setApiKeyModalOpen(true)}
          />

          <StudentSubjectPicker
            student={mf.student}
            prerequisiteWarnings={mf.prerequisiteWarnings}
            onChangeStudent={mf.setStudent}
            onApplySmartPaste={mf.applySmartPasteSubjects}
            isDiagnosing={mf.isDiagnosing}
            isBatchRunning={mf.isBatchRunning}
            onRunDiagnosis={mf.runDiagnosis}
            onUploadClassCsv={mf.importClassCsvFile}
            onRunSampleClassBatch={async (rows) => {
              mf.setActiveTab('classTable');
              await mf.runClassBatchDiagnosis(rows);
            }}
          />
        </aside>

        {/* 우측 3-Tab 진학 진단 워크스페이스 */}
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white">
          <div
            role="tablist"
            aria-label="진학 진단 워크스페이스 탭"
            onKeyDown={handleTabKeyDown}
            className="no-print flex overflow-x-auto border-b border-slate-200 px-2"
          >
            {TABS.map((tab, idx) => {
              const selected = mf.activeTab === tab.id;
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => mf.setActiveTab(tab.id)}
                  className={`flex shrink-0 items-center gap-2 px-4 py-3.5 text-sm font-medium transition-colors ${
                    selected
                      ? 'text-blue-800'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <TabIcon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.id === 'classTable' && mf.classResults.length > 0 && (
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-600">
                      {mf.classResults.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5">
            <div
              role="tabpanel"
              aria-labelledby="tab-matrix"
              hidden={mf.activeTab !== 'matrix'}
            >
              {mf.activeTab === 'matrix' && (
                <UniversityMatrixTab
                  report={mf.report}
                  isLiveMode={mf.isLiveMode}
                  isDiagnosing={mf.isDiagnosing}
                  pinnedUniversities={mf.student.pinnedUniversities ?? []}
                  mediaPreviews={mf.mediaPreviews}
                  loadingMediaId={mf.loadingMediaId}
                  multiMajorItems={mf.multiMajorComparison.items}
                  sharedCoreSubjects={mf.multiMajorComparison.sharedCoreSubjects}
                  onTogglePinUniversity={mf.togglePinnedUniversity}
                  onClearPinnedUniversities={mf.clearPinnedUniversities}
                  onApplyPinnedDiagnosis={() => mf.runDiagnosis()}
                  onOpenOverrideEditor={() => setOverrideEditorOpen(true)}
                  onSwitchPrimaryMajor={(nextMajor) => {
                    const prevPrimary = mf.student.targetMajor;
                    const nextSecondary = [
                      prevPrimary,
                      ...(mf.student.secondaryMajors ?? []).filter(
                        (m) => m !== nextMajor,
                      ),
                    ]
                      .filter((m) => m && m !== nextMajor)
                      .slice(0, 2);
                    const nextProfile = {
                      ...mf.student,
                      targetMajor: nextMajor,
                      secondaryMajors: nextSecondary,
                      pinnedUniversities: [],
                    };
                    mf.setStudent(nextProfile);
                    void mf.runDiagnosis({ overrideProfile: nextProfile });
                  }}
                  onLoadCitationMedia={mf.loadCitationMedia}
                  onForceRefreshStage1={() =>
                    mf.runDiagnosis({ forceRefreshStage1: true })
                  }
                />
              )}
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-prescription"
              hidden={mf.activeTab !== 'prescription'}
            >
              {mf.activeTab === 'prescription' && (
                <Prescription1pTab
                  report={mf.report}
                  includeLocalName={mf.includeLocalNameInExport}
                  headerOptions={mf.reportHeaderOptions}
                  semesterRoadmap={mf.semesterRoadmap}
                  setekBridges={mf.setekBridges}
                  isExportingPng={mf.isExportingPng}
                  onMoveRoadmapSemester={mf.moveRoadmapItemSemester}
                  onToggleIncludeLocalName={mf.setIncludeLocalNameInExport}
                  onChangeHeaderOptions={mf.updateReportHeaderOptions}
                  onDownloadHwpx={mf.downloadHwpxReport}
                  onDownloadHtml={mf.downloadStandaloneHtml}
                  onDownloadPng={mf.downloadSummaryPng}
                />
              )}
            </div>

            <div
              role="tabpanel"
              aria-labelledby="tab-classTable"
              hidden={mf.activeTab !== 'classTable'}
            >
              {mf.activeTab === 'classTable' && (
                <ClassCounselTableTab
                  items={mf.classResults}
                  unmetDemands={mf.unmetDemands}
                  includeLocalName={mf.includeLocalNameInExport}
                  batchZipProgress={mf.batchZipProgress}
                  onToggleIncludeLocalName={mf.setIncludeLocalNameInExport}
                  onDownloadCsv={mf.downloadClassCsv}
                  onDownloadDemandCsv={mf.downloadUnmetDemandCsv}
                  onDownloadBatchZip={mf.downloadBatchHwpxZip}
                  onInspectStudent={mf.openStudentFromClassTable}
                />
              )}
            </div>
          </div>
        </section>
      </main>

      <ApiKeyModal
        open={apiKeyModalOpen}
        onClose={() => setApiKeyModalOpen(false)}
        apiKey={mf.apiKey}
        isPublicPcMode={mf.isPublicPcMode}
        onSaveApiKey={mf.updateApiKey}
        onClearApiKey={mf.clearApiKey}
      />

      <ApiSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        schoolOffered2015={mf.schoolOffered2015}
        schoolOffered2022={mf.schoolOffered2022}
        onSaveSchoolOffered={mf.updateSchoolOffered}
        onApplySchoolOfferedPaste={mf.applySchoolOfferedPaste}
        onExportSchoolCurriculum={mf.exportSchoolCurriculumFile}
        onImportSchoolCurriculum={mf.importSchoolCurriculumFile}
        onExportFullBackup={mf.exportFullBackupFile}
        onImportFullBackup={mf.importFullBackupFile}
      />

      <CounselHistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        reports={mf.recentReports}
        currentReportId={mf.report.id}
        onSelectReport={mf.selectReportFromHistory}
        onDeleteReport={mf.removeReportFromHistory}
      />

      <GuidebookOverrideEditor
        open={overrideEditorOpen}
        onClose={() => setOverrideEditorOpen(false)}
        stage1={mf.report.stage1}
        baselineUniversities={baselineUniversities}
        onSaveOverride={mf.saveGuidebookOverride}
        onResetOverride={mf.resetGuidebookOverride}
      />
    </div>
  );
}

export default App;
