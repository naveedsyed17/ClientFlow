import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Lock,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { Badge, getPriorityTone, getStatusTone } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { useToast } from '../contexts/ToastContext';
import { ApiError, api } from '../services/api';
import type {
  DocumentStatus,
  TaskPriority,
  TaskStatus,
  TeamMember,
  WorkspaceDetail,
  WorkspaceDocumentItem,
  WorkspaceStage,
  WorkspaceStatus,
  WorkspaceTaskItem,
} from '../types';

const STAGES: WorkspaceStage[] = [
  'Kickoff',
  'Document Collection',
  'Implementation',
  'Review & Launch',
];
const WORKSPACE_STATUSES: WorkspaceStatus[] = ['Draft', 'Active', 'On Hold', 'Completed'];
const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'Completed'];
const TASK_PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High'];
const DOC_STATUSES: DocumentStatus[] = ['Pending', 'Submitted', 'Approved'];

export function WorkspaceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [ws, setWs] = useState<WorkspaceDetail | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit workspace modal
  const [editWsOpen, setEditWsOpen] = useState(false);
  const [wsForm, setWsForm] = useState({
    name: '',
    description: '',
    start_date: '',
    deadline: '',
    status: 'Active' as WorkspaceStatus,
    client_welcome_message: '',
    internal_notes: '',
  });
  const [savingWs, setSavingWs] = useState(false);

  // Task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<WorkspaceTaskItem | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    status: 'To Do' as TaskStatus,
    priority: 'Medium' as TaskPriority,
    deadline: '',
    assigned_to: '',
  });
  const [savingTask, setSavingTask] = useState(false);

  // Document modal
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<WorkspaceDocumentItem | null>(null);
  const [docForm, setDocForm] = useState({
    document_name: '',
    description: '',
    status: 'Pending' as DocumentStatus,
  });
  const [savingDoc, setSavingDoc] = useState(false);

  // Preview & Delete confirmations
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteWsOpen, setDeleteWsOpen] = useState(false);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<WorkspaceTaskItem | null>(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState<WorkspaceDocumentItem | null>(null);
  const [publishing, setPublishing] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!id) return;
    try {
      const [detail, members] = await Promise.all([api.getWorkspace(id), api.listTeam()]);
      setWs(detail);
      setTeam(members);
      setWsForm({
        name: detail.name,
        description: detail.description || '',
        start_date: detail.start_date || '',
        deadline: detail.deadline || '',
        status: detail.status,
        client_welcome_message: detail.client_welcome_message || '',
        internal_notes: detail.internal_notes || '',
      });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Workspace not found', 'error');
      navigate('/workspaces');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showToast]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  if (loading || !ws) return <LoadingSpinner label="Loading workspace..." />;

  const shareUrl = `${window.location.origin}/portal/${ws.public_token}`;

  const copyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Client portal URL copied to clipboard');
    } catch {
      showToast('Copy failed — please copy the URL manually', 'error');
    }
  };

  const handlePublishToggle = async () => {
    setPublishing(true);
    try {
      const updated = ws.is_published
        ? await api.unpublishWorkspace(ws.id)
        : await api.publishWorkspace(ws.id);
      setWs(updated);
      showToast(
        updated.is_published
          ? 'Client portal published and live!'
          : 'Client portal unpublished'
      );
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update publish status', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleStageChange = async (stage: WorkspaceStage) => {
    try {
      const updated = await api.updateWorkspace(ws.id, { current_stage: stage });
      setWs(updated);
      showToast(`Stage updated to ${stage}`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update stage', 'error');
    }
  };

  const handleStatusChange = async (status: WorkspaceStatus) => {
    try {
      const updated = await api.updateWorkspace(ws.id, { status });
      setWs(updated);
      showToast(`Status updated to ${status}`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update status', 'error');
    }
  };

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWs(true);
    try {
      const updated = await api.updateWorkspace(ws.id, {
        name: wsForm.name.trim(),
        description: wsForm.description.trim() || null,
        start_date: wsForm.start_date || null,
        deadline: wsForm.deadline || null,
        status: wsForm.status,
        client_welcome_message: wsForm.client_welcome_message.trim() || null,
        internal_notes: wsForm.internal_notes.trim() || null,
      });
      setWs(updated);
      setEditWsOpen(false);
      showToast('Workspace updated');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update workspace', 'error');
    } finally {
      setSavingWs(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    try {
      await api.deleteWorkspace(ws.id);
      showToast('Workspace deleted');
      navigate('/workspaces');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete workspace', 'error');
    }
  };

  const openNewTaskModal = () => {
    setEditingTask(null);
    setTaskForm({
      title: '',
      description: '',
      status: 'To Do',
      priority: 'Medium',
      deadline: '',
      assigned_to: '',
    });
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task: WorkspaceTaskItem) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      deadline: task.deadline || '',
      assigned_to: task.assigned_to || '',
    });
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      if (editingTask) {
        await api.updateTask(editingTask.id, {
          title: taskForm.title.trim(),
          description: taskForm.description.trim() || null,
          status: taskForm.status,
          priority: taskForm.priority,
          deadline: taskForm.deadline || null,
          assigned_to: taskForm.assigned_to || null,
        });
        showToast('Task updated');
      } else {
        await api.createTask({
          workspace_id: ws.id,
          title: taskForm.title.trim(),
          description: taskForm.description.trim() || null,
          status: taskForm.status,
          priority: taskForm.priority,
          deadline: taskForm.deadline || null,
          assigned_to: taskForm.assigned_to || null,
        });
        showToast('Task added');
      }
      setTaskModalOpen(false);
      await loadWorkspace();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to save task', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleQuickTaskStatus = async (taskId: string, status: TaskStatus) => {
    try {
      await api.updateTask(taskId, { status });
      await loadWorkspace();
      showToast(`Task marked ${status}`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update task', 'error');
    }
  };

  const handleDeleteTask = async () => {
    if (!deleteTaskTarget) return;
    try {
      await api.deleteTask(deleteTaskTarget.id);
      setDeleteTaskTarget(null);
      await loadWorkspace();
      showToast('Task deleted');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete task', 'error');
    }
  };

  const openNewDocModal = () => {
    setEditingDoc(null);
    setDocForm({ document_name: '', description: '', status: 'Pending' });
    setDocModalOpen(true);
  };

  const openEditDocModal = (doc: WorkspaceDocumentItem) => {
    setEditingDoc(doc);
    setDocForm({
      document_name: doc.document_name,
      description: doc.description || '',
      status: doc.status,
    });
    setDocModalOpen(true);
  };

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDoc(true);
    try {
      if (editingDoc) {
        await api.updateDocument(editingDoc.id, {
          document_name: docForm.document_name.trim(),
          description: docForm.description.trim() || null,
          status: docForm.status,
        });
        showToast('Document requirement updated');
      } else {
        await api.createDocument({
          workspace_id: ws.id,
          document_name: docForm.document_name.trim(),
          description: docForm.description.trim() || null,
          status: docForm.status,
        });
        showToast('Document request added');
      }
      setDocModalOpen(false);
      await loadWorkspace();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to save document request', 'error');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleQuickDocStatus = async (docId: string, status: DocumentStatus) => {
    try {
      await api.updateDocument(docId, { status });
      await loadWorkspace();
      showToast(`Document marked ${status}`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update document', 'error');
    }
  };

  const handleDeleteDoc = async () => {
    if (!deleteDocTarget) return;
    try {
      await api.deleteDocument(deleteDocTarget.id);
      setDeleteDocTarget(null);
      await loadWorkspace();
      showToast('Document request removed');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete document request', 'error');
    }
  };

  const currentStageIndex = STAGES.indexOf(ws.current_stage);

  return (
    <div className="space-y-6">
      {/* Breadcrumb + Top Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to="/workspaces"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Workspaces
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-3.5 w-3.5" />
            Preview Portal
          </Button>
          <Button
            variant={ws.is_published ? 'secondary' : 'primary'}
            size="sm"
            loading={publishing}
            onClick={handlePublishToggle}
          >
            {ws.is_published ? (
              <>
                <Lock className="h-3.5 w-3.5" />
                Unpublish
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5" />
                Publish Portal
              </>
            )}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setEditWsOpen(true)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteWsOpen(true)}>
            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
          </Button>
        </div>
      </div>

      {/* Published Portal Banner */}
      <div
        className={`flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
          ws.is_published
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              ws.is_published ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {ws.is_published ? <Globe className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900">
              {ws.is_published
                ? 'Client Portal is Live & Shareable'
                : 'Client Portal is Currently Unpublished'}
            </p>
            <p className="truncate text-xs text-slate-500">
              {ws.is_published ? shareUrl : 'Publish this workspace to make the shareable URL accessible to your client.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={copyShareUrl}>
            <Copy className="h-3.5 w-3.5" />
            Copy URL
          </Button>
          {ws.is_published && (
            <a href={shareUrl} target="_blank" rel="noreferrer">
              <Button variant="secondary" size="sm">
                <ExternalLink className="h-3.5 w-3.5" />
                Open Portal
              </Button>
            </a>
          )}
        </div>
      </div>

      {/* Workspace Summary Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/clients/${ws.client.id}`}
                className="text-xs font-semibold uppercase tracking-wider text-brand-600 hover:underline"
              >
                {ws.client.company}
              </Link>
              <span className="text-slate-300">•</span>
              <span className="text-xs text-slate-500">
                Contact: {ws.client.name} ({ws.client.email})
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{ws.name}</h1>
            {ws.description && (
              <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">{ws.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                Status
              </label>
              <select
                value={ws.status}
                onChange={(e) => handleStatusChange(e.target.value as WorkspaceStatus)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {WORKSPACE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Metadata + Progress */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-slate-400">Overall Progress</p>
            <div className="mt-1.5 flex items-center gap-3">
              <span className="text-lg font-semibold text-slate-900">{ws.progress_percentage}%</span>
              <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-300"
                  style={{ width: `${ws.progress_percentage}%` }}
                />
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {ws.completed_tasks} of {ws.total_tasks} tasks completed
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-400">Start Date</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Calendar className="h-4 w-4 text-slate-400" />
              {ws.start_date || 'Not set'}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-400">Target Completion</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Calendar className="h-4 w-4 text-slate-400" />
              {ws.deadline || 'Not set'}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-400">Assigned Team</p>
            {ws.assigned_team_members.length === 0 ? (
              <p className="mt-1.5 text-xs text-slate-500">No members assigned yet</p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ws.assigned_team_members.map((m) => (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                  >
                    <UserCheck className="h-3 w-3 text-slate-500" />
                    {m.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Onboarding Stages Stepper */}
        <div className="border-t border-slate-100 pt-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">
            Onboarding Stage (click to update)
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STAGES.map((stage, idx) => {
              const isCurrent = stage === ws.current_stage;
              const isPast = idx < currentStageIndex;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => handleStageChange(stage)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-all ${
                    isCurrent
                      ? 'border-brand-500 bg-brand-50/70 text-brand-700 ring-1 ring-brand-500/30'
                      : isPast
                        ? 'border-emerald-200 bg-emerald-50/50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      isCurrent
                        ? 'bg-brand-600 text-white'
                        : isPast
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isPast ? <Check className="h-3 w-3" /> : idx + 1}
                  </span>
                  <span className="truncate">{stage}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Checklist & Tasks + Document Requests */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Tasks Checklist */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Onboarding Checklist ({ws.tasks.length})
              </h2>
              <p className="text-xs text-slate-500">Track tasks, assignees, and deadlines</p>
            </div>
            <Button size="sm" onClick={openNewTaskModal}>
              <Plus className="h-3.5 w-3.5" />
              Add Task
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {ws.tasks.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No tasks in this workspace yet. Add tasks manually or ask Claude via MCP.
              </div>
            ) : (
              ws.tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/50"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickTaskStatus(
                          task.id,
                          task.status === 'Completed' ? 'To Do' : 'Completed'
                        )
                      }
                      title={task.status === 'Completed' ? 'Mark To Do' : 'Mark Completed'}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        task.status === 'Completed'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white hover:border-brand-500'
                      }`}
                    >
                      {task.status === 'Completed' && <Check className="h-3.5 w-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.status === 'Completed'
                            ? 'line-through text-slate-400'
                            : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-0.5 text-xs text-slate-500">{task.description}</p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <Badge tone={getPriorityTone(task.priority)}>{task.priority}</Badge>
                        {task.assignee_name && (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                            {task.assignee_name}
                          </span>
                        )}
                        {task.deadline && (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Calendar className="h-3 w-3" />
                            {task.deadline}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <select
                      value={task.status}
                      onChange={(e) =>
                        handleQuickTaskStatus(task.id, e.target.value as TaskStatus)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => openEditTaskModal(task)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Edit task"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTaskTarget(task)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Requested Documents */}
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-sm flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Requested Documents ({ws.document_requests.length})
              </h2>
              <p className="text-xs text-slate-500">Client compliance & assets</p>
            </div>
            <Button size="sm" variant="secondary" onClick={openNewDocModal}>
              <Plus className="h-3.5 w-3.5" />
              Request
            </Button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {ws.document_requests.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No documents requested yet.
              </div>
            ) : (
              ws.document_requests.map((doc) => (
                <div key={doc.id} className="px-5 py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <FileText className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">{doc.document_name}</p>
                        {doc.description && (
                          <p className="mt-0.5 text-xs text-slate-500">{doc.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditDocModal(doc)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteDocTarget(doc)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge tone={getStatusTone(doc.status)}>{doc.status}</Badge>
                    <select
                      value={doc.status}
                      onChange={(e) =>
                        handleQuickDocStatus(doc.id, e.target.value as DocumentStatus)
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                    >
                      {DOC_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Client-Facing Info vs Internal Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-900">Client Welcome Message</h3>
            <Badge tone="brand">Visible on Client Portal</Badge>
          </div>
          <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
            {ws.client_welcome_message || 'No welcome message configured.'}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-900">Internal Team Notes</h3>
            <Badge tone="warning">
              <Lock className="h-3 w-3" />
              Internal Only — Hidden from Clients
            </Badge>
          </div>
          <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
            {ws.internal_notes || 'No internal notes added.'}
          </p>
        </div>
      </div>

      {/* Edit Workspace Modal */}
      <Modal
        open={editWsOpen}
        onClose={() => setEditWsOpen(false)}
        title="Edit Workspace"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveWorkspace} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Workspace Name *
            </label>
            <input
              type="text"
              required
              value={wsForm.name}
              onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={wsForm.description}
              onChange={(e) => setWsForm({ ...wsForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={wsForm.start_date}
                onChange={(e) => setWsForm({ ...wsForm, start_date: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Deadline</label>
              <input
                type="date"
                value={wsForm.deadline}
                onChange={(e) => setWsForm({ ...wsForm, deadline: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={wsForm.status}
                onChange={(e) =>
                  setWsForm({ ...wsForm, status: e.target.value as WorkspaceStatus })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {WORKSPACE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Client-Facing Welcome Message
            </label>
            <textarea
              rows={2}
              value={wsForm.client_welcome_message}
              onChange={(e) =>
                setWsForm({ ...wsForm, client_welcome_message: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Internal Notes (never shown on client portal)
            </label>
            <textarea
              rows={2}
              value={wsForm.internal_notes}
              onChange={(e) => setWsForm({ ...wsForm, internal_notes: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditWsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingWs}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Add Onboarding Task'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Task Name *</label>
            <input
              type="text"
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="Schedule the kickoff meeting"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={taskForm.status}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, status: e.target.value as TaskStatus })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={taskForm.priority}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Deadline</label>
              <input
                type="date"
                value={taskForm.deadline}
                onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Assign Team Member
              </label>
              <select
                value={taskForm.assigned_to}
                onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingTask}>
              {editingTask ? 'Save Task' : 'Add Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Document Request Modal */}
      <Modal
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title={editingDoc ? 'Edit Document Request' : 'Request Document from Client'}
      >
        <form onSubmit={handleSaveDoc} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Document Name *
            </label>
            <input
              type="text"
              required
              value={docForm.document_name}
              onChange={(e) => setDocForm({ ...docForm, document_name: e.target.value })}
              placeholder="Company Registration Certificate"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Instructions / Description
            </label>
            <textarea
              rows={2}
              value={docForm.description}
              onChange={(e) => setDocForm({ ...docForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
            <select
              value={docForm.status}
              onChange={(e) =>
                setDocForm({ ...docForm, status: e.target.value as DocumentStatus })
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {DOC_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDocModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingDoc}>
              {editingDoc ? 'Save Changes' : 'Add Document Request'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Client Portal Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Client Portal Preview"
        description="This is exactly what your client sees — internal notes are never exposed."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                  {ws.client.company}
                </p>
                <h3 className="text-lg font-semibold text-slate-900">{ws.name}</h3>
              </div>
              <Badge tone="brand">{ws.progress_percentage}% Complete</Badge>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              {ws.client_welcome_message || 'Welcome to your onboarding portal.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
              <span>Stage: {ws.current_stage}</span>
              {ws.deadline && <span>Target Completion: {ws.deadline}</span>}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Checklist ({ws.completed_tasks}/{ws.total_tasks})
            </h4>
            <div className="space-y-2">
              {ws.tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        t.status === 'Completed' ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    <span className={t.status === 'Completed' ? 'line-through text-slate-400' : ''}>
                      {t.title}
                    </span>
                  </div>
                  <Badge tone={getStatusTone(t.status)}>{t.status}</Badge>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Requested Documents ({ws.document_requests.length})
            </h4>
            <div className="space-y-2">
              {ws.document_requests.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <span>{d.document_name}</span>
                  <Badge tone={getStatusTone(d.status)}>{d.status}</Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setPreviewOpen(false)}>
              Close Preview
            </Button>
            {!ws.is_published && (
              <Button
                onClick={async () => {
                  await handlePublishToggle();
                  setPreviewOpen(false);
                }}
              >
                <Globe className="h-4 w-4" />
                Publish Live Portal
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteWsOpen}
        onClose={() => setDeleteWsOpen(false)}
        onConfirm={handleDeleteWorkspace}
        title="Delete Workspace"
        message={`Delete "${ws.name}" and all of its tasks and document requests?`}
        confirmLabel="Delete Workspace"
      />

      <ConfirmDialog
        open={Boolean(deleteTaskTarget)}
        onClose={() => setDeleteTaskTarget(null)}
        onConfirm={handleDeleteTask}
        title="Delete Task"
        message={`Remove task "${deleteTaskTarget?.title}"?`}
        confirmLabel="Delete Task"
      />

      <ConfirmDialog
        open={Boolean(deleteDocTarget)}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={handleDeleteDoc}
        title="Delete Document Request"
        message={`Remove document request "${deleteDocTarget?.document_name}"?`}
        confirmLabel="Remove"
      />
    </div>
  );
}
