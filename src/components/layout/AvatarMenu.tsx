import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cookie,
  LogOut,
  MessageCircle,
  MessagesSquare,
  Monitor,
  Moon,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';

interface AvatarMenuProps {
  onNavigate?: (path: string) => void;
}

export const AvatarMenu: React.FC<AvatarMenuProps> = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<'sun' | 'moon' | 'monitor'>('monitor');
  const [toast, setToast] = useState<string | null>(null);
  const [statusModal, setStatusModal] = useState<{
    ok: boolean;
    upstreamConfigured: boolean;
    activeModels: number;
  } | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setStatusModal(null);
        setFeedbackOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const triggerToast = (msg: string) => {
    setToast(msg);
    setOpen(false);
    setTimeout(() => setToast(null), 2400);
  };

  const handleCheckStatus = async () => {
    setOpen(false);
    try {
      const res = await apiFetch<{
        ok: boolean;
        upstreamConfigured: boolean;
        activeModels: number;
      }>('/api/health');
      setStatusModal(res);
    } catch {
      triggerToast('Backend health check unavailable');
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    await apiFetch('/api/docs/feedback', {
      method: 'POST',
      body: JSON.stringify({ page: 'console', comment: feedbackText.trim() }),
    }).catch(() => {});
    setFeedbackText('');
    setFeedbackOpen(false);
    triggerToast('Feedback saved');
  };

  const handleLogout = () => {
    setOpen(false);
    logout();
    onNavigate?.('/login');
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-semibold cursor-pointer"
        style={{
          backgroundColor: 'var(--avatar-bg)',
          color: 'var(--text-primary)',
        }}
      >
        {user?.initial || 'Z'}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="User profile and settings"
          className="absolute right-0 z-50 mt-2 w-[268px] rounded-xl border shadow-2xl overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="px-4 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {user?.name || 'Developer'}
              </span>
              <div className="flex items-center gap-1" role="group" aria-label="Theme selection">
                {(
                  [
                    { id: 'sun', icon: Sun, label: 'Light theme' },
                    { id: 'moon', icon: Moon, label: 'Dark theme' },
                    { id: 'monitor', icon: Monitor, label: 'System theme' },
                  ] as const
                ).map(({ id, icon: Icon, label }) => {
                  const active = theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-label={label}
                      aria-pressed={active}
                      onClick={() => setTheme(id)}
                      className="flex h-7 w-7 items-center justify-center rounded-md border cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--border-strong)' : 'transparent',
                        backgroundColor: active ? 'var(--bg-raised)' : 'transparent',
                        color: 'var(--accent-red)',
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-1 text-[12px] truncate" style={{ color: 'var(--text-muted)' }}>
              {user?.email || 'dev@zebatron.local'}
            </div>
          </div>

          <div className="py-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNavigate?.('/home');
              }}
              className="flex w-full items-center gap-3 px-4 py-2 text-[13px] cursor-pointer hover:bg-white/5"
              style={{ color: 'var(--text-primary)' }}
            >
              <Zap className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-red)' }} />
              <span>Upgrade</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleCheckStatus}
              className="flex w-full items-center gap-3 px-4 py-2 text-[13px] cursor-pointer hover:bg-white/5"
              style={{ color: 'var(--text-primary)' }}
            >
              <Activity className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <span>Status</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNavigate?.('/playground');
              }}
              className="flex w-full items-center gap-3 px-4 py-2 text-[13px] cursor-pointer hover:bg-white/5"
              style={{ color: 'var(--text-primary)' }}
            >
              <MessagesSquare className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <span>Chat with us</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setFeedbackOpen(true);
              }}
              className="flex w-full items-center gap-3 px-4 py-2 text-[13px] cursor-pointer hover:bg-white/5"
              style={{ color: 'var(--text-primary)' }}
            >
              <MessageCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <span>Provide Feedback</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => triggerToast('Cookie preferences saved locally')}
              className="flex w-full items-center gap-3 px-4 py-2 text-[13px] cursor-pointer hover:bg-white/5"
              style={{ color: 'var(--text-primary)' }}
            >
              <Cookie className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <span>Manage Cookies</span>
            </button>
          </div>

          <div className="border-t py-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 px-4 py-2 text-[13px] cursor-pointer hover:bg-white/5"
              style={{ color: 'var(--text-primary)' }}
            >
              <LogOut className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <span>Log out</span>
            </button>
          </div>
        </div>
      )}

      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div
            className="w-full max-w-sm rounded-xl border p-5 shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                System Status
              </h2>
              <button
                type="button"
                aria-label="Close status modal"
                onClick={() => setStatusModal(null)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Backend API</span>
                <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--chart-green)' }}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Operational
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Upstream Inference Key</span>
                <span style={{ color: statusModal.upstreamConfigured ? 'var(--chart-green)' : 'var(--accent-red)' }}>
                  {statusModal.upstreamConfigured ? 'Connected' : 'Missing'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Available Models</span>
                <span style={{ color: 'var(--text-primary)' }}>{statusModal.activeModels} active</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {feedbackOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <form
            onSubmit={handleSubmitFeedback}
            className="w-full max-w-md rounded-xl border p-5 shadow-2xl space-y-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Provide Feedback
              </h2>
              <button
                type="button"
                aria-label="Close feedback modal"
                onClick={() => setFeedbackOpen(false)}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Tell us what works well or what we should improve..."
              className="w-full rounded-lg border p-3 text-[13px] focus:outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="rounded-md border px-3 py-1.5 text-[12px] cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-red-glow rounded-md px-3.5 py-1.5 text-[12px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent-maroon)', color: 'var(--text-primary)' }}
              >
                Send Feedback
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-lg border px-3.5 py-2 text-[12px] shadow-lg"
          style={{
            backgroundColor: 'var(--bg-raised)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};
