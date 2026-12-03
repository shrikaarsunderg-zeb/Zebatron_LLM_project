import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy, Loader2, Sparkles, Zap } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface PromptTechniqueRow {
  technique: 'Zero-Shot' | 'One-Shot' | 'Few-Shot';
  examplesGiven: string;
  bestUsedFor: string;
  examplePrompt: string;
}

const PROMPT_TECHNIQUES: PromptTechniqueRow[] = [
  {
    technique: 'Zero-Shot',
    examplesGiven: '0',
    bestUsedFor: 'Simple tasks, summaries, general questions',
    examplePrompt: 'Classify this review as positive or negative: "The battery dies too fast."',
  },
  {
    technique: 'One-Shot',
    examplesGiven: '1',
    bestUsedFor: 'Showing a specific format or tone',
    examplePrompt:
      'Translate to formal tone.\nInput: "Send the file now." -> Output: "Please send the document at your earliest convenience."\nInput: "Fix this bug." -> Output:',
  },
  {
    technique: 'Few-Shot',
    examplesGiven: '2–5+',
    bestUsedFor: 'Complex formatting, custom categories, tricky edge cases',
    examplePrompt:
      'Review: "Great sound!" -> Sentiment: Positive\nReview: "Broke in a day." -> Sentiment: Negative\nReview: "It\'s okay, nothing special." -> Sentiment:',
  },
];

interface PromptAnalysisResult {
  detectedTechnique: string;
  examplesDetected: number;
  bestUsedFor: string;
  clarityScore: number;
  strengths: string[];
  suggestions: string[];
  improvedPrompt: string;
  sampleOutput: string;
}

export const PromptAnalysisSection: React.FC = () => {
  const navigate = useNavigate();
  const [promptInput, setPromptInput] = useState(PROMPT_TECHNIQUES[1].examplePrompt);
  const [selectedModel, setSelectedModel] = useState('openai/gpt-oss-20b');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    latencyMs: number;
    model: string;
    analysis: PromptAnalysisResult;
  } | null>(null);
  const [copiedImproved, setCopiedImproved] = useState(false);

  const runAnalysis = async (promptToAnalyze = promptInput) => {
    const trimmed = promptToAnalyze.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        latencyMs: number;
        model: string;
        analysis: PromptAnalysisResult;
      }>('/api/prompt-analysis', {
        method: 'POST',
        body: JSON.stringify({ prompt: trimmed, model: selectedModel }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCopyImproved = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedImproved(true);
    setTimeout(() => setCopiedImproved(false), 1600);
  };

  return (
    <section
      aria-label="Prompt Analysis"
      className="rounded-xl border p-5 sm:p-6 space-y-5"
      style={{
        background: 'var(--analysis-bg)',
        borderColor: 'var(--analysis-border)',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: 'var(--analysis-pill-bg)',
              borderColor: 'var(--accent-red)',
              color: 'var(--text-primary)',
            }}
          >
            <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-red)' }} />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Prompt Analysis &amp; Shot Techniques
            </h2>
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              Compare prompting patterns and analyze any prompt live using the Zebatron backend AI.
            </p>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--analysis-pill-bg)',
            borderColor: 'var(--analysis-border)',
            color: 'var(--text-primary)',
          }}
        >
          <Zap className="h-3 w-3" style={{ color: 'var(--accent-red)' }} />
          <span>AI-Powered Analyzer</span>
        </span>
      </div>

      {/* Reference Table */}
      <div
        className="rounded-xl border overflow-x-auto"
        style={{
          backgroundColor: 'rgba(14, 14, 16, 0.72)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <table className="w-full text-left text-[12.5px] border-collapse">
          <thead>
            <tr
              className="border-b text-[11px] uppercase tracking-wider"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
            >
              <th className="px-4 py-3 font-semibold">Technique</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Examples Given</th>
              <th className="px-4 py-3 font-semibold">Best Used For</th>
              <th className="px-4 py-3 font-semibold">Example Prompt</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {PROMPT_TECHNIQUES.map((row) => (
              <tr
                key={row.technique}
                className="border-b last:border-b-0 align-top transition-colors hover:bg-white/[0.03]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <td className="px-4 py-3 font-semibold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                  <span
                    className="inline-block rounded-md px-2 py-0.5 text-[11.5px] border"
                    style={{
                      backgroundColor: 'var(--analysis-pill-bg)',
                      borderColor: 'var(--analysis-border)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {row.technique}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                  {row.examplesGiven}
                </td>
                <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>
                  {row.bestUsedFor}
                </td>
                <td className="px-4 py-3">
                  <pre
                    className="whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {row.examplePrompt}
                  </pre>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => {
                      setPromptInput(row.examplePrompt);
                      runAnalysis(row.examplePrompt);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11.5px] font-medium cursor-pointer hover:bg-white/5"
                    style={{
                      borderColor: 'var(--analysis-border)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span>Test</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Live AI Prompt Analyzer */}
      <div
        className="rounded-xl border p-4 space-y-3"
        style={{
          backgroundColor: 'rgba(14, 14, 16, 0.8)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="prompt-analyzer-input"
            className="text-[12px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--text-primary)' }}
          >
            Analyze Your Prompt
          </label>
          <select
            aria-label="Analyzer model"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="rounded-md border px-2.5 py-1 text-[12px]"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="openai/gpt-oss-20b">openai/gpt-oss-20b</option>
            <option value="openai/gpt-oss-120b">openai/gpt-oss-120b</option>
            <option value="qwen/qwen3.8-27b">qwen/qwen3.8-27b</option>
          </select>
        </div>

        <textarea
          id="prompt-analyzer-input"
          rows={3}
          value={promptInput}
          onChange={(e) => setPromptInput(e.target.value)}
          placeholder="Paste or write any Zero-Shot, One-Shot, or Few-Shot prompt to analyze..."
          className="w-full rounded-lg border p-3 text-[12.5px] font-mono focus:outline-none"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Backend AI classifies shot technique, scores clarity, suggests improvements, and previews output.
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => runAnalysis()}
            className="btn-red-glow inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-[12px] font-medium cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--analysis-pill-bg)',
              color: 'var(--text-primary)',
            }}
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Analyzing...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-red)' }} />
                <span>Analyze with AI</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="text-[12px]" style={{ color: 'var(--accent-red)' }}>
            {error}
          </div>
        )}

        {result && (
          <div
            className="mt-3 rounded-lg border p-4 space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--analysis-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className="rounded-md px-2.5 py-1 text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--accent-red)', color: 'var(--text-primary)' }}
                >
                  {result.analysis.detectedTechnique}
                </span>
                <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  Examples detected: <strong style={{ color: 'var(--text-primary)' }}>{result.analysis.examplesDetected}</strong>
                </span>
                <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  Clarity Score: <strong style={{ color: 'var(--chart-green)' }}>{result.analysis.clarityScore}/100</strong>
                </span>
              </div>
              <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                {result.latencyMs} ms · {result.model}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[12px]">
              <div>
                <div className="font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Strengths
                </div>
                <ul className="list-disc pl-4 space-y-1" style={{ color: 'var(--text-muted)' }}>
                  {(result.analysis.strengths || []).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Suggestions
                </div>
                <ul className="list-disc pl-4 space-y-1" style={{ color: 'var(--text-muted)' }}>
                  {(result.analysis.suggestions || []).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Improved Prompt
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyImproved(result.analysis.improvedPrompt)}
                    className="inline-flex items-center gap-1 text-[11px] cursor-pointer hover:underline"
                    style={{ color: copiedImproved ? 'var(--chart-green)' : 'var(--text-muted)' }}
                  >
                    {copiedImproved ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedImproved ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre
                  className="rounded-md border p-2.5 text-[11.5px] font-mono whitespace-pre-wrap"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  {result.analysis.improvedPrompt}
                </pre>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Predicted Model Output
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/playground?model=${encodeURIComponent(selectedModel)}`)}
                    className="text-[11px] cursor-pointer hover:underline"
                    style={{ color: 'var(--accent-red)' }}
                  >
                    Open Playground →
                  </button>
                </div>
                <pre
                  className="rounded-md border p-2.5 text-[11.5px] font-mono whitespace-pre-wrap"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  {result.analysis.sampleOutput}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
