import React from 'react';
import { Zap } from 'lucide-react';
import { SpeedInsightsData } from '../../data/mockData';

interface SpeedInsightsCardProps {
  data: SpeedInsightsData;
}

export const SpeedInsightsCard: React.FC<SpeedInsightsCardProps> = ({ data }) => {
  return (
    <section
      aria-label="Speed Insights"
      className="mx-auto w-full max-w-[390px] rounded-xl border p-5 shadow-lg"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-center gap-2 mb-4">
        <Zap className="h-4 w-4 fill-current" style={{ color: 'var(--accent-red)' }} />
        <h3 className="text-[14px] font-semibold" style={{ color: 'var(--accent-red)' }}>
          Speed Insights
        </h3>
      </div>

      <div className="space-y-4">
        {/* Tokens */}
        <div>
          <div className="text-[13px] font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
            Tokens
          </div>
          <div className="grid grid-cols-3 gap-2 text-center items-baseline">
            <div>
              <div className="text-[20px] font-normal tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.inputTokens.toLocaleString()}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Input tokens
              </div>
            </div>
            <div>
              <div className="text-[20px] font-normal tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.outputTokens.toLocaleString()}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Output tokens
              </div>
            </div>
            <div>
              <div className="text-[23px] font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.totalTokens.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                Tokens
              </div>
            </div>
          </div>
        </div>

        {/* Inference Time */}
        <div>
          <div className="text-[13px] font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
            Inference Time
          </div>
          <div className="grid grid-cols-3 gap-2 text-center items-baseline">
            <div>
              <div className="text-[20px] font-normal tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.inputSeconds.toFixed(2)}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Input seconds
              </div>
            </div>
            <div>
              <div className="text-[20px] font-normal tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.outputSeconds.toFixed(2)}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Output seconds
              </div>
            </div>
            <div>
              <div className="text-[23px] font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.totalSeconds.toFixed(2)}
              </div>
              <div className="text-[11px] font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                Seconds
              </div>
            </div>
          </div>
        </div>

        {/* Tokens / second */}
        <div>
          <div className="text-[13px] font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
            Tokens / second
          </div>
          <div className="grid grid-cols-3 gap-2 text-center items-baseline">
            <div>
              <div className="text-[20px] font-normal tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.inputTps.toLocaleString()}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Input
              </div>
            </div>
            <div>
              <div className="text-[20px] font-normal tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.outputTps.toLocaleString()}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Output
              </div>
            </div>
            <div>
              <div className="text-[23px] font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {data.totalTps.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                Total
              </div>
            </div>
          </div>
        </div>

        {/* Round trip & Model footer */}
        <div
          className="flex flex-wrap items-center justify-center gap-4 pt-3 border-t text-[12px]"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <span>Round trip: {data.roundTripSeconds.toFixed(2)} s</span>
          <span>Model: {data.model}</span>
        </div>
      </div>
    </section>
  );
};
