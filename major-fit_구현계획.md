# 🎯 MajorFit (`major-fit`) — 고교 진로·진학용 대학별 전공 권장 과목 대조 & 교과 이수 적합성 진단기 구현 계획서

> [!NOTE]
> **프로젝트 개요**: Google AI Studio 무료 API 키(BYOK)와 **`gemini-3.5-flash-lite`** 모델의 **File Search Store(대학별 전공 연계 권장 과목 가이드북 PDF 영구 색인) + `Code Execution`(이수·선택 과목 대비 핵심권장 과목 100% 대조)**을 결합하여, 고교 진로·진학 상담 시 익명 학생의 이수·선택 과목 목록을 공식 가이드북 원문 근거(`file_citation`)와 대조해 **전공별 핵심권장 과목 충족률, 누락 필수 과목 경고, 공동교육과정·온라인학교 보완 과목 추천안**을 도출하고 **진학 상담용 1페이지 리포트(`.hwpx`)**로 출력하는 **Vite + React + TypeScript 기반 고교 진학 상담 웹앱**입니다.
>
> * **영어 프로젝트명**: `MajorFit`
> * **권장 프로젝트 폴더명**: `major-fit`

> [!IMPORTANT]
> **공식 Gemini API 도구 제약 준수 (`file_search` + `code_execution` 2단계 분리)**
> * 공식 문서상 **`file_search` 도구는 `code_execution`이나 `google_search`와 단일 API 호출 안에서 결합할 수 없습니다.**
> * 따라서 본 설계는 **Stage 1(`file_search` 단독 + `response_format` JSON으로 가이드북에서 대학·전공별 핵심권장/권장 과목 + `file_citation` 추출)** → **Stage 2(로컬 2015/2022 개정 과목명 정규화 + `code_execution`으로 익명 학생 이수 과목 대비 충족률·누락 과목·보완안 정밀 산출)**의 **2단계 분리 파이프라인**을 엄격히 준수합니다.

---

## 1. 기획 목표 및 진학 상담 현장 가치

* **대상 사용자**: 고등학교 진로진학상담교사, 1~3학년 담임교사, 고교학점제 수강신청 지도 교사
* **해결하는 현장 Pain Point**:
  1. **수백 쪽 대학 가이드북 수작업 대조 피로**: 서울대·경희대·고려대·연세대·성균관대·중앙대 등 주요 대학 및 시도교육청이 발간하는 「전공 연계 교과이수 과목 안내서」 PDF(수백 쪽)를 학생 30명 상담 때마다 매번 뒤지며 과목 충족 여부를 확인하는 부담.
  2. **2015 개정 ↔ 2022 개정 과목명 변화 혼선**: `미적분` ↔ `미적분Ⅱ`, `물리학Ⅰ/Ⅱ` ↔ `역학과 에너지 / 전자기와 양자` 등 교육과정 전환기 과목명 매핑 실수로 잘못된 이수 안내를 할 위험.
  3. **상담 기록의 즉각적 문서화**: 학생·학부모 진로 상담 직후 "현재 충족률 + 꼭 챙겨야 할 보완 과목 + 학교 미개설 시 공동교육과정 대안"이 담긴 **1페이지 맞춤 상담 리포트(`.hwpx`/A4 인쇄)**를 바로 건네줄 수 있는 도구 필요.

---

## 2. 시스템 아키텍처 및 기술 스택 (Vite + React + TypeScript)

```mermaid
flowchart TD
    subgraph Client["🖥️ major-fit (Vite + React + TypeScript Zero-PII BYOK SPA)"]
        Vault["📚 대학 권장 과목 가이드북 서고 UI<br/>교육청·대학 PDF 영구 색인 · 1GB 용량 게이지 · 연도 메타데이터"]
        Input["🎓 익명 학생 과목 & 희망 전공 입력<br/>단일 상담(과목 체크박스) · 학급 일괄(익명 CSV: S001~S35)"]
        Norm["🔄 2015↔2022 개정 과목명 정규화 매퍼<br/>(subjectEquivalenceMap.ts: 물리학Ⅰ↔물리학 등 동등 매핑)"]
        Match["🧮 로컬 결정론적 과목 대조기 (subjectMatcher.ts)<br/>핵심권장/권장 충족률(%) · 누락 과목 목록 100% 정확 검산"]
        Dash["📊 3-Tab 진학 적합성 진단 대시보드<br/>대학·전공 매트릭스 · 원문 근거(file_citation) · 학급 일괄 상담표"]
        Export["📦 상담 리포트 출력 엔진<br/>학생 상담용 1p 리포트 .hwpx · 학급 진학 상담 요약 CSV · A4 인쇄"]
        DB[("💾 IndexedDB & localStorage<br/>API 키 · File Search Store ID · 전공별 추출 기준 캐시")]
    end

    subgraph Gemini["⚡ Gemini 3.5 Flash-Lite 2단계 분리 파이프라인 (file_search 제약 준수)"]
        Store[("🗄️ Gemini File Search Store<br/>대학 권장 과목 PDF 영구 색인 (무료 1GB, 48h 만료 없음)<br/>gemini-embedding-2 멀티모달 표·텍스트 임베딩")]
        S1["Stage 1: 가이드북 권장 과목 & 원문 출처 추출<br/>tools: file_search 단독 + JSON Schema · thinking: minimal<br/>대학/전공별 핵심권장 · 권장 과목 + file_citation(media_id 포함)"]
        S2["Stage 2: 이수 적합성 검산 & 보완 과목 처방<br/>tools: code_execution · thinking: medium/high · JSON Schema<br/>충족률 검산 · 미개설 과목 공동교육과정/온라인학교 대안 제시"]
    end

    Vault -->|"PDF 원본"| Store
    Input -->|"희망 전공·대학군"| S1
    Store <--> S1
    S1 -->|"권장 과목 기준 + file_citation"| Norm
    Input -->|"익명 과목 목록"| Norm --> Match --> S2 --> Dash --> Export
    S1 -->|"기준 캐시(재검색 절약)"| DB
    Dash <--> DB
```

### 핵심 기술 스택

| 영역 | 기술 / 라이브러리 | 선정 이유 |
| :--- | :--- | :--- |
| **프레임워크 / 빌드** | **Vite 6 + React 19 + TypeScript** | 과목 매트릭스 필터링, 단건/학급 일괄 상담 UI, GitHub Pages 배포 |
| **스타일링** | **Tailwind CSS v4** + `lucide-react` | 핵심권장 충족(초록)/권장 보완(노랑)/핵심 누락(빨강) 매트릭스 및 1p A4 인쇄 |
| **Gemini API 연동** | **`@google/genai` (Interactions + File Search API)** | `gemini-3.5-flash-lite`, `file_search`(`file_citation`, `media_id`), `code_execution`, `response_format` |
| **과목 매핑 / 저장** | **2015↔2022 과목 동등성 사전** + **`idb`** + **`papaparse`** | 교육과정 개정 과목명 오판 방지, 전공별 추출 기준 로컬 캐싱으로 무료 한도 절약 |
| **`.hwpx` 출력 / 스키마** | **`jszip`** (OWPML `.hwpx` 1p 리포트) + **Zod** | 상담 후 학생·학부모 배부용 1페이지 진단 리포트 `.hwpx` 생성 및 근거 스키마 검증 |
| **테스트** | **Vitest** + **Playwright** | 과목명 정규화, 충족률 계산, `file_citation` 파싱, Zero-PII, HWPX 1p 리포트 검증 |

---

## 3. `gemini-3.5-flash-lite` 2단계 분리 파이프라인 상세 설계

> [!IMPORTANT]
> **환각(권장 과목 날조) 방지 & 무료 티어 캐싱 전략**
> * **가이드북 근거 강제 (`NOT_IN_GUIDE`)**: 업로드된 가이드북 PDF에 명시되지 않은 대학·학과의 권장 과목은 절대 추측하지 않고 `foundInGuide: false`로 표기하며, 추출된 모든 기준에는 **`file_citation` (`file_name`, `source`, 표 이미지 `media_id`)**을 함께 제시합니다.
> * **전공 기준 로컬 캐싱**: 같은 학급에서 `컴퓨터공학`, `경영학`, `간호학`을 희망하는 학생이 10명이어도 Stage 1(`file_search`)은 전공당 1회만 호출해 `IndexedDB`에 캐시하고, 나머지 학생은 로컬 `subjectMatcher` + Stage 2로 즉시 진단합니다.
> * **Zero-PII 원칙**: 학생 실명·내신 등급/원점수는 API에 전송하지 않고 오직 익명 코드(`S001`)와 이수·선택 과목명 목록만 전달합니다. (구형 파라미터 `temperature`, `top_p`, `top_k` 미사용)

### 3.1. 단계별 API 호출 시퀀스

```mermaid
sequenceDiagram
    autonumber
    actor Counselor as 진로진학·담임 교사
    participant App as major-fit 앱 (Zero-PII)
    participant S1 as Stage 1: 가이드북 기준 추출<br/>(file_search 단독 + JSON)
    participant S2 as Stage 2: 적합성 검산 & 보완 처방<br/>(code_execution + medium)

    Counselor->>App: 대학 권장 과목 가이드북 PDF 색인 (최초 1회, File Search Store)
    Counselor->>App: 익명 학생 과목 목록 + 희망 전공(예: 반도체·전자공학) + 학교 개설 과목표 입력
    alt 로컬 캐시에 해당 전공 가이드북 기준 없음
        App->>S1: 희망 전공 핵심권장·권장 과목 추출 (tools: file_search 단독)
        S1-->>App: 대학별 핵심권장·권장 과목 JSON + file_citation (media_id 포함)
        App->>App: IndexedDB에 전공 기준 캐싱
    end
    App->>App: subjectEquivalenceMap(2015↔2022 정규화) + subjectMatcher.ts 100% 결정론적 대조
    App->>S2: 대조 결과(충족/누락 과목) + 우리 학교 개설 과목 목록 + code_execution
    S2-->>App: 충족률 검산 · 다음 학기 필수 수강 추천 · 공동교육과정/온라인학교 보완안 JSON
    App-->>Counselor: 전공 적합성 매트릭스 · 가이드북 원문 출처 패널 · 1p 상담 리포트(.hwpx) 활성화
```

### 3.2. 핵심 Interactions API 요청 코드 스니펫

```typescript
// Stage 1: File Search Store에서 대학·전공별 핵심권장·권장 과목 추출 (file_search 단독!)
const stage1Response = await ai.interactions.create({
  model: "gemini-3.5-flash-lite",
  input: `희망 전공 계열/학과: "${targetMajor}"
업로드된 대학별 전공 연계 교과이수 가이드북 PDF에서 "${targetMajor}"과 관련된 대학별 핵심권장 과목(coreRecommended)과 권장 과목(recommended)을 빠짐없이 추출해 JSON으로 정리해줘.
- 가이드북에 명시되지 않은 대학이나 과목은 절대 추측하지 말 것.
- 수학·과학·사회 등 교과군과 선택 조건(예: "물리학Ⅱ, 화학Ⅱ 중 1과목 이상")을 exactRuleText에 원문 그대로 기록해줘.`,
  tools: [
    {
      type: "file_search",
      file_search_store_names: [guidebookStoreName],
    },
  ],
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: majorRequirementsJsonSchema,
  },
  generation_config: { thinking_level: "minimal" },
});
```

```typescript
// Stage 2: 이수 적합성 검산 및 보완 수강 처방 (code_execution 단독 + JSON)
const stage2Response = await ai.interactions.create({
  model: "gemini-3.5-flash-lite",
  input: `익명 학생(${studentAnonId})의 이수·선택 예정 과목과 대학별 권장 과목 대조 결과를 바탕으로
Python code_execution으로 대학별 핵심권장 충족률과 전체 권장 충족률을 검산하고,
누락된 핵심권장 과목을 ① 우리 학교 개설 과목에서 보완할 수 있는지, ② 미개설 시 시도교육청 공동교육과정·온라인학교로 이수해야 하는지 구체적 수강 전략을 JSON으로 작성해줘.

입력 데이터:
${JSON.stringify({ normalizedStudentSubjects, schoolOfferedSubjects, extractedRequirements, localMatchResult })}`,
  tools: [{ type: "code_execution" }],
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: majorFitPrescriptionJsonSchema,
  },
  generation_config: { thinking_level: "medium" },
});
```

---

## 4. 출력 엔진 설계 (진학 상담용 1페이지 리포트 `.hwpx` & 학급 요약 CSV)

* **진학 상담용 1페이지 적합성 리포트 `.hwpx` (`majorFitHwpxBuilder.ts`)**:
  * `JSZip` + `mimetype` 무압축(`STORE`) 최우선 기록, A4 세로 1페이지 압축 레이아웃, XML 특수문자 이스케이프.
  * ① 학생 익명/로컬 실명 헤더 및 희망 전공 계열, ② **대학별 핵심권장·권장 과목 충족 현황 표(`<hp:tbl>`: 대학명 | 핵심권장 충족 | 누락 과목 | 충족률)**, ③ **다음 학기 보완 수강 추천(교내 개설 vs 공동교육과정/온라인학교)**, ④ 하단 가이드북 원문 출처(`file_citation` 파일명·기준 연도) 및 교사 상담 소견란.
* **학급 일괄 상담 요약 CSV**: 30명 학급 CSV를 한 번에 진단한 뒤 `익명번호(로컬 실명 재결합) | 희망 전공 | 평균 핵심충족률 | 최우선 보완 과목` UTF-8 BOM CSV 출력.

---

## 5. UI/UX 화면 구성 명세 및 프로젝트 디렉토리 구조 (`major-fit/`)

### 화면 레이아웃
* **좌측 가이드북 서고 & 과목 입력 패널 (35%)**: 색인된 대학 가이드북 PDF 목록(1 GB 무료 용량 게이지), 2015/2022 교육과정 토글, 학생 이수·선택 과목 체크박스(또는 학급 일괄 CSV 업로드)
* **우측 3-Tab 진학 진단 워크스페이스 (65%)**:
  * **탭 1 — 대학×과목 충족 매트릭스**: 희망 전공 기준 대학별 핵심권장 충족률 신호등 카드, 누락 과목 빨간 칩, **원문 가이드북 출처(`file_citation` & 표 이미지 `media_id` 미리보기)**
  * **탭 2 — 수강 보완 처방 & 상담 1p 미리보기**: 교내 추가 수강 가능 과목 vs 공동교육과정/온라인학교 추천 과목 + `[📄 1p 상담 리포트 .hwpx]` · `[🖨️ A4 인쇄]`
  * **탭 3 — 학급 전체 진학 상담 요약표**: 핵심권장 과목 누락 위험 학생 필터링 + `[📊 학급 상담 CSV]`

### 프로젝트 디렉토리 구조

```text
major-fit/
├── index.html
├── package.json                        # react, vite, tailwindcss, @google/genai, zod, papaparse, jszip, idb, lucide-react, vitest
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── types/
    │   └── majorFit.ts                 # GuidebookDoc, MajorRequirement, StudentSubjectProfile, FitDiagnosisReport
    ├── constants/
    │   └── subjectEquivalenceMap.ts    # 2015↔2022 개정 고교 선택과목 동등성·정규화 매핑 사전
    ├── schemas/
    │   └── majorFitSchemas.ts          # Stage 1·2 JSON Schema & Zod 검증기
    ├── services/
    │   ├── matcher/
    │   │   └── subjectMatcher.ts       # 과목명 정규화, "택1/택2" 조건 파싱, 핵심권장 충족률 결정론적 계산
    │   ├── gemini/
    │   │   ├── geminiClient.ts         # @google/genai 래퍼, 429 순차 폴백
    │   │   ├── guidebookStoreService.ts # FileSearchStore 생성/업로드 폴링/media_id 다운로드/file_citation 파서
    │   │   └── majorFitPipeline.ts     # Stage 1(file_search 단독) → Stage 2(code_execution 단독) 2단계 분리
    │   ├── export/
    │   │   ├── majorFitHwpxBuilder.ts  # 1페이지 진학 상담 리포트 .hwpx 빌더 (mimetype STORE)
    │   │   ├── classCounselCsvExporter.ts
    │   │   └── templates/              # containerXml.ts, contentHpf.ts, headerXml.ts, report1pSectionXml.ts
    │   └── storage/
    │       └── majorFitDb.ts           # IndexedDB 가이드북 Store ID · 전공별 기준 캐시 보관
    ├── hooks/
    │   └── useMajorFit.ts
    ├── components/
    │   ├── GuidebookVaultPanel.tsx     # PDF 업로드 · 1GB 용량 게이지 · 연도 메타 표시
    │   ├── StudentSubjectPicker.tsx    # 단건 과목 체크박스 & 학급 일괄 CSV 업로드
    │   └── tabs/
    │       ├── UniversityMatrixTab.tsx # 대학×과목 충족 매트릭스 + file_citation/media_id 출처 미리보기
    │       ├── Prescription1pTab.tsx   # 보완 수강 처방 & 1p 리포트 .hwpx/A4 인쇄
    │       └── ClassCounselTableTab.tsx # 학급 일괄 위험 학생 필터 & CSV
    └── __tests__/
        ├── subjectMatcher.test.ts      # 2015↔2022 동등 과목 매칭 및 "2과목 중 택1" 조건 충족 정확도 테스트
        ├── citationParser.test.ts      # file_citation 및 media_id 추출 테스트
        └── majorFitHwpxBuilder.test.ts # 1p 리포트 .hwpx ZIP 구조(mimetype STORE) 및 XML 유효성 테스트
```

---

## 6. 단계별 개발 로드맵 및 검증 체크리스트

```mermaid
flowchart LR
    P1["Phase 1<br/>2015↔2022 과목 사전 &<br/>결정론적 과목 대조기"] --> P2["Phase 2<br/>File Search Store 서고 &<br/>Stage 1 기준 추출·캐시"]
    P2 --> P3["Phase 3<br/>Stage 2 code_execution<br/>적합성 검산 & 보완 처방"]
    P3 --> P4["Phase 4<br/>매트릭스 · 출처 미리보기 &<br/>1p 리포트 .hwpx/CSV"]
    P4 --> P5["Phase 5<br/>Vitest/Playwright 검증 &<br/>배포"]
```

* **자동화 검증 (`npx vitest run` / Playwright)**:
  * `subjectMatcher`: 2022 개정 `미적분Ⅱ`를 이수한 학생이 2015 개정 가이드북의 `미적분` 핵심권장 요건을 정확히 "충족"으로 인정받고, `물리학Ⅱ, 화학Ⅱ 중 1과목 이상` 조건이 1과목만 이수해도 100% 충족되는지 검증.
  * `majorFitHwpxBuilder`: `mimetype` 무압축 최우선 배치 및 1페이지 표 XML 유효성 검증.
* **수동 실사용 검증**: 공개된 대학 전공 연계 교과이수 가이드북 PDF를 File Search Store에 색인한 뒤, `컴퓨터공학`·`기계공학`·`의예과` 희망 가상 학생 5명으로 ① 원문 표 이미지(`media_id`)와 `file_citation`이 정확히 연결되는지, ② 한컴 한글에서 1페이지 상담 리포트 `.hwpx`가 A4 한 장에 깔끔하게 들어가는지 확인.
