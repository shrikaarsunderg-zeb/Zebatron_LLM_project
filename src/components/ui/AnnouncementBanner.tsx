import React from 'react';
import { ChevronRight, Workflow } from 'lucide-react';

interface AnnouncementBannerProps {
  onLearnMore?: () => void;
}

export const AnnouncementBanner: React.FC<AnnouncementBannerProps> = ({ onLearnMore }) => {
  return (
    <div
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg px-4 py-3"
      style={{
        backgroundColor: 'var(--banner-bg)',
        border: '1px solid var(--banner-border)',
      }}
    >
      <div className="flex items-center gap-3.5">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
          style={{ backgroundColor: 'var(--text-primary)', color: 'var(--bg-page)' }}
          aria-hidden="true"
        >
          <Workflow className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
            Google Workspace Connectors are now available
          </div>
          <div className="text-[12px] leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Connect your AI agents to Gmail, Google Calendar, and Google Drive with ready-made connectors.
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onLearnMore}
        className="inline-flex items-center gap-1 text-[12px] font-medium shrink-0 self-end sm:self-center cursor-pointer hover:underline"
        style={{ color: 'var(--text-primary)' }}
      >
        <span>Learn More</span>
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
