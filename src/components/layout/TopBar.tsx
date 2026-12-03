import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Settings, X } from 'lucide-react';
import { apiFetch, WorkspaceRecord } from '../../lib/api';
import { Dropdown } from '../ui/Dropdown';
import { AvatarMenu } from './AvatarMenu';

const NAV_LINKS = [
  { to: '/playground', label: 'Playground' },
  { to: '/api-keys', label: 'API Keys' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/docs', label: 'Docs' },
];

export const TopBar: React.FC = () => {
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([
    { id: 'ws-default', org_name: 'Personal', project_name: 'Default Project', plan: 'Free', rpm_limit: 30, tpm_limit: 8000 },
    { id: 'ws-prod', org_name: 'Personal', project_name: 'Production Inference', plan: 'Dev', rpm_limit: 300, tpm_limit: 120000 },
    { id: 'ws-acme', org_name: 'Team Space', project_name: 'Staging Agents', plan: 'Free', rpm_limit: 30, tpm_limit: 8000 },
  ]);
  const [org, setOrg] = useState('Personal');
  const [project, setProject] = useState('Default Project');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch<{ workspaces: WorkspaceRecord[] }>('/api/workspaces')
      .then((res) => {
        if (res.workspaces?.length) setWorkspaces(res.workspaces);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const orgOptions = Array.from(new Set(workspaces.map((w) => w.org_name))).map((o) => ({
    value: o,
    label: o,
  }));

  const projectOptions = workspaces
    .filter((w) => w.org_name === org)
    .map((w) => ({ value: w.project_name, label: w.project_name }));

  const handleOrgChange = (nextOrg: string) => {
    setOrg(nextOrg);
    const firstProj = workspaces.find((w) => w.org_name === nextOrg);
    if (firstProj) setProject(firstProj.project_name);
  };

  return (
    <header
      className="sticky top-0 z-40 h-14 w-full border-b px-4 flex items-center justify-between"
      style={{
        backgroundColor: 'var(--bg-page)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Link
          to="/home"
          className="zebatron-btn rounded-md px-1.5 py-0.5 text-[18px] font-bold tracking-tight shrink-0"
          style={{ color: 'var(--text-primary)' }}
        >
          Zebatron
        </Link>

        <div className="hidden sm:flex items-center gap-1 min-w-0">
          <Dropdown
            ariaLabel="Organization selector"
            value={org}
            options={orgOptions}
            onChange={handleOrgChange}
            variant="breadcrumb"
            iconMode="chevrons"
          />
          <span className="text-[13px] select-none" style={{ color: 'var(--text-dim)' }}>
            /
          </span>
          <Dropdown
            ariaLabel="Project selector"
            value={project}
            options={projectOptions}
            onChange={setProject}
            variant="breadcrumb"
            iconMode="chevrons"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-2">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className="nav-link-pop text-[13px] font-medium"
              style={({ isActive }) => ({
                color: isActive ? 'var(--accent-red)' : 'var(--text-muted)',
                backgroundColor: isActive ? 'rgba(214, 40, 40, 0.1)' : 'transparent',
              })}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          aria-label="Settings"
          onClick={() => navigate('/home')}
          className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md cursor-pointer hover:bg-white/5"
          style={{ color: 'var(--text-muted)' }}
        >
          <Settings className="h-4 w-4" />
        </button>

        <AvatarMenu onNavigate={(path) => navigate(path)} />

        <button
          type="button"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-md cursor-pointer hover:bg-white/5"
          style={{ color: 'var(--text-muted)' }}
        >
          {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          className="absolute inset-x-0 top-14 z-40 border-b px-4 py-3 md:hidden shadow-xl"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-col gap-1">
            <Link
              to="/home"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-md px-3 py-2 text-[13px] font-medium hover:bg-white/5"
              style={{ color: 'var(--text-primary)' }}
            >
              Home
            </Link>
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 text-[13px] font-medium hover:bg-white/5"
                style={({ isActive }) => ({
                  color: isActive ? 'var(--accent-red)' : 'var(--text-muted)',
                })}
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
