import {
  findSubjectEntry,
  normalizeSubjectKey,
} from '../../constants/subjectEquivalenceMap';
import type {
  CurriculumVersion,
  LocalMatchSummary,
  RequirementRule,
  RuleMatchEvaluation,
  UniversityFitStatus,
  UniversityMajorRequirement,
  UniversityMatchResult,
} from '../../types/majorFit';

interface NormalizedStudentToken {
  raw: string;
  normalizedKey: string;
  canonicalId: string | null;
}

/**
 * 권장 과목 규칙 문자열을 구조화된 RequirementRule로 파싱합니다.
 * 예:
 * - "미적분" -> { subjects: ["미적분"], minSelect: 1 }
 * - "물리학Ⅱ, 화학Ⅱ 중 1과목 이상" -> { subjects: ["물리학Ⅱ", "화학Ⅱ"], minSelect: 1 }
 * - "물리학Ⅰ, 화학Ⅰ, 생명과학Ⅰ 중 택2" -> { subjects: ["물리학Ⅰ", "화학Ⅰ", "생명과학Ⅰ"], minSelect: 2 }
 * - "미적분 또는 기하" -> { subjects: ["미적분", "기하"], minSelect: 1 }
 */
export function parseRequirementRule(rawRuleText: string): RequirementRule {
  const trimmed = rawRuleText.trim();
  if (!trimmed) {
    return { exactRuleText: '', subjects: [], minSelect: 0 };
  }

  // "중 N과목 이상", "중 택N", "택 N", "(택1)" 패턴 탐지
  const selectMatch =
    trimmed.match(/중\s*(\d+)\s*과목\s*이상/) ??
    trimmed.match(/중\s*택\s*(\d+)/) ??
    trimmed.match(/택\s*(\d+)/) ??
    trimmed.match(/(\d+)\s*과목\s*선택/) ??
    trimmed.match(/(\d+)\s*과목\s*이상/);

  const hasOrConnector = /\s+(?:또는|혹은|or)\s+/i.test(trimmed);

  // 규칙 꼬리 문구 제거 후 과목 목록 분리
  let subjectPart = trimmed
    .replace(/^[가-힣A-Za-z·/\s]+:\s*/, '') // 앞쪽 "과학: " 같은 영역 접두사 제거
    .replace(/\(?\s*중\s*\d+\s*과목\s*이상\s*\)?/g, '')
    .replace(/\(?\s*중\s*택\s*\d+\s*\)?/g, '')
    .replace(/\(?\s*택\s*\d+\s*\)?/g, '')
    .replace(/\(?\s*\d+\s*과목\s*(?:선택|이상)\s*\)?/g, '')
    .replace(/이수\s*권장|권장|필수/g, '')
    .trim();

  // "물리학Ⅱ, 화학Ⅱ" / "미적분 또는 기하" / "물리학Ⅰ/화학Ⅰ" 분리
  // 단, "사회·문화"처럼 과목명 내부에 가운뎃점이 있는 경우는 보존한다.
  const protectedText = subjectPart.replace(/사회\s*[·‧ㆍ]\s*문화/g, '사회__DOT__문화');

  const rawTokens = protectedText
    .split(/(?:,|\/|및|\s+또는\s+|\s+혹은\s+|\s+or\s+|·|‧)/i)
    .map((s) => s.replace(/사회__DOT__문화/g, '사회·문화').trim())
    .filter((s) => s.length > 0);

  const uniqueSubjects = Array.from(new Set(rawTokens));

  let minSelect = uniqueSubjects.length;
  if (selectMatch) {
    minSelect = Math.max(1, Math.min(uniqueSubjects.length, Number(selectMatch[1])));
  } else if (hasOrConnector && uniqueSubjects.length >= 2) {
    minSelect = 1;
  }

  return {
    exactRuleText: trimmed,
    subjects: uniqueSubjects,
    minSelect,
  };
}

/**
 * 학생의 이수 과목 목록을 정규화 토큰 배열로 변환합니다.
 */
export function buildNormalizedStudentTokens(subjects: string[]): NormalizedStudentToken[] {
  const seen = new Set<string>();
  const tokens: NormalizedStudentToken[] = [];

  for (const raw of subjects) {
    const clean = raw.trim();
    if (!clean) continue;
    const normalizedKey = normalizeSubjectKey(clean);
    if (!normalizedKey || seen.has(normalizedKey)) continue;
    seen.add(normalizedKey);

    const entry = findSubjectEntry(clean);
    tokens.push({
      raw: clean,
      normalizedKey,
      canonicalId: entry?.canonicalId ?? null,
    });
  }
  return tokens;
}

/**
 * 요구 과목 1개가 학생의 이수 과목 목록과 일치하는지 2015↔2022 동등성까지 포함해 검사합니다.
 */
export function matchSingleSubject(
  requiredSubject: string,
  studentTokens: NormalizedStudentToken[],
): { matched: boolean; matchedBy?: string; viaCurriculumMapping: boolean } {
  const reqKey = normalizeSubjectKey(requiredSubject);
  const reqEntry = findSubjectEntry(requiredSubject);

  // 1. 정확 표기(정규화 키) 우선 일치
  const exactHit = studentTokens.find((t) => t.normalizedKey === reqKey);
  if (exactHit) {
    return {
      matched: true,
      matchedBy: exactHit.raw,
      viaCurriculumMapping: false,
    };
  }

  // 2. 2015 ↔ 2022 동등 과목(canonicalId) 일치
  if (reqEntry) {
    const canonicalHit = studentTokens.find((t) => t.canonicalId === reqEntry.canonicalId);
    if (canonicalHit) {
      return {
        matched: true,
        matchedBy: canonicalHit.raw,
        viaCurriculumMapping: true,
      };
    }
  }

  return { matched: false, viaCurriculumMapping: false };
}

/**
 * 단일 RequirementRule을 학생 과목 목록과 대조하여 충족 여부를 결정론적으로 판정합니다.
 */
export function evaluateRequirementRule(
  rule: RequirementRule,
  studentTokens: NormalizedStudentToken[],
): RuleMatchEvaluation {
  if (rule.subjects.length === 0 || rule.minSelect === 0) {
    return {
      rule,
      matched: true,
      matchedSubjects: [],
      missingCandidates: [],
      remainingCount: 0,
    };
  }

  const matchedSubjects: RuleMatchEvaluation['matchedSubjects'] = [];
  const missingCandidates: string[] = [];

  for (const candidate of rule.subjects) {
    const hit = matchSingleSubject(candidate, studentTokens);
    if (hit.matched && hit.matchedBy) {
      matchedSubjects.push({
        required: candidate,
        matchedBy: hit.matchedBy,
        viaCurriculumMapping: hit.viaCurriculumMapping,
      });
    } else {
      missingCandidates.push(candidate);
    }
  }

  const remainingCount = Math.max(0, rule.minSelect - matchedSubjects.length);
  const matched = remainingCount === 0;

  return {
    rule,
    matched,
    matchedSubjects,
    missingCandidates: matched ? [] : missingCandidates,
    remainingCount,
  };
}

/**
 * 학교 개설 과목 목록에 특정 과목(또는 2015↔2022 동등 과목)이 개설되어 있는지 확인합니다.
 */
export function isSubjectOfferedInSchool(
  subjectName: string,
  schoolOfferedSubjects: string[],
): boolean {
  const offeredTokens = buildNormalizedStudentTokens(schoolOfferedSubjects);
  return matchSingleSubject(subjectName, offeredTokens).matched;
}

/**
 * 학생 이수 과목 목록과 추출된 대학별 권장 과목 기준을 100% 결정론적으로 대조합니다.
 */
export function evaluateStudentMajorFit(params: {
  studentAnonId: string;
  targetMajor: string;
  curriculum: CurriculumVersion;
  studentSubjects: string[];
  requirements: UniversityMajorRequirement[];
  schoolOfferedSubjects: string[];
}): LocalMatchSummary {
  const {
    studentAnonId,
    targetMajor,
    curriculum,
    studentSubjects,
    requirements,
    schoolOfferedSubjects,
  } = params;

  const studentTokens = buildNormalizedStudentTokens(studentSubjects);
  const offeredTokens = buildNormalizedStudentTokens(schoolOfferedSubjects);

  const normalizedSubjects = studentTokens.map((t) => {
    const entry = t.canonicalId
      ? findSubjectEntry(t.raw)
      : undefined;
    return {
      raw: t.raw,
      canonicalId: t.canonicalId,
      canonicalName2015: entry?.name2015 ?? t.raw,
      equivalentNames2022: entry?.names2022 ?? [t.raw],
    };
  });

  const missingCoreFrequency = new Map<string, number>();

  const universityResults: UniversityMatchResult[] = requirements.map((req) => {
    if (!req.foundInGuide) {
      return {
        universityName: req.universityName,
        departmentName: req.departmentName,
        foundInGuide: false,
        status: 'NOT_IN_GUIDE',
        exactRuleText: req.exactRuleText || '업로드된 가이드북에서 해당 학과 기준을 찾지 못했습니다.',
        sourceNote: req.sourceNote,
        coreEvaluations: [],
        recommendedEvaluations: [],
        coreTotalCount: 0,
        coreMatchedCount: 0,
        coreFulfillmentRate: 0,
        recommendedTotalCount: 0,
        recommendedMatchedCount: 0,
        recommendedFulfillmentRate: 0,
        overallFulfillmentRate: 0,
        missingCoreSubjects: [],
        missingRecommendedSubjects: [],
        inSchoolSupplementCandidates: [],
        jointOrOnlineCandidates: [],
      };
    }

    const coreRules = req.coreRecommended
      .map(parseRequirementRule)
      .filter((r) => r.subjects.length > 0);
    const recRules = req.recommended
      .map(parseRequirementRule)
      .filter((r) => r.subjects.length > 0);

    const coreEvaluations = coreRules.map((rule) =>
      evaluateRequirementRule(rule, studentTokens),
    );
    const recommendedEvaluations = recRules.map((rule) =>
      evaluateRequirementRule(rule, studentTokens),
    );

    const coreTotalCount = coreEvaluations.length;
    const coreMatchedCount = coreEvaluations.filter((e) => e.matched).length;
    const coreFulfillmentRate =
      coreTotalCount === 0 ? 100 : Math.round((coreMatchedCount / coreTotalCount) * 100);

    const recommendedTotalCount = recommendedEvaluations.length;
    const recommendedMatchedCount = recommendedEvaluations.filter((e) => e.matched).length;
    const recommendedFulfillmentRate =
      recommendedTotalCount === 0
        ? 100
        : Math.round((recommendedMatchedCount / recommendedTotalCount) * 100);

    const totalRules = coreTotalCount + recommendedTotalCount;
    const totalMatched = coreMatchedCount + recommendedMatchedCount;
    const overallFulfillmentRate =
      totalRules === 0 ? 100 : Math.round((totalMatched / totalRules) * 100);

    const missingCoreSubjects: string[] = [];
    for (const ev of coreEvaluations) {
      if (!ev.matched) {
        if (ev.rule.subjects.length > 1 && ev.rule.minSelect < ev.rule.subjects.length) {
          missingCoreSubjects.push(ev.rule.exactRuleText);
          for (const cand of ev.missingCandidates) {
            missingCoreFrequency.set(cand, (missingCoreFrequency.get(cand) ?? 0) + 1);
          }
        } else {
          for (const cand of ev.missingCandidates) {
            missingCoreSubjects.push(cand);
            missingCoreFrequency.set(cand, (missingCoreFrequency.get(cand) ?? 0) + 1);
          }
        }
      }
    }

    const missingRecommendedSubjects: string[] = [];
    for (const ev of recommendedEvaluations) {
      if (!ev.matched) {
        if (ev.rule.subjects.length > 1 && ev.rule.minSelect < ev.rule.subjects.length) {
          missingRecommendedSubjects.push(ev.rule.exactRuleText);
        } else {
          missingRecommendedSubjects.push(...ev.missingCandidates);
        }
      }
    }

    // 누락 과목 후보군을 교내 개설 vs 공동교육과정/온라인학교로 분류
    const uniqueMissingAtoms = new Set<string>();
    for (const ev of [...coreEvaluations, ...recommendedEvaluations]) {
      if (!ev.matched) {
        for (const cand of ev.missingCandidates) {
          uniqueMissingAtoms.add(cand);
        }
      }
    }

    const inSchoolCandidates: string[] = [];
    const jointOrOnlineCandidates: string[] = [];
    for (const subj of uniqueMissingAtoms) {
      if (matchSingleSubject(subj, offeredTokens).matched) {
        inSchoolCandidates.push(subj);
      } else {
        jointOrOnlineCandidates.push(subj);
      }
    }

    let status: UniversityFitStatus = 'STRONG';
    if (coreTotalCount > 0 && coreFulfillmentRate < 100) {
      status = coreFulfillmentRate >= 50 ? 'CAUTION' : 'RISK';
    } else if (recommendedTotalCount > 0 && recommendedFulfillmentRate < 60) {
      status = 'CAUTION';
    }

    return {
      universityName: req.universityName,
      departmentName: req.departmentName,
      foundInGuide: true,
      status,
      exactRuleText: req.exactRuleText,
      sourceNote: req.sourceNote,
      coreEvaluations,
      recommendedEvaluations,
      coreTotalCount,
      coreMatchedCount,
      coreFulfillmentRate,
      recommendedTotalCount,
      recommendedMatchedCount,
      recommendedFulfillmentRate,
      overallFulfillmentRate,
      missingCoreSubjects: Array.from(new Set(missingCoreSubjects)),
      missingRecommendedSubjects: Array.from(new Set(missingRecommendedSubjects)),
      inSchoolSupplementCandidates: inSchoolCandidates,
      jointOrOnlineCandidates,
    };
  });

  const validUnivs = universityResults.filter((u) => u.foundInGuide);
  const averageCoreRate =
    validUnivs.length === 0
      ? 0
      : Math.round(
          validUnivs.reduce((acc, u) => acc + u.coreFulfillmentRate, 0) / validUnivs.length,
        );
  const averageOverallRate =
    validUnivs.length === 0
      ? 0
      : Math.round(
          validUnivs.reduce((acc, u) => acc + u.overallFulfillmentRate, 0) / validUnivs.length,
        );

  const topMissingCoreSubjects = Array.from(missingCoreFrequency.entries())
    .map(([subject, missingCount]) => ({
      subject,
      missingCount,
      offeredInSchool: matchSingleSubject(subject, offeredTokens).matched,
    }))
    .sort((a, b) => b.missingCount - a.missingCount || a.subject.localeCompare(b.subject, 'ko'));

  return {
    studentAnonId,
    targetMajor,
    curriculum,
    normalizedSubjects,
    universityResults,
    averageCoreRate,
    averageOverallRate,
    topMissingCoreSubjects,
  };
}
