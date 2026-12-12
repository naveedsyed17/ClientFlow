import React from 'react';

type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200/80',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200/80',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  warning: 'bg-amber-50 text-amber-700 ring-amber-200/80',
  danger: 'bg-rose-50 text-rose-700 ring-rose-200/80',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function getStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'Completed':
    case 'Approved':
    case 'Published':
      return 'success';
    case 'Active':
    case 'In Progress':
    case 'Submitted':
      return 'brand';
    case 'On Hold':
    case 'Pending':
      return 'warning';
    case 'Draft':
    case 'To Do':
    default:
      return 'neutral';
  }
}

export function getPriorityTone(priority: string): BadgeTone {
  switch (priority) {
    case 'High':
      return 'danger';
    case 'Medium':
      return 'warning';
    case 'Low':
    default:
      return 'neutral';
  }
}
