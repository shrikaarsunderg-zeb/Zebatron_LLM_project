import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, CheckCircle2, ChevronRight, FlaskConical, Trash2, UserPlus, Users, X, Zap } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer } from 'recharts';
import { HOME_MODEL_CATEGORIES, HOME_SPARKLINE_DATA } from '../../data/mockData';
import { apiFetch, TeamMemberRecord, WorkspaceRecord } from '../../lib/api';
import { AnnouncementBanner } from '../ui/AnnouncementBanner';
import { PromptAnalysisSection } from '../ui/PromptAnalysisSection';

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const MODEL_ID_MAP: Record<string, string> = {
  'GPT OSS 120B': 'openai/gpt-oss-120b',
  'GPT OSS 20B': 'openai/gpt-oss-20b',
  'Qwen 3.8 27B': 'qwen/qwen3.8-27b',
  'Llama 3.3 70B': 'openai/gpt-oss-120b',
  'Whisper Large v3': 'whisper-large-v3',
  'Whisper Large v3 Turbo': 'whisper-large-v3-turbo',
  'Llama Guard 4 12B': 'openai/gpt-oss-safeguard-20b',
};

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [totalTokens, setTotalTokens] = useState(36100);
  const [sparkline, setSparkline] = useState(HOME_SPARKLINE_DATA);
  const [workspace, setWorkspace] = useState<WorkspaceRecord | null>(null);

  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [members, setMembers] = useState<TeamMemberRecord[]>([]);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Developer');

  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  const loadSummary = async () => {
    try {
      const res = await apiFetch<{
        workspace: WorkspaceRecord;
        totalTokens30d: number;
        sparkline: Array<{ date: string; tokens: number }>;
      }>('/api/home/summary');
      setWorkspace(res.workspace);
      if (typeof res.totalTokens30d === 'number') setTotalTokens(res.totalTokens30d);
      if (res.sparkline?.length) setSparkline(res.sparkline);
    } catch {
      // keep initial mock fallback
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const openTeamModal = async () => {
    setTeamModalOpen(true);
    try {
      const res = await apiFetch<{ members: TeamMemberRecord[] }>('/api/team');
      setMembers(res.members);
    } catch {
      // ignore
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    const res = await apiFetch<{ member: TeamMemberRecord }>('/api/team', {
      method: 'POST',
      body: JSON.stringify({ name: inviteName.trim(), email: inviteEmail.trim(), role: inviteRole }),
    });
    setMembers((prev) => [...prev, res.member]);
    setInviteName('');
    setInviteEmail('');
  };

  const handleRemoveMember = async (id: string) => {
    await apiFetch(`/api/team/${id}`, { method: 'DELETE' });
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleUpgrade = async () => {
    setUpgrading(true);
    try {
      const res = await apiFetch<{ workspace: WorkspaceRecord }>('/api/workspaces/ws-default/upgrade', {
        method: 'POST',
      });
      setWorkspace(res.workspace);
    } finally {
      setUpgrading(false);
    }
  };

  const col1 = HOME_MODEL_CATEGORIES.filter((c) => c.column === 1);
  const col2 = HOME_MODEL_CATEGORIES.filter((c) => c.column === 2);
  const col3 = HOME_MODEL_CATEGORIES.filter((c) => c.column === 3);

  const firstDate = sparkline[0]?.date ?? 'Nov 4';
  const lastDate = sparkline[sparkline.length - 1]?.date ?? 'Dec 3';

  return (
    <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
      <div className="mx-auto max-w-[960px] space-y-4">
        {/* Card 1: Hero + Token Usage */}
        <section
          aria-label="Overview and token usage"
          className="rounded-xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="flex flex-col sm:flex-row sm:items-center gap-4 px-6 py-6 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3.5 shrink-0">
              <Zap className="h-7 w-7 fill-current shrink-0" style={{ color: 'var(--accent-red)' }} aria-hidden="true" />
              <h1 className="text-[19px] font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Build Fast on Zebatron
              </h1>
            </div>
            <div className="sm:ml-6 text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              <p>Fast LLM inference, OpenAI-compatible.</p>
              <p>Simple to integrate, easy to scale. Start building in minutes.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 px-6 py-5">
            <div className="md:col-span-3">
              <div className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Token Usage
              </div>
              <div className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Last 30 days
              </div>
            </div>

            <div className="md:col-span-3">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 text-[24px] font-semibold tracking-tight hover:opacity-90"
                style={{ color: 'var(--text-primary)' }}
              >
                <span>{formatCompact(totalTokens)}</span>
                <ChevronRight className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              </Link>
              <div className="mt-1 h-[32px] w-[140px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sparkline} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
                    <Line type="linear" dataKey="tokens" stroke="var(--text-muted)" strokeWidth={1.25} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-between w-[140px] text-[10px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
                <span>{firstDate}</span>
                <span>{lastDate}</span>
              </div>
            </div>

            <div className="md:col-span-3">
              <div className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                {workspace?.plan === 'Dev' ? 'Dev Plan Active' : 'Unlock higher limits'}
              </div>
              <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                {workspace?.plan === 'Dev'
                  ? `Active limits: ${workspace.rpm_limit} RPM / ${(workspace.tpm_limit / 1000).toFixed(0)}K TPM.`
                  : 'Upgrade to Dev plan for higher limits, added support and more.'}
              </p>
            </div>

            <div className="md:col-span-3 flex flex-col items-start md:items-center">
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(true)}
                className="btn-red-glow inline-flex items-center gap-2 rounded-md px-4 py-2 text-[12px] font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-primary)',
                }}
              >
                <Zap className="h-3.5 w-3.5" style={{ color: 'var(--accent-red)' }} />
                <span>{workspace?.plan === 'Dev' ? 'Manage Dev Plan' : 'Upgrade to Dev Plan'}</span>
              </button>
              <div className="mt-1.5 text-[10px] text-left md:text-center leading-tight" style={{ color: 'var(--text-dim)' }}>
                <div>No charge today.</div>
                <div>Pay-as-you-go pricing.</div>
              </div>
            </div>
          </div>
        </section>

        {/* Card 2: Three action cards */}
        <section
          aria-label="Quick actions"
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => navigate('/playground')}
              className="group flex flex-col justify-between rounded-lg border p-4 text-left min-h-[124px] cursor-pointer transition-colors hover:bg-white/[0.02]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--card-playground-border)' }}
            >
              <FlaskConical className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              <div className="mt-6 flex items-end justify-between gap-2">
                <div>
                  <div className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Playground
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Chat &amp; play around with models
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-muted)' }} />
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('/docs')}
              className="group flex flex-col justify-between rounded-lg border p-4 text-left min-h-[124px] cursor-pointer transition-colors hover:bg-white/[0.02]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--card-docs-border)' }}
            >
              <BookOpen className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              <div className="mt-6 flex items-end justify-between gap-2">
                <div>
                  <div className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Docs
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Guides &amp; how-to&apos;s
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-muted)' }} />
              </div>
            </button>

            <button
              type="button"
              onClick={openTeamModal}
              className="group flex flex-col justify-between rounded-lg border p-4 text-left min-h-[124px] cursor-pointer transition-colors hover:bg-white/[0.02]"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--card-team-border)' }}
            >
              <Users className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
              <div className="mt-6 flex items-end justify-between gap-2">
                <div>
                  <div className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Manage Team
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Add users, manage permissions
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-muted)' }} />
              </div>
            </button>
          </div>
        </section>

        {/* Card 3: The Models */}
        <section
          aria-label="The Models"
          className="rounded-xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => navigate('/docs')}
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold cursor-pointer hover:opacity-90"
            style={{ color: 'var(--text-primary)' }}
          >
            <span>The Models</span>
            <ChevronRight className="h-4 w-4" style={{ color: 'var(--text-muted)' }} />
          </button>

          <AnnouncementBanner onLearnMore={() => navigate('/docs')} />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start pt-1">
            {[col1, col2, col3].map((column, colIdx) => (
              <div key={colIdx} className="space-y-4">
                {column.map((category) => (
                  <div
                    key={category.title}
                    className="rounded-lg border p-4"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <h3 className="text-[10px] font-semibold tracking-wider uppercase mb-3" style={{ color: 'var(--text-muted)' }}>
                      {category.title}
                    </h3>
                    <ul className="space-y-2.5">
                      {category.models.map((model) => {
                        const targetModel = MODEL_ID_MAP[model.name] || 'openai/gpt-oss-120b';
                        return (
                          <li key={model.name}>
                            <button
                              type="button"
                              onClick={() => navigate(`/playground?model=${encodeURIComponent(targetModel)}`)}
                              className="flex items-center gap-2.5 text-[12.5px] font-medium cursor-pointer hover:underline"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              <span
                                aria-hidden="true"
                                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold"
                                style={{
                                  backgroundColor: model.badgeColor,
                                  color: '#0E0E10',
                                }}
                              >
                                {model.letter}
                              </span>
                              <span>{model.name}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* Card 4: Prompt Analysis & Shot Techniques */}
        <PromptAnalysisSection />
      </div>

      {/* Team Management Modal */}
      {teamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            className="w-full max-w-lg rounded-xl border p-5 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Manage Team
              </h2>
              <button
                type="button"
                aria-label="Close team modal"
                onClick={() => setTeamModalOpen(false)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                placeholder="Name"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="sm:col-span-4 rounded-md border px-2.5 py-1.5 text-[12px]"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <input
                type="email"
                placeholder="Email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="sm:col-span-4 rounded-md border px-2.5 py-1.5 text-[12px]"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="sm:col-span-2 rounded-md border px-2 py-1.5 text-[12px]"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="Developer">Dev</option>
                <option value="Reader">Reader</option>
                <option value="Owner">Owner</option>
              </select>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-[12px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent-red)', color: 'var(--text-primary)' }}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Invite</span>
              </button>
            </form>

            <div className="divide-y rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between px-3.5 py-2.5 text-[12.5px]">
                  <div>
                    <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{m.name}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{m.email}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded px-2 py-0.5 text-[11px]" style={{ backgroundColor: 'var(--bg-raised)', color: 'var(--text-muted)' }}>
                      {m.role}
                    </span>
                    {m.role !== 'Owner' && (
                      <button
                        type="button"
                        aria-label={`Remove ${m.name}`}
                        onClick={() => handleRemoveMember(m.id)}
                        className="rounded p-1 hover:bg-white/5 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Plan Modal */}
      {upgradeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            className="w-full max-w-md rounded-xl border p-5 space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4" style={{ color: 'var(--accent-red)' }} />
                <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Zebatron Dev Plan
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close plan modal"
                onClick={() => setUpgradeModalOpen(false)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="text-[12.5px] space-y-2" style={{ color: 'var(--text-muted)' }}>
              <p>Current plan: <strong style={{ color: 'var(--text-primary)' }}>{workspace?.plan || 'Free'}</strong></p>
              <p>Free tier: 30 RPM / 8K TPM. Dev Plan raises workspace limits to 300 RPM / 120K TPM with Batch priority.</p>
            </div>
            {workspace?.plan === 'Dev' ? (
              <div className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--chart-green)' }}>
                <CheckCircle2 className="h-4 w-4" />
                <span>Your workspace is upgraded to the Dev Plan.</span>
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUpgradeModalOpen(false)}
                  className="rounded-md border px-3 py-1.5 text-[12px] cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={upgrading}
                  onClick={handleUpgrade}
                  className="rounded-md px-4 py-1.5 text-[12px] font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-red)', color: 'var(--text-primary)' }}
                >
                  {upgrading ? 'Upgrading...' : 'Confirm Upgrade'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
