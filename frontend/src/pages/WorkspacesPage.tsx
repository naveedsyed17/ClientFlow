import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  FileText,
  FolderKanban,
  Globe,
  Plus,
  Search,
} from 'lucide-react';
import { Badge, getStatusTone } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { useToast } from '../contexts/ToastContext';
import { ApiError, api } from '../services/api';
import type { Client, WorkspaceSummary } from '../types';

const STATUS_FILTERS = ['All', 'Active', 'Draft', 'On Hold', 'Completed'];

export function WorkspacesPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    client_id: '',
    name: '',
    description: '',
    start_date: new Date().toISOString().slice(0, 10),
    deadline: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [wsData, clientData] = await Promise.all([
        api.listWorkspaces(statusFilter !== 'All' ? { status: statusFilter } : undefined),
        api.listClients(),
      ]);
      setWorkspaces(wsData);
      setClients(clientData);
      if (clientData.length > 0) {
        setForm((prev) => (prev.client_id ? prev : { ...prev, client_id: clientData[0].id }));
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load workspaces', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.client_id) {
      showToast('Please select a client first', 'error');
      return;
    }
    setSaving(true);
    try {
      const created = await api.createWorkspace({
        client_id: form.client_id,
        name: form.name.trim(),
        description: form.description.trim() || null,
        start_date: form.start_date || null,
        deadline: form.deadline || null,
      });
      showToast('Onboarding workspace created');
      setModalOpen(false);
      navigate(`/workspaces/${created.id}`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to create workspace', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = workspaces.filter((ws) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      ws.name.toLowerCase().includes(q) ||
      ws.client_company.toLowerCase().includes(q) ||
      ws.client_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Onboarding Workspaces
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track milestones, requested documents, and published client portals
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)} disabled={clients.length === 0}>
          <Plus className="h-4 w-4" />
          New Workspace
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter workspaces..."
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading workspaces..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={clients.length === 0 ? 'Add a client first' : 'No onboarding workspaces found'}
          description={
            clients.length === 0
              ? 'Create a client record before creating an onboarding workspace, or ask Claude via MCP to create both.'
              : 'Create a workspace to start tracking onboarding checklists and client deliverables.'
          }
          action={
            clients.length === 0 ? (
              <Link to="/clients">
                <Button>Go to Clients</Button>
              </Link>
            ) : (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                New Workspace
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((ws) => (
            <Link
              key={ws.id}
              to={`/workspaces/${ws.id}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm hover:border-brand-300 transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-brand-600">{ws.client_company}</span>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-brand-600 shrink-0" />
                </div>
                <h3 className="mt-1 text-base font-semibold text-slate-900 group-hover:text-brand-700">
                  {ws.name}
                </h3>
                <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 min-h-[2rem]">
                  {ws.description || 'No description provided.'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  <Badge tone={getStatusTone(ws.status)}>{ws.status}</Badge>
                  <Badge tone="neutral">{ws.current_stage}</Badge>
                  {ws.is_published && (
                    <Badge tone="success">
                      <Globe className="h-3 w-3" />
                      Published
                    </Badge>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                  <span>
                    {ws.completed_tasks}/{ws.total_tasks} tasks ·{' '}
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3 w-3" />
                      {ws.total_documents} docs
                    </span>
                  </span>
                  <span className="font-semibold text-slate-800">{ws.progress_percentage}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-brand-600 transition-all duration-300"
                    style={{ width: `${ws.progress_percentage}%` }}
                  />
                </div>
                {ws.deadline && (
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    Target deadline: <span className="font-medium text-slate-700">{ws.deadline}</span>
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Onboarding Workspace"
        description="Set up a structured onboarding portal for an existing client."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Client *</label>
            <select
              required
              value={form.client_id}
              onChange={(e) => setForm({ ...form, client_id: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company} ({c.name})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Workspace Name *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="ABC Technologies - New Client Onboarding"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Scope, key deliverables, and client expectations..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Target Deadline
              </label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Workspace
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
