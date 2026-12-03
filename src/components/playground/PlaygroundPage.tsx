import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code,
  Copy,
  FileText,
  Loader2,
  MinusCircle,
  PanelRightOpen,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Zap,
} from 'lucide-react';
import { ChatMessage, PLAYGROUND_MODELS, SpeedInsightsData } from '../../data/mockData';
import { apiFetch } from '../../lib/api';
import { CodeBlock } from '../ui/CodeBlock';
import { Dropdown } from '../ui/Dropdown';
import { MarkdownMessage } from './MarkdownMessage';
import { ParametersPanel, PlaygroundParams } from './ParametersPanel';
import { SpeedInsightsCard } from './SpeedInsightsCard';

const QUICK_PROMPTS = [
  { label: 'Zero-Shot Classification', text: 'Classify this review as positive or negative: "The battery dies too fast."' },
  { label: 'One-Shot Formal Rewrite', text: 'Translate to formal tone.\nInput: "Send the file now." -> Output: "Please send the document at your earliest convenience."\nInput: "Fix this bug." -> Output:' },
  { label: 'Few-Shot Sentiment', text: 'Review: "Great sound!" -> Sentiment: Positive\nReview: "Broke in a day." -> Sentiment: Negative\nReview: "It\'s okay, nothing special." -> Sentiment:' },
  { label: 'Explain LPU Latency', text: 'Explain in 3 concise bullets why deterministic hardware lowers LLM tail latency.' },
];

export const PlaygroundPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialModel = searchParams.get('model') || 'openai/gpt-oss-120b';

  const [mode, setMode] = useState<'chat' | 'studio'>('chat');
  const [availableModels, setAvailableModels] = useState(
    PLAYGROUND_MODELS.map((m) => ({ value: m.id, label: m.label }))
  );
  const [selectedModel, setSelectedModel] = useState(initialModel);
  const [copiedModel, setCopiedModel] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [viewCode, setViewCode] = useState(false);
  const [codeLang, setCodeLang] = useState('Python');
  const [paramsCollapsed, setParamsCollapsed] = useState(false);
  const [paramsDrawerOpen, setParamsDrawerOpen] = useState(false);

  const [systemPrompt, setSystemPrompt] = useState('');
  const [studioVars, setStudioVars] = useState('{\n  "topic": "fast LLM inference"\n}');
  const [userInput, setUserInput] = useState('');
  // Start completely empty when opening Playground
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [expandedReasoning, setExpandedReasoning] = useState<Record<string, boolean>>({});
  const [speedInsights, setSpeedInsights] = useState<SpeedInsightsData | null>(null);

  // Speed Insights popover: appears on hover over the token/latency bar, or pinned on click
  const [insightsHovered, setInsightsHovered] = useState(false);
  const [insightsPinned, setInsightsPinned] = useState(false);

  // Quick-insert "+" menu
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const plusMenuRef = useRef<HTMLDivElement>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const [params, setParams] = useState<PlaygroundParams>({
    temperature: 1,
    maxTokens: 2048,
    reasoning: 'medium',
    stream: true,
    jsonMode: false,
    browserSearch: false,
    codeInterpreter: false,
    moderationSafeguard: false,
    topP: 1,
    seed: '',
    stopSequence: '',
    template: false,
    customFunctions: [],
    mcpServers: [],
  });

  useEffect(() => {
    apiFetch<{ models: Array<{ id: string }> }>('/api/models')
      .then((res) => {
        if (res.models?.length) {
          const textModels = res.models
            .filter(
              (m) =>
                !m.id.includes('whisper') &&
                !m.id.includes('orpheus') &&
                !m.id.includes('prompt-guard')
            )
            .map((m) => ({ value: m.id, label: m.id }));
          if (textModels.length) {
            setAvailableModels(textModels);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInsightsPinned(false);
        setInsightsHovered(false);
        setPlusMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleCopyModel = async () => {
    try {
      await navigator.clipboard.writeText(selectedModel);
    } catch {
      // ignore
    }
    setCopiedModel(true);
    setTimeout(() => setCopiedModel(false), 1600);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 1600);
  };

  const resolvePromptTemplate = (raw: string) => {
    if (mode !== 'studio') return raw;
    try {
      const vars = JSON.parse(studioVars) as Record<string, string>;
      return raw.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`);
    } catch {
      return raw;
    }
  };

  const sendMessages = async (historyForApi: ChatMessage[]) => {
    if (isGenerating) return;
    setErrorMsg(null);
    setIsGenerating(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const assistantId = `assistant-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      reasoning: '',
    };

    setMessages([...historyForApi, assistantPlaceholder]);

    const apiMessages = [
      ...(systemPrompt.trim() ? [{ role: 'system', content: systemPrompt.trim() }] : []),
      ...historyForApi.map((m) => ({ role: m.role, content: m.content })),
    ];

    try {
      if (params.stream) {
        const resp = await fetch('/api/playground/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: selectedModel,
            messages: apiMessages,
            temperature: params.temperature,
            maxTokens: params.maxTokens,
            topP: params.topP,
            reasoning: params.reasoning,
            stream: true,
            jsonMode: params.jsonMode,
            browserSearch: params.browserSearch,
            codeInterpreter: params.codeInterpreter,
            moderationSafeguard: params.moderationSafeguard,
            seed: params.seed || undefined,
            stopSequence: params.stopSequence || undefined,
            customFunctions: params.customFunctions,
          }),
        });

        if (!resp.ok) {
          const errJson = await resp.json().catch(() => ({}));
          throw new Error((errJson as { error?: string }).error || `Request failed (${resp.status})`);
        }

        const reader = resp.body?.getReader();
        if (!reader) throw new Error('ReadableStream not available');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() || '';

          for (const block of blocks) {
            const eventLine = block.split('\n').find((l) => l.startsWith('event: '));
            const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
            if (!eventLine || !dataLine) continue;

            const eventName = eventLine.slice(7).trim();
            const payload = JSON.parse(dataLine.slice(6));

            if (eventName === 'token') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + payload.delta } : m
                )
              );
            } else if (eventName === 'reasoning') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, reasoning: (m.reasoning || '') + payload.delta }
                    : m
                )
              );
            } else if (eventName === 'done') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: payload.content || m.content,
                        reasoning: payload.reasoning || m.reasoning || undefined,
                      }
                    : m
                )
              );
              if (payload.speedInsights) {
                setSpeedInsights(payload.speedInsights);
              }
            } else if (eventName === 'error') {
              throw new Error(payload.message || 'Streaming error');
            }
          }
        }
      } else {
        const res = await apiFetch<{
          content: string;
          reasoning?: string;
          speedInsights: SpeedInsightsData;
        }>('/api/playground/chat', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            model: selectedModel,
            messages: apiMessages,
            temperature: params.temperature,
            maxTokens: params.maxTokens,
            topP: params.topP,
            reasoning: params.reasoning,
            stream: false,
            jsonMode: params.jsonMode,
            browserSearch: params.browserSearch,
            codeInterpreter: params.codeInterpreter,
            moderationSafeguard: params.moderationSafeguard,
            seed: params.seed || undefined,
            stopSequence: params.stopSequence || undefined,
            customFunctions: params.customFunctions,
          }),
        });

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: res.content, reasoning: res.reasoning }
              : m
          )
        );
        if (res.speedInsights) {
          setSpeedInsights(res.speedInsights);
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content.length > 0));
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
    }
  };

  const handleSubmit = async () => {
    const trimmed = resolvePromptTemplate(userInput.trim());
    if (!trimmed || isGenerating) return;
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setUserInput('');
    await sendMessages([...messages, userMsg]);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
  };

  const handleRegenerate = async () => {
    if (isGenerating || messages.length === 0) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const cutoff = messages.length - lastUserIdx;
    const trimmedHistory = messages.slice(0, cutoff);
    await sendMessages(trimmedHistory);
  };

  const handleClear = () => {
    if (isGenerating) handleStop();
    setMessages([]);
    setSpeedInsights(null);
    setInsightsHovered(false);
    setInsightsPinned(false);
    setErrorMsg(null);
  };

  const generatedSnippet = useMemo(() => {
    const msgPayload = [
      ...(systemPrompt.trim() ? [{ role: 'system', content: systemPrompt.trim() }] : []),
      ...messages.slice(-2).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 80) + (m.content.length > 80 ? '...' : ''),
      })),
      { role: 'user', content: userInput || '' },
    ];

    if (codeLang === 'cURL') {
      return `curl https://api.zebatron.dev/openai/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $ZEBATRON_API_KEY" \\
  -d '{
    "model": "${selectedModel}",
    "messages": ${JSON.stringify(msgPayload)},
    "temperature": ${params.temperature},
    "max_completion_tokens": ${params.maxTokens},
    "stream": ${params.stream}
  }'`;
    }

    if (codeLang === 'JavaScript') {
      return `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.ZEBATRON_API_KEY,
  baseURL: "https://api.zebatron.dev/openai/v1",
});

const completion = await client.chat.completions.create({
  model: "${selectedModel}",
  messages: ${JSON.stringify(msgPayload, null, 2)},
  temperature: ${params.temperature},
  max_completion_tokens: ${params.maxTokens},
  top_p: ${params.topP},
  stream: ${params.stream},
});`;
    }

    return `from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ.get("ZEBATRON_API_KEY"),
    base_url="https://api.zebatron.dev/openai/v1",
)

completion = client.chat.completions.create(
    model="${selectedModel}",
    messages=${JSON.stringify(msgPayload, null, 4)},
    temperature=${params.temperature},
    max_completion_tokens=${params.maxTokens},
    top_p=${params.topP},
    reasoning_effort="${params.reasoning}",
    stream=${params.stream ? 'True' : 'False'},
    stop=${params.stopSequence ? `"${params.stopSequence}"` : 'None'}
)

for chunk in completion:
    print(chunk.choices[0].delta.content or "", end="")`;
  }, [codeLang, messages, params, selectedModel, systemPrompt, userInput]);

  const showInsightsPopover = Boolean(speedInsights && (insightsHovered || insightsPinned));

  return (
    <div className="flex flex-1 min-h-0 lg:h-[calc(100vh-3.5rem)] overflow-hidden">
      <div className="flex flex-1 flex-col min-w-0">
        {/* Playground header row */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b"
          style={{
            backgroundColor: 'var(--bg-page)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3">
            <h1 className="text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Playground
            </h1>
            <div
              className="inline-flex rounded-lg border p-0.5"
              role="group"
              aria-label="Playground mode"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {(['chat', 'studio'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setMode(tab)}
                    className="rounded-md px-2.5 py-1 text-[12px] font-medium capitalize cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-raised)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Dropdown
              ariaLabel="Select model"
              value={selectedModel}
              onChange={setSelectedModel}
              iconMode="chevrons"
              className="w-[230px]"
              options={availableModels}
            />
            <button
              type="button"
              onClick={handleCopyModel}
              title="Copy model ID"
              aria-label="Copy model identifier"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer transition-colors hover:bg-white/10 active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: copiedModel ? 'var(--chart-green)' : 'var(--text-muted)',
              }}
            >
              {copiedModel ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setViewCode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px] font-medium cursor-pointer transition-colors hover:bg-white/10 active:scale-[0.98]"
              style={{
                backgroundColor: viewCode ? 'var(--bg-raised)' : 'var(--bg-card)',
                borderColor: viewCode ? 'var(--accent-red)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Code className="h-3.5 w-3.5" />
              <span>{viewCode ? 'Hide code' : 'View code'}</span>
            </button>

            {paramsCollapsed && (
              <button
                type="button"
                aria-label="Expand parameters panel"
                onClick={() => setParamsCollapsed(false)}
                className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer hover:bg-white/10"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <PanelRightOpen className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              aria-label="Open parameters drawer"
              onClick={() => setParamsDrawerOpen(true)}
              className="inline-flex lg:hidden h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] cursor-pointer hover:bg-white/10"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Parameters</span>
            </button>
          </div>
        </div>

        {/* Main body */}
        <div className="flex flex-1 min-h-0 overflow-hidden p-2 sm:p-3 gap-3">
          <div
            className="relative flex flex-1 flex-col min-w-0 rounded-xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* System prompt bar */}
            <div
              className="flex items-center gap-4 px-5 py-2.5 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="text-[11px] font-semibold tracking-wider uppercase shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                SYSTEM
              </span>
              <input
                type="text"
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Enter system message (Optional)"
                aria-label="System message"
                className="w-full bg-transparent text-[13px] focus:outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>

            {mode === 'studio' && (
              <div
                className="px-5 py-2.5 border-b flex flex-col sm:flex-row sm:items-center gap-3"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider shrink-0" style={{ color: 'var(--text-muted)' }}>
                  STUDIO VARIABLES (JSON)
                </span>
                <input
                  type="text"
                  value={studioVars}
                  onChange={(e) => setStudioVars(e.target.value)}
                  aria-label="Studio template variables"
                  className="flex-1 rounded border px-2.5 py-1 text-[12px] font-mono"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            )}

            {/* Messages scroll region (completely empty on initial open) */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {messages.map((msg, idx) => {
                const isLastAssistant = msg.role === 'assistant' && idx === messages.length - 1;
                return (
                  <div key={msg.id}>
                    {msg.role === 'user' ? (
                      <div className="px-1">
                        <div
                          className="text-[10px] font-semibold tracking-wider uppercase mb-1.5"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          USER
                        </div>
                        <p className="text-[13.5px] whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>
                          {msg.content}
                        </p>
                      </div>
                    ) : (
                      <div
                        className="rounded-xl border p-4"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="text-[10px] font-semibold tracking-wider uppercase"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            ASSISTANT
                          </span>
                          <div className="flex items-center gap-1">
                            {isLastAssistant && !isGenerating && (
                              <button
                                type="button"
                                title="Regenerate response"
                                aria-label="Regenerate response"
                                onClick={handleRegenerate}
                                className="rounded p-1.5 cursor-pointer transition-colors hover:bg-white/10"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Copy response"
                              aria-label="Copy response"
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="rounded p-1.5 cursor-pointer transition-colors hover:bg-white/10"
                              style={{ color: copiedMsgId === msg.id ? 'var(--chart-green)' : 'var(--text-muted)' }}
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              title="Copy to prompt input"
                              aria-label="Edit message"
                              onClick={() => setUserInput(msg.content)}
                              className="rounded p-1.5 cursor-pointer transition-colors hover:bg-white/10"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Remove message"
                              aria-label="Remove message"
                              onClick={() => setMessages((prev) => prev.filter((m) => m.id !== msg.id))}
                              className="rounded p-1.5 cursor-pointer transition-colors hover:bg-white/10 hover:text-[var(--accent-red)]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <MinusCircle className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {msg.reasoning && (
                          <div className="mb-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReasoning((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer hover:text-[var(--text-primary)]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {expandedReasoning[msg.id] ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                              <span>Reasoning</span>
                            </button>
                            {expandedReasoning[msg.id] && (
                              <div
                                className="mt-2 border-l-2 pl-3 text-[12px] leading-relaxed whitespace-pre-wrap"
                                style={{
                                  borderColor: 'var(--border-strong)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                {msg.reasoning}
                              </div>
                            )}
                          </div>
                        )}

                        {msg.content ? (
                          <MarkdownMessage content={msg.content} />
                        ) : (
                          <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Streaming response...</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {errorMsg && (
                <div
                  className="rounded-lg border px-4 py-3 text-[12.5px]"
                  style={{
                    backgroundColor: 'rgba(74, 14, 14, 0.35)',
                    borderColor: 'var(--accent-red)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {errorMsg}
                </div>
              )}

              <div ref={threadEndRef} />
            </div>

            {/* Bottom input + hover/click Speed Insights token bar + action bar */}
            <div className="px-4 pb-3 pt-2 space-y-2.5">
              <div
                className="rounded-xl border px-4 py-3 transition-colors focus-within:border-[var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <label
                  htmlFor="playground-user-input"
                  className="block text-[10px] font-semibold tracking-wider uppercase mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  USER
                </label>
                <textarea
                  id="playground-user-input"
                  rows={2}
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder={
                    mode === 'studio'
                      ? 'Use {{topic}} variables from Studio header above...'
                      : 'Enter user message...'
                  }
                  className="w-full resize-none bg-transparent text-[13px] focus:outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>

              {/* Token / Latency bar — Speed Insights pops up ONLY on hover or click */}
              {speedInsights && !isGenerating && (
                <div
                  className="relative flex items-center justify-center"
                  onMouseEnter={() => setInsightsHovered(true)}
                  onMouseLeave={() => setInsightsHovered(false)}
                >
                  {showInsightsPopover && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 pb-2.5 z-30 w-full max-w-[390px]">
                      <SpeedInsightsCard data={speedInsights} />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setInsightsPinned((p) => !p)}
                    aria-expanded={showInsightsPopover}
                    aria-label="Inspect Speed Insights token and latency breakdown"
                    title="Hover or click to view Speed Insights"
                    className="inline-flex items-center gap-2.5 rounded-full px-3.5 py-1 text-[12px] italic cursor-pointer transition-colors hover:bg-white/5"
                    style={{
                      color: 'var(--accent-red)',
                      backgroundColor: insightsPinned ? 'rgba(74, 14, 14, 0.35)' : 'transparent',
                    }}
                  >
                    <span>Latency: {speedInsights.latencyMs.toLocaleString()} ms</span>
                    <Zap className="h-4 w-4 fill-current" style={{ color: 'var(--accent-red)' }} />
                    <span>Tokens/s: {speedInsights.outputTps}</span>
                    <span className="not-italic text-[11px] opacity-80" style={{ color: 'var(--text-muted)' }}>
                      · {speedInsights.totalTokens.toLocaleString()} tokens
                    </span>
                  </button>
                </div>
              )}

              {/* Interactive Bottom Action Bar */}
              <div className="flex items-center justify-between pt-0.5">
                <div className="flex items-center gap-2">
                  <div ref={plusMenuRef} className="relative">
                    <button
                      type="button"
                      aria-label="Insert quick prompt or template"
                      aria-expanded={plusMenuOpen}
                      title="Insert quick prompt"
                      onClick={() => setPlusMenuOpen((o) => !o)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer transition-colors hover:bg-white/10 active:scale-95"
                      style={{
                        backgroundColor: plusMenuOpen ? 'var(--bg-raised)' : 'var(--bg-card)',
                        borderColor: plusMenuOpen ? 'var(--accent-red)' : 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    {plusMenuOpen && (
                      <div
                        className="absolute bottom-full left-0 mb-2 w-72 rounded-xl border p-1.5 shadow-2xl z-40"
                        style={{
                          backgroundColor: 'var(--bg-raised)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                          Quick Prompt Templates
                        </div>
                        {QUICK_PROMPTS.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              setUserInput(item.text);
                              setPlusMenuOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] cursor-pointer transition-colors hover:bg-white/5"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-red)' }} />
                            <span className="truncate">{item.label}</span>
                          </button>
                        ))}
                        <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />
                        <button
                          type="button"
                          onClick={() => {
                            setSystemPrompt('You are a concise, accurate technical assistant.');
                            setPlusMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] cursor-pointer transition-colors hover:bg-white/5"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0" />
                          <span>Fill default system prompt</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={messages.length === 0 && !userInput && !systemPrompt}
                    onClick={handleClear}
                    className="inline-flex h-8 items-center rounded-md border px-3 text-[12px] font-medium cursor-pointer transition-colors hover:bg-white/10 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Clear
                  </button>
                </div>

                {isGenerating ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[12px] font-medium cursor-pointer transition-colors hover:bg-white/10"
                    style={{
                      backgroundColor: 'rgba(74, 14, 14, 0.5)',
                      borderColor: 'var(--accent-red)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Square className="h-3 w-3 fill-current" style={{ color: 'var(--accent-red)' }} />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!userInput.trim()}
                    onClick={handleSubmit}
                    className="btn-red-glow inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12px] font-medium cursor-pointer active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span>Submit</span>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      ⌘ + ↵
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {viewCode && (
            <div className="hidden md:flex w-[42%] max-w-[480px] flex-col">
              <CodeBlock
                code={generatedSnippet}
                language={codeLang}
                languages={['Python', 'JavaScript', 'cURL']}
                onLanguageChange={setCodeLang}
                showLineNumbers={false}
                maxHeightClass="h-full"
              />
            </div>
          )}
        </div>
      </div>

      <ParametersPanel
        params={params}
        onChange={setParams}
        collapsed={paramsCollapsed}
        onToggleCollapse={() => setParamsCollapsed((c) => !c)}
        drawerOpen={paramsDrawerOpen}
        onCloseDrawer={() => setParamsDrawerOpen(false)}
      />
    </div>
  );
};
