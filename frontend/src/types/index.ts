export interface Organization {
  id: string;
  name: string;
  mcp_token: string;
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  organization_id: string;
  created_at: string;
  organization: Organization;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Client {
  id: string;
  organization_id: string;
  name: string;
  email: string;
  company: string;
  phone?: string | null;
  description?: string | null;
  created_at: string;
  workspace_count: number;
}

export type WorkspaceStatus = 'Draft' | 'Active' | 'On Hold' | 'Completed';
export type WorkspaceStage =
  | 'Kickoff'
  | 'Document Collection'
  | 'Implementation'
  | 'Review & Launch';

export type TaskStatus = 'To Do' | 'In Progress' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High';
export type DocumentStatus = 'Pending' | 'Submitted' | 'Approved';

export interface WorkspaceSummary {
  id: string;
  organization_id: string;
  client_id: string;
  client_name: string;
  client_company: string;
  name: string;
  description?: string | null;
  start_date?: string | null;
  deadline?: string | null;
  status: WorkspaceStatus;
  current_stage: WorkspaceStage;
  is_published: boolean;
  public_token: string;
  portal_url: string;
  progress_percentage: number;
  total_tasks: number;
  completed_tasks: number;
  total_documents: number;
  completed_documents: number;
  created_at: string;
}

export interface WorkspaceTaskItem {
  id: string;
  workspace_id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string | null;
  assigned_to?: string | null;
  assignee_name?: string | null;
  assignee_email?: string | null;
  created_at: string;
}

export interface WorkspaceDocumentItem {
  id: string;
  workspace_id: string;
  document_name: string;
  description?: string | null;
  status: DocumentStatus;
  created_at: string;
}

export interface WorkspaceDetail extends WorkspaceSummary {
  client_welcome_message?: string | null;
  internal_notes?: string | null;
  client: {
    id: string;
    name: string;
    email: string;
    company: string;
    phone?: string | null;
  };
  tasks: WorkspaceTaskItem[];
  document_requests: WorkspaceDocumentItem[];
  assigned_team_members: Array<{
    id: string;
    name: string;
    email: string;
    role?: string | null;
  }>;
}

export interface TaskItem {
  id: string;
  organization_id: string;
  workspace_id: string;
  workspace_name: string;
  client_company: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  deadline?: string | null;
  assigned_to?: string | null;
  assignee_name?: string | null;
  assignee_email?: string | null;
  created_at: string;
}

export interface TeamMember {
  id: string;
  organization_id: string;
  name: string;
  email: string;
  role?: string | null;
  assigned_tasks_count: number;
  completed_tasks_count: number;
  created_at: string;
}

export interface DashboardStats {
  total_clients: number;
  active_workspaces: number;
  pending_tasks: number;
  completed_tasks: number;
  total_tasks: number;
  overall_completion_percentage: number;
  published_workspaces: number;
  recent_clients: Array<{
    id: string;
    name: string;
    company: string;
    email: string;
    created_at: string;
  }>;
  upcoming_deadlines: Array<{
    id: string;
    type: 'task' | 'workspace';
    title: string;
    workspace_id: string;
    workspace_name: string;
    client_company: string;
    deadline: string;
    status: string;
    priority?: string | null;
  }>;
}

export interface PublicPortalData {
  workspace_id: string;
  organization_name: string;
  workspace_name: string;
  description?: string | null;
  welcome_message?: string | null;
  client_company: string;
  client_contact_name: string;
  start_date?: string | null;
  deadline?: string | null;
  status: string;
  current_stage: string;
  progress_percentage: number;
  total_tasks: number;
  completed_tasks: number;
  pending_requirements_count: number;
  tasks: Array<{
    id: string;
    title: string;
    description?: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    deadline?: string | null;
    assignee_name?: string | null;
  }>;
  document_requests: Array<{
    id: string;
    document_name: string;
    description?: string | null;
    status: DocumentStatus;
  }>;
}
