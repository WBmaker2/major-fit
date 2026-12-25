import { describe, expect, it } from 'vitest';
import { extractFileCitationsFromInteraction } from '../services/gemini/guidebookStoreService';

describe('extractFileCitationsFromInteraction (file_citation & media_id 파서)', () => {
  it('model_output annotations에서 file_citation과 표 이미지 media_id를 정확히 추출한다', () => {
    const mockInteraction = {
      id: 'int_123',
      steps: [
        {
          type: 'thought',
          content: [{ type: 'text', text: '검색 중...' }],
        },
        {
          type: 'model_output',
          content: [
            {
              type: 'text',
              text: '{"targetMajor":"반도체공학","universities":[]}',
              annotations: [
                {
                  type: 'file_citation',
                  file_name: '서울대_2028_전공연계_교과이수_안내.pdf',
                  source: '전기·정보공학부 핵심권장: 미적분, 기하, 물리학Ⅱ',
                  document_uri: 'fileSearchStores/store-1/documents/doc-1',
                  page_number: 34,
                  media_id: 'fileSearchStores/store-1/media/blob-table-34',
                  start_index: 0,
                  end_index: 48,
                },
                {
                  type: 'url_citation',
                  url: 'https://example.com',
                },
                // 동일 인용 중복 테스트
                {
                  type: 'file_citation',
                  file_name: '서울대_2028_전공연계_교과이수_안내.pdf',
                  source: '전기·정보공학부 핵심권장: 미적분, 기하, 물리학Ⅱ',
                  page_number: 34,
                  media_id: 'fileSearchStores/store-1/media/blob-table-34',
                },
              ],
            },
          ],
        },
      ],
    };

    const citations = extractFileCitationsFromInteraction(mockInteraction);
    expect(citations).toHaveLength(1);
    expect(citations[0]).toMatchObject({
      fileName: '서울대_2028_전공연계_교과이수_안내.pdf',
      source: '전기·정보공학부 핵심권장: 미적분, 기하, 물리학Ⅱ',
      documentUri: 'fileSearchStores/store-1/documents/doc-1',
      pageNumber: 34,
      mediaId: 'fileSearchStores/store-1/media/blob-table-34',
    });
  });

  it('camelCase 응답 필드 및 빈 응답도 안전하게 처리한다', () => {
    const camelInteraction = {
      steps: [
        {
          type: 'model_output',
          content: [
            {
              type: 'text',
              text: '{}',
              annotations: [
                {
                  type: 'file_citation',
                  fileName: '경희대_권장과목_가이드.pdf',
                  source: '전자공학과 표 2-4',
                  pageNumber: 37,
                  mediaId: 'fileSearchStores/store-2/media/blob-37',
                },
              ],
            },
          ],
        },
      ],
    };

    const citations = extractFileCitationsFromInteraction(camelInteraction);
    expect(citations).toHaveLength(1);
    expect(citations[0].fileName).toBe('경희대_권장과목_가이드.pdf');
    expect(citations[0].mediaId).toBe('fileSearchStores/store-2/media/blob-37');
    expect(extractFileCitationsFromInteraction(null)).toEqual([]);
  });
});
