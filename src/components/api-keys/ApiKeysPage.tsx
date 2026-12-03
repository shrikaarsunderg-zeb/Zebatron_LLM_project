import React, { useEffect, useState } from 'react';
import { Ban, Check, Copy, KeyRound, Plus, Trash2, X } from 'lucide-react';
import { apiFetch, ApiKeyRecord } from '../../lib/api';

export const ApiKeysPage: React.FC = () => {
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadKeys = async () => {
    try {
      const res = await apiFetch<{ keys: ApiKeyRecord[] }>('/api/keys');
      setKeys(res.keys);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadKeys();
  }, []);

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // ignore
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKeyName.trim();
    if (!trimmed) return;
    try {
      const res = await apiFetch<{ key: ApiKeyRecord; fullSecret: string }>('/api/keys', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });
      setKeys((prev) => [res.key, ...prev]);
      setCreatedSecret(res.fullSecret);
      setNewKeyName('');
      setCreating(false);
    } catch {
      // ignore
    }
  };

  const handleRevoke = async (id: string) => {
    const res = await apiFetch<{ key: ApiKeyRecord }>(`/api/keys/${id}/revoke`, {
      method: 'PATCH',
    });
    setKeys((prev) => prev.map((k) => (k.id === id ? res.key : k)));
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/keys/${id}`, { method: 'DELETE' });
    setKeys((prev) => prev.filter((k) => k.id !== id));
  };

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const formatLastUsed = (ts: number | null) => {
    if (!ts) return 'Never';
    const diffMin = Math.floor((Date.now() - ts) / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
  };

  return (
    <main className="flex-1 overflow-y-auto p-3 sm:p-5">
      <div
        className="mx-auto max-w-[1040px] rounded-xl border p-6 space-y-6"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              API Keys
            </h1>
            <p className="mt-1 text-[13px]" style={{ color: 'var(--text-muted)' }}>
              Create and revoke Zebatron secret keys for{' '}
              <code className="font-mono">/openai/v1</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating((c) => !c)}
            className="btn-red-glow inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-[12.5px] font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
            }}
          >
            <Plus className="h-4 w-4" style={{ color: 'var(--accent-red)' }} />
            <span>Create API Key</span>
          </button>
        </div>

        {creating && (
          <form
            onSubmit={handleCreate}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-lg border p-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Key name (e.g. prod-agent-service)"
              aria-label="New API key name"
              className="flex-1 rounded-md border px-3 py-2 text-[13px] focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded-md px-4 py-2 text-[12.5px] font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-red)',
                  color: 'var(--text-primary)',
                }}
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-md border px-3 py-2 text-[12.5px] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div
          className="rounded-xl border overflow-x-auto"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr
                className="border-b text-[12px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Secret Key</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium">Last Used</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((item) => (
                <tr
                  key={item.id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <td className="px-4 py-3.5 font-medium" style={{ color: 'var(--text-primary)' }}>
                    {item.name}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    {item.secret_preview}
                  </td>
                  <td className="px-4 py-3.5" style={{ color: 'var(--text-muted)' }}>
                    {formatDate(item.created_at)}
                  </td>
                  <td className="px-4 py-3.5" style={{ color: 'var(--text-muted)' }}>
                    {formatLastUsed(item.last_used_at)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor:
                          item.status === 'Active' ? 'rgba(34, 197, 94, 0.14)' : 'rgba(214, 40, 40, 0.16)',
                        color: item.status === 'Active' ? 'var(--chart-green)' : 'var(--accent-red)',
                      }}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Copy ${item.name} preview`}
                        onClick={() => handleCopy(item.id, item.secret_preview)}
                        className="rounded p-1.5 cursor-pointer hover:bg-white/5"
                        style={{ color: copiedId === item.id ? 'var(--chart-green)' : 'var(--text-muted)' }}
                      >
                        {copiedId === item.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Revoke ${item.name}`}
                        title="Revoke key"
                        disabled={item.status === 'Revoked'}
                        onClick={() => handleRevoke(item.id)}
                        className="rounded p-1.5 cursor-pointer hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.name}`}
                        title="Delete key"
                        onClick={() => handleDelete(item.id)}
                        className="rounded p-1.5 cursor-pointer hover:bg-white/5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* One-time secret reveal modal */}
      {createdSecret && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            className="w-full max-w-lg rounded-xl border p-5 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4" style={{ color: 'var(--accent-red)' }} />
                <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Save your secret key
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close secret modal"
                onClick={() => setCreatedSecret(null)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
              Please copy this key now — for security reasons, it will not be shown in full again.
            </p>
            <div
              className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 font-mono text-[12px]"
              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="truncate">{createdSecret}</span>
              <button
                type="button"
                onClick={() => handleCopy('modal-secret', createdSecret)}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] cursor-pointer hover:bg-white/5"
                style={{ color: copiedId === 'modal-secret' ? 'var(--chart-green)' : 'var(--text-primary)' }}
              >
                {copiedId === 'modal-secret' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'modal-secret' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div>
              <div className="text-[11px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Test this key directly against your Node.js OpenAI-compatible gateway:
              </div>
              <pre
                className="rounded-lg border p-3 text-[11px] font-mono overflow-x-auto"
                style={{ backgroundColor: 'var(--bg-code)', borderColor: 'var(--border-subtle)' }}
              >{`curl http://localhost:3001/openai/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${createdSecret}" \\
  -d '{"model":"openai/gpt-oss-20b","messages":[{"role":"user","content":"Hi"}]}'`}</pre>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
