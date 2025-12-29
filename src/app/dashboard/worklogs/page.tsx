'use client';

import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Clock4,
  FileText,
  MessageSquare,
  TimerReset,
  Zap,
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type NotificationTone = 'alert' | 'note' | 'message';

interface WorklogNotification {
  id: string;
  title: string;
  description: string;
  tone: NotificationTone;
  timestamp: string;
  timestampLabel: string;
  read: boolean;
  link?: string | null;
}

type NotificationMetadata = {
  subtitle?: string | null;
  context?: string | null;
  [key: string]: unknown;
};

interface BackendNotification {
  id?: string | number;
  type?: string | null;
  title?: string | null;
  message?: string | null;
  link?: string | null;
  read?: boolean;
  created_at?: string | null;
  createdAt?: string | null;
  metadata?: NotificationMetadata | null;
}

interface PerformanceSummary {
  completed7d: number;
  avgCycleTimeDays: number | null;
  reviewCount: number;
  overdueCount: number;
  urgentCount: number;
}

interface VelocityPoint {
  date: string;
  label: string;
  completed: number;
}

interface DashboardPerformancePayload {
  summary: PerformanceSummary;
  velocityTrend: VelocityPoint[];
}

interface PerformanceResponse {
  success?: boolean;
  data?: DashboardPerformancePayload;
  message?: string;
}

interface OverviewTask {
  id: string;
  title: string;
  status: string;
  projectName: string | null;
  updatedAt: string | null;
  priority: string | null;
}

interface DashboardOverviewPayload {
  tasks?: {
    recent?: OverviewTask[];
  };
}

interface OverviewResponse {
  success?: boolean;
  data?: DashboardOverviewPayload;
  message?: string;
}

interface ProductivitySignal {
  label: string;
  value: string;
  supporting: string;
  toneClass: string;
}

const typeToneMap: Record<string, NotificationTone> = {
  alert: 'alert',
  warning: 'alert',
  risk: 'alert',
  overdue: 'alert',
  overage: 'alert',
  escalation: 'alert',
  issue: 'alert',
  failure: 'alert',
  feedback: 'message',
  comment: 'message',
  mention: 'message',
  review: 'message',
  info: 'note',
  note: 'note',
  update: 'note',
};

const toneTokens: Record<
  NotificationTone,
  { icon: LucideIcon; accent: string; badgeClass: string; badgeLabel: string; borderClass: string }
> = {
  alert: {
    icon: AlertCircle,
    accent: 'text-rose-600',
    badgeClass: 'bg-rose-50 text-rose-600',
    badgeLabel: 'Needs attention',
    borderClass: 'border-rose-100',
  },
  note: {
    icon: FileText,
    accent: 'text-indigo-600',
    badgeClass: 'bg-indigo-50 text-indigo-600',
    badgeLabel: 'Workflow note',
    borderClass: 'border-indigo-100',
  },
  message: {
    icon: MessageSquare,
    accent: 'text-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-600',
    badgeLabel: 'Feedback',
    borderClass: 'border-emerald-100',
  },
};

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const metricSkeletons = Array.from({ length: 3 });
const skeletonPlaceholders = Array.from({ length: 3 });

const statusTokens: Record<string, { badgeClass: string; textClass: string }> = {
  todo: { badgeClass: 'bg-slate-100 text-slate-600', textClass: 'text-slate-600' },
  in_progress: { badgeClass: 'bg-blue-100 text-blue-600', textClass: 'text-blue-600' },
  review: { badgeClass: 'bg-amber-100 text-amber-600', textClass: 'text-amber-600' },
  done: { badgeClass: 'bg-emerald-100 text-emerald-600', textClass: 'text-emerald-600' },
};

const priorityTokens: Record<string, { badgeClass: string; textClass: string }> = {
  low: { badgeClass: 'bg-slate-100 text-slate-600', textClass: 'text-slate-600' },
  medium: { badgeClass: 'bg-indigo-100 text-indigo-600', textClass: 'text-indigo-600' },
  high: { badgeClass: 'bg-amber-100 text-amber-600', textClass: 'text-amber-600' },
  urgent: { badgeClass: 'bg-rose-100 text-rose-600', textClass: 'text-rose-600' },
};

const resolveTone = (type?: string | null): NotificationTone => {
  if (!type) return 'note';
  const key = type.toLowerCase();
  if (typeToneMap[key]) return typeToneMap[key];
  if (key.includes('alert') || key.includes('over')) return 'alert';
  if (key.includes('feedback') || key.includes('comment') || key.includes('message')) return 'message';
  return 'note';
};

const toTitleCase = (value?: string | null): string => {
  if (!value) return 'Notification';
  const cleaned = value.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Notification';
  return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
};

const formatRelativeTime = (iso?: string | null): string => {
  if (!iso) return 'Unknown time';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown time';
  }
  const diff = date.getTime() - Date.now();
  const absDiff = Math.abs(diff);
  const units: Array<{ unit: Intl.RelativeTimeFormatUnit; ms: number }> = [
    { unit: 'year', ms: 1000 * 60 * 60 * 24 * 365 },
    { unit: 'month', ms: 1000 * 60 * 60 * 24 * 30 },
    { unit: 'week', ms: 1000 * 60 * 60 * 24 * 7 },
    { unit: 'day', ms: 1000 * 60 * 60 * 24 },
    { unit: 'hour', ms: 1000 * 60 * 60 },
    { unit: 'minute', ms: 1000 * 60 },
    { unit: 'second', ms: 1000 },
  ];

  for (const { unit, ms } of units) {
    if (absDiff >= ms || unit === 'second') {
      const value = Math.round(diff / ms);
      return relativeTimeFormatter.format(value, unit);
    }
  }

  return 'just now';
};

const normalizeNotification = (raw: BackendNotification): WorklogNotification => {
  const tone = resolveTone(raw.type ?? raw.title ?? undefined);
  const timestamp = raw.created_at ?? raw.createdAt ?? new Date().toISOString();
  const title =
    raw.title && raw.title.trim().length > 0
      ? raw.title.trim()
      : raw.metadata?.subtitle && raw.metadata.subtitle.trim().length > 0
        ? raw.metadata.subtitle.trim()
        : toTitleCase(raw.type);

  const description =
    (raw.metadata?.context && raw.metadata.context.trim().length > 0 ? raw.metadata.context : null) ??
    (raw.message && raw.message.trim().length > 0 ? raw.message : 'No additional context available.');

  return {
    id: String(raw.id ?? `notification-${Math.random().toString(36).slice(2, 9)}`),
    title,
    description,
    tone,
    timestamp,
    timestampLabel: formatRelativeTime(timestamp),
    read: Boolean(raw.read),
    link: raw.link ?? null,
  };
};

const computeProductivitySignals = (summary: PerformanceSummary): ProductivitySignal[] => {
  return [
    {
      label: 'Completed (7d)',
      value: `${summary.completed7d}`,
      supporting:
        summary.completed7d > 0
          ? `${summary.completed7d} task${summary.completed7d === 1 ? '' : 's'} shipped this week`
          : 'Ship something to build momentum',
      toneClass: summary.completed7d > 0 ? 'text-emerald-600' : 'text-slate-500',
    },
    {
      label: 'Review queue',
      value: `${summary.reviewCount}`,
      supporting:
        summary.reviewCount > 0
          ? 'Move these to done with dedicated review time'
          : 'Review queue is clear — nice!',
      toneClass: summary.reviewCount > 0 ? 'text-amber-600' : 'text-emerald-600',
    },
    {
      label: 'Overdue items',
      value: `${summary.overdueCount}`,
      supporting:
        summary.overdueCount > 0
          ? 'Coordinate with owners to unblock overdue work'
          : 'Nothing is overdue right now',
      toneClass: summary.overdueCount > 0 ? 'text-rose-600' : 'text-emerald-600',
    },
  ];
};

const formatTaskTimestamp = (iso: string | null): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const toTitle = (value: string): string =>
  value
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());

export default function WorklogsPage() {
  const [notifications, setNotifications] = useState<WorklogNotification[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [productivitySignals, setProductivitySignals] = useState<ProductivitySignal[]>([]);
  const [velocityTrend, setVelocityTrend] = useState<VelocityPoint[]>([]);
  const [worklogRows, setWorklogRows] = useState<OverviewTask[]>([]);
  const [loadingWorklogs, setLoadingWorklogs] = useState(true);
  const [worklogError, setWorklogError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadNotifications = async () => {
      setLoadingNotifications(true);
      setNotificationError(null);

      try {
        const response = await fetch(`${API_BASE}/api/notifications`, {
          credentials: 'include',
          signal: controller.signal,
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load notifications');
        }

        const rawItems =
          (Array.isArray(payload.data)
            ? payload.data
            : Array.isArray(payload.notifications)
              ? payload.notifications
              : []) ?? [];

        const mapped = rawItems.map((item: BackendNotification) => normalizeNotification(item));

        if (!active) return;
        setNotifications(mapped);
      } catch (error) {
        if (!active) return;
        if ((error as Error).name === 'AbortError') return;
        setNotificationError((error as Error).message || 'Unexpected error loading notifications');
      } finally {
        if (active) {
          setLoadingNotifications(false);
        }
      }
    };

    loadNotifications();

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadToken]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadDashboard = async () => {
      setLoadingWorklogs(true);
      setWorklogError(null);

      try {
        const [performanceResponse, overviewResponse] = await Promise.all([
          fetch(`${API_BASE}/api/dashboard/performance`, {
            credentials: 'include',
            signal: controller.signal,
          }),
          fetch(`${API_BASE}/api/dashboard/overview`, {
            credentials: 'include',
            signal: controller.signal,
          }),
        ]);

        const performancePayload: PerformanceResponse = await performanceResponse
          .json()
          .catch(() => ({ success: false }));
        const overviewPayload: OverviewResponse = await overviewResponse.json().catch(() => ({ success: false }));

        if (!performanceResponse.ok) {
          throw new Error(performancePayload.message || 'Unable to load performance metrics');
        }

        if (!overviewResponse.ok) {
          throw new Error(overviewPayload.message || 'Unable to load worklog entries');
        }

        if (!active) return;

        const summary = performancePayload.data?.summary;
        const trend = performancePayload.data?.velocityTrend ?? [];
        const recentTasks = overviewPayload.data?.tasks?.recent ?? [];

        setProductivitySignals(summary ? computeProductivitySignals(summary) : []);
        setVelocityTrend(trend);
        setWorklogRows(recentTasks);
      } catch (error) {
        if (!active) return;
        if ((error as Error).name === 'AbortError') return;
        setWorklogError((error as Error).message || 'Unexpected error loading worklogs');
        setProductivitySignals([]);
        setWorklogRows([]);
      } finally {
        if (active) {
          setLoadingWorklogs(false);
        }
      }
    };

    loadDashboard();

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadToken]);

  const updatesCount = notifications.length;
  const unreadCount = notifications.filter((notification) => !notification.read).length;

  const handleRetry = () => setReloadToken((token) => token + 1);

  return (
    <div className="space-y-10 bg-white text-slate-900">
      {/* Header */}
      <header className="space-y-4">
        <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
          <Clock4 className="h-3.5 w-3.5" />
          WORK ENERGY MAP
        </span>

        <h1 className="text-3xl font-semibold">See how the team spends time</h1>
        <p className="max-w-2xl text-sm text-slate-500">
          Surface deep work, context shifts, and after-hours signals to protect team health at scale.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600">
            <TimerReset className="h-4 w-4" />
            Sync integrations
          </button>
          <button className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-slate-900/20 transition hover:-translate-y-0.5 hover:bg-slate-800">
            <Zap className="h-4 w-4" />
            New time entry
          </button>
        </div>

        {/* Productivity Metrics */}
        {loadingWorklogs ? (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {metricSkeletons.map((_, index) => (
              <div key={index} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : worklogError ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            <p className="font-semibold">We couldn't load productivity signals.</p>
            <p className="mt-1">{worklogError}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-600 shadow-sm transition hover:bg-rose-100"
            >
              Try again
            </button>
          </div>
        ) : productivitySignals.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {productivitySignals.map((signal) => (
              <div key={signal.label} className="rounded-2xl border border-slate-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{signal.label}</p>
                <div className="mt-4 flex items-baseline gap-3">
                  <span className="text-3xl font-semibold">{signal.value}</span>
                  <span className={`text-xs font-semibold uppercase tracking-wide ${signal.toneClass}`}>{signal.supporting}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
            No productivity signals available yet.
          </div>
        )}
      </header>

      {/* Worklogs Table */}
      <section className="rounded-3xl border border-slate-200 p-6 shadow-sm">
        <header className="flex flex-col gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Recent time entries</h2>
            <p className="text-sm text-slate-500">Synced from recent task activity across squads</p>
          </div>
          <div className="rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {loadingWorklogs ? 'Loading…' : `${worklogRows.length} item${worklogRows.length === 1 ? '' : 's'}`}
          </div>
        </header>

        {loadingWorklogs ? (
          <div className="mt-6 space-y-3">
            {skeletonPlaceholders.map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : worklogError ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            <p className="font-semibold">We couldn't load recent time entries.</p>
            <p className="mt-1">{worklogError}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-600 shadow-sm transition hover:bg-rose-100"
            >
              Try again
            </button>
          </div>
        ) : worklogRows.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            No recent time entries yet. Sync your integrations to populate this view.
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Updated</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Project</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Task</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {worklogRows.map((task) => {
                  const statusToken = statusTokens[task.status] ?? statusTokens.todo;
                  const priorityToken = task.priority ? priorityTokens[task.priority] ?? priorityTokens.medium : null;

                  return (
                    <tr key={task.id} className="transition hover:bg-slate-50">
                      <td className="px-6 py-4 text-sm text-slate-600">{formatTaskTimestamp(task.updatedAt)}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-slate-900">{task.projectName ?? '—'}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">{task.title}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${statusToken.badgeClass}`}>
                          {toTitle(task.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {priorityToken ? (
                          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${priorityToken.badgeClass}`}>
                            {toTitle(task.priority ?? '')}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detailed Notifications */}
      <section className="rounded-3xl border border-slate-200 p-6 shadow-sm">
        <header className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Detailed notifications</h2>
            <p className="text-sm text-slate-500">Track blockers, feedback, and overages surfaced from synced worklogs.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {loadingNotifications
              ? 'Loading...'
              : `${updatesCount} update${updatesCount === 1 ? '' : 's'}${
                  unreadCount > 0 ? ` · ${unreadCount} unread` : ''
                }`}
          </span>
        </header>

        {loadingNotifications ? (
          <div className="mt-6 space-y-4">
            {skeletonPlaceholders.map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : notificationError ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            <p className="font-semibold">We couldn't load worklog notifications.</p>
            <p className="mt-1">{notificationError}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-600 shadow-sm transition hover:bg-rose-100"
            >
              Try again
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            You're all caught up. We'll surface new worklog notifications here as they arrive.
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {notifications.map((notification) => {
              const token = toneTokens[notification.tone];
              const Icon = token.icon;

              return (
                <li
                  key={notification.id}
                  className={`rounded-2xl border ${token.borderClass} bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                    notification.read ? '' : 'ring-2 ring-blue-200'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-1 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 ${token.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className={`text-sm font-semibold ${token.accent}`}>{notification.title}</p>
                          {!notification.read && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-blue-600">
                              New
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{notification.description}</p>
                        {notification.link && (
                          <a
                            href={notification.link}
                            className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            View details
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-start">
                      <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${token.badgeClass}`}>
                        {token.badgeLabel}
                      </span>
                      <time className="text-xs text-slate-400" dateTime={notification.timestamp}>
                        {notification.timestampLabel}
                      </time>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
