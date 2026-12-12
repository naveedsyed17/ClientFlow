import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  PlugZap,
  TrendingUp,
} from 'lucide-react';
import { Badge, getPriorityTone, getStatusTone } from '../components/Badge';
import { Button } from '../components/Button';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import type { DashboardStats } from '../types';

export function OverviewPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getDashboard()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading organization overview..." />;

  if (error || !stats) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error || 'Unable to load dashboard statistics.'}
      </div>
    );
  }

  const metrics = [
    {
      label: 'Total Clients',
      value: stats.total_clients,
      icon: Building2,
      sub: 'Active accounts',
      color: 'text-slate-700 bg-slate-100',
    },
    {
      label: 'Active Onboarding',
      value: stats.active_workspaces,
      icon: FolderKanban,
      sub: `${stats.published_workspaces} published portals`,
      color: 'text-brand-600 bg-brand-50',
    },
    {
      label: 'Pending Tasks',
      value: stats.pending_tasks,
      icon: Clock,
      sub: 'To Do & In Progress',
      color: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Completed Tasks',
      value: stats.completed_tasks,
      icon: CheckCircle2,
      sub: `Of ${stats.total_tasks} total tasks`,
      color: 'text-emerald-600 bg-emerald-50',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Onboarding activity across {user?.organization.name}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/settings">
            <Button variant="secondary" size="sm">
              <PlugZap className="h-4 w-4 text-emerald-600" />
              Connect Claude MCP
            </Button>
          </Link>
          <Link to="/workspaces">
            <Button size="sm">
              View Workspaces
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{m.label}</span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${m.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
                {m.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{m.sub}</p>
            </div>
          );
        })}

        {/* Overall Completion Card */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Overall Completion</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.overall_completion_percentage}%
          </p>
          <div className="mt-2.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-300"
              style={{ width: `${stats.overall_completion_percentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main two-column section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming Deadlines */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">Upcoming Deadlines</h2>
            </div>
            <Link to="/tasks" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              View all tasks
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {stats.upcoming_deadlines.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No upcoming deadlines scheduled. Create a workspace or ask Claude via MCP to set one up.
              </div>
            ) : (
              stats.upcoming_deadlines.map((item) => (
                <Link
                  key={`${item.type}-${item.id}`}
                  to={`/workspaces/${item.workspace_id}`}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
                      {item.priority && (
                        <Badge tone={getPriorityTone(item.priority)}>{item.priority}</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {item.client_company} · {item.workspace_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Badge tone={getStatusTone(item.status)}>{item.status}</Badge>
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                      {item.deadline}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recently Created Clients */}
        <div className="rounded-xl border border-slate-200/90 bg-white shadow-sm flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">Recent Clients</h2>
            </div>
            <Link to="/clients" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              All clients
            </Link>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {stats.recent_clients.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No clients yet. Add your first client or create one through Claude.
              </div>
            ) : (
              stats.recent_clients.map((client) => (
                <Link
                  key={client.id}
                  to={`/clients/${client.id}`}
                  className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{client.company}</p>
                    <p className="truncate text-xs text-slate-500">
                      {client.name} · {client.email}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
