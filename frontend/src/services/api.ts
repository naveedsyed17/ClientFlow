import type {
  AuthResponse,
  Client,
  DashboardStats,
  Organization,
  PublicPortalData,
  TaskItem,
  TeamMember,
  User,
  WorkspaceDetail,
  WorkspaceDocumentItem,
  WorkspaceSummary,
} from '../types';

const TOKEN_KEY = 'clientflow_token';

const RAW_API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';
export const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, '');

export function getApiOrigin(): string {
  if (API_BASE_URL) return API_BASE_URL;
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:8000';
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}, includeAuth = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (includeAuth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!res.ok) {
    const detail =
      typeof data === 'object' && data !== null && 'detail' in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${res.status})`;
    throw new ApiError(detail, res.status);
  }

  return data as T;
}

export const api = {
  // Auth
  register: (payload: {
    name: string;
    email: string;
    password: string;
    organization_name: string;
  }) => request<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }, false),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }, false),

  me: () => request<User>('/api/auth/me'),

  // Dashboard
  getDashboard: () => request<DashboardStats>('/api/dashboard'),

  // Clients
  listClients: (search?: string) => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    return request<Client[]>(`/api/clients${q}`);
  },
  getClient: (id: string) => request<Client>(`/api/clients/${id}`),
  createClient: (payload: {
    name: string;
    email: string;
    company: string;
    phone?: string | null;
    description?: string | null;
  }) => request<Client>('/api/clients', { method: 'POST', body: JSON.stringify(payload) }),
  updateClient: (
    id: string,
    payload: Partial<{
      name: string;
      email: string;
      company: string;
      phone: string | null;
      description: string | null;
    }>
  ) => request<Client>(`/api/clients/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteClient: (id: string) => request<void>(`/api/clients/${id}`, { method: 'DELETE' }),

  // Workspaces
  listWorkspaces: (params?: { client_id?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.client_id) qs.set('client_id', params.client_id);
    if (params?.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<WorkspaceSummary[]>(`/api/workspaces${suffix}`);
  },
  getWorkspace: (id: string) => request<WorkspaceDetail>(`/api/workspaces/${id}`),
  createWorkspace: (payload: {
    client_id: string;
    name: string;
    description?: string | null;
    start_date?: string | null;
    deadline?: string | null;
    status?: string;
    current_stage?: string;
    client_welcome_message?: string | null;
    internal_notes?: string | null;
  }) => request<WorkspaceDetail>('/api/workspaces', { method: 'POST', body: JSON.stringify(payload) }),
  updateWorkspace: (
    id: string,
    payload: Partial<{
      name: string;
      description: string | null;
      start_date: string | null;
      deadline: string | null;
      status: string;
      current_stage: string;
      client_welcome_message: string | null;
      internal_notes: string | null;
    }>
  ) => request<WorkspaceDetail>(`/api/workspaces/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  publishWorkspace: (id: string) =>
    request<WorkspaceDetail>(`/api/workspaces/${id}/publish`, { method: 'POST' }),
  unpublishWorkspace: (id: string) =>
    request<WorkspaceDetail>(`/api/workspaces/${id}/unpublish`, { method: 'POST' }),
  deleteWorkspace: (id: string) => request<void>(`/api/workspaces/${id}`, { method: 'DELETE' }),

  // Tasks
  listTasks: (params?: { workspace_id?: string; status?: string; priority?: string }) => {
    const qs = new URLSearchParams();
    if (params?.workspace_id) qs.set('workspace_id', params.workspace_id);
    if (params?.status) qs.set('status', params.status);
    if (params?.priority) qs.set('priority', params.priority);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<TaskItem[]>(`/api/tasks${suffix}`);
  },
  createTask: (payload: {
    workspace_id: string;
    title: string;
    description?: string | null;
    status?: string;
    priority?: string;
    deadline?: string | null;
    assigned_to?: string | null;
  }) => request<TaskItem>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (
    id: string,
    payload: Partial<{
      title: string;
      description: string | null;
      status: string;
      priority: string;
      deadline: string | null;
      assigned_to: string | null;
    }>
  ) => request<TaskItem>(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTask: (id: string) => request<void>(`/api/tasks/${id}`, { method: 'DELETE' }),

  // Document Requests
  createDocument: (payload: {
    workspace_id: string;
    document_name: string;
    description?: string | null;
    status?: string;
  }) => request<WorkspaceDocumentItem>('/api/documents', { method: 'POST', body: JSON.stringify(payload) }),
  updateDocument: (
    id: string,
    payload: Partial<{ document_name: string; description: string | null; status: string }>
  ) => request<WorkspaceDocumentItem>(`/api/documents/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteDocument: (id: string) => request<void>(`/api/documents/${id}`, { method: 'DELETE' }),

  // Team
  listTeam: () => request<TeamMember[]>('/api/team'),
  createTeamMember: (payload: { name: string; email: string; role?: string | null }) =>
    request<TeamMember>('/api/team', { method: 'POST', body: JSON.stringify(payload) }),
  updateTeamMember: (
    id: string,
    payload: Partial<{ name: string; email: string; role: string | null }>
  ) => request<TeamMember>(`/api/team/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTeamMember: (id: string) => request<void>(`/api/team/${id}`, { method: 'DELETE' }),

  // Settings
  updateOrganization: (name: string) =>
    request<Organization>('/api/settings/organization', {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  rotateMcpToken: () =>
    request<Organization>('/api/settings/mcp-token/rotate', { method: 'POST' }),

  // Public Portal (unauthenticated)
  getPublicPortal: (token: string) =>
    request<PublicPortalData>(`/api/portal/${encodeURIComponent(token)}`, {}, false),
};
