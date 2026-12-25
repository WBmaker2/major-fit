import type {
  ClassBatchRow,
  Stage1ExtractionResult,
  StudentSubjectProfile,
} from '../types/majorFit';

/**
 * 15개 주요 전공 계열 체험용 샘플 가이드북 기준 데이터
 * (API 키 미연결 시에도 전 계열 진학 상담 체험·연수 가능 / 실제 상담 시 PDF File Search로 대체)
 */
export const DEMO_STAGE1_BY_MAJOR: Record<string, Stage1ExtractionResult> = {
  '컴퓨터공학·소프트웨어': {
    targetMajor: '컴퓨터공학·소프트웨어',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '컴퓨터공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계'],
        recommended: ['기하', '물리학Ⅰ', '정보'],
        exactRuleText: '핵심권장: 미적분, 확률과 통계 / 권장: 기하, 물리학Ⅰ, 정보',
        sourceNote: '서울대 2028 전공 연계 교과이수 과목 안내 표 3-2 (공과대학)',
      },
      {
        universityName: '경희대학교',
        departmentName: '컴퓨터공학부·소프트웨어융합학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계', '기하'],
        recommended: ['물리학Ⅰ', '인공지능 기초', '정보'],
        exactRuleText: '핵심과목: 미적분, 확률과 통계, 기하 / 권장: 물리학Ⅰ, 인공지능 기초, 정보',
        sourceNote: '경희대 고교 교과이수 권장과목 가이드 p.42',
      },
      {
        universityName: '고려대학교',
        departmentName: '컴퓨터학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계'],
        recommended: ['기하', '정보', '인공지능 수학'],
        exactRuleText: '핵심권장: 미적분, 확률과 통계 / 권장: 기하, 정보, 인공지능 수학',
        sourceNote: '5개 대학 공동연구 전공 연계 권장과목 안내서 p.68',
      },
      {
        universityName: '성균관대학교',
        departmentName: '소프트웨어학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하'],
        recommended: ['확률과 통계', '물리학Ⅰ', '정보'],
        exactRuleText: '핵심권장: 미적분, 기하 / 권장: 확률과 통계, 물리학Ⅰ, 정보',
        sourceNote: '5개 대학 공동연구 전공 연계 권장과목 안내서 p.71',
      },
      {
        universityName: '중앙대학교',
        departmentName: 'AI학과·소프트웨어학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계'],
        recommended: ['기하', '인공지능 기초', '데이터 과학'],
        exactRuleText: '핵심권장: 미적분, 확률과 통계 / 권장: 기하, 인공지능 기초, 데이터 과학',
        sourceNote: '중앙대 학생부종합전형 가이드북 교과이수 편 p.29',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '공과대학 컴퓨터공학부 — 수학 영역 핵심권장: 미적분(미적분Ⅱ), 확률과 통계 / 권장: 기하, 물리학Ⅰ, 정보',
        pageNumber: 42,
      },
      {
        fileName: '[샘플] 5개대학_공동연구_권장과목_안내서.pdf',
        source: '컴퓨터·SW 계열은 미적분·확률과 통계 이수를 핵심으로 하며, 인공지능 기초·데이터 과학 이수를 권장함.',
        pageNumber: 68,
      },
    ],
    notes: '체험용 샘플 기준입니다. 실제 상담에서는 좌측 가이드북 서고에 PDF를 색인해 원문 기준으로 추출하세요.',
  },
  '반도체·전자공학': {
    targetMajor: '반도체·전자공학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '전기·정보공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하', '물리학Ⅱ'],
        recommended: ['확률과 통계', '화학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, 기하, 물리학Ⅱ / 권장: 확률과 통계, 화학Ⅰ',
        sourceNote: '서울대 전공 연계 교과이수 과목 안내 표 3-1',
      },
      {
        universityName: '경희대학교',
        departmentName: '전자공학과·반도체공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅰ', '물리학Ⅱ, 화학Ⅱ 중 1과목 이상'],
        recommended: ['기하', '확률과 통계', '화학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅰ, (물리학Ⅱ, 화학Ⅱ 중 1과목 이상) / 권장: 기하, 확률과 통계, 화학Ⅰ',
        sourceNote: '경희대 전공 연계 권장과목 가이드 p.37',
      },
      {
        universityName: '고려대학교',
        departmentName: '반도체공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하', '물리학Ⅰ', '물리학Ⅱ'],
        recommended: ['화학Ⅰ', '화학Ⅱ'],
        exactRuleText: '핵심권장: 미적분, 기하, 물리학Ⅰ, 물리학Ⅱ / 권장: 화학Ⅰ, 화학Ⅱ',
        sourceNote: '5개 대학 공동연구 안내서 p.55',
      },
      {
        universityName: '성균관대학교',
        departmentName: '반도체시스템공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅰ', '물리학Ⅱ'],
        recommended: ['기하', '화학Ⅰ', '정보'],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅰ, 물리학Ⅱ / 권장: 기하, 화학Ⅰ, 정보',
        sourceNote: '5개 대학 공동연구 안내서 p.58',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '전기·전자·반도체 계열 — 핵심권장: 미적분, 기하, 물리학Ⅱ(역학과 에너지 + 전자기와 양자). 경희대는 물리학Ⅱ, 화학Ⅱ 중 1과목 이상 핵심권장.',
        pageNumber: 37,
      },
    ],
  },
  '기계공학': {
    targetMajor: '기계공학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '기계공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하', '물리학Ⅱ'],
        recommended: ['확률과 통계', '화학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, 기하, 물리학Ⅱ / 권장: 확률과 통계, 화학Ⅰ',
        sourceNote: '서울대 공과대학 표 3-1',
      },
      {
        universityName: '경희대학교',
        departmentName: '기계공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하', '물리학Ⅰ', '물리학Ⅱ'],
        recommended: ['확률과 통계', '화학Ⅰ', '공학 일반'],
        exactRuleText: '핵심권장: 미적분, 기하, 물리학Ⅰ, 물리학Ⅱ / 권장: 확률과 통계, 화학Ⅰ, 공학 일반',
        sourceNote: '경희대 권장과목 안내서 p.31',
      },
      {
        universityName: '연세대·고려대(공통)',
        departmentName: '기계공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅰ', '물리학Ⅱ'],
        recommended: ['기하', '화학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅰ, 물리학Ⅱ / 권장: 기하, 화학Ⅰ',
        sourceNote: '5개 대학 공동연구 안내서 p.49',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '기계공학부는 미적분·기하 및 물리학Ⅱ(역학과 에너지·전자기와 양자) 이수를 핵심권장으로 제시함.',
        pageNumber: 31,
      },
    ],
  },
  '의예과·치의예과': {
    targetMajor: '의예과·치의예과',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '의예과',
        foundInGuide: true,
        coreRecommended: ['생명과학Ⅰ'],
        recommended: ['미적분', '확률과 통계', '화학Ⅰ', '화학Ⅱ', '생명과학Ⅱ'],
        exactRuleText: '핵심권장: 생명과학Ⅰ / 권장: 미적분, 확률과 통계, 화학Ⅰ, 화학Ⅱ, 생명과학Ⅱ',
        sourceNote: '서울대 의과대학 안내 표 5-1',
      },
      {
        universityName: '경희대학교',
        departmentName: '의예과·치의예과',
        foundInGuide: true,
        coreRecommended: ['미적분', '화학Ⅰ', '생명과학Ⅰ', '화학Ⅱ, 생명과학Ⅱ 중 1과목 이상'],
        recommended: ['확률과 통계', '물리학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, 화학Ⅰ, 생명과학Ⅰ, (화학Ⅱ, 생명과학Ⅱ 중 1과목 이상) / 권장: 확률과 통계, 물리학Ⅰ',
        sourceNote: '경희대 의약학 계열 권장과목 p.62',
      },
      {
        universityName: '고려대학교',
        departmentName: '의과대학',
        foundInGuide: true,
        coreRecommended: ['미적분', '화학Ⅰ', '생명과학Ⅰ'],
        recommended: ['확률과 통계', '화학Ⅱ', '생명과학Ⅱ'],
        exactRuleText: '핵심권장: 미적분, 화학Ⅰ, 생명과학Ⅰ / 권장: 확률과 통계, 화학Ⅱ, 생명과학Ⅱ',
        sourceNote: '5개 대학 공동연구 안내서 p.91',
      },
      {
        universityName: '중앙대학교',
        departmentName: '의학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '화학Ⅰ', '생명과학Ⅰ', '생명과학Ⅱ'],
        recommended: ['확률과 통계', '화학Ⅱ'],
        exactRuleText: '핵심권장: 미적분, 화학Ⅰ, 생명과학Ⅰ, 생명과학Ⅱ / 권장: 확률과 통계, 화학Ⅱ',
        sourceNote: '중앙대 가이드북 의약학 편 p.44',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '의예과·치의예과는 생명과학Ⅰ·화학Ⅰ 및 심화 과목(화학Ⅱ, 생명과학Ⅱ 중 1과목 이상) 이수를 핵심으로 안내.',
        pageNumber: 62,
      },
    ],
  },
  '약학·생명공학': {
    targetMajor: '약학·생명공학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '약학계열·생명과학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '화학Ⅱ, 생명과학Ⅱ 중 1과목 이상'],
        recommended: ['확률과 통계', '화학Ⅰ', '생명과학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, (화학Ⅱ, 생명과학Ⅱ 중 1과목 이상) / 권장: 확률과 통계, 화학Ⅰ, 생명과학Ⅰ',
        sourceNote: '서울대 약학·자연과학대학 표 4-2',
      },
      {
        universityName: '경희대학교',
        departmentName: '약학과·유전생명공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '화학Ⅰ', '생명과학Ⅰ', '화학Ⅱ, 생명과학Ⅱ 중 1과목 이상'],
        recommended: ['확률과 통계'],
        exactRuleText: '핵심권장: 미적분, 화학Ⅰ, 생명과학Ⅰ, (화학Ⅱ, 생명과학Ⅱ 중 1과목 이상)',
        sourceNote: '경희대 의약학·생명 계열 안내 p.64',
      },
      {
        universityName: '성균관대학교',
        departmentName: '약학과·생명과학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '화학Ⅰ', '생명과학Ⅰ'],
        recommended: ['화학Ⅱ', '생명과학Ⅱ', '확률과 통계'],
        exactRuleText: '핵심권장: 미적분, 화학Ⅰ, 생명과학Ⅰ / 권장: 화학Ⅱ, 생명과학Ⅱ, 확률과 통계',
        sourceNote: '5개 대학 공동연구 안내서 p.95',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '약학·생명공학 계열은 미적분, 화학Ⅰ·Ⅱ 및 생명과학Ⅰ·Ⅱ 연계 심화 이수를 핵심권장으로 제시.',
        pageNumber: 64,
      },
    ],
  },
  '화학공학·신소재공학': {
    targetMajor: '화학공학·신소재공학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '화학생물공학부·재료공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅱ, 화학Ⅱ 중 1과목 이상'],
        recommended: ['기하', '확률과 통계', '물리학Ⅰ', '화학Ⅰ'],
        exactRuleText: '핵심권장: 미적분, (물리학Ⅱ, 화학Ⅱ 중 1과목 이상) / 권장: 기하, 확률과 통계, 물리학Ⅰ, 화학Ⅰ',
        sourceNote: '서울대 공과대학 표 3-3',
      },
      {
        universityName: '경희대학교',
        departmentName: '화학공학과·신소재공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '화학Ⅰ', '화학Ⅱ'],
        recommended: ['기하', '물리학Ⅰ', '물리학Ⅱ'],
        exactRuleText: '핵심권장: 미적분, 화학Ⅰ, 화학Ⅱ / 권장: 기하, 물리학Ⅰ, 물리학Ⅱ',
        sourceNote: '경희대 공과대학 권장과목 p.35',
      },
      {
        universityName: '고려대학교',
        departmentName: '화공생명공학과·신소재공학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅰ', '화학Ⅰ', '화학Ⅱ'],
        recommended: ['기하', '물리학Ⅱ'],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅰ, 화학Ⅰ, 화학Ⅱ / 권장: 기하, 물리학Ⅱ',
        sourceNote: '5개 대학 공동연구 안내서 p.60',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '화학공학·신소재공학 계열은 미적분과 화학Ⅰ·Ⅱ(물질과 에너지, 화학 반응의 세계) 및 물리학 연계를 핵심으로 요구.',
        pageNumber: 35,
      },
    ],
  },
  '건축학·도시공학': {
    targetMajor: '건축학·도시공학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '건축학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하'],
        recommended: ['물리학Ⅰ', '물리학Ⅱ', '확률과 통계'],
        exactRuleText: '핵심권장: 미적분, 기하 / 권장: 물리학Ⅰ, 물리학Ⅱ, 확률과 통계',
        sourceNote: '서울대 공과대학 표 3-4',
      },
      {
        universityName: '경희대학교',
        departmentName: '건축공학과·건축학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하', '물리학Ⅰ'],
        recommended: ['물리학Ⅱ', '세계지리', '한국지리'],
        exactRuleText: '핵심권장: 미적분, 기하, 물리학Ⅰ / 권장: 물리학Ⅱ, 세계지리, 한국지리',
        sourceNote: '경희대 공과대학 안내 p.39',
      },
      {
        universityName: '중앙대학교',
        departmentName: '건축학부·도시시스템공학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅰ'],
        recommended: ['기하', '확률과 통계', '사회·문화'],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅰ / 권장: 기하, 확률과 통계, 사회·문화',
        sourceNote: '중앙대 가이드북 공학 편 p.26',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '건축·도시공학은 공간 감각을 위한 기하·미적분과 구조 이해를 위한 물리학Ⅰ 및 지리·사회 융합 이수를 권장.',
        pageNumber: 39,
      },
    ],
  },
  '경영학·경제학': {
    targetMajor: '경영학·경제학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '경제학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계'],
        recommended: ['경제', '사회·문화'],
        exactRuleText: '핵심권장: 미적분, 확률과 통계 / 권장: 경제, 사회·문화',
        sourceNote: '서울대 사회과학대학 표 2-1',
      },
      {
        universityName: '서울대학교',
        departmentName: '경영대학',
        foundInGuide: true,
        coreRecommended: ['확률과 통계'],
        recommended: ['미적분', '경제', '경제 수학'],
        exactRuleText: '핵심권장: 확률과 통계 / 권장: 미적분, 경제, 경제 수학',
        sourceNote: '서울대 경영대학 표 2-2',
      },
      {
        universityName: '경희대학교',
        departmentName: '경영학과·경제학과',
        foundInGuide: true,
        coreRecommended: ['확률과 통계', '경제'],
        recommended: ['미적분', '경제 수학', '사회·문화'],
        exactRuleText: '핵심권장: 확률과 통계, 경제 / 권장: 미적분, 경제 수학, 사회·문화',
        sourceNote: '경희대 상경계열 안내 p.19',
      },
      {
        universityName: '중앙대학교',
        departmentName: '경영경제대학',
        foundInGuide: true,
        coreRecommended: ['확률과 통계', '미적분, 경제 수학 중 1과목 이상'],
        recommended: ['경제', '사회·문화'],
        exactRuleText: '핵심권장: 확률과 통계, (미적분, 경제 수학 중 1과목 이상) / 권장: 경제, 사회·문화',
        sourceNote: '중앙대 가이드북 상경 편 p.15',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '상경계열은 확률과 통계와 미적분(또는 경제 수학), 경제 과목 이수를 통해 수리·통계적 사고력을 강조함.',
        pageNumber: 19,
      },
    ],
  },
  '간호학': {
    targetMajor: '간호학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '간호대학',
        foundInGuide: true,
        coreRecommended: ['생명과학Ⅰ'],
        recommended: ['확률과 통계', '화학Ⅰ', '생명과학Ⅱ', '사회·문화'],
        exactRuleText: '핵심권장: 생명과학Ⅰ / 권장: 확률과 통계, 화학Ⅰ, 생명과학Ⅱ, 사회·문화',
        sourceNote: '서울대 간호대학 표 5-3',
      },
      {
        universityName: '경희대학교',
        departmentName: '간호학과',
        foundInGuide: true,
        coreRecommended: ['확률과 통계', '생명과학Ⅰ', '화학Ⅰ, 생명과학Ⅱ 중 1과목 이상'],
        recommended: ['생활과 윤리', '사회·문화'],
        exactRuleText: '핵심권장: 확률과 통계, 생명과학Ⅰ, (화학Ⅰ, 생명과학Ⅱ 중 1과목 이상) / 권장: 생활과 윤리, 사회·문화',
        sourceNote: '경희대 보건·간호 계열 안내 p.67',
      },
      {
        universityName: '중앙대학교',
        departmentName: '간호학과',
        foundInGuide: true,
        coreRecommended: ['생명과학Ⅰ', '확률과 통계'],
        recommended: ['화학Ⅰ', '생명과학Ⅱ', '사회·문화'],
        exactRuleText: '핵심권장: 생명과학Ⅰ, 확률과 통계 / 권장: 화학Ⅰ, 생명과학Ⅱ, 사회·문화',
        sourceNote: '중앙대 가이드북 보건 편 p.47',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '간호학과는 생명과학Ⅰ과 확률과 통계를 기본으로 화학Ⅰ·생명과학Ⅱ 및 사회·윤리 교과 연계를 권장.',
        pageNumber: 67,
      },
    ],
  },
  '행정학·정치외교학': {
    targetMajor: '행정학·정치외교학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '정치외교학부',
        foundInGuide: true,
        coreRecommended: ['정치와 법', '사회·문화'],
        recommended: ['경제', '확률과 통계', '세계사'],
        exactRuleText: '핵심권장: 정치와 법(정치+법과 사회), 사회·문화 / 권장: 경제, 확률과 통계, 세계사',
        sourceNote: '서울대 사회과학대학 표 2-3',
      },
      {
        universityName: '경희대학교',
        departmentName: '행정학과·정치외교학과',
        foundInGuide: true,
        coreRecommended: ['정치와 법', '경제, 사회·문화 중 1과목 이상'],
        recommended: ['확률과 통계', '생활과 윤리'],
        exactRuleText: '핵심권장: 정치와 법, (경제, 사회·문화 중 1과목 이상) / 권장: 확률과 통계, 생활과 윤리',
        sourceNote: '경희대 사회과학계열 안내 p.22',
      },
      {
        universityName: '고려대학교',
        departmentName: '행정학과·정치외교학과',
        foundInGuide: true,
        coreRecommended: ['정치와 법', '확률과 통계'],
        recommended: ['경제', '사회·문화', '세계사'],
        exactRuleText: '핵심권장: 정치와 법, 확률과 통계 / 권장: 경제, 사회·문화, 세계사',
        sourceNote: '5개 대학 공동연구 안내서 p.28',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '행정·정치외교 계열은 정치와 법(2022 정치+법과 사회), 사회·문화, 경제 및 통계 분석을 위한 확률과 통계를 권장.',
        pageNumber: 22,
      },
    ],
  },
  '미디어·커뮤니케이션': {
    targetMajor: '미디어·커뮤니케이션',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '경희대학교',
        departmentName: '미디어학과',
        foundInGuide: true,
        coreRecommended: ['사회·문화', '확률과 통계'],
        recommended: ['언어와 매체', '화법과 작문', '정치와 법'],
        exactRuleText: '핵심권장: 사회·문화, 확률과 통계 / 권장: 언어와 매체, 화법과 작문, 정치와 법',
        sourceNote: '경희대 사회·미디어 계열 p.24',
      },
      {
        universityName: '중앙대학교',
        departmentName: '미디어커뮤니케이션학부',
        foundInGuide: true,
        coreRecommended: ['사회·문화', '언어와 매체'],
        recommended: ['확률과 통계', '생활과 윤리', '정보'],
        exactRuleText: '핵심권장: 사회·문화, 언어와 매체 / 권장: 확률과 통계, 생활과 윤리, 정보',
        sourceNote: '중앙대 가이드북 사회과학 편 p.18',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '미디어·언론 계열은 사회·문화와 언어와 매체(매체 의사소통), 데이터 저널리즘을 위한 확률과 통계 이수를 권장.',
        pageNumber: 24,
      },
    ],
  },
  '교육학·사범계열': {
    targetMajor: '교육학·사범계열',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '교육학과',
        foundInGuide: true,
        coreRecommended: ['사회·문화', '확률과 통계'],
        recommended: ['생활과 윤리', '교육학', '심리학'],
        exactRuleText: '핵심권장: 사회·문화, 확률과 통계 / 권장: 생활과 윤리, 교육학, 심리학',
        sourceNote: '서울대 사범대학 표 6-1',
      },
      {
        universityName: '고려대학교',
        departmentName: '교육학과',
        foundInGuide: true,
        coreRecommended: ['사회·문화', '생활과 윤리'],
        recommended: ['확률과 통계', '교육학', '심리학'],
        exactRuleText: '핵심권장: 사회·문화, 생활과 윤리 / 권장: 확률과 통계, 교육학, 심리학',
        sourceNote: '5개 대학 공동연구 사범계열 p.104',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '교육학과는 사회·문화, 확률과 통계 및 교양 선택 교육학(교육의 이해)·심리학(인간과 심리) 연계를 권장.',
        pageNumber: 104,
      },
    ],
  },
  '심리학·사회복지학': {
    targetMajor: '심리학·사회복지학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '심리학과',
        foundInGuide: true,
        coreRecommended: ['확률과 통계', '사회·문화'],
        recommended: ['생명과학Ⅰ', '미적분', '심리학'],
        exactRuleText: '핵심권장: 확률과 통계, 사회·문화 / 권장: 생명과학Ⅰ, 미적분, 심리학',
        sourceNote: '서울대 사회과학대학 표 2-4',
      },
      {
        universityName: '중앙대학교',
        departmentName: '심리학과·사회복지학부',
        foundInGuide: true,
        coreRecommended: ['사회·문화', '확률과 통계'],
        recommended: ['생활과 윤리', '생명과학Ⅰ', '심리학'],
        exactRuleText: '핵심권장: 사회·문화, 확률과 통계 / 권장: 생활과 윤리, 생명과학Ⅰ, 심리학',
        sourceNote: '중앙대 가이드북 사회과학 편 p.20',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '심리·사회복지 계열은 통계 분석 역량(확률과 통계), 사회·문화 및 인지·뇌과학 기초(생명과학Ⅰ)를 권장.',
        pageNumber: 20,
      },
    ],
  },
  '수학과·통계학': {
    targetMajor: '수학과·통계학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '수리과학부·통계학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계', '기하'],
        recommended: ['인공지능 수학', '정보', '데이터 과학'],
        exactRuleText: '핵심권장: 미적분, 확률과 통계, 기하 / 권장: 인공지능 수학, 정보, 데이터 과학',
        sourceNote: '서울대 자연과학대학 표 4-1',
      },
      {
        universityName: '고려대학교',
        departmentName: '수학과·통계학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '확률과 통계', '기하'],
        recommended: ['경제', '정보', '인공지능 수학'],
        exactRuleText: '핵심권장: 미적분, 확률과 통계, 기하 / 권장: 경제, 정보, 인공지능 수학',
        sourceNote: '5개 대학 공동연구 자연계열 p.77',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '수학·통계학 계열은 미적분(미적분Ⅱ)·확률과 통계·기하 3과목 모두를 핵심권장으로 제시.',
        pageNumber: 77,
      },
    ],
  },
  '물리학·천문학': {
    targetMajor: '물리학·천문학',
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: '2026-03-01T00:00:00.000Z',
    isDemoData: true,
    universities: [
      {
        universityName: '서울대학교',
        departmentName: '물리·천문학부',
        foundInGuide: true,
        coreRecommended: ['미적분', '기하', '물리학Ⅱ'],
        recommended: ['확률과 통계', '물리학Ⅰ', '지구과학Ⅱ'],
        exactRuleText: '핵심권장: 미적분, 기하, 물리학Ⅱ / 권장: 확률과 통계, 물리학Ⅰ, 지구과학Ⅱ',
        sourceNote: '서울대 자연과학대학 표 4-1',
      },
      {
        universityName: '경희대학교',
        departmentName: '물리학과·우주과학과',
        foundInGuide: true,
        coreRecommended: ['미적분', '물리학Ⅰ', '물리학Ⅱ'],
        recommended: ['기하', '지구과학Ⅰ', '지구과학Ⅱ'],
        exactRuleText: '핵심권장: 미적분, 물리학Ⅰ, 물리학Ⅱ / 권장: 기하, 지구과학Ⅰ, 지구과학Ⅱ',
        sourceNote: '경희대 자연과학계열 p.52',
      },
    ],
    citations: [
      {
        fileName: '[샘플] 주요대학_전공연계_교과이수_가이드북_2026.pdf',
        source: '물리·천문 계열은 미적분·기하와 물리학Ⅱ(역학과 에너지·전자기와 양자) 및 천문 영역(행성우주과학) 연계를 권장.',
        pageNumber: 52,
      },
    ],
  },
};

export const ALL_DEMO_MAJORS = Object.keys(DEMO_STAGE1_BY_MAJOR);

export function findDemoStage1ForMajor(targetMajor: string): Stage1ExtractionResult {
  const exact = DEMO_STAGE1_BY_MAJOR[targetMajor];
  if (exact) return exact;

  const n = targetMajor.toLowerCase();
  if (n.includes('반도체') || n.includes('전자') || n.includes('전기'))
    return DEMO_STAGE1_BY_MAJOR['반도체·전자공학'];
  if (n.includes('기계') || n.includes('로봇') || n.includes('항공'))
    return DEMO_STAGE1_BY_MAJOR['기계공학'];
  if (n.includes('의예') || n.includes('치의') || n.includes('의학'))
    return DEMO_STAGE1_BY_MAJOR['의예과·치의예과'];
  if (n.includes('약학') || n.includes('생명') || n.includes('바이오'))
    return DEMO_STAGE1_BY_MAJOR['약학·생명공학'];
  if (n.includes('화학') || n.includes('신소재') || n.includes('재료') || n.includes('화공'))
    return DEMO_STAGE1_BY_MAJOR['화학공학·신소재공학'];
  if (n.includes('건축') || n.includes('도시') || n.includes('토목'))
    return DEMO_STAGE1_BY_MAJOR['건축학·도시공학'];
  if (n.includes('경영') || n.includes('경제') || n.includes('상경'))
    return DEMO_STAGE1_BY_MAJOR['경영학·경제학'];
  if (n.includes('간호') || n.includes('보건'))
    return DEMO_STAGE1_BY_MAJOR['간호학'];
  if (n.includes('행정') || n.includes('정치') || n.includes('외교') || n.includes('법'))
    return DEMO_STAGE1_BY_MAJOR['행정학·정치외교학'];
  if (n.includes('미디어') || n.includes('언론') || n.includes('커뮤니케이션') || n.includes('광고'))
    return DEMO_STAGE1_BY_MAJOR['미디어·커뮤니케이션'];
  if (n.includes('교육') || n.includes('사범'))
    return DEMO_STAGE1_BY_MAJOR['교육학·사범계열'];
  if (n.includes('심리') || n.includes('사회복지'))
    return DEMO_STAGE1_BY_MAJOR['심리학·사회복지학'];
  if (n.includes('수학') || n.includes('통계'))
    return DEMO_STAGE1_BY_MAJOR['수학과·통계학'];
  if (n.includes('물리') || n.includes('천문') || n.includes('우주'))
    return DEMO_STAGE1_BY_MAJOR['물리학·천문학'];
  if (n.includes('컴퓨터') || n.includes('소프트웨어') || n.includes('ai') || n.includes('인공지능'))
    return DEMO_STAGE1_BY_MAJOR['컴퓨터공학·소프트웨어'];

  return {
    targetMajor,
    guidebookStoreName: 'demo://major-fit-sample-guidebook',
    extractedAt: new Date().toISOString(),
    isDemoData: true,
    universities: [
      {
        universityName: '샘플 가이드북 미수록 학과',
        departmentName: targetMajor,
        foundInGuide: false,
        coreRecommended: [],
        recommended: [],
        exactRuleText: `"${targetMajor}" 기준은 체험 샘플 15개 계열에 포함되어 있지 않습니다. 실제 대학 가이드북 PDF를 서고에 업로드하거나 [기준 수동 보정]에서 직접 등록해 주세요.`,
      },
    ],
    citations: [],
    notes: '체험 샘플에 없는 학과입니다. 실제 가이드북 PDF 업로드 또는 교사 수동 보정으로 기준을 등록할 수 있습니다.',
  };
}

export const SAMPLE_STUDENT_PRESETS: Array<{
  label: string;
  description: string;
  profile: StudentSubjectProfile;
}> = [
  {
    label: 'S001 · 반도체·전자(2022 개정)',
    description: '역학과 에너지(물리학Ⅱ 50% 부분 충족) + 기하 수강 예정 시나리오',
    profile: {
      anonId: 'S001',
      localDisplayName: '김민준 (샘플)',
      curriculum: '2022',
      targetMajor: '반도체·전자공학',
      secondaryMajors: ['컴퓨터공학·소프트웨어', '기계공학'],
      completedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '확률과 통계', '물리학', '화학', '정보'],
      plannedSubjects: ['역학과 에너지', '기하'],
      customSubjects: [],
      counselorMemo: '역학과 에너지 수강 예정(부분 충족 50%). 완전 충족 위해 전자기와 양자 공동교육과정 신청 안내 필요',
    },
  },
  {
    label: 'S002 · 컴퓨터공학(2022 개정)',
    description: '미적분Ⅱ·확률과 통계·기하·정보 이수 안정 사례',
    profile: {
      anonId: 'S002',
      localDisplayName: '이서연 (샘플)',
      curriculum: '2022',
      targetMajor: '컴퓨터공학·소프트웨어',
      secondaryMajors: ['수학과·통계학'],
      completedSubjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '확률과 통계', '물리학', '정보'],
      plannedSubjects: ['기하', '인공지능 기초'],
      customSubjects: [],
      counselorMemo: '핵심권장 충족 우수. AI 수학 또는 데이터 과학 세특 연계 추천',
    },
  },
  {
    label: 'S003 · 의예과(2015 개정)',
    description: '생명과학Ⅱ 수강 예정·화학Ⅱ 보완 검토 사례',
    profile: {
      anonId: 'S003',
      localDisplayName: '박지후 (샘플)',
      curriculum: '2015',
      targetMajor: '의예과·치의예과',
      secondaryMajors: ['약학·생명공학', '간호학'],
      completedSubjects: ['수학Ⅰ', '수학Ⅱ', '미적분', '확률과 통계', '화학Ⅰ', '생명과학Ⅰ'],
      plannedSubjects: ['생명과학Ⅱ'],
      customSubjects: [],
      counselorMemo: '3학년 1학기 생명과학Ⅱ(교내 개설) 수강 예정 및 화학Ⅱ(공동교육과정) 검토',
    },
  },
  {
    label: 'S004 · 경영·경제(2022 개정)',
    description: '확률과 통계·경제 이수, 미적분Ⅱ 누락 사례',
    profile: {
      anonId: 'S004',
      localDisplayName: '최하은 (샘플)',
      curriculum: '2022',
      targetMajor: '경영학·경제학',
      secondaryMajors: ['행정학·정치외교학'],
      completedSubjects: ['대수', '미적분Ⅰ', '확률과 통계', '경제', '사회와 문화', '영어 독해와 작문'],
      plannedSubjects: [],
      customSubjects: [],
      counselorMemo: '서울대 경제학부 지망 시 미적분Ⅱ 추가 이수 강력 권장',
    },
  },
];

export const SAMPLE_CLASS_BATCH_ROWS: ClassBatchRow[] = [
  {
    anonId: 'S001',
    localDisplayName: '김민준',
    curriculum: '2022',
    targetMajor: '반도체·전자공학',
    subjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '확률과 통계', '물리학', '화학', '정보'],
    plannedSubjects: ['역학과 에너지', '기하'],
  },
  {
    anonId: 'S002',
    localDisplayName: '이서연',
    curriculum: '2022',
    targetMajor: '컴퓨터공학·소프트웨어',
    subjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '확률과 통계', '기하', '물리학', '정보'],
  },
  {
    anonId: 'S003',
    localDisplayName: '박지후',
    curriculum: '2015',
    targetMajor: '의예과·치의예과',
    subjects: ['수학Ⅰ', '수학Ⅱ', '미적분', '확률과 통계', '화학Ⅰ', '생명과학Ⅰ'],
    plannedSubjects: ['생명과학Ⅱ'],
  },
  {
    anonId: 'S004',
    localDisplayName: '최하은',
    curriculum: '2022',
    targetMajor: '경영학·경제학',
    subjects: ['대수', '미적분Ⅰ', '확률과 통계', '경제', '사회와 문화'],
  },
  {
    anonId: 'S005',
    localDisplayName: '정우진',
    curriculum: '2022',
    targetMajor: '기계공학',
    subjects: ['대수', '미적분Ⅰ', '확률과 통계', '물리학', '지구과학'],
  },
  {
    anonId: 'S006',
    localDisplayName: '한지민',
    curriculum: '2015',
    targetMajor: '간호학',
    subjects: ['수학Ⅰ', '수학Ⅱ', '확률과 통계', '생명과학Ⅰ', '화학Ⅰ', '사회·문화'],
  },
  {
    anonId: 'S007',
    localDisplayName: '윤도현',
    curriculum: '2022',
    targetMajor: '화학공학·신소재공학',
    subjects: ['대수', '미적분Ⅰ', '미적분Ⅱ', '물리학', '화학'],
    plannedSubjects: ['물질과 에너지'],
  },
  {
    anonId: 'S008',
    localDisplayName: '강수아',
    curriculum: '2022',
    targetMajor: '행정학·정치외교학',
    subjects: ['대수', '미적분Ⅰ', '확률과 통계', '정치', '사회와 문화'],
  },
];
