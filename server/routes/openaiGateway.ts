import crypto from 'node:crypto';
import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { hashKey, recordRequestLog, store } from '../db';
import { callGroqChat, callGroqChatStream, fetchGroqModels, getGroqApiKey } from '../groqClient';

const upload = multer({ storage: multer.memoryStorage() });
export const openaiGateway = Router();

interface AuthedKey {
  id: string;
  name: string;
  workspace_id: string;
}

interface AuthedRequest extends Request {
  apiKeyRecord?: AuthedKey;
}

function authenticateZebatronKey(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({
      error: { message: 'Missing Authorization: Bearer <ZEBATRON_API_KEY>', type: 'authentication_error' },
    });
    return;
  }

  const keyHash = hashKey(token);
  const row = store.findActiveApiKeyByHash(keyHash);

  if (!row) {
    res.status(401).json({
      error: { message: 'Invalid or revoked Zebatron API key', type: 'authentication_error' },
    });
    return;
  }

  store.touchApiKey(row.id);
  req.apiKeyRecord = row;
  next();
}

openaiGateway.use(authenticateZebatronKey);

openaiGateway.get('/models', async (_req: AuthedRequest, res: Response) => {
  const models = await fetchGroqModels();
  res.json({ object: 'list', data: models });
});

openaiGateway.post('/chat/completions', async (req: AuthedRequest, res: Response) => {
  const startedAt = Date.now();
  const requestId = `req_${crypto.randomBytes(6).toString('hex')}`;
  const body = req.body || {};
  const model = String(body.model || 'openai/gpt-oss-120b');
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const promptPreview = messages[messages.length - 1]?.content || '';

  if (JSON.stringify(messages).length > 120000) {
    recordRequestLog({
      requestId,
      workspaceId: req.apiKeyRecord?.workspace_id,
      apiKeyId: req.apiKeyRecord?.id,
      apiKeyName: req.apiKeyRecord?.name,
      model,
      endpoint: '/openai/v1/chat/completions',
      statusCode: 413,
      latencyMs: Date.now() - startedAt,
      promptPreview,
      responsePreview: 'Payload Too Large',
    });
    res.status(413).json({ error: { message: 'Request payload too large', type: 'invalid_request_error' } });
    return;
  }

  if (body.stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      const upstream = await callGroqChatStream({ ...body, model, messages, stream: true });
      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text();
        recordRequestLog({
          requestId,
          workspaceId: req.apiKeyRecord?.workspace_id,
          apiKeyId: req.apiKeyRecord?.id,
          apiKeyName: req.apiKeyRecord?.name,
          model,
          endpoint: '/openai/v1/chat/completions',
          statusCode: upstream.status,
          latencyMs: Date.now() - startedAt,
          promptPreview,
          responsePreview: errText,
        });
        res.write(`data: ${JSON.stringify({ error: errText })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let outputText = '';
      let usage: Record<string, unknown> | undefined;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkText = decoder.decode(value, { stream: true });
        res.write(chunkText);

        for (const line of chunkText.split('\n')) {
          if (line.startsWith('data: ') && !line.includes('[DONE]')) {
            try {
              const parsed = JSON.parse(line.slice(6));
              const delta = parsed?.choices?.[0]?.delta?.content;
              if (delta) outputText += delta;
              if (parsed?.usage) usage = parsed.usage;
              if (parsed?.x_groq?.usage) usage = parsed.x_groq.usage;
            } catch {
              // ignore partial SSE line
            }
          }
        }
      }

      recordRequestLog({
        requestId,
        workspaceId: req.apiKeyRecord?.workspace_id,
        apiKeyId: req.apiKeyRecord?.id,
        apiKeyName: req.apiKeyRecord?.name,
        model,
        endpoint: '/openai/v1/chat/completions',
        statusCode: 200,
        latencyMs: Date.now() - startedAt,
        queueTime: Number(usage?.queue_time || 0),
        promptTime: Number(usage?.prompt_time || 0),
        completionTime: Number(usage?.completion_time || 0),
        totalTime: Number(usage?.total_time || 0),
        inputTokens: Number(usage?.prompt_tokens || 0),
        outputTokens: Number(usage?.completion_tokens || 0),
        totalTokens: Number(usage?.total_tokens || 0),
        promptPreview,
        responsePreview: outputText,
      });

      res.end();
    } catch (err) {
      res.status(502).json({ error: { message: err instanceof Error ? err.message : String(err) } });
    }
    return;
  }

  const result = await callGroqChat({ ...body, model, messages, stream: false });
  const usage = (result.data.usage || {}) as Record<string, unknown>;
  const choices = result.data.choices as Array<{ message?: { content?: string } }> | undefined;
  const content = choices?.[0]?.message?.content || '';

  recordRequestLog({
    requestId,
    workspaceId: req.apiKeyRecord?.workspace_id,
    apiKeyId: req.apiKeyRecord?.id,
    apiKeyName: req.apiKeyRecord?.name,
    model,
    endpoint: '/openai/v1/chat/completions',
    statusCode: result.status,
    latencyMs: Date.now() - startedAt,
    queueTime: Number(usage.queue_time || 0),
    promptTime: Number(usage.prompt_time || 0),
    completionTime: Number(usage.completion_time || 0),
    totalTime: Number(usage.total_time || 0),
    inputTokens: Number(usage.prompt_tokens || 0),
    outputTokens: Number(usage.completion_tokens || 0),
    totalTokens: Number(usage.total_tokens || 0),
    promptPreview,
    responsePreview: content || JSON.stringify(result.data),
  });

  res.status(result.status).json(result.data);
});

openaiGateway.post('/responses', async (req: AuthedRequest, res: Response) => {
  const startedAt = Date.now();
  const requestId = `resp_${crypto.randomBytes(6).toString('hex')}`;
  const body = req.body || {};
  const model = String(body.model || 'openai/gpt-oss-20b');
  const input = body.input;
  const messages = Array.isArray(input)
    ? input
    : [{ role: 'user', content: String(input || '') }];

  const result = await callGroqChat({
    model,
    messages,
    temperature: body.temperature,
    max_completion_tokens: body.max_output_tokens ?? body.max_completion_tokens,
    stream: false,
  });

  const usage = (result.data.usage || {}) as Record<string, unknown>;
  const choices = result.data.choices as Array<{ message?: { content?: string } }> | undefined;
  const outputText = choices?.[0]?.message?.content || '';

  recordRequestLog({
    requestId,
    workspaceId: req.apiKeyRecord?.workspace_id,
    apiKeyId: req.apiKeyRecord?.id,
    apiKeyName: req.apiKeyRecord?.name,
    model,
    endpoint: '/openai/v1/responses',
    statusCode: result.status,
    latencyMs: Date.now() - startedAt,
    queueTime: Number(usage.queue_time || 0),
    promptTime: Number(usage.prompt_time || 0),
    completionTime: Number(usage.completion_time || 0),
    totalTime: Number(usage.total_time || 0),
    inputTokens: Number(usage.prompt_tokens || 0),
    outputTokens: Number(usage.completion_tokens || 0),
    totalTokens: Number(usage.total_tokens || 0),
    promptPreview: typeof input === 'string' ? input : JSON.stringify(input),
    responsePreview: outputText,
  });

  if (!result.ok) {
    res.status(result.status).json(result.data);
    return;
  }

  res.json({
    id: requestId,
    object: 'response',
    created_at: Math.floor(Date.now() / 1000),
    model,
    output_text: outputText,
    output: [
      {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: outputText }],
      },
    ],
    usage,
  });
});

openaiGateway.post('/audio/transcriptions', upload.single('file'), async (req: AuthedRequest, res: Response) => {
  const key = getGroqApiKey();
  if (!key) {
    res.status(500).json({ error: { message: 'GROQ_API_KEY missing' } });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: { message: 'Audio file is required' } });
    return;
  }
  const form = new FormData();
  const blob = new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype });
  form.append('file', blob, req.file.originalname || 'audio.mp3');
  form.append('model', String(req.body?.model || 'whisper-large-v3-turbo'));

  const startedAt = Date.now();
  try {
    const upstream = await fetch(`${process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1'}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    const data = await upstream.json().catch(() => ({}));
    recordRequestLog({
      requestId: `req_${crypto.randomBytes(6).toString('hex')}`,
      workspaceId: req.apiKeyRecord?.workspace_id,
      apiKeyId: req.apiKeyRecord?.id,
      apiKeyName: req.apiKeyRecord?.name,
      model: String(req.body?.model || 'whisper-large-v3-turbo'),
      endpoint: '/openai/v1/audio/transcriptions',
      statusCode: upstream.status,
      latencyMs: Date.now() - startedAt,
      promptPreview: req.file.originalname,
      responsePreview: JSON.stringify(data),
    });
    res.status(upstream.status).json(data);
  } catch (err) {
    res.status(502).json({ error: { message: err instanceof Error ? err.message : 'Transcription request failed' } });
  }
});
