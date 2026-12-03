import React from 'react';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}

export const Toggle: React.FC<ToggleProps> = ({ checked, onChange, label, id }) => {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2"
      style={{
        backgroundColor: checked ? 'var(--text-primary)' : 'var(--bg-raised)',
        borderColor: checked ? 'var(--text-primary)' : 'var(--border-strong)',
      }}
    >
      <span
        className="pointer-events-none inline-block h-[16px] w-[16px] rounded-full transition-transform"
        style={{
          backgroundColor: checked ? 'var(--bg-page)' : 'var(--text-dim)',
          transform: checked ? 'translateX(20px)' : 'translateX(2px)',
        }}
      />
    </button>
  );
};
