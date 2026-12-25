import { findSubjectEntry } from '../../constants/subjectEquivalenceMap';
import type {
  CoursePrescriptionItem,
  LocalMatchSummary,
  SemesterRoadmapItem,
  SemesterSlot,
  SetekBridgeSuggestion,
} from '../../types/majorFit';

interface SetekBridgeTemplate {
  canonicalId: string;
  preferredAnchors: string[];
  topics: string[];
  tip: string;
}

const SETEK_BRIDGE_TEMPLATES: SetekBridgeTemplate[] = [
  {
    canonicalId: 'physics_2',
    preferredAnchors: ['physics_1', 'calculus', 'informatics'],
    topics: [
      '반도체 PN 접합 에너지띠 구조와 전자기 유도·양자 터널링 현상 원리 탐구',
      '강체 회전 운동 및 포물선 역학 모델링을 미분방정식·파이썬 시뮬레이션으로 검증',
    ],
    tip: '미이수한 역학/전자기 심화 개념을 교내 물리학·미적분 세특의 확장 탐구 보고서로 기록하면 서류 평가에서 학업 주도성을 입증할 수 있습니다.',
  },
  {
    canonicalId: 'chemistry_2',
    preferredAnchors: ['chemistry_1', 'biology_1', 'calculus'],
    topics: [
      '반응 속도식·화학 평형 상수(K)와 촉매에 따른 활성화 에너지 변화 정량 분석',
      '열역학 엔탈피·엔트로피 변화와 이차전지 전해질·신소재 합성의 에너지 효율 탐구',
    ],
    tip: '화학Ⅱ(물질과 에너지/화학 반응의 세계) 미개설 시 일반선택 화학 실험 세특에서 정량적 반응속도·평형 해석을 확장해 기록하세요.',
  },
  {
    canonicalId: 'biology_2',
    preferredAnchors: ['biology_1', 'chemistry_1'],
    topics: [
      '세포 호흡(TCA 회로·전자전달계)과 효소 저해제 작용 메커니즘 분자 수준 탐구',
      'CRISPR 유전자 가위 및 RNA 전사·번역 조절 원리와 최신 의약학 적용 사례 분석',
    ],
    tip: '생명과학Ⅰ 세특의 유전·항상성 단원을 분자생물학 수준으로 심화 확장하면 의약학·생명계열 전공 적합성 보완에 효과적입니다.',
  },
  {
    canonicalId: 'geometry',
    preferredAnchors: ['calculus', 'physics_1', 'informatics'],
    topics: [
      '공간벡터 내적·외적을 활용한 3D 그래픽스 광선 추적 및 로봇 팔 좌표 변환 모델링',
      '이차곡선(포물선·타원)의 반사 성질과 안테나·광학 렌즈 설계 원리 탐구',
    ],
    tip: '기하 미이수 시 미적분·물리학·정보 세특에서 벡터 및 좌표 변환 응용 탐구를 명시적으로 연결하세요.',
  },
  {
    canonicalId: 'calculus',
    preferredAnchors: ['math_2', 'prob_stat', 'economics'],
    topics: [
      '지수·로그함수와 삼각함수의 미분을 활용한 최적화 문제 및 한계효용·성장률 모델링',
      '구분구적법과 정적분을 이용한 확률밀도함수 및 연속 데이터 누적 변화량 추정',
    ],
    tip: '미적분Ⅱ 미이수 시 미적분Ⅰ·확률과 통계·경제 세특에서 초월함수 변화율과 최적화 응용 탐구로 수리 역량을 보강하세요.',
  },
  {
    canonicalId: 'ai_basics',
    preferredAnchors: ['informatics', 'prob_stat', 'calculus'],
    topics: [
      '경사하강법과 손실함수 최소화를 활용한 간단한 선형회귀·분류 모델 직접 구현',
      '공공 데이터셋 전처리와 의사결정트리 기반 예측 모델 성능(정확도·재현율) 비교 분석',
    ],
    tip: '인공지능 기초 미개설 시 정보·확률과 통계 세특에 머신러닝 기초 원리 및 데이터 분석 프로젝트를 기록하세요.',
  },
  {
    canonicalId: 'economics',
    preferredAnchors: ['society_culture', 'prob_stat', 'math_1'],
    topics: [
      '기준금리 변동과 물가상승률(CPI)·환율 간 거시경제 상관관계 실증 데이터 분석',
      '수요·공급 탄력성과 플랫폼 시장의 외부효과·독과점 규제 정책 사례 비교',
    ],
    tip: '경제 미이수 시 사회·문화와 확률과 통계 세특에서 한국은행 ECOS 등 실증 지표 분석 탐구를 진행하면 효과적입니다.',
  },
];

/**
 * 미이수 또는 분할 잔여 핵심 과목에 대해 학생이 실제 이수 중인 교내 과목과 연결되는
 * 세특(세부능력 및 특기사항) 심화 탐구 브릿지 주제를 생성합니다.
 */
export function buildSetekBridgeSuggestions(params: {
  localMatch: LocalMatchSummary;
  studentSubjects: string[];
}): SetekBridgeSuggestion[] {
  const { localMatch, studentSubjects } = params;
  const studentEntries = studentSubjects
    .map((raw) => ({ raw, entry: findSubjectEntry(raw) }))
    .filter((x) => Boolean(x.entry));

  const suggestions: SetekBridgeSuggestion[] = [];
  const seenCanonicals = new Set<string>();

  for (const missing of localMatch.topMissingCoreSubjects.slice(0, 4)) {
    const missingEntry = findSubjectEntry(missing.subject);
    const canonId = missingEntry?.canonicalId ?? missing.subject;
    if (seenCanonicals.has(canonId)) continue;
    seenCanonicals.add(canonId);

    const template = SETEK_BRIDGE_TEMPLATES.find((t) => t.canonicalId === canonId);

    if (template) {
      let anchorSubject = '교내 연관 교과 / 자율·진로활동';
      for (const prefCanon of template.preferredAnchors) {
        const hit = studentEntries.find((s) => s.entry?.canonicalId === prefCanon);
        if (hit) {
          anchorSubject = hit.raw;
          break;
        }
      }
      suggestions.push({
        missingSubject: missing.subject,
        anchorSubject,
        topics: template.topics,
        tip: template.tip,
      });
    } else {
      const fallbackAnchor =
        studentSubjects[studentSubjects.length - 1] ?? '교내 연관 교과';
      suggestions.push({
        missingSubject: missing.subject,
        anchorSubject: fallbackAnchor,
        topics: [
          `"${missing.subject}" 핵심 개념을 "${localMatch.targetMajor}" 전공 이슈와 연계한 심화 탐구 보고서 작성`,
          `"${fallbackAnchor}" 교과 단원 확장 활동으로 "${missing.subject}" 관련 정량 데이터·문헌 분석 수행`,
        ],
        tip: `시간표 충돌 또는 미개설로 "${missing.subject}" 이수가 어려운 경우, 교내 "${fallbackAnchor}" 세특에 연계 탐구 과정을 구체적으로 기록하는 것이 유리합니다.`,
      });
    }
  }

  return suggestions;
}

/**
 * 보완 처방 과목 목록을 4학기 타임라인(2-1 / 2-2 / 3-1 수시마감 / 3-2 정시·면접)에 자동 초기 배치합니다.
 * - 핵심 우선(CRITICAL) 교내 과목 -> 2-2 또는 3-1(수시 반영 마감 전) 우선 배치
 * - 공동교육과정/온라인학교 -> 2-2 또는 3-1 우선 배치 (수시 마감 준수)
 * - 권장 보완(RECOMMENDED) -> 3-1 또는 3-2 분산 배치
 */
export function buildInitialSemesterRoadmap(
  prescriptions: CoursePrescriptionItem[],
): SemesterRoadmapItem[] {
  const slotLoad: Record<SemesterSlot, number> = {
    '2-1': 0,
    '2-2': 0,
    '3-1': 0,
    '3-2': 0,
  };

  return prescriptions.map((p, idx) => {
    let chosen: SemesterSlot = '3-1';
    if (p.priority === 'CRITICAL') {
      if (p.route === 'IN_SCHOOL') {
        chosen = slotLoad['2-2'] <= slotLoad['3-1'] ? '2-2' : '3-1';
      } else {
        // 교외 보완은 3-1 수시 마감 전까지 이수 권장
        chosen = slotLoad['3-1'] < 2 ? '3-1' : '2-2';
      }
    } else {
      chosen = slotLoad['3-1'] < 2 ? '3-1' : '3-2';
    }
    slotLoad[chosen] += 1;

    return {
      id: `rm-${idx}-${p.subject}`,
      subject: p.subject,
      priority: p.priority,
      route: p.route,
      semester: chosen,
      targetUniversities: p.targetUniversities,
    };
  });
}
