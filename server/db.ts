import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export interface WorkspaceRow {
  id: string;
  org_name: string;
  project_name: string;
  plan: string;
  rpm_limit: number;
  tpm_limit: number;
  created_at: number;
}

export interface ApiKeyRow {
  id: string;
  name: string;
  key_hash: string;
  secret_preview: string;
  workspace_id: string;
  created_at: number;
  last_used_at: number | null;
  status: 'Active' | 'Revoked';
}

export interface RequestLogRow {
  id?: number;
  request_id: string;
  workspace_id: string;
  api_key_id: string | null;
  api_key_name: string;
  model: string;
  endpoint: string;
  status_code: number;
  latency_ms: number;
  queue_time: number;
  prompt_time: number;
  completion_time: number;
  total_time: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  prompt_preview: string;
  response_preview: string;
  created_at: number;
}

export interface BatchRow {
  id: string;
  status: string;
  endpoint: string;
  input_filename: string;
  total_requests: number;
  completed_requests: number;
  failed_requests: number;
  results_json: string;
  created_at: number;
  completed_at: number | null;
}

export interface TeamMemberRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  created_at: number;
}

export function hashKey(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

interface SqliteDbLike {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...args: unknown[]): unknown;
    get(...args: unknown[]): unknown;
    all(...args: unknown[]): unknown[];
  };
}

let sqliteDb: SqliteDbLike | null = null;

try {
  const mod = require('node:sqlite') as { DatabaseSync: new (path: string) => SqliteDbLike };
  const defaultPath = process.env.VERCEL ? '/tmp/zebatron.db' : './zebatron.db';
  const dbPath = process.env.DATABASE_PATH || defaultPath;
  sqliteDb = new mod.DatabaseSync(dbPath);
  sqliteDb.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      org_name TEXT NOT NULL,
      project_name TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'Free',
      rpm_limit INTEGER NOT NULL DEFAULT 30,
      tpm_limit INTEGER NOT NULL DEFAULT 8000,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      key_hash TEXT NOT NULL,
      secret_preview TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      last_used_at INTEGER,
      status TEXT NOT NULL DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS request_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL,
      workspace_id TEXT NOT NULL DEFAULT 'ws-default',
      api_key_id TEXT,
      api_key_name TEXT NOT NULL DEFAULT 'playground',
      model TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      latency_ms INTEGER NOT NULL,
      queue_time REAL NOT NULL DEFAULT 0,
      prompt_time REAL NOT NULL DEFAULT 0,
      completion_time REAL NOT NULL DEFAULT 0,
      total_time REAL NOT NULL DEFAULT 0,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      prompt_preview TEXT,
      response_preview TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS batches (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      input_filename TEXT NOT NULL,
      total_requests INTEGER NOT NULL,
      completed_requests INTEGER NOT NULL DEFAULT 0,
      failed_requests INTEGER NOT NULL DEFAULT 0,
      results_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      completed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Developer',
      status TEXT NOT NULL DEFAULT 'Active',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page TEXT NOT NULL,
      vote TEXT,
      comment TEXT,
      created_at INTEGER NOT NULL
    );
  `);
} catch {
  sqliteDb = null;
}

function buildSeedData() {
  const now = Date.now();
  const min = 60000;

  const workspaces: WorkspaceRow[] = [
    { id: 'ws-default', org_name: 'Personal', project_name: 'Default Project', plan: 'Free', rpm_limit: 30, tpm_limit: 8000, created_at: now - 86400000 * 30 },
    { id: 'ws-prod', org_name: 'Personal', project_name: 'Production Inference', plan: 'Dev', rpm_limit: 300, tpm_limit: 120000, created_at: now - 86400000 * 14 },
    { id: 'ws-team', org_name: 'Team Space', project_name: 'Staging Agents', plan: 'Free', rpm_limit: 30, tpm_limit: 8000, created_at: now - 86400000 * 7 },
  ];

  const apiKeys: ApiKeyRow[] = [
    { id: 'key-1', name: 'default-dev-key', key_hash: hashKey('zb_live_9f8a_seed_key_4e21'), secret_preview: 'zb_live_9f8a...4e21', workspace_id: 'ws-default', created_at: now - 86400000 * 29, last_used_at: now - 180000, status: 'Active' },
    { id: 'key-2', name: 'playground-staging', key_hash: hashKey('zb_live_3c12_seed_key_8b04'), secret_preview: 'zb_live_3c12...8b04', workspace_id: 'ws-default', created_at: now - 86400000 * 14, last_used_at: now - 7200000, status: 'Active' },
    { id: 'key-3', name: 'ci-eval-runner', key_hash: hashKey('zb_live_7d50_seed_key_1a99'), secret_preview: 'zb_live_7d50...1a99', workspace_id: 'ws-default', created_at: now - 86400000 * 35, last_used_at: now - 86400000 * 5, status: 'Active' },
  ];

  const teamMembers: TeamMemberRow[] = [
    { id: 'tm-1', name: 'Workspace Owner', email: 'owner@zebatron.dev', role: 'Owner', status: 'Active', created_at: now - 86400000 * 30 },
  ];

  const requestLogs: RequestLogRow[] = [
    { id: 1, request_id: 'req_01JEA01', workspace_id: 'ws-default', api_key_id: 'key-1', api_key_name: 'default-dev-key', model: 'openai/gpt-oss-20b', endpoint: '/openai/v1/chat/completions', status_code: 200, latency_ms: 720, queue_time: 0.01, prompt_time: 0.04, completion_time: 0.67, total_time: 0.71, input_tokens: 1400, output_tokens: 1000, total_tokens: 2400, prompt_preview: 'Summarize quarterly latency benchmarks', response_preview: 'Latency improved across...', created_at: now - 86400000 * 2 },
    { id: 2, request_id: 'req_01JEA02', workspace_id: 'ws-default', api_key_id: 'key-1', api_key_name: 'default-dev-key', model: 'openai/gpt-oss-120b', endpoint: '/openai/v1/chat/completions', status_code: 200, latency_ms: 3910, queue_time: 0.02, prompt_time: 0.14, completion_time: 3.75, total_time: 3.89, input_tokens: 5200, output_tokens: 4500, total_tokens: 9700, prompt_preview: 'Generate TypeScript SSE parser', response_preview: 'Here is a zero-dependency SSE...', created_at: now - 86400000 },
    { id: 3, request_id: 'req_01JEB7W', workspace_id: 'ws-default', api_key_id: 'key-2', api_key_name: 'playground-staging', model: 'openai/gpt-oss-20b', endpoint: '/openai/v1/chat/completions', status_code: 200, latency_ms: 842, queue_time: 0.01, prompt_time: 0.06, completion_time: 0.77, total_time: 0.83, input_tokens: 1950, output_tokens: 210, total_tokens: 2160, prompt_preview: 'Explain fast language models', response_preview: 'Fast language models enable...', created_at: now - 8 * min },
    { id: 4, request_id: 'req_01JEB7X', workspace_id: 'ws-default', api_key_id: 'key-1', api_key_name: 'default-dev-key', model: 'openai/gpt-oss-120b', endpoint: '/openai/v1/chat/completions', status_code: 200, latency_ms: 3410, queue_time: 0.02, prompt_time: 0.11, completion_time: 3.28, total_time: 3.39, input_tokens: 2100, output_tokens: 1850, total_tokens: 3950, prompt_preview: 'Write rate limiter tests', response_preview: 'import { describe, it }...', created_at: now - 6 * min },
    { id: 5, request_id: 'req_01JEB7Y', workspace_id: 'ws-default', api_key_id: 'key-1', api_key_name: 'default-dev-key', model: 'openai/gpt-oss-120b', endpoint: '/openai/v1/chat/completions', status_code: 413, latency_ms: 28, queue_time: 0, prompt_time: 0, completion_time: 0, total_time: 0, input_tokens: 0, output_tokens: 0, total_tokens: 0, prompt_preview: 'Large payload exceeding threshold', response_preview: 'Payload Too Large (413)', created_at: now - 4 * min },
    { id: 6, request_id: 'req_01JEB7Z1', workspace_id: 'ws-default', api_key_id: 'key-1', api_key_name: 'default-dev-key', model: 'openai/gpt-oss-120b', endpoint: '/openai/v1/chat/completions', status_code: 429, latency_ms: 14, queue_time: 0, prompt_time: 0, completion_time: 0, total_time: 0, input_tokens: 0, output_tokens: 0, total_tokens: 0, prompt_preview: 'Burst request exceeding TPM', response_preview: 'Rate limit reached (429)', created_at: now - 4 * min + 5000 },
    { id: 7, request_id: 'req_01JEB7Z2', workspace_id: 'ws-default', api_key_id: 'key-1', api_key_name: 'default-dev-key', model: 'openai/gpt-oss-120b', endpoint: '/openai/v1/chat/completions', status_code: 429, latency_ms: 16, queue_time: 0, prompt_time: 0, completion_time: 0, total_time: 0, input_tokens: 0, output_tokens: 0, total_tokens: 0, prompt_preview: 'Burst request exceeding TPM', response_preview: 'Rate limit reached (429)', created_at: now - 4 * min + 10000 },
    { id: 8, request_id: 'req_01JEB7Z3', workspace_id: 'ws-default', api_key_id: 'key-1', api_key_name: 'default-dev-key', model: 'openai/gpt-oss-120b', endpoint: '/openai/v1/chat/completions', status_code: 200, latency_ms: 4120, queue_time: 0.04, prompt_time: 0.18, completion_time: 3.9, total_time: 4.08, input_tokens: 3400, output_tokens: 2378, total_tokens: 5778, prompt_preview: 'Compare SQLite WAL vs Postgres', response_preview: 'SQLite in WAL mode...', created_at: now - 4 * min + 15000 },
    { id: 9, request_id: 'req_01JEB8A', workspace_id: 'ws-default', api_key_id: 'key-2', api_key_name: 'playground-staging', model: 'openai/gpt-oss-120b', endpoint: '/openai/v1/chat/completions', status_code: 200, latency_ms: 11308, queue_time: 0.03, prompt_time: 0.32, completion_time: 10.99, total_time: 11.31, input_tokens: 6825, output_tokens: 5287, total_tokens: 12112, prompt_preview: 'Build interactive quiz snippet', response_preview: 'Here is a self-contained HTML...', created_at: now - 2 * min },
  ];

  return { workspaces, apiKeys, teamMembers, requestLogs };
}

const memStore = (() => {
  const seed = buildSeedData();
  return {
    workspaces: seed.workspaces,
    apiKeys: seed.apiKeys,
    teamMembers: seed.teamMembers,
    requestLogs: seed.requestLogs,
    batches: [] as BatchRow[],
    feedback: [] as Array<{ id: number; page: string; vote: string | null; comment: string; created_at: number }>,
    nextLogId: seed.requestLogs.length + 1,
  };
})();

if (sqliteDb) {
  const wsCount = (sqliteDb.prepare('SELECT COUNT(*) as c FROM workspaces').get() as { c: number }).c;
  if (wsCount === 0) {
    const insertWs = sqliteDb.prepare(
      'INSERT INTO workspaces (id, org_name, project_name, plan, rpm_limit, tpm_limit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const w of memStore.workspaces) {
      insertWs.run(w.id, w.org_name, w.project_name, w.plan, w.rpm_limit, w.tpm_limit, w.created_at);
    }
  }

  const keyCount = (sqliteDb.prepare('SELECT COUNT(*) as c FROM api_keys').get() as { c: number }).c;
  if (keyCount === 0) {
    const insertKey = sqliteDb.prepare(
      'INSERT INTO api_keys (id, name, key_hash, secret_preview, workspace_id, created_at, last_used_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const k of memStore.apiKeys) {
      insertKey.run(k.id, k.name, k.key_hash, k.secret_preview, k.workspace_id, k.created_at, k.last_used_at, k.status);
    }
  }

  const teamCount = (sqliteDb.prepare('SELECT COUNT(*) as c FROM team_members').get() as { c: number }).c;
  if (teamCount === 0) {
    const insertTm = sqliteDb.prepare(
      'INSERT INTO team_members (id, name, email, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const m of memStore.teamMembers) {
      insertTm.run(m.id, m.name, m.email, m.role, m.status, m.created_at);
    }
  }

  const logCount = (sqliteDb.prepare('SELECT COUNT(*) as c FROM request_logs').get() as { c: number }).c;
  if (logCount === 0) {
    const insertLog = sqliteDb.prepare(`
      INSERT INTO request_logs (
        request_id, workspace_id, api_key_id, api_key_name, model, endpoint,
        status_code, latency_ms, queue_time, prompt_time, completion_time, total_time,
        input_tokens, output_tokens, total_tokens, prompt_preview, response_preview, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const l of memStore.requestLogs) {
      insertLog.run(
        l.request_id, l.workspace_id, l.api_key_id, l.api_key_name, l.model, l.endpoint,
        l.status_code, l.latency_ms, l.queue_time, l.prompt_time, l.completion_time, l.total_time,
        l.input_tokens, l.output_tokens, l.total_tokens, l.prompt_preview, l.response_preview, l.created_at
      );
    }
  }
}

export const store = {
  getWorkspaces(): WorkspaceRow[] {
    if (sqliteDb) {
      return sqliteDb.prepare('SELECT * FROM workspaces ORDER BY created_at ASC').all() as WorkspaceRow[];
    }
    return memStore.workspaces;
  },
  getWorkspace(id: string): WorkspaceRow | undefined {
    if (sqliteDb) {
      return sqliteDb.prepare('SELECT * FROM workspaces WHERE id = ?').get(id) as WorkspaceRow | undefined;
    }
    return memStore.workspaces.find((w) => w.id === id);
  },
  upgradeWorkspace(id: string): WorkspaceRow | undefined {
    if (sqliteDb) {
      sqliteDb.prepare("UPDATE workspaces SET plan = 'Dev', rpm_limit = 300, tpm_limit = 120000 WHERE id = ?").run(id);
      return this.getWorkspace(id);
    }
    const ws = memStore.workspaces.find((w) => w.id === id);
    if (ws) {
      ws.plan = 'Dev';
      ws.rpm_limit = 300;
      ws.tpm_limit = 120000;
    }
    return ws;
  },
  findActiveApiKeyByHash(keyHash: string): { id: string; name: string; workspace_id: string } | undefined {
    if (sqliteDb) {
      return sqliteDb
        .prepare("SELECT id, name, workspace_id FROM api_keys WHERE key_hash = ? AND status = 'Active'")
        .get(keyHash) as { id: string; name: string; workspace_id: string } | undefined;
    }
    const k = memStore.apiKeys.find((item) => item.key_hash === keyHash && item.status === 'Active');
    return k ? { id: k.id, name: k.name, workspace_id: k.workspace_id } : undefined;
  },
  touchApiKey(id: string) {
    const now = Date.now();
    if (sqliteDb) {
      sqliteDb.prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?').run(now, id);
    } else {
      const k = memStore.apiKeys.find((item) => item.id === id);
      if (k) k.last_used_at = now;
    }
  },
  listApiKeys(): Array<Omit<ApiKeyRow, 'key_hash'>> {
    if (sqliteDb) {
      return sqliteDb
        .prepare('SELECT id, name, secret_preview, workspace_id, created_at, last_used_at, status FROM api_keys ORDER BY created_at DESC')
        .all() as Array<Omit<ApiKeyRow, 'key_hash'>>;
    }
    return [...memStore.apiKeys]
      .sort((a, b) => b.created_at - a.created_at)
      .map(({ key_hash: _h, ...rest }) => rest);
  },
  createApiKey(row: ApiKeyRow): Omit<ApiKeyRow, 'key_hash'> {
    if (sqliteDb) {
      sqliteDb
        .prepare('INSERT INTO api_keys (id, name, key_hash, secret_preview, workspace_id, created_at, last_used_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(row.id, row.name, row.key_hash, row.secret_preview, row.workspace_id, row.created_at, row.last_used_at, row.status);
    } else {
      memStore.apiKeys.unshift(row);
    }
    const { key_hash: _h, ...rest } = row;
    return rest;
  },
  revokeApiKey(id: string): Omit<ApiKeyRow, 'key_hash'> | undefined {
    if (sqliteDb) {
      sqliteDb.prepare("UPDATE api_keys SET status = 'Revoked' WHERE id = ?").run(id);
      return sqliteDb
        .prepare('SELECT id, name, secret_preview, workspace_id, created_at, last_used_at, status FROM api_keys WHERE id = ?')
        .get(id) as Omit<ApiKeyRow, 'key_hash'> | undefined;
    }
    const found = memStore.apiKeys.find((k) => k.id === id);
    if (!found) return undefined;
    found.status = 'Revoked';
    const { key_hash: _h, ...rest } = found;
    return rest;
  },
  deleteApiKey(id: string) {
    if (sqliteDb) {
      sqliteDb.prepare('DELETE FROM api_keys WHERE id = ?').run(id);
    } else {
      memStore.apiKeys = memStore.apiKeys.filter((k) => k.id !== id);
    }
  },
  queryLogs(filters: { since?: number; model?: string; apiKey?: string; limit?: number }): RequestLogRow[] {
    if (sqliteDb) {
      let sql = 'SELECT * FROM request_logs WHERE 1=1';
      const params: (string | number)[] = [];
      if (filters.since !== undefined) {
        sql += ' AND created_at >= ?';
        params.push(filters.since);
      }
      if (filters.model && filters.model !== 'all') {
        sql += ' AND model = ?';
        params.push(filters.model);
      }
      if (filters.apiKey && filters.apiKey !== 'all') {
        sql += ' AND api_key_name = ?';
        params.push(filters.apiKey);
      }
      sql += ' ORDER BY created_at DESC';
      if (filters.limit) {
        sql += ' LIMIT ?';
        params.push(filters.limit);
      }
      return sqliteDb.prepare(sql).all(...params) as RequestLogRow[];
    }

    let list = [...memStore.requestLogs];
    if (filters.since !== undefined) list = list.filter((l) => l.created_at >= filters.since!);
    if (filters.model && filters.model !== 'all') list = list.filter((l) => l.model === filters.model);
    if (filters.apiKey && filters.apiKey !== 'all') list = list.filter((l) => l.api_key_name === filters.apiKey);
    list.sort((a, b) => b.created_at - a.created_at);
    return filters.limit ? list.slice(0, filters.limit) : list;
  },
  listBatches(): BatchRow[] {
    if (sqliteDb) {
      return sqliteDb.prepare('SELECT * FROM batches ORDER BY created_at DESC').all() as BatchRow[];
    }
    return [...memStore.batches].sort((a, b) => b.created_at - a.created_at);
  },
  insertBatch(row: BatchRow) {
    if (sqliteDb) {
      sqliteDb
        .prepare(
          'INSERT INTO batches (id, status, endpoint, input_filename, total_requests, completed_requests, failed_requests, results_json, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          row.id,
          row.status,
          row.endpoint,
          row.input_filename,
          row.total_requests,
          row.completed_requests,
          row.failed_requests,
          row.results_json,
          row.created_at,
          row.completed_at
        );
    } else {
      memStore.batches.unshift(row);
    }
  },
  updateBatchProgress(id: string, completed: number, failed: number, resultsJson: string) {
    if (sqliteDb) {
      sqliteDb
        .prepare('UPDATE batches SET completed_requests = ?, failed_requests = ?, results_json = ? WHERE id = ?')
        .run(completed, failed, resultsJson, id);
    } else {
      const b = memStore.batches.find((item) => item.id === id);
      if (b) {
        b.completed_requests = completed;
        b.failed_requests = failed;
        b.results_json = resultsJson;
      }
    }
  },
  completeBatch(id: string) {
    const now = Date.now();
    if (sqliteDb) {
      sqliteDb.prepare("UPDATE batches SET status = 'completed', completed_at = ? WHERE id = ?").run(now, id);
    } else {
      const b = memStore.batches.find((item) => item.id === id);
      if (b) {
        b.status = 'completed';
        b.completed_at = now;
      }
    }
  },
  listTeamMembers(): TeamMemberRow[] {
    if (sqliteDb) {
      return sqliteDb.prepare('SELECT * FROM team_members ORDER BY created_at ASC').all() as TeamMemberRow[];
    }
    return memStore.teamMembers;
  },
  addTeamMember(row: TeamMemberRow) {
    if (sqliteDb) {
      sqliteDb
        .prepare('INSERT INTO team_members (id, name, email, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(row.id, row.name, row.email, row.role, row.status, row.created_at);
    } else {
      memStore.teamMembers.push(row);
    }
  },
  updateTeamMemberRole(id: string, role: string): TeamMemberRow | undefined {
    if (sqliteDb) {
      sqliteDb.prepare('UPDATE team_members SET role = ? WHERE id = ?').run(role, id);
      return sqliteDb.prepare('SELECT * FROM team_members WHERE id = ?').get(id) as TeamMemberRow | undefined;
    }
    const m = memStore.teamMembers.find((item) => item.id === id);
    if (m) m.role = role;
    return m;
  },
  deleteTeamMember(id: string) {
    if (sqliteDb) {
      sqliteDb.prepare('DELETE FROM team_members WHERE id = ?').run(id);
    } else {
      memStore.teamMembers = memStore.teamMembers.filter((m) => m.id !== id);
    }
  },
  addFeedback(page: string, vote: string | null, comment: string) {
    const now = Date.now();
    if (sqliteDb) {
      sqliteDb.prepare('INSERT INTO feedback (page, vote, comment, created_at) VALUES (?, ?, ?, ?)').run(page, vote, comment, now);
    } else {
      memStore.feedback.push({ id: memStore.feedback.length + 1, page, vote, comment, created_at: now });
    }
  },
};

export function recordRequestLog(entry: {
  requestId: string;
  workspaceId?: string;
  apiKeyId?: string | null;
  apiKeyName?: string;
  model: string;
  endpoint: string;
  statusCode: number;
  latencyMs: number;
  queueTime?: number;
  promptTime?: number;
  completionTime?: number;
  totalTime?: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  promptPreview?: string;
  responsePreview?: string;
}) {
  const row: RequestLogRow = {
    request_id: entry.requestId,
    workspace_id: entry.workspaceId || 'ws-default',
    api_key_id: entry.apiKeyId ?? null,
    api_key_name: entry.apiKeyName || 'playground',
    model: entry.model,
    endpoint: entry.endpoint,
    status_code: entry.statusCode,
    latency_ms: Math.round(entry.latencyMs),
    queue_time: entry.queueTime ?? 0,
    prompt_time: entry.promptTime ?? 0,
    completion_time: entry.completionTime ?? 0,
    total_time: entry.totalTime ?? 0,
    input_tokens: entry.inputTokens ?? 0,
    output_tokens: entry.outputTokens ?? 0,
    total_tokens: entry.totalTokens ?? 0,
    prompt_preview: (entry.promptPreview || '').slice(0, 240),
    response_preview: (entry.responsePreview || '').slice(0, 240),
    created_at: Date.now(),
  };

  if (sqliteDb) {
    sqliteDb
      .prepare(`
        INSERT INTO request_logs (
          request_id, workspace_id, api_key_id, api_key_name, model, endpoint,
          status_code, latency_ms, queue_time, prompt_time, completion_time, total_time,
          input_tokens, output_tokens, total_tokens, prompt_preview, response_preview, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        row.request_id, row.workspace_id, row.api_key_id, row.api_key_name, row.model, row.endpoint,
        row.status_code, row.latency_ms, row.queue_time, row.prompt_time, row.completion_time, row.total_time,
        row.input_tokens, row.output_tokens, row.total_tokens, row.prompt_preview, row.response_preview, row.created_at
      );
  } else {
    memStore.requestLogs.push({ ...row, id: memStore.nextLogId++ });
  }
}
