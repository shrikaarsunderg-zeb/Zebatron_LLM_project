import React, { useState } from 'react';
import { ChevronDown, ChevronRight, PanelRightClose, Plus, X } from 'lucide-react';
import { CustomFunctionTool } from '../../lib/api';
import { Dropdown } from '../ui/Dropdown';
import { Toggle } from '../ui/Toggle';

export interface PlaygroundParams {
  temperature: number;
  maxTokens: number;
  reasoning: 'low' | 'medium' | 'high';
  stream: boolean;
  jsonMode: boolean;
  browserSearch: boolean;
  codeInterpreter: boolean;
  moderationSafeguard: boolean;
  topP: number;
  seed: string;
  stopSequence: string;
  template: boolean;
  customFunctions: CustomFunctionTool[];
  mcpServers: string[];
}

interface ParametersPanelProps {
  params: PlaygroundParams;
  onChange: (next: PlaygroundParams) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

export const ParametersPanel: React.FC<ParametersPanelProps> = ({
  params,
  onChange,
  collapsed,
  onToggleCollapse,
  drawerOpen,
  onCloseDrawer,
}) => {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [fnModalOpen, setFnModalOpen] = useState(false);
  const [fnName, setFnName] = useState('get_weather');
  const [fnDesc, setFnDesc] = useState('Get current weather for a city');
  const [fnSchema, setFnSchema] = useState(
    '{\n  "type": "object",\n  "properties": {\n    "city": { "type": "string" }\n  },\n  "required": ["city"]\n}'
  );
  const [mcpModalOpen, setMcpModalOpen] = useState(false);
  const [mcpInput, setMcpInput] = useState('google-workspace-mcp');

  const update = <K extends keyof PlaygroundParams>(key: K, value: PlaygroundParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const saveFunction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fnName.trim()) return;
    let parsedSchema: Record<string, unknown> = { type: 'object', properties: {} };
    try {
      parsedSchema = JSON.parse(fnSchema);
    } catch {
      // keep fallback schema
    }
    update('customFunctions', [
      ...params.customFunctions,
      { name: fnName.trim(), description: fnDesc.trim(), parameters: parsedSchema },
    ]);
    setFnModalOpen(false);
  };

  const saveMcpServer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcpInput.trim()) return;
    update('mcpServers', [...params.mcpServers, mcpInput.trim()]);
    setMcpModalOpen(false);
  };

  const panelBody = (
    <div className="flex h-full flex-col">
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <span
          className="text-[11px] font-semibold tracking-wider uppercase"
          style={{ color: 'var(--text-muted)' }}
        >
          PARAMETERS
        </span>
        <button
          type="button"
          onClick={() => {
            if (drawerOpen) onCloseDrawer();
            else onToggleCollapse();
          }}
          aria-label="Collapse parameters panel"
          className="rounded p-1 cursor-pointer hover:bg-white/5"
          style={{ color: 'var(--text-muted)' }}
        >
          {drawerOpen ? <X className="h-4 w-4" /> : <PanelRightClose className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 text-[13px]">
        {/* Temperature */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="param-temp" style={{ color: 'var(--text-primary)' }}>
              Temperature
            </label>
            <input
              id="param-temp"
              type="number"
              min={0}
              max={2}
              step={0.1}
              value={params.temperature}
              onChange={(e) => {
                const v = Math.min(2, Math.max(0, Number(e.target.value) || 0));
                update('temperature', v);
              }}
              className="w-[62px] rounded-md border px-2 py-1 text-right text-[12px] tabular-nums"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <input
            type="range"
            aria-label="Temperature slider"
            min={0}
            max={2}
            step={0.1}
            value={params.temperature}
            onChange={(e) => update('temperature', Number(e.target.value))}
            className="zebatron-slider"
          />
        </div>

        {/* Max Completion Tokens */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="param-max-tokens" style={{ color: 'var(--text-primary)' }}>
              Max Completion Tokens
            </label>
            <input
              id="param-max-tokens"
              type="number"
              min={1}
              max={65536}
              step={128}
              value={params.maxTokens}
              onChange={(e) => {
                const v = Math.min(65536, Math.max(1, Number(e.target.value) || 1));
                update('maxTokens', v);
              }}
              className="w-[68px] rounded-md border px-2 py-1 text-right text-[12px] tabular-nums"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <input
            type="range"
            aria-label="Max completion tokens slider"
            min={128}
            max={65536}
            step={128}
            value={params.maxTokens}
            onChange={(e) => update('maxTokens', Number(e.target.value))}
            className="zebatron-slider"
          />
        </div>

        {/* Reasoning */}
        <div className="flex items-center justify-between gap-3">
          <span style={{ color: 'var(--text-primary)' }}>Reasoning</span>
          <Dropdown
            ariaLabel="Reasoning effort"
            value={params.reasoning}
            onChange={(v) => update('reasoning', v as PlaygroundParams['reasoning'])}
            iconMode="chevrons"
            className="w-[120px]"
            options={[
              { value: 'low', label: 'low' },
              { value: 'medium', label: 'medium' },
              { value: 'high', label: 'high' },
            ]}
          />
        </div>

        {/* Stream */}
        <div className="flex items-center justify-between">
          <label htmlFor="toggle-stream" style={{ color: 'var(--text-primary)' }}>
            Stream
          </label>
          <Toggle
            id="toggle-stream"
            label="Stream responses"
            checked={params.stream}
            onChange={(v) => update('stream', v)}
          />
        </div>

        {/* JSON Mode */}
        <div className="flex items-center justify-between">
          <label htmlFor="toggle-json" style={{ color: 'var(--text-primary)' }}>
            JSON Mode
          </label>
          <Toggle
            id="toggle-json"
            label="JSON Mode"
            checked={params.jsonMode}
            onChange={(v) => update('jsonMode', v)}
          />
        </div>

        {/* Built-in tools */}
        <div className="space-y-3 pt-1">
          <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Built-in tools
          </div>
          <div className="flex items-center justify-between">
            <label htmlFor="toggle-browser-search" style={{ color: 'var(--text-primary)' }}>
              Browser Search
            </label>
            <Toggle
              id="toggle-browser-search"
              label="Browser Search"
              checked={params.browserSearch}
              onChange={(v) => update('browserSearch', v)}
            />
          </div>
          <div className="flex items-center justify-between">
            <label htmlFor="toggle-code-interpreter" style={{ color: 'var(--text-primary)' }}>
              Code Interpreter
            </label>
            <Toggle
              id="toggle-code-interpreter"
              label="Code Interpreter"
              checked={params.codeInterpreter}
              onChange={(v) => update('codeInterpreter', v)}
            />
          </div>
        </div>

        {/* Custom function tools */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Custom function tools
          </div>
          {params.customFunctions.map((fn, idx) => (
            <div
              key={`${fn.name}-${idx}`}
              className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-[12px] font-mono"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="truncate">{fn.name}()</span>
              <button
                type="button"
                aria-label={`Remove ${fn.name}`}
                onClick={() =>
                  update(
                    'customFunctions',
                    params.customFunctions.filter((_, i) => i !== idx)
                  )
                }
                className="cursor-pointer hover:text-[var(--accent-red)]"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setFnModalOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border py-2 text-[12px] font-medium cursor-pointer transition-colors hover:bg-white/5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Function</span>
          </button>
        </div>

        {/* MCP Servers */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            MCP Servers
          </div>
          {params.mcpServers.map((srv, idx) => (
            <div
              key={`${srv}-${idx}`}
              className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-[12px]"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="truncate">{srv}</span>
              <button
                type="button"
                aria-label={`Remove ${srv}`}
                onClick={() =>
                  update(
                    'mcpServers',
                    params.mcpServers.filter((_, i) => i !== idx)
                  )
                }
                className="cursor-pointer hover:text-[var(--accent-red)]"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setMcpModalOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border py-2 text-[12px] font-medium cursor-pointer transition-colors hover:bg-white/5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add MCP Server</span>
          </button>
        </div>

        {/* Advanced collapsible */}
        <div className="border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((prev) => !prev)}
            className="flex w-full items-center justify-between py-1 text-[13px] font-medium cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <span>Advanced</span>
            {advancedOpen ? (
              <ChevronDown className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
            ) : (
              <ChevronRight className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
            )}
          </button>

          {advancedOpen && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between">
                <label htmlFor="toggle-moderation" style={{ color: 'var(--text-primary)' }}>
                  Moderation: safeguard
                </label>
                <Toggle
                  id="toggle-moderation"
                  label="Moderation safeguard"
                  checked={params.moderationSafeguard}
                  onChange={(v) => update('moderationSafeguard', v)}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="param-top-p" style={{ color: 'var(--text-primary)' }}>
                    Top P
                  </label>
                  <input
                    id="param-top-p"
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={params.topP}
                    onChange={(e) => {
                      const v = Math.min(1, Math.max(0, Number(e.target.value) || 0));
                      update('topP', v);
                    }}
                    className="w-[62px] rounded-md border px-2 py-1 text-right text-[12px] tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Top P slider"
                  min={0}
                  max={1}
                  step={0.05}
                  value={params.topP}
                  onChange={(e) => update('topP', Number(e.target.value))}
                  className="zebatron-slider"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <label htmlFor="param-seed" style={{ color: 'var(--text-primary)' }}>
                  Seed
                </label>
                <input
                  id="param-seed"
                  type="text"
                  inputMode="numeric"
                  value={params.seed}
                  onChange={(e) => update('seed', e.target.value)}
                  className="w-[68px] rounded-md border px-2 py-1 text-right text-[12px]"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label htmlFor="param-stop" className="block mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Stop Sequence
                </label>
                <input
                  id="param-stop"
                  type="text"
                  value={params.stopSequence}
                  onChange={(e) => update('stopSequence', e.target.value)}
                  className="w-full rounded-md border px-2.5 py-1.5 text-[12px]"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="flex items-center justify-between">
                <label htmlFor="toggle-template" style={{ color: 'var(--text-primary)' }}>
                  Template
                </label>
                <Toggle
                  id="toggle-template"
                  label="Template mode"
                  checked={params.template}
                  onChange={(v) => update('template', v)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Function Modal */}
      {fnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <form
            onSubmit={saveFunction}
            className="w-full max-w-md rounded-xl border p-5 space-y-3 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Add Custom Function Tool
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setFnModalOpen(false)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={fnName}
              onChange={(e) => setFnName(e.target.value)}
              placeholder="Function name"
              className="w-full rounded-md border px-3 py-2 text-[12.5px] font-mono"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <input
              type="text"
              value={fnDesc}
              onChange={(e) => setFnDesc(e.target.value)}
              placeholder="Description"
              className="w-full rounded-md border px-3 py-2 text-[12.5px]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <textarea
              rows={5}
              value={fnSchema}
              onChange={(e) => setFnSchema(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-[12px] font-mono"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFnModalOpen(false)}
                className="rounded-md border px-3 py-1.5 text-[12px] cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md px-3.5 py-1.5 text-[12px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent-red)', color: 'var(--text-primary)' }}
              >
                Add Function
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add MCP Server Modal */}
      {mcpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <form
            onSubmit={saveMcpServer}
            className="w-full max-w-sm rounded-xl border p-5 space-y-3 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Connect MCP Server
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setMcpModalOpen(false)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={mcpInput}
              onChange={(e) => setMcpInput(e.target.value)}
              placeholder="Server label or https://... endpoint"
              className="w-full rounded-md border px-3 py-2 text-[12.5px]"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMcpModalOpen(false)}
                className="rounded-md border px-3 py-1.5 text-[12px] cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md px-3.5 py-1.5 text-[12px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent-red)', color: 'var(--text-primary)' }}
              >
                Connect
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );

  return (
    <>
      {!collapsed && (
        <aside
          className="hidden lg:block w-[300px] shrink-0 border-l"
          style={{
            backgroundColor: 'var(--bg-page)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {panelBody}
        </aside>
      )}

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div className="fixed inset-0 bg-black/60" aria-hidden="true" onClick={onCloseDrawer} />
          <aside
            className="relative z-10 w-[300px] max-w-[85vw] h-full border-l shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {panelBody}
          </aside>
        </div>
      )}
    </>
  );
};
