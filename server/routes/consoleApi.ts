import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { hashKey, recordRequestLog, store } from '../db';
import {
  callGroqChat,
  callGroqChatStream,
  extractSpeedInsights,
  fetchGroqModels,
  getGroqApiKey,
  runSafetyCheck,
} from '../groqClient';

export const consoleApi = Router();

consoleApi.get('/health', async (_req: Request, res: Response) => {
  const models = await fetchGroqModels();
  res.json({
    ok: true,
    upstreamConfigured: Boolean(getGroqApiKey()),
    activeModels: models.length,
    timestamp: new Date().toISOString(),
  });
});

consoleApi.get('/workspaces', (_req: Request, res: Response) => {
  res.json({ workspaces: store.getWorkspaces() });
});

consoleApi.post('/workspaces/:id/upgrade', (req: Request, res: Response) => {
  const updated = store.upgradeWorkspace(String(req.params.id));
  res.json({ workspace: updated });
});

consoleApi.get('/models', async (_req: Request, res: Response) => {
  const models = await fetchGroqModels();
  res.json({ models });
});

consoleApi.post('/playground/chat', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const requestId = `req_${crypto.randomBytes(6).toString('hex')}`;
  const {
    model = 'openai/gpt-oss-120b',
    messages = [],
    temperature = 1,
    maxTokens = 2048,
    topP = 1,
    reasoning = 'medium',
    stream = true,
    jsonMode = false,
    browserSearch = false,
    codeInterpreter = false,
    moderationSafeguard = false,
    seed,
    stopSequence,
    customFunctions = [],
    workspaceId = 'ws-default',
  } = req.body || {};

  const lastUserMsg = [...messages].reverse().find((m: { role: string }) => m.role === 'user')?.content || '';

  if (moderationSafeguard && lastUserMsg) {
    const check = await runSafetyCheck(lastUserMsg);
    if (!check.safe) {
      recordRequestLog({
        requestId,
        workspaceId,
        apiKeyName: 'playground',
        model,
        endpoint: '/api/playground/chat',
        statusCode: 400,
        latencyMs: Date.now() - startedAt,
        promptPreview: lastUserMsg,
        responsePreview: `Blocked by Safeguard (${check.category || 'unsafe'})`,
      });
      res.status(400).json({
        error: `Blocked by Moderation Safeguard (${check.category || 'policy violation'})`,
      });
      return;
    }
  }

  const tools: unknown[] = [];
  if (browserSearch && model.includes('gpt-oss')) {
    tools.push({ type: 'browser_search' });
  }
  if (codeInterpreter && model.includes('gpt-oss')) {
    tools.push({ type: 'code_interpreter' });
  }
  if (Array.isArray(customFunctions)) {
    for (const fn of customFunctions) {
      if (fn?.name) {
        tools.push({
          type: 'function',
          function: {
            name: fn.name,
            description: fn.description || 'Custom user function',
            parameters: fn.parameters || { type: 'object', properties: {} },
          },
        });
      }
    }
  }

  const chatPayload = {
    model,
    messages,
    temperature: Number(temperature),
    max_completion_tokens: Number(maxTokens),
    top_p: Number(topP),
    reasoning_effort: reasoning,
    response_format: jsonMode ? ({ type: 'json_object' } as const) : undefined,
    seed: seed ? Number(seed) : undefined,
    stop: stopSequence ? String(stopSequence) : undefined,
    tools: tools.length > 0 ? tools : undefined,
    stream: Boolean(stream),
  };

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const upstream = await callGroqChatStream(chatPayload);
      if (!upstream.ok || !upstream.body) {
        const errBody = await upstream.text();
        recordRequestLog({
          requestId,
          workspaceId,
          apiKeyName: 'playground',
          model,
          endpoint: '/api/playground/chat',
          statusCode: upstream.status,
          latencyMs: Date.now() - startedAt,
          promptPreview: lastUserMsg,
          responsePreview: errBody,
        });
        sendEvent('error', { status: upstream.status, message: errBody });
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';
      let fullReasoning = '';
      let usage: Record<string, unknown> | undefined;
      let toolCallsAccum: unknown[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data: ')) continue;
          const payloadStr = line.slice(6).trim();
          if (payloadStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(payloadStr);
            const delta = parsed?.choices?.[0]?.delta;
            if (delta?.reasoning) {
              fullReasoning += delta.reasoning;
              sendEvent('reasoning', { delta: delta.reasoning });
            }
            if (delta?.content) {
              fullContent += delta.content;
              sendEvent('token', { delta: delta.content });
            }
            if (delta?.tool_calls) {
              toolCallsAccum = [...toolCallsAccum, ...delta.tool_calls];
            }
            if (parsed?.usage) usage = parsed.usage;
            if (parsed?.x_groq?.usage) usage = parsed.x_groq.usage;
          } catch {
            // skip malformed chunk
          }
        }
      }

      if (!fullReasoning && fullContent.includes('<think>')) {
        const match = fullContent.match(/<think>([\s\S]*?)<\/think>/);
        if (match) {
          fullReasoning = match[1].trim();
          fullContent = fullContent.replace(/<think>[\s\S]*?<\/think>/, '').trim();
        }
      }

      if (!fullContent && toolCallsAccum.length > 0) {
        fullContent = `Model invoked tool calls:\n\`\`\`json\n${JSON.stringify(toolCallsAccum, null, 2)}\n\`\`\``;
        sendEvent('token', { delta: fullContent });
      }

      const roundTripMs = Date.now() - startedAt;
      const inputCharSum = messages.reduce((acc: number, m: { content?: string }) => acc + (m.content?.length || 0), 0);
      const speedInsights = extractSpeedInsights(usage, roundTripMs, model, inputCharSum, fullContent.length);

      recordRequestLog({
        requestId,
        workspaceId,
        apiKeyName: 'playground',
        model,
        endpoint: '/api/playground/chat',
        statusCode: 200,
        latencyMs: roundTripMs,
        queueTime: speedInsights.queueTime,
        promptTime: speedInsights.inputSeconds,
        completionTime: speedInsights.outputSeconds,
        totalTime: speedInsights.totalSeconds,
        inputTokens: speedInsights.inputTokens,
        outputTokens: speedInsights.outputTokens,
        totalTokens: speedInsights.totalTokens,
        promptPreview: lastUserMsg,
        responsePreview: fullContent,
      });

      sendEvent('done', {
        requestId,
        content: fullContent,
        reasoning: fullReasoning || undefined,
        speedInsights,
      });
      res.end();
    } catch (err) {
      sendEvent('error', { message: err instanceof Error ? err.message : String(err) });
      res.end();
    }
    return;
  }

  const result = await callGroqChat(chatPayload);
  const roundTripMs = Date.now() - startedAt;
  const choiceMsg = (result.data.choices as Array<{ message?: { content?: string; reasoning?: string; tool_calls?: unknown[] } }>)?.[0]?.message;
  let content = choiceMsg?.content || '';
  const reasoningText = choiceMsg?.reasoning;
  if (!content && choiceMsg?.tool_calls) {
    content = `Model invoked tool calls:\n\`\`\`json\n${JSON.stringify(choiceMsg.tool_calls, null, 2)}\n\`\`\``;
  }
  const usage = result.data.usage as Record<string, unknown> | undefined;
  const speedInsights = extractSpeedInsights(usage, roundTripMs, model);

  recordRequestLog({
    requestId,
    workspaceId,
    apiKeyName: 'playground',
    model,
    endpoint: '/api/playground/chat',
    statusCode: result.status,
    latencyMs: roundTripMs,
    queueTime: speedInsights.queueTime,
    promptTime: speedInsights.inputSeconds,
    completionTime: speedInsights.outputSeconds,
    totalTime: speedInsights.totalSeconds,
    inputTokens: speedInsights.inputTokens,
    outputTokens: speedInsights.outputTokens,
    totalTokens: speedInsights.totalTokens,
    promptPreview: lastUserMsg,
    responsePreview: content || JSON.stringify(result.data),
  });

  if (!result.ok) {
    res.status(result.status).json({ error: (result.data.error as { message?: string })?.message || 'Upstream error' });
    return;
  }

  res.json({
    requestId,
    content,
    reasoning: reasoningText,
    speedInsights,
  });
});

consoleApi.get('/dashboard/metrics', (req: Request, res: Response) => {
  const range = String(req.query.range || 'Last 30 minutes');
  const modelFilter = String(req.query.model || 'all');
  const keyFilter = String(req.query.apiKey || 'all');
  const workspaceId = String(req.query.workspaceId || 'ws-default');

  const now = Date.now();
  const windowMs =
    range === 'Last 24 hours'
      ? 24 * 60 * 60 * 1000
      : range === 'Last 1 hour'
      ? 60 * 60 * 1000
      : 30 * 60 * 1000;

  const bucketCount = range === 'Last 24 hours' ? 12 : range === 'Last 1 hour' ? 12 : 16;
  const bucketSize = windowMs / bucketCount;
  const startTime = now - windowMs;

  const logs = store.queryLogs({ since: startTime, model: modelFilter, apiKey: keyFilter });

  const formatBucketTime = (ts: number) => {
    const d = new Date(ts);
    let h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'pm' : 'am';
    h = h % 12 || 12;
    return `${h}:${m}${ampm}`;
  };

  const series = Array.from({ length: bucketCount }, (_, idx) => {
    const bStart = startTime + idx * bucketSize;
    const bEnd = bStart + bucketSize;
    const inBucket = logs.filter((l) => l.created_at >= bStart && l.created_at < bEnd);
    return {
      time: formatBucketTime(bEnd),
      code200: inBucket.filter((l) => l.status_code >= 200 && l.status_code < 300).length,
      code413: inBucket.filter((l) => l.status_code === 413).length,
      code429: inBucket.filter((l) => l.status_code === 429).length,
      requests: inBucket.length,
      inputTokens: inBucket.reduce((s, l) => s + (l.input_tokens || 0), 0),
      outputTokens: inBucket.reduce((s, l) => s + (l.output_tokens || 0), 0),
      totalTokens: inBucket.reduce((s, l) => s + (l.total_tokens || 0), 0),
    };
  });

  const ws = store.getWorkspace(workspaceId);

  res.json({
    series,
    limits: {
      rpm: ws?.rpm_limit ?? 30,
      tpm: ws?.tpm_limit ?? 8000,
    },
  });
});

consoleApi.get('/dashboard/usage', (_req: Request, res: Response) => {
  const since = Date.now() - 30 * 86400000;
  const logs = store.queryLogs({ since });

  const map = new Map<
    string,
    { model: string; requests: number; input_tokens: number; output_tokens: number; total_tokens: number }
  >();
  for (const l of logs) {
    const cur = map.get(l.model) || {
      model: l.model,
      requests: 0,
      input_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
    };
    cur.requests += 1;
    cur.input_tokens += l.input_tokens || 0;
    cur.output_tokens += l.output_tokens || 0;
    cur.total_tokens += l.total_tokens || 0;
    map.set(l.model, cur);
  }

  const byModel = Array.from(map.values()).sort((a, b) => b.total_tokens - a.total_tokens);
  const totals = byModel.reduce(
    (acc, r) => ({
      requests: acc.requests + r.requests,
      inputTokens: acc.inputTokens + r.input_tokens,
      outputTokens: acc.outputTokens + r.output_tokens,
      totalTokens: acc.totalTokens + r.total_tokens,
    }),
    { requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 }
  );

  const estimatedCost = ((totals.totalTokens / 1_000_000) * 0.27).toFixed(4);
  res.json({ byModel, totals: { ...totals, estimatedCost: `$${estimatedCost}` } });
});

consoleApi.get('/dashboard/logs', (req: Request, res: Response) => {
  const model = String(req.query.model || 'all');
  const apiKey = String(req.query.apiKey || 'all');
  res.json({ logs: store.queryLogs({ model, apiKey, limit: 50 }) });
});

consoleApi.get('/dashboard/batches', (_req: Request, res: Response) => {
  res.json({ batches: store.listBatches() });
});

consoleApi.post('/dashboard/batches', async (req: Request, res: Response) => {
  const { filename = 'batch_input.jsonl', jsonlContent = '' } = req.body || {};
  const lines = String(jsonlContent)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    res.status(400).json({ error: 'JSONL input cannot be empty' });
    return;
  }

  const parsedItems: Array<{ custom_id: string; body: Record<string, unknown> }> = [];
  for (let i = 0; i < lines.length; i++) {
    try {
      const item = JSON.parse(lines[i]);
      parsedItems.push({
        custom_id: item.custom_id || `req-${i + 1}`,
        body: item.body || { model: 'openai/gpt-oss-20b', messages: [{ role: 'user', content: lines[i] }] },
      });
    } catch {
      res.status(400).json({ error: `Invalid JSON on line ${i + 1}` });
      return;
    }
  }

  const batchId = `batch_${crypto.randomBytes(5).toString('hex')}`;
  const batchRow = {
    id: batchId,
    status: 'in_progress',
    endpoint: '/openai/v1/chat/completions',
    input_filename: filename,
    total_requests: parsedItems.length,
    completed_requests: 0,
    failed_requests: 0,
    results_json: '[]',
    created_at: Date.now(),
    completed_at: null,
  };

  store.insertBatch(batchRow);
  res.status(201).json({ batch: batchRow });

  (async () => {
    const results: unknown[] = [];
    let completed = 0;
    let failed = 0;

    for (const item of parsedItems) {
      const t0 = Date.now();
      const model = String(item.body.model || 'openai/gpt-oss-20b');
      const messages = Array.isArray(item.body.messages)
        ? (item.body.messages as Array<{ role: string; content: string }>)
        : [{ role: 'user', content: 'Hello' }];

      const out = await callGroqChat({
        model,
        messages,
        max_completion_tokens: Number(item.body.max_tokens || 512),
        stream: false,
      });

      const usage = (out.data.usage || {}) as Record<string, unknown>;
      recordRequestLog({
        requestId: `req_${crypto.randomBytes(6).toString('hex')}`,
        apiKeyName: 'batch-worker',
        model,
        endpoint: '/openai/v1/batches',
        statusCode: out.status,
        latencyMs: Date.now() - t0,
        inputTokens: Number(usage.prompt_tokens || 0),
        outputTokens: Number(usage.completion_tokens || 0),
        totalTokens: Number(usage.total_tokens || 0),
        promptPreview: messages[messages.length - 1]?.content || '',
        responsePreview: JSON.stringify(out.data),
      });

      if (out.ok) completed++;
      else failed++;

      results.push({ custom_id: item.custom_id, status_code: out.status, response: out.data });
      store.updateBatchProgress(batchId, completed, failed, JSON.stringify(results));
    }

    store.completeBatch(batchId);
  })();
});

consoleApi.get('/keys', (_req: Request, res: Response) => {
  res.json({ keys: store.listApiKeys() });
});

consoleApi.post('/keys', (req: Request, res: Response) => {
  const name = String(req.body?.name || '').trim();
  const workspaceId = String(req.body?.workspaceId || 'ws-default');
  if (!name) {
    res.status(400).json({ error: 'Key name is required' });
    return;
  }

  const rawHex = crypto.randomBytes(20).toString('hex');
  const fullSecret = `zb_live_${rawHex}`;
  const preview = `zb_live_${rawHex.slice(0, 4)}...${rawHex.slice(-4)}`;
  const id = `key_${crypto.randomBytes(4).toString('hex')}`;

  const created = store.createApiKey({
    id,
    name,
    key_hash: hashKey(fullSecret),
    secret_preview: preview,
    workspace_id: workspaceId,
    created_at: Date.now(),
    last_used_at: null,
    status: 'Active',
  });

  res.status(201).json({ key: created, fullSecret });
});

consoleApi.patch('/keys/:id/revoke', (req: Request, res: Response) => {
  const updated = store.revokeApiKey(String(req.params.id));
  res.json({ key: updated });
});

consoleApi.delete('/keys/:id', (req: Request, res: Response) => {
  store.deleteApiKey(String(req.params.id));
  res.json({ deleted: true });
});

consoleApi.get('/home/summary', (req: Request, res: Response) => {
  const workspaceId = String(req.query.workspaceId || 'ws-default');
  const ws = store.getWorkspace(workspaceId);
  const since = Date.now() - 30 * 86400000;
  const logs = store.queryLogs({ since });

  const totalTokens = logs.reduce((sum, l) => sum + (l.total_tokens || 0), 0);
  const bucketCount = 10;
  const bucketSpan = (30 * 86400000) / bucketCount;
  let running = 0;
  const sparkline = Array.from({ length: bucketCount }, (_, i) => {
    const bStart = since + i * bucketSpan;
    const bEnd = bStart + bucketSpan;
    const bucketTokens = logs
      .filter((l) => l.created_at >= bStart && l.created_at < bEnd)
      .reduce((s, l) => s + (l.total_tokens || 0), 0);
    running += bucketTokens;
    const d = new Date(bEnd);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { date: label, tokens: running };
  });

  res.json({ workspace: ws, totalTokens30d: totalTokens, sparkline });
});

consoleApi.get('/team', (_req: Request, res: Response) => {
  res.json({ members: store.listTeamMembers() });
});

consoleApi.post('/team', (req: Request, res: Response) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim();
  const role = String(req.body?.role || 'Developer');
  if (!name || !email) {
    res.status(400).json({ error: 'Name and email are required' });
    return;
  }
  const member = {
    id: `tm_${crypto.randomBytes(4).toString('hex')}`,
    name,
    email,
    role,
    status: 'Invited',
    created_at: Date.now(),
  };
  store.addTeamMember(member);
  res.status(201).json({ member });
});

consoleApi.patch('/team/:id', (req: Request, res: Response) => {
  const role = String(req.body?.role || 'Developer');
  const member = store.updateTeamMemberRole(String(req.params.id), role);
  res.json({ member });
});

consoleApi.delete('/team/:id', (req: Request, res: Response) => {
  store.deleteTeamMember(String(req.params.id));
  res.json({ deleted: true });
});

consoleApi.post('/docs/try', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const model = String(req.body?.model || 'openai/gpt-oss-20b');
  const input = String(req.body?.input || 'Explain the importance of fast language models');
  const result = await callGroqChat({
    model,
    messages: [{ role: 'user', content: input }],
    max_completion_tokens: 512,
    stream: false,
  });

  const usage = (result.data.usage || {}) as Record<string, unknown>;
  recordRequestLog({
    requestId: `req_${crypto.randomBytes(6).toString('hex')}`,
    apiKeyName: 'docs-explorer',
    model,
    endpoint: '/openai/v1/responses',
    statusCode: result.status,
    latencyMs: Date.now() - startedAt,
    inputTokens: Number(usage.prompt_tokens || 0),
    outputTokens: Number(usage.completion_tokens || 0),
    totalTokens: Number(usage.total_tokens || 0),
    promptPreview: input,
    responsePreview: JSON.stringify(result.data),
  });

  res.status(result.status).json({ latencyMs: Date.now() - startedAt, response: result.data });
});

consoleApi.post('/prompt-analysis', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const promptText = String(req.body?.prompt || '').trim();
  const model = String(req.body?.model || 'openai/gpt-oss-20b');

  if (!promptText) {
    res.status(400).json({ error: 'Prompt text is required for analysis' });
    return;
  }

  const systemInstruction = `You are a prompt engineering analyzer. Analyze the user's prompt and classify it strictly into "Zero-Shot", "One-Shot", or "Few-Shot" based on how many input/output examples are included in the prompt (0 = Zero-Shot, 1 = One-Shot, 2+ = Few-Shot).
Respond with ONLY raw valid JSON (no markdown fences) matching this schema:
{
  "detectedTechnique": "Zero-Shot" | "One-Shot" | "Few-Shot",
  "examplesDetected": number,
  "bestUsedFor": string,
  "clarityScore": number (integer from 0 to 100),
  "strengths": string[],
  "suggestions": string[],
  "improvedPrompt": string,
  "sampleOutput": string
}`;

  const result = await callGroqChat({
    model,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: `Analyze this prompt:\n\n${promptText}` },
    ],
    temperature: 0.2,
    max_completion_tokens: 2048,
    reasoning_effort: 'low',
    stream: false,
  });

  const usage = (result.data.usage || {}) as Record<string, unknown>;
  const rawContent =
    (result.data.choices as Array<{ message?: { content?: string } }>)?.[0]?.message?.content || '{}';

  recordRequestLog({
    requestId: `req_${crypto.randomBytes(6).toString('hex')}`,
    apiKeyName: 'prompt-analyzer',
    model,
    endpoint: '/api/prompt-analysis',
    statusCode: result.status,
    latencyMs: Date.now() - startedAt,
    inputTokens: Number(usage.prompt_tokens || 0),
    outputTokens: Number(usage.completion_tokens || 0),
    totalTokens: Number(usage.total_tokens || 0),
    promptPreview: promptText,
    responsePreview: rawContent,
  });

  if (!result.ok) {
    res.status(result.status).json({
      error: (result.data.error as { message?: string })?.message || 'Prompt analysis failed',
    });
    return;
  }

  let parsed: Record<string, unknown> = {};
  try {
    const cleaned = rawContent.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    const jsonSlice = firstBrace !== -1 && lastBrace !== -1 ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
    parsed = JSON.parse(jsonSlice);
  } catch {
    parsed = {
      detectedTechnique: 'Zero-Shot',
      examplesDetected: 0,
      bestUsedFor: 'General task execution',
      clarityScore: 75,
      strengths: ['Clear task intent'],
      suggestions: ['Add formatting examples if strict output structure is required'],
      improvedPrompt: promptText,
      sampleOutput: rawContent,
    };
  }

  res.json({ latencyMs: Date.now() - startedAt, model, analysis: parsed });
});

consoleApi.post('/docs/feedback', (req: Request, res: Response) => {
  const { page = 'overview', vote = null, comment = '' } = req.body || {};
  store.addFeedback(page, vote, comment);
  res.json({ ok: true });
});
