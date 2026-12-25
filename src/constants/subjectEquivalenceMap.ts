import type { CurriculumVersion, SubjectArea, SubjectEntry } from '../types/majorFit';

/**
 * 2015 개정 교육과정 ↔ 2022 개정 교육과정 고교 선택과목 동등성·정규화 사전
 * - 서울대·경희대·고려대·연세대·성균관대·중앙대 등 주요 대학 전공 연계 교과이수 과목 안내서 기준
 */
export const SUBJECT_EQUIVALENCE_MAP: SubjectEntry[] = [
  // 수학
  {
    canonicalId: 'math_1',
    area: '수학',
    name2015: '수학Ⅰ',
    names2022: ['대수'],
    aliases: ['수학1', '수학I', '수학 Ⅰ', '수학 1', '대수'],
  },
  {
    canonicalId: 'math_2',
    area: '수학',
    name2015: '수학Ⅱ',
    names2022: ['미적분Ⅰ'],
    aliases: ['수학2', '수학II', '수학 Ⅱ', '수학 2', '미적분1', '미적분I', '미적분 Ⅰ'],
  },
  {
    canonicalId: 'calculus',
    area: '수학',
    name2015: '미적분',
    names2022: ['미적분Ⅱ'],
    aliases: ['미적분', '미적분2', '미적분II', '미적분 Ⅱ'],
    isAdvanced: true,
  },
  {
    canonicalId: 'prob_stat',
    area: '수학',
    name2015: '확률과 통계',
    names2022: ['확률과 통계'],
    aliases: ['확률과통계', '확통'],
  },
  {
    canonicalId: 'geometry',
    area: '수학',
    name2015: '기하',
    names2022: ['기하'],
    aliases: ['기하와 벡터', '기하와벡터'],
    isAdvanced: true,
  },
  {
    canonicalId: 'econ_math',
    area: '수학',
    name2015: '경제 수학',
    names2022: ['경제 수학'],
    aliases: ['경제수학'],
    isAdvanced: true,
  },
  {
    canonicalId: 'ai_math',
    area: '수학',
    name2015: '인공지능 수학',
    names2022: ['인공지능 수학'],
    aliases: ['인공지능수학', 'AI수학', 'AI 수학'],
    isAdvanced: true,
  },
  {
    canonicalId: 'adv_math',
    area: '수학',
    name2015: '심화 수학Ⅰ',
    names2022: ['심화 수학'],
    aliases: ['심화수학', '심화수학1', '심화수학2', '심화 수학Ⅱ', '고급 수학', '고급 대수', '고급 미적분'],
    isAdvanced: true,
  },

  // 과학
  {
    canonicalId: 'physics_1',
    area: '과학',
    name2015: '물리학Ⅰ',
    names2022: ['물리학'],
    aliases: ['물리1', '물리학1', '물리학I', '물리Ⅰ', '물리학'],
  },
  {
    canonicalId: 'physics_2',
    area: '과학',
    name2015: '물리학Ⅱ',
    names2022: ['역학과 에너지', '전자기와 양자'],
    aliases: [
      '물리2',
      '물리학2',
      '물리학II',
      '물리Ⅱ',
      '역학과에너지',
      '전자기와양자',
      '고급 물리학',
    ],
    isAdvanced: true,
  },
  {
    canonicalId: 'chemistry_1',
    area: '과학',
    name2015: '화학Ⅰ',
    names2022: ['화학'],
    aliases: ['화학1', '화학I', '화학 Ⅰ', '화학'],
  },
  {
    canonicalId: 'chemistry_2',
    area: '과학',
    name2015: '화학Ⅱ',
    names2022: ['물질과 에너지', '화학 반응의 세계'],
    aliases: [
      '화학2',
      '화학II',
      '화학 Ⅱ',
      '물질과에너지',
      '화학반응의세계',
      '고급 화학',
    ],
    isAdvanced: true,
  },
  {
    canonicalId: 'biology_1',
    area: '과학',
    name2015: '생명과학Ⅰ',
    names2022: ['생명과학'],
    aliases: ['생명1', '생명과학1', '생명과학I', '생과1', '생명과학'],
  },
  {
    canonicalId: 'biology_2',
    area: '과학',
    name2015: '생명과학Ⅱ',
    names2022: ['세포와 물질대사', '생물의 유전'],
    aliases: [
      '생명2',
      '생명과학2',
      '생명과학II',
      '생과2',
      '세포와물질대사',
      '생물의유전',
      '고급 생명과학',
    ],
    isAdvanced: true,
  },
  {
    canonicalId: 'earth_1',
    area: '과학',
    name2015: '지구과학Ⅰ',
    names2022: ['지구과학'],
    aliases: ['지구1', '지구과학1', '지구과학I', '지과1', '지구과학'],
  },
  {
    canonicalId: 'earth_2',
    area: '과학',
    name2015: '지구과학Ⅱ',
    names2022: ['지구시스템과학', '행성우주과학'],
    aliases: [
      '지구2',
      '지구과학2',
      '지구과학II',
      '지과2',
      '지구시스템과학',
      '지구 시스템 과학',
      '행성우주과학',
      '행성 우주 과학',
      '고급 지구과학',
    ],
    isAdvanced: true,
  },

  // 정보·공학
  {
    canonicalId: 'informatics',
    area: '정보·공학',
    name2015: '정보',
    names2022: ['정보'],
    aliases: ['정보과학', '정보 과학'],
  },
  {
    canonicalId: 'ai_basics',
    area: '정보·공학',
    name2015: '인공지능 기초',
    names2022: ['인공지능 기초'],
    aliases: ['인공지능기초', 'AI기초', 'AI 기초'],
    isAdvanced: true,
  },
  {
    canonicalId: 'data_science',
    area: '정보·공학',
    name2015: '데이터 과학',
    names2022: ['데이터 과학'],
    aliases: ['데이터과학', '데이터 과학과 머신러닝'],
    isAdvanced: true,
  },
  {
    canonicalId: 'sw_life',
    area: '정보·공학',
    name2015: '소프트웨어와 생활',
    names2022: ['소프트웨어와 생활'],
    aliases: ['소프트웨어와생활', 'SW와 생활'],
    isAdvanced: true,
  },
  {
    canonicalId: 'engineering_general',
    area: '정보·공학',
    name2015: '공학 일반',
    names2022: ['공학 일반'],
    aliases: ['공학일반', '로봇과 공학세계'],
    isAdvanced: true,
  },

  // 사회
  {
    canonicalId: 'economics',
    area: '사회',
    name2015: '경제',
    names2022: ['경제'],
    aliases: ['경제학', '국제 경제'],
  },
  {
    canonicalId: 'politics_law',
    area: '사회',
    name2015: '정치와 법',
    names2022: ['정치', '법과 사회'],
    aliases: ['정치와법', '정법', '정치', '법과사회'],
  },
  {
    canonicalId: 'society_culture',
    area: '사회',
    name2015: '사회·문화',
    names2022: ['사회와 문화'],
    aliases: ['사회문화', '사회.문화', '사회와문화', '사문'],
  },
  {
    canonicalId: 'life_ethics',
    area: '사회',
    name2015: '생활과 윤리',
    names2022: ['현대사회와 윤리'],
    aliases: ['생활과윤리', '생윤', '현대사회와윤리'],
  },
  {
    canonicalId: 'ethics_thought',
    area: '사회',
    name2015: '윤리와 사상',
    names2022: ['윤리와 사상'],
    aliases: ['윤리와사상', '윤사'],
  },
  {
    canonicalId: 'world_geo',
    area: '사회',
    name2015: '세계지리',
    names2022: ['세계시민과 지리'],
    aliases: ['세계 지리', '세계시민과지리'],
  },
  {
    canonicalId: 'korea_geo',
    area: '사회',
    name2015: '한국지리',
    names2022: ['한국지리 탐구'],
    aliases: ['한국 지리', '한국지리탐구'],
  },
  {
    canonicalId: 'world_history',
    area: '사회',
    name2015: '세계사',
    names2022: ['세계사'],
    aliases: ['세계 역사'],
  },
  {
    canonicalId: 'east_asia_history',
    area: '사회',
    name2015: '동아시아사',
    names2022: ['동아시아 역사 기행'],
    aliases: ['동아시아역사기행'],
  },

  // 국어·영어
  {
    canonicalId: 'speech_writing',
    area: '국어·영어',
    name2015: '화법과 작문',
    names2022: ['화법과 언어'],
    aliases: ['화법과작문', '화작', '화법과언어'],
  },
  {
    canonicalId: 'reading',
    area: '국어·영어',
    name2015: '독서',
    names2022: ['독서와 작문'],
    aliases: ['독서와작문', '주제 탐구 독서'],
  },
  {
    canonicalId: 'literature',
    area: '국어·영어',
    name2015: '문학',
    names2022: ['문학'],
    aliases: ['현대문학', '고전문학'],
  },
  {
    canonicalId: 'lang_media',
    area: '국어·영어',
    name2015: '언어와 매체',
    names2022: ['매체 의사소통'],
    aliases: ['언어와매체', '언매', '매체의사소통'],
  },
  {
    canonicalId: 'english_rw',
    area: '국어·영어',
    name2015: '영어 독해와 작문',
    names2022: ['영어 독해와 작문'],
    aliases: ['영어독해와작문', '영독작'],
  },
  {
    canonicalId: 'english_adv',
    area: '국어·영어',
    name2015: '심화 영어Ⅰ',
    names2022: ['심화 영어'],
    aliases: ['심화영어', '심화영어1', '심화 영어 독해와 작문'],
    isAdvanced: true,
  },
];

export const SUBJECT_AREAS: SubjectArea[] = [
  '수학',
  '과학',
  '정보·공학',
  '사회',
  '국어·영어',
];

/**
 * 일반고 표준 개설 과목 기본값 (학교 상황에 맞게 교사가 체크 해제/추가 가능)
 * 물리학Ⅱ/화학Ⅱ/인공지능 기초/데이터 과학/공학 일반 등 일부 소수 선택 과목은
 * 미개설 시나리오 확인이 쉽도록 기본 체크에서 제외할 수 있게 구분한다.
 */
export const DEFAULT_SCHOOL_OFFERED_2015: string[] = [
  '수학Ⅰ',
  '수학Ⅱ',
  '미적분',
  '확률과 통계',
  '기하',
  '물리학Ⅰ',
  '화학Ⅰ',
  '생명과학Ⅰ',
  '지구과학Ⅰ',
  '생명과학Ⅱ',
  '지구과학Ⅱ',
  '정보',
  '경제',
  '정치와 법',
  '사회·문화',
  '생활과 윤리',
  '윤리와 사상',
  '세계지리',
  '한국지리',
  '세계사',
  '화법과 작문',
  '독서',
  '문학',
  '언어와 매체',
  '영어 독해와 작문',
];

export const DEFAULT_SCHOOL_OFFERED_2022: string[] = [
  '대수',
  '미적분Ⅰ',
  '미적분Ⅱ',
  '확률과 통계',
  '기하',
  '물리학',
  '화학',
  '생명과학',
  '지구과학',
  '세포와 물질대사',
  '지구시스템과학',
  '정보',
  '경제',
  '정치',
  '법과 사회',
  '사회와 문화',
  '현대사회와 윤리',
  '윤리와 사상',
  '세계시민과 지리',
  '한국지리 탐구',
  '세계사',
  '화법과 언어',
  '독서와 작문',
  '문학',
  '매체 의사소통',
  '영어 독해와 작문',
];

export const POPULAR_MAJORS: string[] = [
  '컴퓨터공학·소프트웨어',
  '반도체·전자공학',
  '기계공학',
  '의예과·치의예과',
  '약학·생명공학',
  '화학공학·신소재공학',
  '경영학·경제학',
  '간호학',
  '건축학·도시공학',
  '행정학·정치외교학',
];

/**
 * 과목명 표기 차이를 흡수하는 키 정규화 함수
 * - 공백, 가운뎃점(·/‧/.), 대소문자, 로마자(Ⅰ/I/1, Ⅱ/II/2) 통일
 */
export function normalizeSubjectKey(raw: string): string {
  return raw
    .trim()
    .replace(/[\s·‧ㆍ・.,/()[\]{}]+/g, '')
    .replace(/Ⅱ/g, '2')
    .replace(/II/gi, '2')
    .replace(/Ⅰ/g, '1')
    .replace(/(?<=[가-힣])I(?=$|\s)/gi, '1')
    .toLowerCase();
}

const lookupIndex = new Map<string, SubjectEntry>();

function buildLookupIndex(): void {
  if (lookupIndex.size > 0) return;
  for (const entry of SUBJECT_EQUIVALENCE_MAP) {
    const candidates = [entry.name2015, ...entry.names2022, ...entry.aliases];
    for (const c of candidates) {
      const key = normalizeSubjectKey(c);
      if (key && !lookupIndex.has(key)) {
        lookupIndex.set(key, entry);
      }
    }
  }
}

buildLookupIndex();

/**
 * 과목 문자열에서 동등성 사전 엔트리를 찾습니다.
 */
export function findSubjectEntry(subjectName: string): SubjectEntry | undefined {
  const key = normalizeSubjectKey(subjectName);
  return lookupIndex.get(key);
}

/**
 * 교육과정 버전에 맞춰 표시할 과목 목록을 반환합니다.
 */
export function getSelectableSubjects(curriculum: CurriculumVersion): Array<{
  area: SubjectArea;
  displayName: string;
  mappedHint: string;
  canonicalId: string;
  isAdvanced: boolean;
}> {
  const result: Array<{
    area: SubjectArea;
    displayName: string;
    mappedHint: string;
    canonicalId: string;
    isAdvanced: boolean;
  }> = [];

  for (const entry of SUBJECT_EQUIVALENCE_MAP) {
    if (curriculum === '2015') {
      result.push({
        area: entry.area,
        displayName: entry.name2015,
        mappedHint:
          entry.names2022.join(', ') !== entry.name2015
            ? `2022: ${entry.names2022.join(' / ')}`
            : '',
        canonicalId: entry.canonicalId,
        isAdvanced: Boolean(entry.isAdvanced),
      });
    } else {
      for (const name22 of entry.names2022) {
        result.push({
          area: entry.area,
          displayName: name22,
          mappedHint: name22 !== entry.name2015 ? `2015: ${entry.name2015}` : '',
          canonicalId: entry.canonicalId,
          isAdvanced: Boolean(entry.isAdvanced),
        });
      }
    }
  }
  return result;
}
