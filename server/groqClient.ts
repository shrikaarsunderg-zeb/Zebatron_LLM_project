const GROQ_BASE_URL = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';

export function getGroqApiKey(): string {
  return process.env.GROQ_API_KEY || '';
}

export interface GroqModelInfo {
  id: string;
  object?: string;
  owned_by?: string;
  context_window?: number;
  active?: boolean;
}

const FALLBACK_MODELS: GroqModelInfo[] = [
  { id: 'openai/gpt-oss-120b', owned_by: 'OpenAI', context_window: 131072, active: true },
  { id: 'openai/gpt-oss-20b', owned_by: 'OpenAI', context_window: 131072, active: true },
  { id: 'qwen/qwen3.8-27b', owned_by: 'Alibaba Cloud', context_window: 131072, active: true },
  { id: 'allam-2-7b', owned_by: 'SDAIA', context_window: 4096, active: true },
  { id: 'openai/gpt-oss-safeguard-20b', owned_by: 'OpenAI', context_window: 131072, active: true },
  { id: 'whisper-large-v3', owned_by: 'OpenAI', context_window: 448, active: true },
  { id: 'whisper-large-v3-turbo', owned_by: 'OpenAI', context_window: 448, active: true },
  { id: 'canopylabs/orpheus-v1-english', owned_by: 'Canopy Labs', context_window: 4096, active: true },
  { id: 'canopylabs/orpheus-arabic-saudi', owned_by: 'Canopy Labs', context_window: 4096, active: true },
];

let cachedModels: { data: GroqModelInfo[]; fetchedAt: number } | null = null;

export async function fetchGroqModels(): Promise<GroqModelInfo[]> {
  if (cachedModels && Date.now() - cachedModels.fetchedAt < 5 * 60 * 1000) {
    return cachedModels.data;
  }

  const key = getGroqApiKey();
  if (!key) return FALLBACK_MODELS;

  try {
    const resp = await fetch(`${GROQ_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!resp.ok) return FALLBACK_MODELS;
    const json = (await resp.json()) as { data?: GroqModelInfo[] };
    const list = (json.data || []).filter((m) => m.active !== false);
    if (list.length > 0) {
      cachedModels = { data: list, fetchedAt: Date.now() };
      return list;
    }
  } catch {
    // Fallback cleanly if network is unavailable
  }
  return FALLBACK_MODELS;
}

export interface ChatPayload {
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  max_completion_tokens?: number;
  top_p?: number;
  stream?: boolean;
  reasoning_effort?: 'low' | 'medium' | 'high';
  response_format?: { type: 'json_object' } | undefined;
  seed?: number;
  stop?: string | string[];
  tools?: unknown[];
  tool_choice?: string;
}

export function sanitizeGroqPayload(payload: ChatPayload): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: payload.model,
    messages: payload.messages,
    stream: Boolean(payload.stream),
  };

  if (typeof payload.temperature === 'number') {
    body.temperature = payload.temperature;
  }
  if (typeof payload.max_completion_tokens === 'number') {
    body.max_completion_tokens = payload.max_completion_tokens;
  }
  if (typeof payload.top_p === 'number') {
    body.top_p = payload.top_p;
  }
  if (typeof payload.seed === 'number' && Number.isFinite(payload.seed)) {
    body.seed = payload.seed;
  }
  if (payload.stop) {
    body.stop = payload.stop;
  }

  const isReasoningModel =
    payload.model.includes('gpt-oss') ||
    payload.model.includes('qwen') ||
    payload.model.includes('deepseek') ||
    payload.model.includes('reasoning');

  if (payload.reasoning_effort && isReasoningModel) {
    body.reasoning_effort = payload.reasoning_effort;
    if (!payload.response_format && !payload.tools?.length && !payload.model.includes('gpt-oss')) {
      body.reasoning_format = 'parsed';
    }
  }

  if (payload.response_format && !payload.tools?.some((t) => (t as { type?: string }).type === 'browser_search')) {
    body.response_format = payload.response_format;
  }

  if (payload.tools && payload.tools.length > 0) {
    body.tools = payload.tools;
  }

  return body;
}

export async function callGroqChat(payload: ChatPayload): Promise<{
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
}> {
  const key = getGroqApiKey();
  if (!key) {
    return { ok: false, status: 500, data: { error: { message: 'GROQ_API_KEY not configured in environment variables' } } };
  }

  const sanitized = sanitizeGroqPayload({ ...payload, stream: false });
  try {
    const resp = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(sanitized),
    });

    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: resp.ok, status: resp.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      data: {
        error: {
          message: `Upstream Groq connection failed (${err instanceof Error ? err.message : 'fetch failed'}). Check internet/firewall or GROQ_API_KEY.`,
        },
      },
    };
  }
}

export async function callGroqChatStream(payload: ChatPayload): Promise<Response> {
  const key = getGroqApiKey();
  if (!key) {
    throw new Error('GROQ_API_KEY not configured in environment variables');
  }

  const sanitized = sanitizeGroqPayload({ ...payload, stream: true });
  try {
    return await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(sanitized),
    });
  } catch (err) {
    throw new Error(
      `Upstream Groq connection failed (${err instanceof Error ? err.message : 'fetch failed'}). Check internet/firewall or GROQ_API_KEY.`
    );
  }
}

export async function runSafetyCheck(text: string): Promise<{ safe: boolean; category?: string }> {
  const key = getGroqApiKey();
  if (!key || !text.trim()) return { safe: true };

  try {
    const resp = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-safeguard-20b',
        messages: [{ role: 'user', content: text }],
        max_completion_tokens: 64,
      }),
    });
    if (!resp.ok) return { safe: true };
    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const verdict = (data.choices?.[0]?.message?.content || '').trim().toLowerCase();
    if (verdict.startsWith('unsafe')) {
      return { safe: false, category: verdict };
    }
  } catch {
    // Allow through if safety endpoint unreachable
  }
  return { safe: true };
}

export function extractSpeedInsights(
  usage: Record<string, unknown> | undefined,
  roundTripMs: number,
  model: string,
  fallbackInputChars = 0,
  fallbackOutputChars = 0
) {
  const promptTokens =
    typeof usage?.prompt_tokens === 'number'
      ? usage.prompt_tokens
      : Math.max(1, Math.round(fallbackInputChars / 4));
  const completionTokens =
    typeof usage?.completion_tokens === 'number'
      ? usage.completion_tokens
      : Math.max(1, Math.round(fallbackOutputChars / 4));
  const totalTokens =
    typeof usage?.total_tokens === 'number' ? usage.total_tokens : promptTokens + completionTokens;

  const queueTime = typeof usage?.queue_time === 'number' ? usage.queue_time : 0.01;
  const promptTime =
    typeof usage?.prompt_time === 'number' && usage.prompt_time > 0
      ? usage.prompt_time
      : Math.max(0.01, (roundTripMs / 1000) * 0.12);
  const completionTime =
    typeof usage?.completion_time === 'number' && usage.completion_time > 0
      ? usage.completion_time
      : Math.max(0.05, (roundTripMs / 1000) * 0.88);
  const totalTime =
    typeof usage?.total_time === 'number' && usage.total_time > 0
      ? usage.total_time
      : promptTime + completionTime;

  const inputTps = Math.round(promptTokens / Math.max(0.001, promptTime));
  const outputTps = Math.round(completionTokens / Math.max(0.001, completionTime));
  const totalTps = Math.round(totalTokens / Math.max(0.001, totalTime));

  return {
    inputTokens: promptTokens,
    outputTokens: completionTokens,
    totalTokens,
    queueTime: Number(queueTime.toFixed(4)),
    inputSeconds: Number(promptTime.toFixed(2)),
    outputSeconds: Number(completionTime.toFixed(2)),
    totalSeconds: Number(totalTime.toFixed(2)),
    inputTps,
    outputTps,
    totalTps,
    roundTripSeconds: Number((roundTripMs / 1000).toFixed(2)),
    latencyMs: Math.round(totalTime * 1000),
    model,
  };
}
