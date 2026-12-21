import * as React from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}

export function DashboardPageHeader({ title, description, badge, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="text-xs text-[#64748B] mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'accent';
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: KpiCardProps) {
  const toneText = {
    default: 'text-[#0F172A]',
    success: 'text-emerald-700',
    warning: 'text-amber-700',
    danger: 'text-red-700',
    accent: 'text-[#EA580C]',
  };

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
          {label}
        </span>
        {Icon && (
          <Icon className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
        )}
      </div>
      <div>
        <div className={cn('text-xl sm:text-2xl font-bold tabular-nums tracking-tight', toneText[tone])}>
          {value}
        </div>
        {hint && <p className="text-[11px] text-[#64748B] mt-0.5">{hint}</p>}
      </div>
    </div>
  );
}

export function FilterBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border border-[#E2E8F0] bg-white p-3 grid grid-cols-1 sm:grid-cols-12 gap-3',
        className,
      )}
    >
      {children}
    </div>
  );
}
