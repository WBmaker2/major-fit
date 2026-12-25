import {
  findSubjectEntry,
  normalizeSubjectKey,
} from '../../constants/subjectEquivalenceMap';
import type {
  CurriculumVersion,
  PrerequisiteWarning,
} from '../../types/majorFit';

interface SequenceRule {
  targetCanonicalId: string;
  targetNames2022?: string[];
  requiredCanonicalIds: string[];
  severity: 'REQUIRED_SEQUENCE' | 'RECOMMENDED_SEQUENCE';
  guidance2022: string;
  guidance2015: string;
}

const PREREQUISITE_RULES: SequenceRule[] = [
  {
    targetCanonicalId: 'calculus',
    requiredCanonicalIds: ['math_1', 'math_2'],
    severity: 'REQUIRED_SEQUENCE',
    guidance2022: '미적분Ⅱ는 대수·미적분Ⅰ을 선이수(또는 병행)한 뒤 수강해야 학습 결손을 방지할 수 있습니다.',
    guidance2015: '미적분은 수학Ⅰ·수학Ⅱ를 선수과목으로 이수한 뒤 수강하는 것이 표준 위계입니다.',
  },
  {
    targetCanonicalId: 'adv_math',
    requiredCanonicalIds: ['calculus'],
    severity: 'RECOMMENDED_SEQUENCE',
    guidance2022: '심화 수학은 미적분Ⅱ와 기하 기초 위에서 이수하는 것이 권장됩니다.',
    guidance2015: '심화 수학은 미적분 이수 후 수강하는 것이 적절합니다.',
  },
  {
    targetCanonicalId: 'physics_2',
    requiredCanonicalIds: ['physics_1'],
    severity: 'REQUIRED_SEQUENCE',
    guidance2022: '역학과 에너지·전자기와 양자는 일반선택 "물리학"을 먼저 이수해야 개념 위계가 연결됩니다.',
    guidance2015: '물리학Ⅱ는 물리학Ⅰ을 선수과목으로 이수한 뒤 선택하는 것이 원칙입니다.',
  },
  {
    targetCanonicalId: 'chemistry_2',
    requiredCanonicalIds: ['chemistry_1'],
    severity: 'REQUIRED_SEQUENCE',
    guidance2022: '물질과 에너지·화학 반응의 세계는 일반선택 "화학"을 먼저 이수하는 위계를 권장합니다.',
    guidance2015: '화학Ⅱ는 화학Ⅰ 이수 후 수강하는 것이 표준 위계입니다.',
  },
  {
    targetCanonicalId: 'biology_2',
    requiredCanonicalIds: ['biology_1'],
    severity: 'REQUIRED_SEQUENCE',
    guidance2022: '세포와 물질대사·생물의 유전은 일반선택 "생명과학" 선수 이수가 필요합니다.',
    guidance2015: '생명과학Ⅱ는 생명과학Ⅰ 이수 후 수강하는 것이 표준 위계입니다.',
  },
  {
    targetCanonicalId: 'earth_2',
    requiredCanonicalIds: ['earth_1'],
    severity: 'REQUIRED_SEQUENCE',
    guidance2022: '지구시스템과학·행성우주과학은 일반선택 "지구과학"을 먼저 이수하는 것이 권장됩니다.',
    guidance2015: '지구과학Ⅱ는 지구과학Ⅰ 이수 후 수강하는 것이 표준 위계입니다.',
  },
  {
    targetCanonicalId: 'ai_basics',
    requiredCanonicalIds: ['informatics'],
    severity: 'RECOMMENDED_SEQUENCE',
    guidance2022: '인공지능 기초는 "정보" 과목의 프로그래밍·자료구조 기초 위에서 수강하면 세특 연계 효과가 높습니다.',
    guidance2015: '인공지능 기초는 "정보" 선수 이수 후 수강하는 것이 권장됩니다.',
  },
  {
    targetCanonicalId: 'data_science',
    requiredCanonicalIds: ['informatics', 'prob_stat'],
    severity: 'RECOMMENDED_SEQUENCE',
    guidance2022: '데이터 과학은 "정보" 및 "확률과 통계" 기초와 함께 이수할 때 프로젝트 완성도가 높습니다.',
    guidance2015: '데이터 과학은 정보·확률과 통계와 연계 이수하는 것이 권장됩니다.',
  },
  {
    targetCanonicalId: 'finance_econ',
    requiredCanonicalIds: ['economics'],
    severity: 'RECOMMENDED_SEQUENCE',
    guidance2022: '금융과 경제생활은 일반선택 "경제"와 함께 이수하면 상경계열 전공 적합성이 강화됩니다.',
    guidance2015: '실용 경제는 "경제" 과목과 함께 이수하는 것이 권장됩니다.',
  },
];

const CANONICAL_DISPLAY_MAP: Record<
  string,
  { name2015: string; name2022: string }
> = {
  math_1: { name2015: '수학Ⅰ', name2022: '대수' },
  math_2: { name2015: '수학Ⅱ', name2022: '미적분Ⅰ' },
  calculus: { name2015: '미적분', name2022: '미적분Ⅱ' },
  prob_stat: { name2015: '확률과 통계', name2022: '확률과 통계' },
  physics_1: { name2015: '물리학Ⅰ', name2022: '물리학' },
  chemistry_1: { name2015: '화학Ⅰ', name2022: '화학' },
  biology_1: { name2015: '생명과학Ⅰ', name2022: '생명과학' },
  earth_1: { name2015: '지구과학Ⅰ', name2022: '지구과학' },
  informatics: { name2015: '정보', name2022: '정보' },
  economics: { name2015: '경제', name2022: '경제' },
};

/**
 * 학생의 이수 완료 + 수강 예정 과목 목록에서 고교학점제 교과 위계(선수과목 누락) 경고를 탐지합니다.
 */
export function validateSubjectPrerequisites(params: {
  curriculum: CurriculumVersion;
  completedSubjects: string[];
  plannedSubjects?: string[];
}): PrerequisiteWarning[] {
  const { curriculum, completedSubjects, plannedSubjects = [] } = params;
  const allSubjects = Array.from(new Set([...completedSubjects, ...plannedSubjects]));

  const presentCanonicalIds = new Set<string>();
  const subjectByCanonical = new Map<string, string[]>();

  for (const subj of allSubjects) {
    const entry = findSubjectEntry(subj);
    if (!entry) continue;
    presentCanonicalIds.add(entry.canonicalId);
    const list = subjectByCanonical.get(entry.canonicalId) ?? [];
    if (!list.some((x) => normalizeSubjectKey(x) === normalizeSubjectKey(subj))) {
      list.push(subj);
    }
    subjectByCanonical.set(entry.canonicalId, list);
  }

  const warnings: PrerequisiteWarning[] = [];

  for (const rule of PREREQUISITE_RULES) {
    if (!presentCanonicalIds.has(rule.targetCanonicalId)) continue;

    const missingIds = rule.requiredCanonicalIds.filter(
      (reqId) => !presentCanonicalIds.has(reqId),
    );
    if (missingIds.length === 0) continue;

    const targetLabels = subjectByCanonical.get(rule.targetCanonicalId) ?? [];
    const missingNames = missingIds.map((id) => {
      const label = CANONICAL_DISPLAY_MAP[id];
      if (!label) return id;
      return curriculum === '2022' ? label.name2022 : label.name2015;
    });

    warnings.push({
      subject: targetLabels.join(', '),
      missingPrerequisites: missingNames,
      severity: rule.severity,
      guidance: curriculum === '2022' ? rule.guidance2022 : rule.guidance2015,
    });
  }

  return warnings;
}
