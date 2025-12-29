'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Clock3,
  Gauge,
  Loader2,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type VelocityPoint = {
  date: string;
  label: string;
  completed: number;
};

type WorkloadSlice = {
  status: 'todo' | 'in_progress' | 'review' | 'done';
  count: number;
};

type PrioritySlice = {
  priority: 'urgent' | 'high' | 'medium' | 'low';
  completed: number;
};

type LeaderboardRow = {
  id: string;
  name: string;
  completedRecent: number;
  open: number;
  inReview: number;
};

type EngineerFocus = {
  nextDue: {
    id: string;
    title: string;
    status: string;
    dueDate: string | null;
  } | null;
};

type PerformanceSummary = {
  completed7d: number;
  avgCycleTimeDays: number | null;
  reviewCount: number;
  overdueCount: number;
  urgentCount: number;
};

type PerformanceResponse = {
  role: 'admin' | 'project_manager' | 'engineer';
  range: { start: string; end: string };
  summary: PerformanceSummary;
  quality: {
    reviewPending: number;
    overdue: number;
    urgent: number;
  };
  velocityTrend: VelocityPoint[];
  workloadBreakdown: WorkloadSlice[];
  priorityFlow: PrioritySlice[];
  teamLeaderboard: LeaderboardRow[];
  engineerFocus: EngineerFocus | null;
};

const statusCopy: Record<WorkloadSlice['status'], { label: string; tone: string }> = {
  todo: { label: 'To do', tone: 'bg-slate-100 text-slate-600' },
  in_progress: { label: 'In progress', tone: 'bg-sky-100 text-sky-600' },
  review: { label: 'In review', tone: 'bg-amber-100 text-amber-600' },
  done: { label: 'Done', tone: 'bg-emerald-100 text-emerald-600' },
};

const priorityCopy: Record<PrioritySlice['priority'], { label: string; tone: string }> = {
  urgent: { label: 'Urgent', tone: 'bg-rose-100 text-rose-600' },
  high: { label: 'High', tone: 'bg-orange-100 text-orange-600' },
  medium: { label: 'Medium', tone: 'bg-indigo-100 text-indigo-600' },
  low: { label: 'Low', tone: 'bg-slate-100 text-slate-600' },
};

const formatRange = (start: string, end: string) => {
  const startDate = start ? new Date(start) : null;
  const endDate = end ? new Date(end) : null;
  if (!startDate || !endDate || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return 'Last seven days';
  }
  const startLabel = startDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const endLabel = endDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${startLabel} – ${endLabel}`;
};

const VelocityChart = ({ data }: { data: VelocityPoint[] }) => {
  if (!data.length) {
    return <p className="text-sm text-slate-500">No completed work captured during this window.</p>;
  }

  const width = 520;
  const height = 200;
  const paddingX = 24;
  const paddingY = 24;
  const usableWidth = width - paddingX * 2;
  const usableHeight = height - paddingY * 2;
  const maxCompleted = Math.max(...data.map((point) => point.completed), 1);

  const points = data.map((point, index) => {
    const x = paddingX + (index / Math.max(data.length - 1, 1)) * usableWidth;
    const y = paddingY + (1 - point.completed / maxCompleted) * usableHeight;
    return { x, y, label: point.label, value: point.completed };
  });

  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');

  const areaPath = `${['M', points[0].x, height - paddingY].join(' ')} L ${path.slice(2)} L ${
    points[points.length - 1].x
  } ${height - paddingY} Z`;

  return (
    <div className="space-y-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
        <defs>
          <linearGradient id="velocity-gradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={width} height={height} fill="white" />
        <path d={areaPath} fill="url(#velocity-gradient)" />
        <path d={path} fill="none" stroke="#6366F1" strokeWidth={2.4} strokeLinecap="round" />
        {points.map((point) => (
          <g key={point.label}>
            <circle cx={point.x} cy={point.y} r={4} fill="#6366F1" />
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-between text-xs uppercase tracking-wide text-slate-400">
        {points.map((point) => (
          <div key={point.label} className="flex-1 text-center">
            <p className="font-semibold text-slate-500">{point.label}</p>
            <p className="mt-1 text-[11px] text-slate-400">{point.value} completed</p>
          </div>
        ))}
      </div>
    </div>
  );
};

const WorkloadMeter = ({ data }: { data: WorkloadSlice[] }) => {
  const total = data.reduce((acc, slice) => acc + slice.count, 0) || 1;
  return (
    <div className="space-y-4">
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
        {data.map((slice) => {
          const width = `${Math.round((slice.count / total) * 100)}%`;
          return (
            <div
              key={slice.status}
              className={`h-full transition-all ${statusCopy[slice.status].tone}`}
              style={{ width }}
            />
          );
        })}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm text-slate-600 md:grid-cols-4">
        {data.map((slice) => (
          <div key={slice.status} className="rounded-2xl border border-slate-200 px-3 py-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {statusCopy[slice.status].label}
            </dt>
            <dd className="mt-1 text-base font-semibold text-slate-800">{slice.count}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

const PriorityPulse = ({ data }: { data: PrioritySlice[] }) => (
  <div className="space-y-4">
    <div className="space-y-3">
      {data.map((slice) => {
        const max = Math.max(...data.map((item) => item.completed), 1);
        const width = slice.completed ? `${Math.max((slice.completed / max) * 100, 8)}%` : '8%';
        return (
          <div key={slice.priority} className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
              <span>{priorityCopy[slice.priority].label}</span>
              <span className="text-slate-500">{slice.completed}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${priorityCopy[slice.priority].tone}`}
                style={{ width }}
              />
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

const QualitativePills = ({ summary }: { summary: PerformanceSummary }) => (
  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
    {[
      {
        title: 'Work shipped (7d)',
        value: summary.completed7d,
        icon: <Zap className="h-5 w-5 text-violet-500" />,
        tone: 'bg-violet-50 text-violet-600',
      },
      {
        title: 'Avg cycle time (days)',
        value: summary.avgCycleTimeDays ?? '—',
        icon: <Clock3 className="h-5 w-5 text-blue-500" />,
        tone: 'bg-sky-50 text-sky-600',
      },
      {
        title: 'Urgent items',
        value: summary.urgentCount,
        icon: <AlertTriangle className="h-5 w-5 text-rose-500" />,
        tone: 'bg-rose-50 text-rose-600',
      },
    ].map((stat) => (
      <article key={stat.title} className="rounded-3xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{stat.title}</p>
          <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${stat.tone}`}>
            {stat.icon}
          </span>
        </div>
        <p className="mt-4 text-3xl font-semibold text-slate-900">{stat.value}</p>
      </article>
    ))}
  </div>
);

const QualityStack = ({
  review,
  overdue,
  urgent,
}: {
  review: number;
  overdue: number;
  urgent: number;
}) => (
  <div className="rounded-3xl border border-slate-200 p-6 shadow-sm">
    <header className="flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Quality watchlist</h2>
        <p className="text-sm text-slate-500">Signals that demand attention before delivery slips.</p>
      </div>
      <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <Activity className="h-3.5 w-3.5" /> realtime pulse
      </span>
    </header>
    <dl className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
      {[{
        label: 'Reviews pending',
        value: review,
        tone: 'bg-amber-100 text-amber-600',
      },
      {
        label: 'Overdue items',
        value: overdue,
        tone: 'bg-rose-100 text-rose-600',
      },
      {
        label: 'Urgent blockers',
        value: urgent,
        tone: 'bg-purple-100 text-purple-600',
      }].map((item) => (
        <div key={item.label} className="rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{item.label}</p>
          <p className="mt-3 text-3xl font-semibold text-slate-900">{item.value}</p>
          <span className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${item.tone}`}>
            {item.value ? 'Action needed' : 'Healthy'}
          </span>
        </div>
      ))}
    </dl>
  </div>
);

const Leaderboard = ({ data }: { data: LeaderboardRow[] }) => (
  <div className="rounded-3xl border border-slate-200 p-6 shadow-sm">
    <header className="flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold">Delivery leaderboard</h2>
        <p className="text-sm text-slate-500">Who is keeping momentum high this week.</p>
      </div>
      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-600">
        <Users className="h-3.5 w-3.5" /> top 6
      </span>
    </header>
    <ul className="mt-6 space-y-3">
      {data.length === 0 ? (
        <li className="text-sm text-slate-500">No team data yet. Encourage teams to log work.</li>
      ) : (
        data.map((member) => (
          <li
            key={member.id}
            className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">{member.name || 'Unnamed teammate'}</p>
              <p className="text-xs text-slate-500">{member.completedRecent} shipped · {member.open} active · {member.inReview} in review</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {member.completedRecent || 0} pts
            </span>
          </li>
        ))
      )}
    </ul>
  </div>
);

const EngineerNextUp = ({ focus }: { focus: EngineerFocus }) => {
  const next = focus.nextDue;
  return (
    <div className="rounded-3xl border border-slate-200 p-6 shadow-sm">
      <header className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Your next delivery</h2>
        <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Target className="h-3.5 w-3.5" /> focus lane
        </span>
      </header>
      {next ? (
        <div className="mt-6 space-y-2">
          <p className="text-sm font-semibold text-slate-900">{next.title}</p>
          <p className="text-xs uppercase tracking-wide text-slate-400">Status: {next.status.replace(/_/g, ' ')}</p>
          <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
            Due {next.dueDate ? new Date(next.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'soon'}
          </div>
        </div>
      ) : (
        <p className="mt-6 text-sm text-slate-500">No deadlines on the horizon. Coordinate with your lead to pull new work.</p>
      )}
    </div>
  );
};

export default function PerformancePage() {
  const {
    user,
    isAdmin,
    isProjectManager,
    isEngineer,
    isLoading: authLoading,
    isAuthenticated,
  } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [performance, setPerformance] = useState<PerformanceResponse | null>(null);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!user) {
      setPerformance(null);
      setLoading(false);
      setError(
        isAuthenticated ? 'Unable to resolve your account session.' : 'Please sign in to view performance insights.'
      );
      return;
    }

    const controller = new AbortController();

    const fetchPerformance = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE}/api/dashboard/performance`, {
          credentials: 'include',
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load performance data');
        }

        const data = await response.json();
        setPerformance(data.data as PerformanceResponse);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error(err);
        setError(err instanceof Error ? err.message : 'Unexpected error loading performance metrics');
      } finally {
        setLoading(false);
      }
    };

    fetchPerformance();

    return () => {
      controller.abort();
    };
  }, [authLoading, user, isAuthenticated]);

  const workloadData = useMemo(() => {
    if (!performance) return [] as WorkloadSlice[];
    const statusOrder: WorkloadSlice['status'][] = ['todo', 'in_progress', 'review', 'done'];
    const map = new Map(performance.workloadBreakdown.map((slice) => [slice.status, slice.count]));
    return statusOrder.map((status) => ({ status, count: map.get(status) ?? 0 }));
  }, [performance]);

  const priorityData = useMemo(() => {
    if (!performance) return [] as PrioritySlice[];
    const priorityOrder: PrioritySlice['priority'][] = ['urgent', 'high', 'medium', 'low'];
    const map = new Map(performance.priorityFlow.map((slice) => [slice.priority, slice.completed]));
    return priorityOrder.map((priority) => ({ priority, completed: map.get(priority) ?? 0 }));
  }, [performance]);

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <div className="flex items-center gap-3 rounded-full border border-slate-200 px-5 py-3 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Verifying your workspace access
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <div className="flex items-center gap-3 rounded-full border border-slate-200 px-5 py-3 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading live performance signals
        </div>
      </div>
    );
  }

  if (error || !performance) {
    return (
      <div className="min-h-[60vh] bg-white">
        <div className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-rose-200 bg-rose-50/30 px-6 py-10 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-500" />
          <h1 className="text-xl font-semibold text-rose-700">We couldn’t load performance right now</h1>
          <p className="text-sm text-rose-600">{error ?? 'Try again shortly.'}</p>
        </div>
      </div>
    );
  }

  const rangeLabel = formatRange(performance.range.start, performance.range.end);
  const roleLabel = isAdmin ? 'Admin' : isProjectManager ? 'Project leadership' : 'Engineer';

  return (
    <div className="space-y-12 bg-white text-slate-900">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-500">
            <Target className="h-3.5 w-3.5" /> {roleLabel} view
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {rangeLabel}
          </span>
        </div>
        <h1 className="text-3xl font-semibold">Decode performance signals</h1>
        <p className="max-w-2xl text-sm text-slate-500">
          Track delivery velocity, looming risk, and focus areas in real time. Data is tailored to your role so you can take the next best action.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-3xl border border-slate-200 p-6 shadow-sm">
            <header className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Velocity trend</h2>
                <p className="text-sm text-slate-500">Completed work over the past seven days.</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Gauge className="h-3.5 w-3.5" /> {performance.summary.completed7d} shipped
              </span>
            </header>
            <div className="mt-6">
              <VelocityChart data={performance.velocityTrend} />
            </div>
          </div>

          <QualitativePills summary={performance.summary} />

          <div className="rounded-3xl border border-slate-200 p-6 shadow-sm">
            <header className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Workload mix</h2>
                <p className="text-sm text-slate-500">How the current queue is distributed by status.</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Activity className="h-3.5 w-3.5" /> realtime mix
              </span>
            </header>
            <div className="mt-6">
              <WorkloadMeter data={workloadData} />
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 p-6 shadow-sm">
            <header className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Priority pulse</h2>
                <p className="text-sm text-slate-500">Recently completed work by priority band.</p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Award className="h-3.5 w-3.5" /> outcomes
              </span>
            </header>
            <div className="mt-6">
              <PriorityPulse data={priorityData} />
            </div>
          </div>
        </div>

        <aside className="space-y-6">
          <QualityStack
            review={performance.quality.reviewPending}
            overdue={performance.quality.overdue}
            urgent={performance.quality.urgent}
          />

          {isEngineer && performance.engineerFocus ? (
            <EngineerNextUp focus={performance.engineerFocus} />
          ) : (
            <Leaderboard data={performance.teamLeaderboard} />
          )}
        </aside>
      </section>
    </div>
  );
}
