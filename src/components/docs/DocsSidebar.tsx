import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { API_REF_NAV_SECTIONS, DOCS_NAV_SECTIONS } from '../../data/mockData';

interface DocsSidebarProps {
  activeTab: 'docs' | 'api';
  onTabChange: (tab: 'docs' | 'api') => void;
  activeItem: string;
  onSelectItem: (id: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

export const DocsSidebar: React.FC<DocsSidebarProps> = ({
  activeTab,
  onTabChange,
  activeItem,
  onSelectItem,
  searchQuery,
  onSearchChange,
  drawerOpen,
  onCloseDrawer,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && drawerOpen) {
        onCloseDrawer();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, onCloseDrawer]);

  const sections = activeTab === 'docs' ? DOCS_NAV_SECTIONS : API_REF_NAV_SECTIONS;
  const query = searchQuery.trim().toLowerCase();

  const filteredSections = sections
    .map((sec) => ({
      ...sec,
      items: query
        ? sec.items.filter((item) => item.label.toLowerCase().includes(query))
        : sec.items,
    }))
    .filter((sec) => sec.items.length > 0);

  const sidebarContent = (
    <div className="flex h-full flex-col px-4 py-4">
      {/* Search box */}
      <div className="relative mb-4">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
          style={{ color: 'var(--text-muted)' }}
        />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search"
          aria-label="Search documentation"
          className="w-full rounded-full border py-1.5 pl-8 pr-12 text-[13px] transition-colors focus:outline-none"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
        <kbd
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium"
          style={{ color: 'var(--text-dim)' }}
        >
          ⌘ K
        </kbd>
      </div>

      {/* Tabs: Docs | API Reference */}
      <div
        className="flex items-center gap-5 border-b mb-5"
        style={{ borderColor: 'var(--border-subtle)' }}
        role="tablist"
        aria-label="Documentation sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'docs'}
          onClick={() => onTabChange('docs')}
          className="relative pb-2.5 text-[13px] font-medium cursor-pointer transition-colors"
          style={{
            color: activeTab === 'docs' ? 'var(--accent-red)' : 'var(--text-muted)',
          }}
        >
          Docs
          {activeTab === 'docs' && (
            <span
              className="absolute inset-x-0 bottom-0 h-[2px]"
              style={{ backgroundColor: 'var(--accent-red)' }}
            />
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'api'}
          onClick={() => onTabChange('api')}
          className="relative pb-2.5 text-[13px] font-medium cursor-pointer transition-colors"
          style={{
            color: activeTab === 'api' ? 'var(--accent-red)' : 'var(--text-muted)',
          }}
        >
          API Reference
          {activeTab === 'api' && (
            <span
              className="absolute inset-x-0 bottom-0 h-[2px]"
              style={{ backgroundColor: 'var(--accent-red)' }}
            />
          )}
        </button>
      </div>

      {/* Nav sections */}
      <nav aria-label="Documentation sidebar" className="flex-1 overflow-y-auto space-y-6 pr-1">
        {filteredSections.map((section) => (
          <div key={section.heading}>
            <div
              className="mb-2 text-[10px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--text-primary)' }}
            >
              {section.heading}
            </div>
            <ul className="space-y-1.5">
              {section.items.map((item) => {
                const active = activeItem === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectItem(item.id);
                        onCloseDrawer();
                      }}
                      className="w-full text-left text-[13px] py-0.5 transition-colors cursor-pointer hover:text-[var(--text-primary)]"
                      style={{
                        color: active ? 'var(--accent-red)' : 'var(--text-muted)',
                        fontWeight: active ? 500 : 400,
                      }}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {filteredSections.length === 0 && (
          <p className="text-[12px]" style={{ color: 'var(--text-dim)' }}>
            No matching docs pages.
          </p>
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className="hidden lg:block w-[260px] shrink-0"
        style={{ backgroundColor: 'var(--bg-page)' }}
      >
        <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{sidebarContent}</div>
      </aside>

      {/* Mobile/tablet drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={onCloseDrawer}
          />
          <aside
            className="relative z-10 w-[260px] max-w-[85vw] h-full border-r shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-page)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between px-4 pt-3">
              <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Documentation
              </span>
              <button
                type="button"
                aria-label="Close documentation menu"
                onClick={onCloseDrawer}
                className="rounded p-1 hover:bg-white/5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="h-[calc(100%-2.5rem)]">{sidebarContent}</div>
          </aside>
        </div>
      )}
    </>
  );
};
