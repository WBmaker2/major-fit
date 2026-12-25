import type { FileCitationItem, GuidebookDoc } from '../../types/majorFit';
import { createGeminiClient, FILE_SEARCH_EMBEDDING_MODEL } from './geminiClient';

export const FREE_STORE_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB 무료 한도

export interface StoreQuotaSummary {
  storeName: string;
  displayName: string;
  sizeBytes: number;
  limitBytes: number;
  usagePercent: number;
  activeDocumentsCount: number;
  pendingDocumentsCount: number;
  failedDocumentsCount: number;
}

/**
 * 기존 File Search Store가 유효하면 재사용하고, 없으면 gemini-embedding-2 기반 신규 Store를 생성합니다.
 */
export async function ensureGuidebookStore(
  apiKey: string,
  existingStoreName?: string | null,
): Promise<StoreQuotaSummary> {
  const ai = createGeminiClient(apiKey);

  if (existingStoreName) {
    try {
      const store = await ai.fileSearchStores.get({ name: existingStoreName });
      if (store.name) {
        return toStoreQuotaSummary(store);
      }
    } catch {
      // 기존 Store가 삭제되었거나 접근 불가한 경우 새로 생성
    }
  }

  const created = await ai.fileSearchStores.create({
    config: {
      displayName: 'major-fit-university-guidebooks',
      embeddingModel: FILE_SEARCH_EMBEDDING_MODEL,
    },
  });

  if (!created.name) {
    throw new Error('File Search Store 생성 응답에 리소스 이름(name)이 없습니다.');
  }

  return toStoreQuotaSummary(created);
}

export async function fetchStoreQuota(
  apiKey: string,
  storeName: string,
): Promise<StoreQuotaSummary> {
  const ai = createGeminiClient(apiKey);
  const store = await ai.fileSearchStores.get({ name: storeName });
  return toStoreQuotaSummary(store);
}

function toStoreQuotaSummary(store: {
  name?: string;
  displayName?: string;
  sizeBytes?: string;
  activeDocumentsCount?: string;
  pendingDocumentsCount?: string;
  failedDocumentsCount?: string;
}): StoreQuotaSummary {
  const sizeBytes = Number(store.sizeBytes ?? 0) || 0;
  const usagePercent = Math.min(
    100,
    Math.round((sizeBytes / FREE_STORE_LIMIT_BYTES) * 1000) / 10,
  );
  return {
    storeName: store.name ?? '',
    displayName: store.displayName ?? 'major-fit-university-guidebooks',
    sizeBytes,
    limitBytes: FREE_STORE_LIMIT_BYTES,
    usagePercent,
    activeDocumentsCount: Number(store.activeDocumentsCount ?? 0) || 0,
    pendingDocumentsCount: Number(store.pendingDocumentsCount ?? 0) || 0,
    failedDocumentsCount: Number(store.failedDocumentsCount ?? 0) || 0,
  };
}

/**
 * 대학 권장 과목 가이드북 PDF를 File Search Store에 영구 업로드·색인하고 완료될 때까지 폴링합니다.
 */
export async function uploadGuidebookPdf(params: {
  apiKey: string;
  storeName: string;
  file: File;
  displayName: string;
  year: number;
  issuer: string;
  onProgress?: (statusText: string) => void;
}): Promise<GuidebookDoc> {
  const { apiKey, storeName, file, displayName, year, issuer, onProgress } = params;
  const ai = createGeminiClient(apiKey);

  onProgress?.(`"${displayName}" 업로드 및 멀티모달 표·텍스트 색인 시작 중...`);

  let operation = await ai.fileSearchStores.uploadToFileSearchStore({
    file,
    fileSearchStoreName: storeName,
    config: {
      displayName,
      mimeType: file.type || 'application/pdf',
      customMetadata: [
        { key: 'year', numericValue: year },
        { key: 'issuer', stringValue: issuer || '대학/교육청' },
      ],
    },
  });

  let attempts = 0;
  const maxAttempts = 60; // 최대 5분 대기
  while (!operation.done && attempts < maxAttempts) {
    attempts += 1;
    onProgress?.(`가이드북 표·텍스트 임베딩 색인 진행 중... (${attempts * 3}초 경과)`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    operation = await ai.operations.get({ operation });
  }

  if (!operation.done) {
    throw new Error('가이드북 색인이 시간 내에 완료되지 않았습니다. 잠시 후 서고를 새로고침해 주세요.');
  }

  if (operation.error) {
    throw new Error(
      `가이드북 색인 실패: ${JSON.stringify(operation.error)}`,
    );
  }

  const documentName =
    operation.response?.documentName ??
    `${storeName}/documents/${crypto.randomUUID()}`;

  return {
    id: crypto.randomUUID(),
    documentName,
    displayName,
    fileName: file.name,
    sizeBytes: file.size,
    year,
    issuer: issuer || '대학/교육청',
    uploadedAt: new Date().toISOString(),
    status: 'ACTIVE',
  };
}

/**
 * File Search Store의 문서 목록을 조회합니다.
 */
export async function listRemoteStoreDocuments(
  apiKey: string,
  storeName: string,
): Promise<
  Array<{
    documentName: string;
    displayName: string;
    sizeBytes: number;
    state: string;
    createTime: string;
  }>
> {
  const ai = createGeminiClient(apiKey);
  const pager = await ai.fileSearchStores.documents.list({ parent: storeName });
  const docs: Array<{
    documentName: string;
    displayName: string;
    sizeBytes: number;
    state: string;
    createTime: string;
  }> = [];

  for await (const doc of pager) {
    if (!doc.name) continue;
    docs.push({
      documentName: doc.name,
      displayName: doc.displayName ?? doc.name.split('/').pop() ?? '가이드북',
      sizeBytes: Number(doc.sizeBytes ?? 0) || 0,
      state: String(doc.state ?? 'STATE_ACTIVE'),
      createTime: doc.createTime ?? new Date().toISOString(),
    });
  }
  return docs;
}

/**
 * File Search Store에서 특정 문서를 삭제합니다.
 */
export async function deleteRemoteStoreDocument(
  apiKey: string,
  documentName: string,
): Promise<void> {
  const ai = createGeminiClient(apiKey);
  await ai.fileSearchStores.documents.delete({
    name: documentName,
    config: { force: true },
  });
}

/**
 * file_citation에 포함된 표/페이지 이미지 media_id를 다운로드해 브라우저 Blob URL로 반환합니다.
 */
export async function downloadCitationMediaAsUrl(
  apiKey: string,
  mediaId: string,
): Promise<{ objectUrl: string; byteLength: number }> {
  const ai = createGeminiClient(apiKey);
  const bytes = await ai.fileSearchStores.downloadMedia(mediaId);
  const buffer = bytes.slice().buffer;
  const blob = new Blob([buffer], { type: 'image/png' });
  const objectUrl = URL.createObjectURL(blob);
  return { objectUrl, byteLength: bytes.byteLength };
}

/**
 * Interactions API 응답(steps → model_output → content → annotations)에서
 * file_citation 및 멀티모달 표 이미지 media_id를 안전하게 추출합니다.
 */
export function extractFileCitationsFromInteraction(
  interaction: unknown,
): FileCitationItem[] {
  if (!interaction || typeof interaction !== 'object') return [];
  const steps = (interaction as { steps?: unknown[] }).steps;
  if (!Array.isArray(steps)) return [];

  const citations: FileCitationItem[] = [];
  const seenKeys = new Set<string>();

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typedStep = step as { type?: string; content?: unknown[] };
    if (typedStep.type !== 'model_output' || !Array.isArray(typedStep.content)) {
      continue;
    }

    for (const block of typedStep.content) {
      if (!block || typeof block !== 'object') continue;
      const annotations = (block as { annotations?: unknown[] }).annotations;
      if (!Array.isArray(annotations)) continue;

      for (const ann of annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const record = ann as Record<string, unknown>;
        if (record.type !== 'file_citation') continue;

        const fileName = String(
          record.file_name ?? record.fileName ?? '가이드북 문서',
        ).trim();
        const source = String(record.source ?? '').trim();
        const documentUri =
          typeof (record.document_uri ?? record.documentUri) === 'string'
            ? String(record.document_uri ?? record.documentUri)
            : undefined;
        const pageNumberRaw = record.page_number ?? record.pageNumber;
        const pageNumber =
          typeof pageNumberRaw === 'number' && Number.isFinite(pageNumberRaw)
            ? pageNumberRaw
            : undefined;
        const mediaId =
          typeof (record.media_id ?? record.mediaId) === 'string' &&
          String(record.media_id ?? record.mediaId).trim().length > 0
            ? String(record.media_id ?? record.mediaId).trim()
            : undefined;
        const startIndex =
          typeof (record.start_index ?? record.startIndex) === 'number'
            ? Number(record.start_index ?? record.startIndex)
            : undefined;
        const endIndex =
          typeof (record.end_index ?? record.endIndex) === 'number'
            ? Number(record.end_index ?? record.endIndex)
            : undefined;

        const dedupKey = `${fileName}|${pageNumber ?? ''}|${mediaId ?? ''}|${source.slice(0, 80)}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);

        citations.push({
          fileName,
          source: source || (pageNumber ? `${pageNumber}쪽 원문 표/본문 인용` : '가이드북 원문 근거'),
          documentUri,
          pageNumber,
          mediaId,
          startIndex,
          endIndex,
        });
      }
    }
  }

  return citations;
}
