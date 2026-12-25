import {
  findSubjectEntry,
  getSelectableSubjects,
  normalizeSubjectKey,
  SUBJECT_EQUIVALENCE_MAP,
} from '../../constants/subjectEquivalenceMap';
import type { CurriculumVersion } from '../../types/majorFit';

export interface SmartPasteResult {
  matchedSubjects: string[];
  unrecognizedTokensCount: number;
  sanitizedPiiStripped: boolean;
}

/**
 * NEIS·엑셀·한글 표에서 복사한 자유 텍스트에서 과목명만 100% 브라우저 로컬로 추출합니다.
 * - Zero-PII 보장: 매칭되지 않은 학생 실명·학번·등급·원점수·성취도 문자열은 즉시 폐기하고 저장하지 않습니다.
 */
export function parseSubjectsFromPastedText(
  rawText: string,
  curriculum: CurriculumVersion,
): SmartPasteResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      matchedSubjects: [],
      unrecognizedTokensCount: 0,
      sanitizedPiiStripped: false,
    };
  }

  const matched = new Set<string>();
  const selectable = getSelectableSubjects(curriculum);

  // 1. 탭·줄바꿈·쉼표·세미콜론·파이프로 토큰 분리 후 사전 정확 매칭
  const rawTokens = trimmed
    .split(/[\t\r\n,;|]+/)
    .map((t) => t.replace(/^\d+[.)]\s*/, '').replace(/\([^)]*\)/g, '').trim())
    .filter(Boolean);

  let unrecognizedCount = 0;

  for (const token of rawTokens) {
    // 순수 숫자(학점/등급/학번)나 1글자 성취도(A/B/C/P)는 즉시 폐기
    if (/^[\d.\-/%]+$/.test(token) || /^[A-FP]$/i.test(token)) {
      unrecognizedCount += 1;
      continue;
    }

    const entry = findSubjectEntry(token);
    if (entry) {
      // 2022 분할 과목 중 특정 과목명이 직접 매칭된 경우 해당 2022 과목명 우선 보존
      const normTok = normalizeSubjectKey(token);
      if (curriculum === '2022') {
        const direct22 = entry.names2022.find(
          (n) => normalizeSubjectKey(n) === normTok,
        );
        if (direct22) {
          matched.add(direct22);
        } else {
          // 2015 통합 과목명이 붙여넣기 된 경우 2022 대응 과목들 추가
          for (const n22 of entry.names2022) matched.add(n22);
        }
      } else {
        matched.add(entry.name2015);
      }
      continue;
    }

    // 토큰 내부에 여러 과목명이 공백으로 붙어있는 경우 부분 문자열 탐색
    const normToken = normalizeSubjectKey(token);
    let foundSub = false;
    for (const item of selectable) {
      const itemKey = normalizeSubjectKey(item.displayName);
      if (itemKey.length >= 2 && normToken.includes(itemKey)) {
        matched.add(item.displayName);
        foundSub = true;
      }
    }
    if (!foundSub) {
      // 2015/2022 별칭까지 넓혀서 부분 탐색
      for (const entryItem of SUBJECT_EQUIVALENCE_MAP) {
        const keys = [entryItem.name2015, ...entryItem.names2022];
        for (const k of keys) {
          const nk = normalizeSubjectKey(k);
          if (nk.length >= 3 && normToken.includes(nk)) {
            if (curriculum === '2022') {
              const direct22 = entryItem.names2022.find(
                (n) => normalizeSubjectKey(n) === nk,
              );
              if (direct22) matched.add(direct22);
              else entryItem.names2022.forEach((n) => matched.add(n));
            } else {
              matched.add(entryItem.name2015);
            }
            foundSub = true;
          }
        }
      }
    }

    if (!foundSub) {
      unrecognizedCount += 1;
    }
  }

  return {
    matchedSubjects: Array.from(matched),
    unrecognizedTokensCount: unrecognizedCount,
    sanitizedPiiStripped: unrecognizedCount > 0,
  };
}

/**
 * 학교 교육과정 편제표(CSV/엑셀/PDF 복사 텍스트)에서 개설 선택과목 목록을 일괄 추출합니다.
 */
export function parseSchoolOfferedFromText(
  rawText: string,
  curriculum: CurriculumVersion,
): SmartPasteResult {
  return parseSubjectsFromPastedText(rawText, curriculum);
}
