import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  ChevronRight,
  Code,
  Copy,
  Cpu,
  Layers,
  Loader2,
  Menu,
  Pencil,
  Play,
  Rocket,
  ThumbsDown,
  ThumbsUp,
  Workflow,
} from 'lucide-react';
import { DOCS_CODE_SAMPLES } from '../../data/mockData';
import { apiFetch } from '../../lib/api';
import { AnnouncementBanner } from '../ui/AnnouncementBanner';
import { CodeBlock } from '../ui/CodeBlock';
import { PromptAnalysisSection } from '../ui/PromptAnalysisSection';
import { DocsSidebar } from './DocsSidebar';

const FEATURE_CARDS = [
  { id: 'quickstart', title: 'Quick Start', subtitle: 'Get started with the Zebatron API', icon: Rocket },
  { id: 'models', title: 'Models', subtitle: 'See all the models Zebatron offers', icon: Cpu },
  { id: 'api-reference', title: 'API Reference', subtitle: 'Explore all API endpoints', icon: Code },
  { id: 'templates', title: 'Cookbooks', subtitle: 'See code examples and tutorials', icon: Layers },
  { id: 'rate-limits', title: 'Rate Limits', subtitle: 'Reference the model rate limits', icon: Activity },
  { id: 'integrations-catalog', title: 'Integrations', subtitle: 'Connect to external services', icon: Workflow },
];

const DOC_PAGE_DETAILS: Record<string, { title: string; summary: string; code: string; lang: string }> = {
  quickstart: {
    title: 'Quickstart',
    summary: 'Make your first ultra-low-latency inference request using the OpenAI-compatible SDK or Zebatron HTTP gateway.',
    lang: 'cURL',
    code: `curl https://api.zebatron.dev/openai/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $ZEBATRON_API_KEY" \\
  -d '{"model":"openai/gpt-oss-20b","messages":[{"role":"user","content":"Explain fast inference in 2 sentences."}]}'`,
  },
  'openai-compatibility': {
    title: 'OpenAI Compatibility',
    summary: 'Drop-in replacement for official OpenAI Python & Node.js clients by pointing base_url to /openai/v1. Temperature=0 maps cleanly, while logprobs/logit_bias are omitted.',
    lang: 'JavaScript',
    code: DOCS_CODE_SAMPLES.JavaScript.code,
  },
  'rate-limits': {
    title: 'Rate Limits',
    summary: 'Free workspaces start at 30 RPM / 8,000 TPM. Dev Plan raises workspace quotas to 300 RPM / 120,000 TPM. Requests exceeding quotas return HTTP 429 and are charted on your Dashboard.',
    lang: 'cURL',
    code: `# Inspect active rate limit lines in Dashboard -> Metrics
# HTTP 429 indicates Tokens-Per-Minute or Requests-Per-Minute exceeded`,
  },
  responses: {
    title: 'POST /openai/v1/responses',
    summary: 'Create a single-turn or multi-turn response using the Responses API schema with live Groq inference.',
    lang: 'Python',
    code: DOCS_CODE_SAMPLES.Python.code,
  },
  'chat-completions': {
    title: 'POST /openai/v1/chat/completions',
    summary: 'Standard OpenAI Chat Completions endpoint supporting SSE streaming, JSON mode, reasoning_effort, and built-in tools.',
    lang: 'cURL',
    code: `curl https://api.zebatron.dev/openai/v1/chat/completions \\
  -H "Authorization: Bearer $ZEBATRON_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"openai/gpt-oss-120b","messages":[{"role":"user","content":"Hello!"}]}'`,
  },
};

const BASE_URL = 'https://api.zebatron.dev/openai/v1';

export const DocsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'docs' | 'api'>('docs');
  const [activeItem, setActiveItem] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [codeLanguage, setCodeLanguage] = useState('Python');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [helpfulVote, setHelpfulVote] = useState<'yes' | 'no' | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const [liveModels, setLiveModels] = useState<Array<{ id: string; owned_by?: string; context_window?: number }>>([]);
  const [tryPrompt, setTryPrompt] = useState('Explain the importance of fast language models');
  const [tryModel, setTryModel] = useState('openai/gpt-oss-20b');
  const [tryResult, setTryResult] = useState<{ latencyMs: number; response: unknown } | null>(null);
  const [tryRunning, setTryRunning] = useState(false);

  useEffect(() => {
    apiFetch<{ models: Array<{ id: string; owned_by?: string; context_window?: number }> }>('/api/models')
      .then((res) => setLiveModels(res.models || []))
      .catch(() => {});
  }, []);

  const handleCopyBaseUrl = async () => {
    try {
      await navigator.clipboard.writeText(BASE_URL);
    } catch {
      // ignore
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleFeedback = async (vote: 'yes' | 'no') => {
    setHelpfulVote(vote);
    await apiFetch('/api/docs/feedback', {
      method: 'POST',
      body: JSON.stringify({ page: activeItem, vote }),
    }).catch(() => {});
    setFeedbackNotice(vote === 'yes' ? 'Thanks for the feedback!' : 'Thanks — saved to feedback log.');
    setTimeout(() => setFeedbackNotice(null), 2200);
  };

  const handleRunTryIt = async () => {
    if (!tryPrompt.trim() || tryRunning) return;
    setTryRunning(true);
    try {
      const res = await apiFetch<{ latencyMs: number; response: unknown }>('/api/docs/try', {
        method: 'POST',
        body: JSON.stringify({ model: tryModel, input: tryPrompt }),
      });
      setTryResult(res);
    } catch (err) {
      setTryResult({ latencyMs: 0, response: { error: String(err) } });
    } finally {
      setTryRunning(false);
    }
  };

  const detail = DOC_PAGE_DETAILS[activeItem];

  return (
    <div className="flex flex-1 min-h-0">
      <DocsSidebar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setActiveItem(tab === 'docs' ? 'overview' : 'responses');
        }}
        activeItem={activeItem}
        onSelectItem={setActiveItem}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        drawerOpen={drawerOpen}
        onCloseDrawer={() => setDrawerOpen(false)}
      />

      <main
        className="flex-1 min-w-0 m-2 sm:m-3 lg:ml-0 rounded-xl border overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-2.5 lg:hidden"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open documentation navigation"
            className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[12px] font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Menu className="h-4 w-4" />
            <span>Docs Menu</span>
          </button>
          <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
            ⌘K to search
          </span>
        </div>

        <div className="mx-auto max-w-[1080px] px-5 sm:px-10 py-8 sm:py-10 space-y-6">
          {activeItem !== 'overview' ? (
            <section className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-[22px] font-semibold capitalize" style={{ color: 'var(--text-primary)' }}>
                  {detail?.title || activeItem.replace(/-/g, ' ')}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('docs');
                    setActiveItem('overview');
                  }}
                  className="text-[12px] font-medium cursor-pointer hover:underline"
                  style={{ color: 'var(--accent-red)' }}
                >
                  ← Back to Overview
                </button>
              </div>

              <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {detail?.summary ||
                  `Documentation & live endpoint reference for ${activeItem.replace(/-/g, ' ')} on Zebatron.`}
              </p>

              {activeItem === 'models' && liveModels.length > 0 && (
                <div
                  className="rounded-xl border overflow-x-auto"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <table className="w-full text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                        <th className="px-4 py-3 font-medium">Model ID</th>
                        <th className="px-4 py-3 font-medium">Provider</th>
                        <th className="px-4 py-3 font-medium">Context Window</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liveModels.map((m) => (
                        <tr key={m.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="px-4 py-2.5 font-mono" style={{ color: 'var(--text-primary)' }}>{m.id}</td>
                          <td className="px-4 py-2.5" style={{ color: 'var(--text-muted)' }}>{m.owned_by || 'Zebatron'}</td>
                          <td className="px-4 py-2.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {(m.context_window || 131072).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <CodeBlock
                code={detail?.code || DOCS_CODE_SAMPLES.Python.code}
                language={detail?.lang || 'Python'}
                showLineNumbers
              />

              {/* Live Try-It Runner */}
              <div
                className="rounded-xl border p-5 space-y-3"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Interactive API Runner
                  </span>
                  <select
                    value={tryModel}
                    onChange={(e) => setTryModel(e.target.value)}
                    aria-label="Try-it model"
                    className="rounded border px-2.5 py-1 text-[12px]"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    <option value="openai/gpt-oss-20b">openai/gpt-oss-20b</option>
                    <option value="openai/gpt-oss-120b">openai/gpt-oss-120b</option>
                    <option value="qwen/qwen3.8-27b">qwen/qwen3.8-27b</option>
                  </select>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={tryPrompt}
                    onChange={(e) => setTryPrompt(e.target.value)}
                    className="flex-1 rounded-md border px-3 py-2 text-[13px]"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    disabled={tryRunning}
                    onClick={handleRunTryIt}
                    className="btn-red-glow inline-flex items-center justify-center gap-1.5 rounded-md px-4 py-2 text-[12px] font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-primary)' }}
                  >
                    {tryRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" style={{ color: 'var(--accent-red)' }} />}
                    <span>Run Request</span>
                  </button>
                </div>
                {tryResult && (
                  <div>
                    <div className="text-[11px] mb-1" style={{ color: 'var(--chart-green)' }}>
                      Completed in {tryResult.latencyMs} ms
                    </div>
                    <pre
                      className="rounded-lg border p-3 text-[11.5px] font-mono overflow-auto max-h-60"
                      style={{ backgroundColor: 'var(--bg-code)', borderColor: 'var(--border-subtle)' }}
                    >
                      {JSON.stringify(tryResult.response, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </section>
          ) : (
            <>
              {/* 1. Welcome two-column card */}
              <section
                aria-label="Welcome"
                className="rounded-xl border p-6 sm:p-8"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                  <div className="lg:col-span-4 lg:pt-8">
                    <h1 className="text-[22px] font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                      Welcome
                    </h1>
                    <p className="mt-2.5 text-[13px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Fast LLM inference, OpenAI-compatible. Simple to integrate, easy to scale. Start
                      building in minutes.
                    </p>
                  </div>
                  <div className="lg:col-span-8">
                    <CodeBlock
                      code={DOCS_CODE_SAMPLES[codeLanguage].code}
                      language={codeLanguage}
                      languages={Object.keys(DOCS_CODE_SAMPLES)}
                      onLanguageChange={setCodeLanguage}
                      showLineNumbers
                      fadeBottom
                      maxHeightClass="max-h-[242px] overflow-hidden"
                    />
                  </div>
                </div>
              </section>

              {/* 2. Full-width announcement banner */}
              <AnnouncementBanner onLearnMore={() => setActiveItem('integrations-catalog')} />

              {/* 3. 3x2 grid of feature cards */}
              <section aria-label="Documentation quick links">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {FEATURE_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setActiveItem(card.id)}
                        className="docs-feature-card rounded-xl p-5 text-left cursor-pointer flex flex-col justify-between min-h-[144px]"
                      >
                        <div>
                          <Icon className="h-5 w-5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                        </div>
                        <div className="mt-8">
                          <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {card.title}
                          </h2>
                          <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            {card.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Prompt Analysis & Shot Techniques */}
              <PromptAnalysisSection />

              {/* 5. External API Compatibility */}
              <section
                aria-label="External API Compatibility"
                className="pt-3 pb-4 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  External API Compatibility
                </h2>
                <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                      OpenAI base URL:
                    </span>
                    <code className="font-mono" style={{ color: 'var(--text-primary)' }}>
                      {BASE_URL}
                    </code>
                    <button
                      type="button"
                      aria-label="Copy OpenAI base URL"
                      onClick={handleCopyBaseUrl}
                      className="inline-flex items-center justify-center rounded p-1 cursor-pointer hover:bg-white/5"
                      style={{ color: copiedUrl ? 'var(--chart-green)' : 'var(--text-muted)' }}
                    >
                      {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveItem('openai-compatibility')}
                    className="inline-flex items-center gap-1 text-[12px] cursor-pointer hover:underline self-start sm:self-auto"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>
                      <span className="underline" style={{ color: 'var(--text-primary)' }}>
                        Learn about
                      </span>{' '}
                      OpenAI compatibility
                    </span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>
            </>
          )}

          {/* 5. Footer helpful row */}
          <footer className="flex flex-wrap items-center gap-3 pt-1 pb-4 text-[12px]">
            <span style={{ color: 'var(--text-muted)' }}>Was this page helpful?</span>
            <button
              type="button"
              onClick={() => handleFeedback('yes')}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 cursor-pointer transition-colors hover:bg-white/5"
              style={{ color: helpfulVote === 'yes' ? 'var(--accent-red)' : 'var(--text-primary)' }}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
              <span>Yes</span>
            </button>
            <button
              type="button"
              onClick={() => handleFeedback('no')}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 cursor-pointer transition-colors hover:bg-white/5"
              style={{ color: helpfulVote === 'no' ? 'var(--accent-red)' : 'var(--text-primary)' }}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
              <span>No</span>
            </button>
            <button
              type="button"
              onClick={() => setFeedbackNotice('Use the GitHub/Docs editor to submit PRs (demo)')}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 cursor-pointer transition-colors hover:bg-white/5 ml-1"
              style={{ color: 'var(--text-primary)' }}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Suggest Edits</span>
            </button>
            {feedbackNotice && (
              <span className="text-[12px] ml-2" style={{ color: 'var(--chart-green)' }}>
                {feedbackNotice}
              </span>
            )}
          </footer>
        </div>
      </main>
    </div>
  );
};
