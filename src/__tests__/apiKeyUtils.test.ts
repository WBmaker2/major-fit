import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearStoredApiKey,
  loadApiKey,
  saveApiKey,
} from '../services/storage/majorFitDb';

const interactionsCreateMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    interactions: {
      create: interactionsCreateMock,
    },
  })),
}));

import { testGeminiApiKey } from '../services/gemini/geminiClient';

describe('API 키 테스트 및 공용 PC 미저장 가드', () => {
  const storageMap = new Map<string, string>();

  beforeEach(() => {
    interactionsCreateMock.mockReset();
    storageMap.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => storageMap.set(k, v),
      removeItem: (k: string) => storageMap.delete(k),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('빈 키는 API 호출 없이 안내 메시지를 반환한다', async () => {
    const res = await testGeminiApiKey('   ');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('입력해 주세요');
    expect(interactionsCreateMock).not.toHaveBeenCalled();
  });

  it('유효한 API 키는 store: false 가벼운 호출로 성공과 사용 모델을 반환한다', async () => {
    interactionsCreateMock.mockResolvedValueOnce({ output_text: 'OK' });
    const res = await testGeminiApiKey('AIzaSy-valid-test-key');
    expect(res.ok).toBe(true);
    expect(res.modelUsed).toBe('gemini-3.5-flash-lite');
    expect(res.message).toContain('연결 성공');
    expect(interactionsCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-3.5-flash-lite',
        store: false,
        generation_config: { thinking_level: 'minimal' },
      }),
    );
  });

  it('잘못된 API 키(401/403)는 친절한 오류 안내를 반환한다', async () => {
    interactionsCreateMock.mockRejectedValueOnce(new Error('401 API key not valid'));
    const res = await testGeminiApiKey('AIzaSy-invalid');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('유효하지 않거나');
  });

  it('공용 PC 미저장 모드(doNotPersist=true)는 localStorage에 저장하지 않고 기존 키도 삭제한다', () => {
    saveApiKey('AIzaSy-personal-key', false);
    expect(loadApiKey()).toBe('AIzaSy-personal-key');

    // 공용 PC 체크박스 선택 시 기존 저장 키 즉시 삭제
    saveApiKey('AIzaSy-public-temp-key', true);
    expect(loadApiKey()).toBe('');

    saveApiKey('AIzaSy-personal-key-2', false);
    clearStoredApiKey();
    expect(loadApiKey()).toBe('');
  });
});
