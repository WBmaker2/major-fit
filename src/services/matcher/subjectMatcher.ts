import {
  findSubjectEntry,
  normalizeSubjectKey,
} from '../../constants/subjectEquivalenceMap';
import type {
  ClassBatchDiagnosisItem,
  CurriculumVersion,
  LocalMatchSummary,
  MatchedSubjectDetail,
  RequirementRule,
  RuleMatchEvaluation,
  UniversityFitStatus,
  UniversityMajorRequirement,
  UniversityMatchResult,
  UnmetSubjectDemand,
} from '../../types/majorFit';

interface NormalizedStudentToken {
  raw: string;
  normalizedKey: string;
  canonicalId: string | null;
  source: 'COMPLETED' | 'PLANNED';
}

/**
 * 권장 과목 규칙 문자열을 구조화된 RequirementRule로 파싱합니다.
 */
export function parseRequirementRule(rawRuleText: string): RequirementRule {
  const trimmed = rawRuleText.trim();
  if (!trimmed) {
    return { exactRuleText: '', subjects: [], minSelect: 0 };
  }

  const selectMatch =
    trimmed.match(/중\s*(\d+)\s*과목\s*이상/) ??
    trimmed.match(/중\s*택\s*(\d+)/) ??
    trimmed.match(/택\s*(\d+)/) ??
    trimmed.match(/(\d+)\s*과목\s*선택/) ??
    trimmed.match(/(\d+)\s*과목\s*이상/);

  const hasOrConnector = /\s+(?:또는|혹은|or)\s+/i.test(trimmed);

  const subjectPart = trimmed
    .replace(/^[가-힣A-Za-z·/\s]+:\s*/, '')
    .replace(/\(?\s*중\s*\d+\s*과목\s*이상\s*\)?/g, '')
    .replace(/\(?\s*중\s*택\s*\d+\s*\)?/g, '')
    .replace(/\(?\s*택\s*\d+\s*\)?/g, '')
    .replace(/\(?\s*\d+\s*과목\s*(?:선택|이상)\s*\)?/g, '')
    .replace(/이수\s*권장|권장|필수/g, '')
    .trim();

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
 * 학생의 이수 완료 + 수강 예정 과목 목록을 정규화 토큰 배열로 변환합니다.
 */
export function buildNormalizedStudentTokens(
  completedSubjects: string[],
  plannedSubjects: string[] = [],
): NormalizedStudentToken[] {
  const seen = new Set<string>();
  const tokens: NormalizedStudentToken[] = [];

  const pushAll = (list: string[], source: 'COMPLETED' | 'PLANNED') => {
    for (const raw of list) {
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
        source,
      });
    }
  };

  // 완료 과목 우선 등록 (완료와 예정에 중복이 있더라도 완료로 인정)
  pushAll(completedSubjects, 'COMPLETED');
  pushAll(plannedSubjects, 'PLANNED');

  return tokens;
}

/**
 * 요구 과목 1개와 학생 이수/예정 과목 대조 (2022 분할 과목 엄격 판정 적용)
 *
 * 엄격 판정 규칙:
 * - 가이드북 요구 과목이 2015 통합 과목(예: 물리학Ⅱ)이고 splitGroup=true(2022: 역학과 에너지 + 전자기와 양자)인 경우:
 *   - 학생이 정확히 물리학Ⅱ를 이수 -> creditScore = 1.0 (EXACT)
 *   - 학생이 2022 분할 2과목을 모두 이수 -> creditScore = 1.0 (FULL_EQUIVALENT)
 *   - 학생이 2022 분할 2과목 중 1과목만 이수 -> creditScore = 0.5 (PARTIAL_EQUIVALENT), missingSplitSiblings에 나머지 1과목 기록
 * - 반대로 가이드북이 2022 분할 과목 중 특정 1개(예: 역학과 에너지)를 요구할 때:
 *   - 학생이 역학과 에너지 이수 -> creditScore = 1.0 (EXACT)
 *   - 학생이 2015 상위 통합 과목(물리학Ⅱ) 이수 -> creditScore = 1.0 (FULL_EQUIVALENT)
 *   - 학생이 다른 쪽 분할 과목(전자기와 양자)만 이수 -> creditScore = 0 (미충족)
 */
export function matchSingleSubjectStrict(
  requiredSubject: string,
  studentTokens: NormalizedStudentToken[],
): MatchedSubjectDetail {
  const reqKey = normalizeSubjectKey(requiredSubject);
  const reqEntry = findSubjectEntry(requiredSubject);

  // 1. 정확 표기 일치
  const exactHit = studentTokens.find((t) => t.normalizedKey === reqKey);
  if (exactHit) {
    return {
      required: requiredSubject,
      matchedBy: [exactHit.raw],
      viaCurriculumMapping: false,
      equivalenceLevel: 'EXACT',
      creditScore: 1,
      fromPlannedOnly: exactHit.source === 'PLANNED',
      missingSplitSiblings: [],
    };
  }

  if (!reqEntry) {
    return {
      required: requiredSubject,
      matchedBy: [],
      viaCurriculumMapping: false,
      equivalenceLevel: 'NONE',
      creditScore: 0,
      fromPlannedOnly: false,
      missingSplitSiblings: [],
    };
  }

  // 2. 1:2 분할 과목 엄격 판정
  if (reqEntry.splitGroup && reqEntry.names2022.length > 1) {
    const req2015Key = normalizeSubjectKey(reqEntry.name2015);
    const reqIs2022Member = reqEntry.names2022.some(
      (n22) => normalizeSubjectKey(n22) === reqKey,
    );

    if (reqIs2022Member) {
      // 가이드북이 2022 분할 과목 1개(예: 역학과 에너지)를 지정 -> 2015 통합 과목(물리학Ⅱ) 이수 시 완전 동등 인정
      const parent2015Hit = studentTokens.find((t) => t.normalizedKey === req2015Key);
      if (parent2015Hit) {
        return {
          required: requiredSubject,
          matchedBy: [parent2015Hit.raw],
          viaCurriculumMapping: true,
          equivalenceLevel: 'FULL_EQUIVALENT',
          creditScore: 1,
          fromPlannedOnly: parent2015Hit.source === 'PLANNED',
          missingSplitSiblings: [],
        };
      }
      return {
        required: requiredSubject,
        matchedBy: [],
        viaCurriculumMapping: false,
        equivalenceLevel: 'NONE',
        creditScore: 0,
        fromPlannedOnly: false,
        missingSplitSiblings: [],
      };
    }

    // 가이드북이 2015 통합 과목(예: 물리학Ⅱ)을 요구 -> 2022 분할 과목 이수 개수별 엄격 가중
    const matched2022Tokens: NormalizedStudentToken[] = [];
    const missingSiblings: string[] = [];

    for (const splitName of reqEntry.names2022) {
      const splitKey = normalizeSubjectKey(splitName);
      const hit = studentTokens.find((t) => t.normalizedKey === splitKey);
      if (hit) {
        matched2022Tokens.push(hit);
      } else {
        missingSiblings.push(splitName);
      }
    }

    if (matched2022Tokens.length === 0) {
      return {
        required: requiredSubject,
        matchedBy: [],
        viaCurriculumMapping: false,
        equivalenceLevel: 'NONE',
        creditScore: 0,
        fromPlannedOnly: false,
        missingSplitSiblings: [],
      };
    }

    const ratio = matched2022Tokens.length / reqEntry.names2022.length;
    const isFull = matched2022Tokens.length >= reqEntry.names2022.length;
    const fromPlannedOnly = matched2022Tokens.every((t) => t.source === 'PLANNED');

    return {
      required: requiredSubject,
      matchedBy: matched2022Tokens.map((t) => t.raw),
      viaCurriculumMapping: true,
      equivalenceLevel: isFull ? 'FULL_EQUIVALENT' : 'PARTIAL_EQUIVALENT',
      creditScore: isFull ? 1 : Math.round(ratio * 100) / 100, // 1/2 = 0.5
      fromPlannedOnly,
      missingSplitSiblings: isFull ? [] : missingSiblings,
    };
  }

  // 3. 1:1 교육과정 동등 매핑 (예: 미적분 ↔ 미적분Ⅱ, 물리학Ⅰ ↔ 물리학)
  const canonicalHit = studentTokens.find((t) => t.canonicalId === reqEntry.canonicalId);
  if (canonicalHit) {
    return {
      required: requiredSubject,
      matchedBy: [canonicalHit.raw],
      viaCurriculumMapping: true,
      equivalenceLevel: 'FULL_EQUIVALENT',
      creditScore: 1,
      fromPlannedOnly: canonicalHit.source === 'PLANNED',
      missingSplitSiblings: [],
    };
  }

  return {
    required: requiredSubject,
    matchedBy: [],
    viaCurriculumMapping: false,
    equivalenceLevel: 'NONE',
    creditScore: 0,
    fromPlannedOnly: false,
    missingSplitSiblings: [],
  };
}

/**
 * 하위 호환용 단건 매칭 헬퍼 (creditScore >= 1 여부 반환)
 */
export function matchSingleSubject(
  requiredSubject: string,
  studentTokens: NormalizedStudentToken[],
): { matched: boolean; matchedBy?: string; viaCurriculumMapping: boolean } {
  const detail = matchSingleSubjectStrict(requiredSubject, studentTokens);
  return {
    matched: detail.creditScore >= 1,
    matchedBy: detail.matchedBy.join(' + ') || undefined,
    viaCurriculumMapping: detail.viaCurriculumMapping,
  };
}

/**
 * 단일 RequirementRule을 학생 과목 목록과 엄격 대조하여 충족 점수와 누락/부분충족 내역을 산출합니다.
 */
export function evaluateRequirementRule(
  rule: RequirementRule,
  studentTokens: NormalizedStudentToken[],
): RuleMatchEvaluation {
  if (rule.subjects.length === 0 || rule.minSelect === 0) {
    return {
      rule,
      matched: true,
      partialMatched: false,
      creditScore: 1,
      matchedSubjects: [],
      missingCandidates: [],
      missingSplitSiblings: [],
      remainingCount: 0,
    };
  }

  const evaluations = rule.subjects.map((cand) =>
    matchSingleSubjectStrict(cand, studentTokens),
  );

  // 택N 규칙에서는 후보 중 가장 높은 점수 상위 minSelect개의 평균으로 rule creditScore 계산
  const sortedByScore = [...evaluations].sort((a, b) => b.creditScore - a.creditScore);
  const topSlice = sortedByScore.slice(0, rule.minSelect);
  const rawScore =
    topSlice.reduce((sum, item) => sum + item.creditScore, 0) / rule.minSelect;
  const creditScore = Math.round(rawScore * 100) / 100;

  const fullCount = evaluations.filter((e) => e.creditScore >= 1).length;
  const matched = creditScore >= 1;
  const partialMatched = !matched && creditScore > 0;
  const remainingCount = Math.max(0, rule.minSelect - fullCount);

  const matchedSubjects = evaluations.filter((e) => e.creditScore > 0);
  const missingCandidates = matched
    ? []
    : evaluations.filter((e) => e.creditScore < 1).map((e) => e.required);

  const missingSplitSiblings = matched
    ? []
    : Array.from(
        new Set(evaluations.flatMap((e) => e.missingSplitSiblings)),
      );

  return {
    rule,
    matched,
    partialMatched,
    creditScore,
    matchedSubjects,
    missingCandidates,
    missingSplitSiblings,
    remainingCount,
  };
}

/**
 * 학교 개설 과목 목록에 특정 과목(또는 동등 과목)이 개설되어 있는지 확인합니다.
 * - 분할 과목(예: 물리학Ⅱ)은 2022 학교 개설 과목에 하나라도 있으면 개설된 쪽은 교내 보완, 없는 쪽은 교외 보완으로 판별합니다.
 */
export function isSubjectOfferedInSchool(
  subjectName: string,
  schoolOfferedSubjects: string[],
): boolean {
  const offeredTokens = buildNormalizedStudentTokens(schoolOfferedSubjects);
  const detail = matchSingleSubjectStrict(subjectName, offeredTokens);
  return detail.creditScore >= 1;
}

/**
 * 학생 이수 완료 + 수강 예정 과목과 대학별 권장 과목 기준을 100% 결정론적(엄격 판정)으로 대조합니다.
 */
export function evaluateStudentMajorFit(params: {
  studentAnonId: string;
  targetMajor: string;
  curriculum: CurriculumVersion;
  studentSubjects: string[];
  plannedSubjects?: string[];
  requirements: UniversityMajorRequirement[];
  schoolOfferedSubjects: string[];
}): LocalMatchSummary {
  const {
    studentAnonId,
    targetMajor,
    curriculum,
    studentSubjects,
    plannedSubjects = [],
    requirements,
    schoolOfferedSubjects,
  } = params;

  const allTokens = buildNormalizedStudentTokens(studentSubjects, plannedSubjects);
  const completedOnlyTokens = buildNormalizedStudentTokens(studentSubjects, []);
  const offeredTokens = buildNormalizedStudentTokens(schoolOfferedSubjects, []);

  const normalizedSubjects = allTokens.map((t) => {
    const entry = t.canonicalId ? findSubjectEntry(t.raw) : undefined;
    return {
      raw: t.raw,
      source: t.source,
      canonicalId: t.canonicalId,
      canonicalName2015: entry?.name2015 ?? t.raw,
      equivalentNames2022: entry?.names2022 ?? [t.raw],
    };
  });

  const missingCoreFrequency = new Map<
    string,
    { count: number; isPartialSplitSibling: boolean }
  >();

  const recordMissing = (subject: string, isPartialSplitSibling = false) => {
    const prev = missingCoreFrequency.get(subject);
    if (prev) {
      prev.count += 1;
      prev.isPartialSplitSibling =
        prev.isPartialSplitSibling || isPartialSplitSibling;
    } else {
      missingCoreFrequency.set(subject, { count: 1, isPartialSplitSibling });
    }
  };

  const universityResults: UniversityMatchResult[] = requirements.map((req) => {
    if (!req.foundInGuide) {
      return {
        universityName: req.universityName,
        departmentName: req.departmentName,
        foundInGuide: false,
        status: 'NOT_IN_GUIDE',
        exactRuleText:
          req.exactRuleText || '업로드된 가이드북에서 해당 학과 기준을 찾지 못했습니다.',
        sourceNote: req.sourceNote,
        coreEvaluations: [],
        recommendedEvaluations: [],
        coreTotalCount: 0,
        coreMatchedCount: 0,
        coreEarnedCredits: 0,
        coreFulfillmentRate: 0,
        completedOnlyCoreRate: 0,
        recommendedTotalCount: 0,
        recommendedMatchedCount: 0,
        recommendedFulfillmentRate: 0,
        overallFulfillmentRate: 0,
        missingCoreSubjects: [],
        partialCoreSubjects: [],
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
      evaluateRequirementRule(rule, allTokens),
    );
    const completedOnlyCoreEvals = coreRules.map((rule) =>
      evaluateRequirementRule(rule, completedOnlyTokens),
    );
    const recommendedEvaluations = recRules.map((rule) =>
      evaluateRequirementRule(rule, allTokens),
    );

    const coreTotalCount = coreEvaluations.length;
    const coreMatchedCount = coreEvaluations.filter((e) => e.matched).length;
    const coreEarnedCredits =
      Math.round(
        coreEvaluations.reduce((sum, e) => sum + e.creditScore, 0) * 100,
      ) / 100;
    const coreFulfillmentRate =
      coreTotalCount === 0
        ? 100
        : Math.round((coreEarnedCredits / coreTotalCount) * 100);

    const completedOnlyCoreCredits = completedOnlyCoreEvals.reduce(
      (sum, e) => sum + e.creditScore,
      0,
    );
    const completedOnlyCoreRate =
      coreTotalCount === 0
        ? 100
        : Math.round((completedOnlyCoreCredits / coreTotalCount) * 100);

    const recommendedTotalCount = recommendedEvaluations.length;
    const recommendedMatchedCount = recommendedEvaluations.filter(
      (e) => e.matched,
    ).length;
    const recEarnedCredits = recommendedEvaluations.reduce(
      (sum, e) => sum + e.creditScore,
      0,
    );
    const recommendedFulfillmentRate =
      recommendedTotalCount === 0
        ? 100
        : Math.round((recEarnedCredits / recommendedTotalCount) * 100);

    const totalRules = coreTotalCount + recommendedTotalCount;
    const totalEarned = coreEarnedCredits + recEarnedCredits;
    const overallFulfillmentRate =
      totalRules === 0 ? 100 : Math.round((totalEarned / totalRules) * 100);

    const missingCoreSubjects: string[] = [];
    const partialCoreSubjects: string[] = [];

    for (const ev of coreEvaluations) {
      if (ev.matched) continue;

      if (ev.partialMatched && ev.missingSplitSiblings.length > 0) {
        const siblingText = ev.missingSplitSiblings.join(', ');
        partialCoreSubjects.push(`${ev.rule.exactRuleText} (잔여: ${siblingText})`);
        for (const sib of ev.missingSplitSiblings) {
          recordMissing(sib, true);
        }
      } else if (
        ev.rule.subjects.length > 1 &&
        ev.rule.minSelect < ev.rule.subjects.length
      ) {
        missingCoreSubjects.push(ev.rule.exactRuleText);
        for (const cand of ev.missingCandidates) {
          recordMissing(cand, false);
        }
      } else {
        for (const cand of ev.missingCandidates) {
          missingCoreSubjects.push(cand);
          recordMissing(cand, false);
        }
      }
    }

    const missingRecommendedSubjects: string[] = [];
    for (const ev of recommendedEvaluations) {
      if (ev.matched) continue;
      if (ev.partialMatched && ev.missingSplitSiblings.length > 0) {
        missingRecommendedSubjects.push(
          `${ev.rule.exactRuleText} (잔여: ${ev.missingSplitSiblings.join(', ')})`,
        );
      } else if (
        ev.rule.subjects.length > 1 &&
        ev.rule.minSelect < ev.rule.subjects.length
      ) {
        missingRecommendedSubjects.push(ev.rule.exactRuleText);
      } else {
        missingRecommendedSubjects.push(...ev.missingCandidates);
      }
    }

    // 누락·부분충족 잔여 과목 후보군을 교내 개설 vs 공동교육과정/온라인학교로 분류
    const uniqueMissingAtoms = new Set<string>();
    for (const ev of [...coreEvaluations, ...recommendedEvaluations]) {
      if (ev.matched) continue;
      if (ev.partialMatched && ev.missingSplitSiblings.length > 0) {
        for (const sib of ev.missingSplitSiblings) uniqueMissingAtoms.add(sib);
      } else {
        for (const cand of ev.missingCandidates) uniqueMissingAtoms.add(cand);
      }
    }

    const inSchoolCandidates: string[] = [];
    const jointOrOnlineCandidates: string[] = [];
    for (const subj of uniqueMissingAtoms) {
      if (matchSingleSubjectStrict(subj, offeredTokens).creditScore >= 1) {
        inSchoolCandidates.push(subj);
      } else {
        jointOrOnlineCandidates.push(subj);
      }
    }

    let status: UniversityFitStatus = 'STRONG';
    if (coreTotalCount > 0 && coreFulfillmentRate < 100) {
      status = coreFulfillmentRate >= 60 ? 'CAUTION' : 'RISK';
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
      coreEarnedCredits,
      coreFulfillmentRate,
      completedOnlyCoreRate,
      recommendedTotalCount,
      recommendedMatchedCount,
      recommendedFulfillmentRate,
      overallFulfillmentRate,
      missingCoreSubjects: Array.from(new Set(missingCoreSubjects)),
      partialCoreSubjects: Array.from(new Set(partialCoreSubjects)),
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
          validUnivs.reduce((acc, u) => acc + u.coreFulfillmentRate, 0) /
            validUnivs.length,
        );
  const completedOnlyAverageCoreRate =
    validUnivs.length === 0
      ? 0
      : Math.round(
          validUnivs.reduce((acc, u) => acc + u.completedOnlyCoreRate, 0) /
            validUnivs.length,
        );
  const averageOverallRate =
    validUnivs.length === 0
      ? 0
      : Math.round(
          validUnivs.reduce((acc, u) => acc + u.overallFulfillmentRate, 0) /
            validUnivs.length,
        );

  const topMissingCoreSubjects = Array.from(missingCoreFrequency.entries())
    .map(([subject, info]) => ({
      subject,
      missingCount: info.count,
      offeredInSchool: matchSingleSubjectStrict(subject, offeredTokens).creditScore >= 1,
      isPartialSplitSibling: info.isPartialSplitSibling,
    }))
    .sort((a, b) => b.missingCount - a.missingCount || a.subject.localeCompare(b.subject, 'ko'));

  return {
    studentAnonId,
    targetMajor,
    curriculum,
    normalizedSubjects,
    universityResults,
    averageCoreRate,
    completedOnlyAverageCoreRate,
    averageOverallRate,
    topMissingCoreSubjects,
  };
}

/**
 * 학급 전체 진단 결과에서 핵심권장 누락/미개설 과목 수요를 집계합니다.
 * (고교학점제 공동교육과정 개설 신청 및 차년도 교육과정 편성 기초 자료)
 */
export function aggregateUnmetSubjectDemand(
  items: ClassBatchDiagnosisItem[],
): UnmetSubjectDemand[] {
  const demandMap = new Map<
    string,
    {
      offeredInSchool: boolean;
      majors: Set<string>;
      studentAnonIds: Set<string>;
    }
  >();

  for (const item of items) {
    for (const missing of item.localMatch.topMissingCoreSubjects) {
      const existing = demandMap.get(missing.subject) ?? {
        offeredInSchool: missing.offeredInSchool,
        majors: new Set<string>(),
        studentAnonIds: new Set<string>(),
      };
      existing.majors.add(item.row.targetMajor);
      existing.studentAnonIds.add(item.row.anonId);
      // 한 명이라도 미개설로 판정되면 미개설 주의 유지
      if (!missing.offeredInSchool) existing.offeredInSchool = false;
      demandMap.set(missing.subject, existing);
    }
  }

  return Array.from(demandMap.entries())
    .map(([subject, info]) => ({
      subject,
      studentCount: info.studentAnonIds.size,
      offeredInSchool: info.offeredInSchool,
      majors: Array.from(info.majors),
      studentAnonIds: Array.from(info.studentAnonIds),
    }))
    .sort((a, b) => {
      // 미개설 과목 우선 + 수요 학생 수 내림차순
      if (a.offeredInSchool !== b.offeredInSchool) {
        return a.offeredInSchool ? 1 : -1;
      }
      return b.studentCount - a.studentCount || a.subject.localeCompare(b.subject, 'ko');
    });
}
