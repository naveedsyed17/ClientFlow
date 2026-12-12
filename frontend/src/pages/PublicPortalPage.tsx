import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { Badge, getPriorityTone, getStatusTone } from '../components/Badge';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Logo } from '../components/Logo';
import { api } from '../services/api';
import type { PublicPortalData } from '../types';

const STAGES = ['Kickoff', 'Document Collection', 'Implementation', 'Review & Launch'];

export function PublicPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [portal, setPortal] = useState<PublicPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Invalid portal link.');
      setLoading(false);
      return;
    }
    api
      .getPublicPortal(token)
      .then((data) => setPortal(data))
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : 'This onboarding portal is unavailable or unpublished.'
        )
      )
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <LoadingSpinner label="Loading client onboarding portal..." />
      </div>
    );
  }

  if (error || !portal) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-slate-900">Portal Unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">
            {error || 'This client onboarding workspace is either unpublished or the link has expired.'}
          </p>
        </div>
      </div>
    );
  }

  const stageIndex = STAGES.indexOf(portal.current_stage);
  const pendingDocs = portal.document_requests.filter((d) => d.status === 'Pending');
  const pendingTasks = portal.tasks.filter((t) => t.status !== 'Completed');

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo compact />
            <div className="h-5 w-px bg-slate-200" />
            <div>
              <p className="text-sm font-semibold text-slate-900">{portal.organization_name}</p>
              <p className="text-xs text-slate-500">Client Onboarding Portal</p>
            </div>
          </div>
          <Badge tone={getStatusTone(portal.status)}>{portal.status}</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        {/* Welcome & Progress Hero */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                Prepared for {portal.client_company} · {portal.client_contact_name}
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                {portal.workspace_name}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {portal.welcome_message ||
                  portal.description ||
                  'Track your onboarding checklist, requested documents, and key milestone dates below.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 min-w-[200px]">
              <p className="text-xs font-medium text-slate-500">Onboarding Progress</p>
              <p className="mt-1 text-3xl font-semibold text-slate-900">
                {portal.progress_percentage}%
              </p>
              <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${portal.progress_percentage}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {portal.completed_tasks} of {portal.total_tasks} milestones complete
              </p>
            </div>
          </div>

          {/* Dates & Pending summary */}
          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 text-sm">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span className="text-slate-500">Start Date:</span>
              <span className="font-medium text-slate-900">{portal.start_date || 'TBD'}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Clock className="h-4 w-4 text-slate-400" />
              <span className="text-slate-500">Target Completion:</span>
              <span className="font-medium text-slate-900">{portal.deadline || 'TBD'}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <ShieldCheck className="h-4 w-4 text-brand-600" />
              <span className="text-slate-500">Pending Requirements:</span>
              <span className="font-medium text-slate-900">
                {portal.pending_requirements_count} items
              </span>
            </div>
          </div>

          {/* Stage Progress */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">
              Current Onboarding Phase
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STAGES.map((stage, idx) => {
                const isCurrent = stage === portal.current_stage;
                const isPast = idx < stageIndex;
                return (
                  <div
                    key={stage}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium ${
                      isCurrent
                        ? 'border-brand-500 bg-brand-50/70 text-brand-700'
                        : isPast
                          ? 'border-emerald-200 bg-emerald-50/50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-500'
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
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Checklist & Requested Documents */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Checklist */}
          <section className="lg:col-span-2 rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Onboarding Checklist</h2>
                <p className="text-xs text-slate-500">
                  {pendingTasks.length} remaining · {portal.completed_tasks} completed
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {portal.tasks.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  No onboarding tasks have been added yet.
                </div>
              ) : (
                portal.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      {task.status === 'Completed' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-300 shrink-0 mt-0.5" />
                      )}
                      <div>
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
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <Badge tone={getPriorityTone(task.priority)}>{task.priority}</Badge>
                          {task.assignee_name && <span>Owner: {task.assignee_name}</span>}
                          {task.deadline && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Due {task.deadline}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <Badge tone={getStatusTone(task.status)} className="self-start sm:self-center">
                      {task.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Requested Documents */}
          <section className="rounded-2xl border border-slate-200/90 bg-white shadow-sm flex flex-col">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Requested Documents</h2>
              <p className="text-xs text-slate-500">
                {pendingDocs.length} pending submission
              </p>
            </div>
            <div className="divide-y divide-slate-100 flex-1">
              {portal.document_requests.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  No documents requested.
                </div>
              ) : (
                portal.document_requests.map((doc) => (
                  <div key={doc.id} className="px-6 py-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <FileText className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-slate-900">{doc.document_name}</p>
                          {doc.description && (
                            <p className="mt-0.5 text-xs text-slate-500">{doc.description}</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div>
                      <Badge tone={getStatusTone(doc.status)}>{doc.status}</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </main>

      <footer className="py-8 text-center text-xs text-slate-400">
        Powered by ClientFlow · Shared Onboarding Portal
      </footer>
    </div>
  );
}
