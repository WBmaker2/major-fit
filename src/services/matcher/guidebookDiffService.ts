import { normalizeSubjectKey } from '../../constants/subjectEquivalenceMap';
import type {
  GuidebookUniversityDiff,
  UniversityMajorRequirement,
} from '../../types/majorFit';

function univKey(u: UniversityMajorRequirement): string {
  return `${u.universityName.trim().toLowerCase()}::${u.departmentName.trim().toLowerCase()}`;
}

function diffSubjectArrays(
  older: string[],
  newer: string[],
): { added: string[]; removed: string[] } {
  const olderKeys = new Set(older.map(normalizeSubjectKey));
  const newerKeys = new Set(newer.map(normalizeSubjectKey));

  const added = newer.filter((s) => !olderKeys.has(normalizeSubjectKey(s)));
  const removed = older.filter((s) => !newerKeys.has(normalizeSubjectKey(s)));

  return { added, removed };
}

/**
 * 두 버전(예: 2025/2026 vs 2028 또는 AI 추출본 vs 교사 수정본)의 대학별 권장 과목 기준을
 * 신구대조(Diff)하여 신설·완화·변경된 과목을 도출합니다.
 */
export function diffMajorRequirements(
  older: UniversityMajorRequirement[],
  newer: UniversityMajorRequirement[],
): GuidebookUniversityDiff[] {
  const olderMap = new Map(older.map((u) => [univKey(u), u]));
  const newerMap = new Map(newer.map((u) => [univKey(u), u]));

  const diffs: GuidebookUniversityDiff[] = [];

  for (const [key, newItem] of newerMap.entries()) {
    const oldItem = olderMap.get(key);
    if (!oldItem) {
      diffs.push({
        universityName: newItem.universityName,
        departmentName: newItem.departmentName,
        changeType: 'ADDED_UNIV',
        addedCore: [...newItem.coreRecommended],
        removedCore: [],
        addedRecommended: [...newItem.recommended],
        removedRecommended: [],
      });
      continue;
    }

    const coreDiff = diffSubjectArrays(
      oldItem.coreRecommended,
      newItem.coreRecommended,
    );
    const recDiff = diffSubjectArrays(oldItem.recommended, newItem.recommended);

    const hasChange =
      coreDiff.added.length > 0 ||
      coreDiff.removed.length > 0 ||
      recDiff.added.length > 0 ||
      recDiff.removed.length > 0;

    diffs.push({
      universityName: newItem.universityName,
      departmentName: newItem.departmentName,
      changeType: hasChange ? 'MODIFIED' : 'UNCHANGED',
      addedCore: coreDiff.added,
      removedCore: coreDiff.removed,
      addedRecommended: recDiff.added,
      removedRecommended: recDiff.removed,
    });
  }

  for (const [key, oldItem] of olderMap.entries()) {
    if (newerMap.has(key)) continue;
    diffs.push({
      universityName: oldItem.universityName,
      departmentName: oldItem.departmentName,
      changeType: 'REMOVED_UNIV',
      addedCore: [],
      removedCore: [...oldItem.coreRecommended],
      addedRecommended: [],
      removedRecommended: [...oldItem.recommended],
    });
  }

  return diffs;
}
