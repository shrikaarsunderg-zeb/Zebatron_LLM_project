import React, { useCallback, useEffect, useState } from 'react';
import { Download, HelpCircle, Menu, Play, RefreshCw, Upload, X } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MetricPoint } from '../../data/mockData';
import { apiFetch, BatchRecord, RequestLogRecord } from '../../lib/api';
import { Dropdown } from '../ui/Dropdown';
import { Toggle } from '../ui/Toggle';

type DashboardSection = 'Metrics' | 'Usage' | 'Logs' | 'Batch';
const SUB_NAV: DashboardSection[] = ['Metrics', 'Usage', 'Logs', 'Batch'];

const TIME_RANGE_OPTIONS = [
  { value: 'Last 30 minutes', label: 'Last 30 minutes' },
  { value: 'Last 1 hour', label: 'Last 1 hour' },
  { value: 'Last 24 hours', label: 'Last 24 hours' },
];

const MODEL_FILTER_OPTIONS = [
  { value: 'all', label: 'Show all Models' },
  { value: 'openai/gpt-oss-120b', label: 'openai/gpt-oss-120b' },
  { value: 'openai/gpt-oss-20b', label: 'openai/gpt-oss-20b' },
  { value: 'qwen/qwen3.8-27b', label: 'qwen/qwen3.8-27b' },
];

const KEY_FILTER_OPTIONS = [
  { value: 'all', label: 'Show all API Keys' },
  { value: 'playground', label: 'playground' },
  { value: 'default-dev-key', label: 'default-dev-key' },
  { value: 'playground-staging', label: 'playground-staging' },
  { value: 'docs-explorer', label: 'docs-explorer' },
];

const SAMPLE_BATCH_JSONL = `{"custom_id":"job-1","body":{"model":"openai/gpt-oss-20b","messages":[{"role":"user","content":"Summarize LPU advantages in 1 sentence."}]}}
{"custom_id":"job-2","body":{"model":"openai/gpt-oss-20b","messages":[{"role":"user","content":"List 3 use cases for real-time voice AI."}]}}`;

export const DashboardPage: React.FC = () => {
  const [activeSection, setActiveSection] = useState<DashboardSection>('Metrics');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showLimits, setShowLimits] = useState(true);
  const [timeRange, setTimeRange] = useState('Last 30 minutes');
  const [modelFilter, setModelFilter] = useState('all');
  const [keyFilter, setKeyFilter] = useState('all');

  const [chartData, setChartData] = useState<MetricPoint[]>([]);
  const [limits, setLimits] = useState({ rpm: 30, tpm: 8000 });
  const [usageData, setUsageData] = useState<{
    byModel: Array<{
      model: string;
      requests: number;
      input_tokens: number;
      output_tokens: number;
      total_tokens: number;
    }>;
    totals: {
      requests: number;
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
      estimatedCost: string;
    };
  } | null>(null);
  const [logs, setLogs] = useState<RequestLogRecord[]>([]);
  const [selectedLog, setSelectedLog] = useState<RequestLogRecord | null>(null);
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [jsonlInput, setJsonlInput] = useState(SAMPLE_BATCH_JSONL);
  const [batchFilename, setBatchFilename] = useState('sample_batch.jsonl');
  const [batchError, setBatchError] = useState<string | null>(null);
  const [selectedBatchResults, setSelectedBatchResults] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        range: timeRange,
        model: modelFilter,
        apiKey: keyFilter,
      });

      if (activeSection === 'Metrics') {
        const res = await apiFetch<{ series: MetricPoint[]; limits: { rpm: number; tpm: number } }>(
          `/api/dashboard/metrics?${params.toString()}`
        );
        setChartData(res.series);
        setLimits(res.limits);
      } else if (activeSection === 'Usage') {
        const res = await apiFetch<typeof usageData>('/api/dashboard/usage');
        setUsageData(res);
      } else if (activeSection === 'Logs') {
        const res = await apiFetch<{ logs: RequestLogRecord[] }>(
          `/api/dashboard/logs?model=${encodeURIComponent(modelFilter)}&apiKey=${encodeURIComponent(keyFilter)}`
        );
        setLogs(res.logs);
      } else if (activeSection === 'Batch') {
        const res = await apiFetch<{ batches: BatchRecord[] }>('/api/dashboard/batches');
        setBatches(res.batches);
      }
    } catch {
      // ignore
    }
  }, [activeSection, keyFilter, modelFilter, timeRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Poll batches while any job is in progress
  useEffect(() => {
    if (activeSection !== 'Batch') return;
    const hasRunning = batches.some((b) => b.status === 'in_progress');
    if (!hasRunning) return;
    const timer = setInterval(loadData, 1500);
    return () => clearInterval(timer);
  }, [activeSection, batches, loadData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setSelectedLog(null);
        setSelectedBatchResults(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSubmitBatch = async () => {
    setBatchError(null);
    try {
      await apiFetch('/api/dashboard/batches', {
        method: 'POST',
        body: JSON.stringify({ filename: batchFilename, jsonlContent: jsonlInput }),
      });
      loadData();
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUploadJsonl = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBatchFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setJsonlInput(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const activeModelTitle = modelFilter === 'all' ? 'openai/gpt-oss-120b' : modelFilter;

  const maxStatusCount = Math.max(
    2,
    ...chartData.map((d) => Math.max(d.code200, d.code413, d.code429))
  );
  const maxTokenVal = Math.max(
    12400,
    ...chartData.map((d) => d.totalTokens)
  );

  const formatTokenTick = (v: number) => {
    if (v === 0) return '0';
    if (v >= 1000) return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}K`;
    return String(v);
  };

  const navList = (
    <nav aria-label="Dashboard sections" className="px-4 py-5 space-y-3">
      {SUB_NAV.map((item) => {
        const active = activeSection === item;
        return (
          <button
            key={item}
            type="button"
            onClick={() => {
              setActiveSection(item);
              setDrawerOpen(false);
            }}
            className="block w-full text-left text-[13px] transition-colors cursor-pointer hover:text-[var(--text-primary)]"
            style={{
              color: active ? 'var(--accent-red)' : 'var(--text-muted)',
              fontWeight: active ? 500 : 400,
            }}
          >
            {item}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="flex flex-1 min-h-0">
      <aside className="hidden lg:block w-[190px] shrink-0" style={{ backgroundColor: 'var(--bg-page)' }}>
        <div className="sticky top-14">{navList}</div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
          <aside
            className="relative z-10 w-[220px] h-full border-r shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between px-4 pt-4">
              <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Dashboard
              </span>
              <button
                type="button"
                aria-label="Close dashboard navigation"
                onClick={() => setDrawerOpen(false)}
                className="rounded p-1 cursor-pointer hover:bg-white/5"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {navList}
          </aside>
        </div>
      )}

      <main
        className="flex-1 min-w-0 m-2 sm:m-3 lg:ml-0 rounded-xl border p-5 sm:p-7 overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open dashboard menu"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-md border cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-[20px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              {activeSection}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <label htmlFor="show-limits-toggle" className="text-[13px]" style={{ color: 'var(--text-primary)' }}>
                Show Limits
              </label>
              <Toggle
                id="show-limits-toggle"
                label="Show rate limit lines"
                checked={showLimits}
                onChange={setShowLimits}
              />
            </div>

            <div className="hidden sm:block h-5 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px] font-medium cursor-pointer hover:bg-white/5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>

            <Dropdown
              ariaLabel="Time range"
              value={timeRange}
              options={TIME_RANGE_OPTIONS}
              onChange={setTimeRange}
              className="w-[156px]"
            />

            <Dropdown
              ariaLabel="Filter by model"
              value={modelFilter}
              options={MODEL_FILTER_OPTIONS}
              onChange={setModelFilter}
              iconMode="chevrons"
              className="w-[168px]"
            />

            <Dropdown
              ariaLabel="Filter by API key"
              value={keyFilter}
              options={KEY_FILTER_OPTIONS}
              onChange={setKeyFilter}
              iconMode="chevrons"
              className="w-[168px]"
            />
          </div>
        </div>

        {activeSection === 'Metrics' && (
          <div className="space-y-5">
            <section
              aria-label="HTTP Status Codes"
              className="rounded-xl border p-5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  HTTP Status Codes
                </h2>
                <HelpCircle
                  className="h-3.5 w-3.5"
                  style={{ color: 'var(--text-dim)' }}
                  aria-label="Distribution of HTTP response status codes over time"
                />
              </div>

              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.03)" vertical={false} />
                    <XAxis
                      dataKey="time"
                      stroke="#6E6A6E"
                      tick={{ fill: '#9A9498', fontSize: 11 }}
                      tickLine={{ stroke: '#34343D' }}
                      axisLine={{ stroke: '#34343D' }}
                      interval="preserveStartEnd"
                      minTickGap={40}
                    />
                    <YAxis
                      domain={[0, maxStatusCount]}
                      stroke="#6E6A6E"
                      tick={{ fill: '#9A9498', fontSize: 11 }}
                      tickLine={{ stroke: '#34343D' }}
                      axisLine={{ stroke: '#34343D' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-raised)',
                        borderColor: 'var(--border-strong)',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <Line type="linear" dataKey="code200" name="200" stroke="var(--chart-teal)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                    <Line type="linear" dataKey="code413" name="413" stroke="var(--chart-amber)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                    <Line type="linear" dataKey="code429" name="429" stroke="var(--chart-purple)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 flex items-center justify-center gap-5 text-[12px] font-medium">
                <span style={{ color: 'var(--chart-teal)' }}>200</span>
                <span style={{ color: 'var(--chart-amber)' }}>413</span>
                <span style={{ color: 'var(--chart-purple)' }}>429</span>
              </div>
            </section>

            <section
              aria-label={`Metrics for ${activeModelTitle}`}
              className="rounded-xl border p-5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 mb-5">
                <h2 className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {activeModelTitle}
                </h2>
                <HelpCircle
                  className="h-3.5 w-3.5"
                  style={{ color: 'var(--text-dim)' }}
                  aria-label="Requests and token throughput against configured rate limits"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <div className="text-center text-[13px] font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
                    Requests
                  </div>
                  <div className="h-[225px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                        <CartesianGrid stroke="rgba(255,255,255,0.03)" vertical={false} />
                        <XAxis
                          dataKey="time"
                          stroke="#6E6A6E"
                          tick={{ fill: '#9A9498', fontSize: 11 }}
                          tickLine={{ stroke: '#34343D' }}
                          axisLine={{ stroke: '#34343D' }}
                          minTickGap={45}
                        />
                        <YAxis
                          domain={[0, Math.max(100, limits.rpm + 20)]}
                          stroke="#6E6A6E"
                          tick={{ fill: '#9A9498', fontSize: 11 }}
                          tickLine={{ stroke: '#34343D' }}
                          axisLine={{ stroke: '#34343D' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--bg-raised)',
                            borderColor: 'var(--border-strong)',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: 'var(--text-primary)',
                          }}
                        />
                        {showLimits && (
                          <ReferenceLine
                            y={limits.rpm}
                            stroke="var(--accent-red)"
                            strokeDasharray="2 3"
                            label={{
                              value: 'Rate Limit',
                              position: 'insideBottomRight',
                              fill: '#D62828',
                              fontSize: 10,
                            }}
                          />
                        )}
                        <Line type="linear" dataKey="requests" name="Requests" stroke="var(--chart-green)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div>
                  <div className="text-center text-[13px] font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
                    Total Tokens
                  </div>
                  <div className="h-[225px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 10, right: 16, left: -8, bottom: 5 }}>
                        <CartesianGrid stroke="rgba(255,255,255,0.03)" vertical={false} />
                        <XAxis
                          dataKey="time"
                          stroke="#6E6A6E"
                          tick={{ fill: '#9A9498', fontSize: 11 }}
                          tickLine={{ stroke: '#34343D' }}
                          axisLine={{ stroke: '#34343D' }}
                          minTickGap={45}
                        />
                        <YAxis
                          domain={[0, maxTokenVal]}
                          tickFormatter={formatTokenTick}
                          stroke="#6E6A6E"
                          tick={{ fill: '#9A9498', fontSize: 11 }}
                          tickLine={{ stroke: '#34343D' }}
                          axisLine={{ stroke: '#34343D' }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--bg-raised)',
                            borderColor: 'var(--border-strong)',
                            borderRadius: '8px',
                            fontSize: '12px',
                            color: 'var(--text-primary)',
                          }}
                        />
                        {showLimits && (
                          <ReferenceLine
                            y={limits.tpm}
                            stroke="var(--accent-red)"
                            strokeDasharray="2 3"
                            label={{
                              value: 'Rate Limit',
                              position: 'insideBottomRight',
                              fill: '#D62828',
                              fontSize: 10,
                            }}
                          />
                        )}
                        <Line type="linear" dataKey="inputTokens" name="Input Tokens" stroke="var(--chart-green)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                        <Line type="linear" dataKey="outputTokens" name="Output Tokens" stroke="var(--chart-teal)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                        <Line type="linear" dataKey="totalTokens" name="Total Tokens" stroke="var(--chart-purple)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-5 text-[12px] font-medium">
                    <span style={{ color: 'var(--chart-green)' }}>Input Tokens</span>
                    <span style={{ color: 'var(--chart-teal)' }}>Output Tokens</span>
                    <span style={{ color: 'var(--chart-purple)' }}>Total Tokens</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeSection === 'Usage' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  label: 'Total Tokens (30d)',
                  value: (usageData?.totals.totalTokens ?? 0).toLocaleString(),
                  sub: `${(usageData?.totals.inputTokens ?? 0).toLocaleString()} in / ${(usageData?.totals.outputTokens ?? 0).toLocaleString()} out`,
                },
                {
                  label: 'Estimated Spend',
                  value: usageData?.totals.estimatedCost ?? '$0.0000',
                  sub: 'Pay-as-you-go blended estimate',
                },
                {
                  label: 'Total Requests',
                  value: (usageData?.totals.requests ?? 0).toLocaleString(),
                  sub: 'Across all models & keys',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border p-5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    {stat.label}
                  </div>
                  <div className="mt-2 text-[26px] font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {stat.value}
                  </div>
                  <div className="mt-1 text-[11px]" style={{ color: 'var(--text-dim)' }}>
                    {stat.sub}
                  </div>
                </div>
              ))}
            </div>

            <div
              className="rounded-xl border overflow-x-auto"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="px-4 py-3 font-medium">Model</th>
                    <th className="px-4 py-3 font-medium">Requests</th>
                    <th className="px-4 py-3 font-medium">Input Tokens</th>
                    <th className="px-4 py-3 font-medium">Output Tokens</th>
                    <th className="px-4 py-3 font-medium">Total Tokens</th>
                  </tr>
                </thead>
                <tbody>
                  {(usageData?.byModel || []).map((row) => (
                    <tr key={row.model} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="px-4 py-3 font-mono" style={{ color: 'var(--text-primary)' }}>{row.model}</td>
                      <td className="px-4 py-3 tabular-nums" style={{ color: 'var(--text-muted)' }}>{row.requests}</td>
                      <td className="px-4 py-3 tabular-nums" style={{ color: 'var(--text-muted)' }}>{row.input_tokens.toLocaleString()}</td>
                      <td className="px-4 py-3 tabular-nums" style={{ color: 'var(--text-muted)' }}>{row.output_tokens.toLocaleString()}</td>
                      <td className="px-4 py-3 tabular-nums font-medium" style={{ color: 'var(--text-primary)' }}>{row.total_tokens.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSection === 'Logs' && (
          <div
            className="rounded-xl border overflow-x-auto"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <table className="w-full text-left text-[12.5px]">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="px-4 py-3 font-medium">Request ID</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Source / Key</th>
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Latency</th>
                  <th className="px-4 py-3 font-medium">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="border-b last:border-b-0 cursor-pointer hover:bg-white/[0.03]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="px-4 py-3 font-mono" style={{ color: 'var(--text-primary)' }}>
                      {log.request_id}
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>
                      {new Date(log.created_at).toLocaleTimeString()}
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>
                      {log.api_key_name}
                    </td>
                    <td className="px-4 py-3 font-mono" style={{ color: 'var(--text-primary)' }}>
                      {log.model}
                    </td>
                    <td
                      className="px-4 py-3 font-mono font-medium"
                      style={{
                        color:
                          log.status_code < 300
                            ? 'var(--chart-teal)'
                            : log.status_code === 413
                              ? 'var(--chart-amber)'
                              : 'var(--chart-purple)',
                      }}
                    >
                      {log.status_code}
                    </td>
                    <td className="px-4 py-3 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {log.latency_ms.toLocaleString()} ms
                    </td>
                    <td className="px-4 py-3 tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {log.total_tokens.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeSection === 'Batch' && (
          <div className="space-y-5">
            <div
              className="rounded-xl border p-5 space-y-4"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Create Batch Job (JSONL)
                  </h2>
                  <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Upload or edit JSONL requests to execute asynchronously against Groq inference.
                  </p>
                </div>
                <label
                  className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px] cursor-pointer hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload .jsonl</span>
                  <input type="file" accept=".jsonl,.txt" className="hidden" onChange={handleUploadJsonl} />
                </label>
              </div>

              <textarea
                rows={4}
                value={jsonlInput}
                onChange={(e) => setJsonlInput(e.target.value)}
                aria-label="JSONL batch requests"
                className="w-full rounded-lg border p-3 text-[12px] font-mono focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />

              {batchError && (
                <div className="text-[12px]" style={{ color: 'var(--accent-red)' }}>
                  {batchError}
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  File: <code className="font-mono">{batchFilename}</code>
                </span>
                <button
                  type="button"
                  onClick={handleSubmitBatch}
                  className="btn-red-glow inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-[12px] font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-primary)' }}
                >
                  <Play className="h-3.5 w-3.5" style={{ color: 'var(--accent-red)' }} />
                  <span>Run Batch</span>
                </button>
              </div>
            </div>

            <div
              className="rounded-xl border overflow-x-auto"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="px-4 py-3 font-medium">Batch ID</th>
                    <th className="px-4 py-3 font-medium">File</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Progress</th>
                    <th className="px-4 py-3 font-medium text-right">Output</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="px-4 py-3 font-mono" style={{ color: 'var(--text-primary)' }}>{b.id}</td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>{b.input_filename}</td>
                      <td className="px-4 py-3">
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px]"
                          style={{
                            backgroundColor: b.status === 'completed' ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)',
                            color: b.status === 'completed' ? 'var(--chart-green)' : 'var(--chart-amber)',
                          }}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {b.completed_requests + b.failed_requests} / {b.total_requests}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedBatchResults(b.results_json)}
                          className="inline-flex items-center gap-1 text-[12px] cursor-pointer hover:underline"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Inspect JSON</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {batches.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                        No batch jobs yet. Run the sample JSONL batch above!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div
            className="w-full max-w-xl rounded-xl border p-5 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold font-mono" style={{ color: 'var(--text-primary)' }}>
                {selectedLog.request_id}
              </h2>
              <button
                type="button"
                aria-label="Close log details"
                onClick={() => setSelectedLog(null)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Status</div>
                <div className="font-mono font-semibold">{selectedLog.status_code}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Latency</div>
                <div className="tabular-nums">{selectedLog.latency_ms} ms</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Tokens</div>
                <div className="tabular-nums">{selectedLog.total_tokens}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Prompt / Comp</div>
                <div className="tabular-nums">
                  {selectedLog.prompt_time.toFixed(2)}s / {selectedLog.completion_time.toFixed(2)}s
                </div>
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                Prompt Preview
              </div>
              <pre
                className="rounded-md border p-2.5 text-[12px] font-mono whitespace-pre-wrap"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
              >
                {selectedLog.prompt_preview || '—'}
              </pre>
            </div>
            <div>
              <div className="text-[11px] uppercase mb-1" style={{ color: 'var(--text-muted)' }}>
                Response Preview
              </div>
              <pre
                className="rounded-md border p-2.5 text-[12px] font-mono whitespace-pre-wrap max-h-48 overflow-y-auto"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
              >
                {selectedLog.response_preview || '—'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Batch Output Modal */}
      {selectedBatchResults && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div
            className="w-full max-w-2xl rounded-xl border p-5 space-y-3 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Batch Results
              </h2>
              <button
                type="button"
                aria-label="Close batch results"
                onClick={() => setSelectedBatchResults(null)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre
              className="rounded-lg border p-3 text-[12px] font-mono overflow-auto max-h-[60vh]"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            >
              {JSON.stringify(JSON.parse(selectedBatchResults), null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
