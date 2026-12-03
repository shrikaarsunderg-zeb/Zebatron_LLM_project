export interface WorkspaceRecord {
  id: string;
  org_name: string;
  project_name: string;
  plan: string;
  rpm_limit: number;
  tpm_limit: number;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  secret_preview: string;
  workspace_id: string;
  created_at: number;
  last_used_at: number | null;
  status: 'Active' | 'Revoked';
}

export interface RequestLogRecord {
  id: number;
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

export interface BatchRecord {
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

export interface TeamMemberRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  created_at: number;
}

export interface CustomFunctionTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      ...init,
    });
  } catch (err) {
    throw new Error(
      `Network error reaching Zebatron API (${err instanceof Error ? err.message : 'fetch failed'}). Ensure the backend server is running.`
    );
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
  }
  return data as T;
}
