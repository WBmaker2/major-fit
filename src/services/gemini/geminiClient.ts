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

export interface ApiKeyTestResult {
  ok: boolean;
  modelUsed?: string;
  latencyMs: number;
  message: string;
}

/**
 * 입력된 Google AI Studio API 키로 가벼운 핑 호출을 수행해 실제 연결 유효성을 검증합니다.
 */
export async function testGeminiApiKey(apiKey: string): Promise<ApiKeyTestResult> {
  const trimmed = apiKey.trim();
  const startedAt = Date.now();
  if (!trimmed) {
    return {
      ok: false,
      latencyMs: 0,
      message: 'API 키를 먼저 입력해 주세요.',
    };
  }

  try {
    const ai = createGeminiClient(trimmed);
    const { result: interaction, modelUsed } = await withModelFallback(
      async (model) =>
        ai.interactions.create({
          model,
          input: 'Reply with OK only.',
          generation_config: { thinking_level: 'minimal' },
          store: false,
        }),
    );

    const latencyMs = Math.max(1, Date.now() - startedAt);
    const reply = (interaction.output_text ?? '').trim();
    return {
      ok: true,
      modelUsed,
      latencyMs,
      message: `연결 성공 (${modelUsed} · ${latencyMs}ms${reply ? ` · 응답: "${reply.slice(0, 20)}"` : ''})`,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const rawMsg = err instanceof Error ? err.message : String(err);
    const lower = rawMsg.toLowerCase();
    let friendly = rawMsg;
    if (lower.includes('api key') || lower.includes('401') || lower.includes('403') || lower.includes('invalid')) {
      friendly = 'API 키가 유효하지 않거나 권한이 없습니다. AI Studio에서 발급한 키를 다시 확인해 주세요.';
    } else if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
      friendly = '무료 할당량(429)을 초과했습니다. 잠시 후 다시 테스트해 주세요.';
    }
    return {
      ok: false,
      latencyMs,
      message: friendly,
    };
  }
}

