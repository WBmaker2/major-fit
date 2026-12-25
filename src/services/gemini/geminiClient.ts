import { GoogleGenAI } from '@google/genai';

export const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-helium',
] as const;

export const FILE_SEARCH_EMBEDDING_MODEL = 'models/gemini-embedding-2';

export function createGeminiClient(apiKey: string): GoogleGenAI {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Google AI Studio API 키가 입력되지 않았습니다.');
  }
  return new GoogleGenAI({ apiKey: trimmed });
}

export function isRetryableQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { status?: number; code?: number; message?: string };
  const status = anyErr.status ?? anyErr.code;
  if (status === 429 || status === 503 || status === 500) return true;
  const msg = String(anyErr.message ?? '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable')
  );
}

/**
 * 429/503 일시 오류 시 최신 3.5/3.1/Helium 모델로 순차 폴백 실행합니다.
 */
export async function withModelFallback<T>(
  runner: (model: string) => Promise<T>,
  onFallback?: (fromModel: string, toModel: string, reason: string) => void,
): Promise<{ result: T; modelUsed: string }> {
  let lastError: unknown;

  for (let i = 0; i < FALLBACK_MODELS.length; i += 1) {
    const model = FALLBACK_MODELS[i];
    try {
      const result = await runner(model);
      return { result, modelUsed: model };
    } catch (err) {
      lastError = err;
      const hasNext = i < FALLBACK_MODELS.length - 1;
      if (hasNext && isRetryableQuotaError(err)) {
        const nextModel = FALLBACK_MODELS[i + 1];
        onFallback?.(
          model,
          nextModel,
          err instanceof Error ? err.message : '요청 한도 초과(429)',
        );
        await new Promise((resolve) => setTimeout(resolve, 600 * (i + 1)));
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Gemini API 호출 중 알 수 없는 오류가 발생했습니다.');
}
