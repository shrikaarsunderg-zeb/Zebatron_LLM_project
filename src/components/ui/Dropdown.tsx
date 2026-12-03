import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronsUpDown } from 'lucide-react';

interface DropdownOption {
  value: string;
  label: string;
}

interface DropdownProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  variant?: 'breadcrumb' | 'control';
  iconMode?: 'chevron' | 'chevrons';
  className?: string;
}

export const Dropdown: React.FC<DropdownProps> = ({
  value,
  options,
  onChange,
  ariaLabel,
  variant = 'control',
  iconMode = 'chevron',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const selected = options.find((o) => o.value === value) ?? options[0];

  const isBreadcrumb = variant === 'breadcrumb';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2 text-[13px] cursor-pointer transition-colors ${
          isBreadcrumb
            ? 'rounded-md px-2 py-1 hover:bg-white/5'
            : 'rounded-md px-3 py-1.5 border hover:border-[var(--border-strong)] w-full'
        }`}
        style={
          isBreadcrumb
            ? { color: 'var(--text-muted)' }
            : {
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }
        }
      >
        <span className="truncate">{selected?.label ?? value}</span>
        {iconMode === 'chevrons' ? (
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
        )}
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 z-50 mt-1.5 min-w-[180px] rounded-lg border py-1 shadow-xl"
          style={{
            backgroundColor: 'var(--bg-raised)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[13px] cursor-pointer transition-colors hover:bg-white/5"
                  style={{
                    color: active ? 'var(--accent-red)' : 'var(--text-primary)',
                  }}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && (
                    <span
                      className="h-1.5 w-1.5 rounded-full ml-2 shrink-0"
                      style={{ backgroundColor: 'var(--accent-red)' }}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
