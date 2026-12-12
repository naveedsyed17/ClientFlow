import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  FolderKanban,
  Globe,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { Badge, getStatusTone } from '../components/Badge';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { useToast } from '../contexts/ToastContext';
import { ApiError, api } from '../services/api';
import type { Client, WorkspaceSummary } from '../types';

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [client, setClient] = useState<Client | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    company: '',
    phone: '',
    description: '',
  });
  const [savingClient, setSavingClient] = useState(false);

  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [wsForm, setWsForm] = useState({
    name: '',
    description: '',
    start_date: new Date().toISOString().slice(0, 10),
    deadline: '',
  });
  const [savingWs, setSavingWs] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      const [c, ws] = await Promise.all([
        api.getClient(id),
        api.listWorkspaces({ client_id: id }),
      ]);
      setClient(c);
      setWorkspaces(ws);
      setEditForm({
        name: c.name,
        email: c.email,
        company: c.company,
        phone: c.phone || '',
        description: c.description || '',
      });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Client not found', 'error');
      navigate('/clients');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUpdateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSavingClient(true);
    try {
      await api.updateClient(id, {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        company: editForm.company.trim(),
        phone: editForm.phone.trim() || null,
        description: editForm.description.trim() || null,
      });
      showToast('Client updated');
      setEditOpen(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update client', 'error');
    } finally {
      setSavingClient(false);
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSavingWs(true);
    try {
      const created = await api.createWorkspace({
        client_id: id,
        name: wsForm.name.trim(),
        description: wsForm.description.trim() || null,
        start_date: wsForm.start_date || null,
        deadline: wsForm.deadline || null,
      });
      showToast('Workspace created');
      setWsModalOpen(false);
      navigate(`/workspaces/${created.id}`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to create workspace', 'error');
    } finally {
      setSavingWs(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await api.deleteClient(id);
      showToast('Client deleted');
      navigate('/clients');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete client', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading || !client) return <LoadingSpinner label="Loading client profile..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/clients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Clients
        </Link>
      </div>

      {/* Client profile card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600 shrink-0">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">{client.company}</h1>
              <p className="mt-0.5 text-sm text-slate-600">Primary Contact: {client.name}</p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {client.email}
                </span>
                {client.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {client.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              Delete
            </Button>
          </div>
        </div>

        {client.description && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600 leading-relaxed">
            {client.description}
          </p>
        )}
      </div>

      {/* Associated Workspaces */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Onboarding Workspaces ({workspaces.length})
          </h2>
          <Button
            size="sm"
            onClick={() => {
              setWsForm({
                name: `${client.company} - Client Onboarding`,
                description: '',
                start_date: new Date().toISOString().slice(0, 10),
                deadline: '',
              });
              setWsModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Workspace
          </Button>
        </div>

        {workspaces.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No workspaces for this client"
            description="Create an onboarding workspace to track tasks, documents, and share a client portal."
            action={
              <Button size="sm" onClick={() => setWsModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Create Workspace
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {workspaces.map((ws) => (
              <Link
                key={ws.id}
                to={`/workspaces/${ws.id}`}
                className="group rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm hover:border-brand-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 group-hover:text-brand-600">
                      {ws.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                      {ws.description || 'No description provided'}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-brand-600 shrink-0" />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone={getStatusTone(ws.status)}>{ws.status}</Badge>
                  {ws.is_published && (
                    <Badge tone="success">
                      <Globe className="h-3 w-3" />
                      Published
                    </Badge>
                  )}
                  {ws.deadline && (
                    <span className="text-xs text-slate-500 ml-auto">Due {ws.deadline}</span>
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                    <span>
                      {ws.completed_tasks}/{ws.total_tasks} tasks completed
                    </span>
                    <span className="font-medium text-slate-700">{ws.progress_percentage}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${ws.progress_percentage}%` }}
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Edit Client Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Client">
        <form onSubmit={handleUpdateClient} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Company *</label>
            <input
              type="text"
              required
              value={editForm.company}
              onChange={(e) => setEditForm({ ...editForm, company: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contact Name *</label>
              <input
                type="text"
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingClient}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Workspace Modal */}
      <Modal
        open={wsModalOpen}
        onClose={() => setWsModalOpen(false)}
        title={`New Workspace for ${client.company}`}
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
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
              rows={3}
              value={wsForm.description}
              onChange={(e) => setWsForm({ ...wsForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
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
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Target Deadline
              </label>
              <input
                type="date"
                value={wsForm.deadline}
                onChange={(e) => setWsForm({ ...wsForm, deadline: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" onClick={() => setWsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingWs}>
              Create Workspace
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteClient}
        loading={deleting}
        title="Delete Client"
        message={`Delete ${client.company} and all associated onboarding workspaces?`}
        confirmLabel="Delete Client"
      />
    </div>
  );
}
