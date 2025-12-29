'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ClipboardList,
  Clock3,
  Eye,
  Gauge,
  Loader2,
  Star,
  Users,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type VelocityPoint = { date: string; label: string; completed: number };
type WorkloadSlice = { status: 'todo' | 'in_progress' | 'review' | 'done'; count: number };
type PerformanceSummary = {
  completed7d: number;
  avgCycleTimeDays: number | null;
  reviewCount: number;
  overdueCount: number;
  urgentCount: number;
};
type PerformanceResponse = {
  role: string;
  range: { start: string; end: string };
  summary: PerformanceSummary;
  quality: { reviewPending: number; overdue: number; urgent: number };
  velocityTrend: VelocityPoint[];
  workloadBreakdown: WorkloadSlice[];
  priorityFlow: { priority: string; completed: number }[];
  teamLeaderboard: { id: string; name: string; completedRecent: number; open: number; inReview: number }[];
  engineerFocus: { nextDue: { id: string; title: string; status: string; dueDate: string | null } | null } | null;
};

type ProjectOption = { id: string; name: string; code: string | null };

const STATUS_META: Record<WorkloadSlice['status'], { label: string; tone: string }> = {
  todo: { label: 'Pending', tone: 'text-slate-600' },
  in_progress: { label: 'Started', tone: 'text-slate-600' },
  review: { label: 'In review', tone: 'text-slate-600' },
  done: { label: 'Done', tone: 'text-emerald-600' },
};

const formatNumber = (value: number) => new Intl.NumberFormat('en-US').format(value);
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const msPerDay = 1000 * 60 * 60 * 24;

const formatRange = (start?: string, end?: string) => {
  if (!start || !end) return '—';
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return '—';
  const opts: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    year: startDate.getFullYear() !== endDate.getFullYear() ? 'numeric' : undefined,
  };
  return `${startDate.toLocaleDateString(undefined, opts)} – ${endDate.toLocaleDateString(undefined, opts)}`;
};

const ProgressDial = ({ percent }: { percent: number }) => {
  const safe = Number.isFinite(percent) ? clamp(percent, 0, 100) : 0;
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  return (
    <div className="relative h-32 w-32">
      <svg viewBox="0 0 140 140" className="h-full w-full">
        <circle cx="70" cy="70" r={radius} stroke="#EDF2F7" strokeWidth="12" fill="none" />
        <circle
          cx="70"
          cy="70"
          r={radius}
          stroke="#3B82F6"
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 70 70)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold text-slate-900">{Math.round(safe)}%</span>
        <span className="text-xs uppercase tracking-wide text-slate-400">complete</span>
      </div>
    </div>
  );
};

const BurnDownChart = ({ scope, points }: { scope: number; points: VelocityPoint[] }) => {
  if (!scope || !points.length) {
    return <p className="text-sm text-slate-500">No burn-down data captured yet.</p>;
  }

  const denominator = Math.max(points.length - 1, 1);
  const planned = points.map((_, index) => Math.max(scope - (scope * index) / denominator, 0));
  let cumulative = 0;
  const actual = points.map((point) => {
    cumulative += point.completed;
    return Math.max(scope - cumulative, 0);
  });

  const width = 640;
  const height = 240;
  const padding = 32;
  const maxY = Math.max(scope, 1);

  const toPath = (series: number[]) =>
    series
      .map((value, index) => {
        const x = padding + (index / denominator) * (width - padding * 2);
        const y = padding + ((maxY - value) / maxY) * (height - padding * 2);
        return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const plannedPath = toPath(planned);
  const actualPath = toPath(actual);
  const areaPath = `${actualPath} L ${width - padding} ${height - padding} L ${padding} ${height - padding} Z`;

  return (
    <div className="space-y-6">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
        <defs>
          <linearGradient id="actual-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={width} height={height} fill="white" />
        <g stroke="#E2E8F0" strokeWidth={1}>
          {Array.from({ length: maxY + 1 }, (_, tick) => (
            <line
              key={tick}
              x1={padding}
              y1={padding + ((maxY - tick) / maxY) * (height - padding * 2)}
              x2={width - padding}
              y2={padding + ((maxY - tick) / maxY) * (height - padding * 2)}
              strokeDasharray="4 4"
            />
          ))}
        </g>
        <path d={areaPath} fill="url(#actual-area)" />
        <path d={plannedPath} fill="none" stroke="#CBD5F5" strokeWidth={3} strokeLinecap="round" />
        <path d={actualPath} fill="none" stroke="#0EA5E9" strokeWidth={3} strokeLinecap="round" />
        {actual.map((value, index) => {
          const x = padding + (index / denominator) * (width - padding * 2);
          const y = padding + ((maxY - value) / maxY) * (height - padding * 2);
          return <circle key={points[index].label} cx={x} cy={y} r={5} fill="#0EA5E9" />;
        })}
      </svg>
      <div className="flex items-center justify-between text-xs text-slate-500">
        {points.map((point, index) => (
          <span key={point.label || index} className="flex-1 text-center">
            {point.label || new Date(point.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
        ))}
      </div>
    </div>
  );
};

export default function PerformancePage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [performance, setPerformance] = useState<PerformanceResponse | null>(null);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setProjects([]);
      setSelectedProjectId(null);
      return;
    }

    const controller = new AbortController();

    const loadProjects = async () => {
      setProjectsLoading(true);
      setProjectsError(null);
      try {
        const response = await fetch(`${API_BASE}/api/projects`, {
          credentials: 'include',
          signal: controller.signal,
        });
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(payload.message || 'Unable to load projects');
        }
        const payload = await response.json();
        const mapped: ProjectOption[] = Array.isArray(payload.data)
          ? payload.data
              .filter((project: any) => project?.id !== undefined && project?.id !== null)
              .map((project: any) => ({
                id: String(project.id),
                name: project.name ?? project.code ?? 'Untitled project',
                code: project.code ?? null,
              }))
          : [];
        setProjects(mapped);
        setSelectedProjectId((current) => {
          if (current && mapped.some((project) => project.id === current)) {
            return current;
          }
          if (!current && mapped.length === 1) {
            return mapped[0].id;
          }
          return current ?? null;
        });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error(err);
        setProjectsError(err instanceof Error ? err.message : 'Unable to load projects');
        setProjects([]);
      } finally {
        setProjectsLoading(false);
      }
    };

    loadProjects();
    return () => controller.abort();
  }, [authLoading, user]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setPerformance(null);
      setLoading(false);
      setError(
        isAuthenticated ? 'Unable to resolve your account session.' : 'Please sign in to view performance insights.'
      );
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        const trimmedId = selectedProjectId?.trim();
        if (trimmedId) {
          params.set('projectId', trimmedId);
        }
        const response = await fetch(`${API_BASE}/api/dashboard/performance${params.size ? `?${params.toString()}` : ''}`,
        {
          credentials: 'include',
          signal: controller.signal,
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.message || 'Unable to load performance data');
        }
        const body = await response.json();
        setPerformance(body.data as PerformanceResponse);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error(err);
        setError(err instanceof Error ? err.message : 'Unable to load performance data');
      } finally {
        setLoading(false);
      }
    };

    load();
    return () => controller.abort();
  }, [authLoading, isAuthenticated, selectedProjectId, user]);

  const statusCounts = useMemo(() => {
    const base = { todo: 0, in_progress: 0, review: 0, done: 0 } as Record<WorkloadSlice['status'], number>;
    if (!performance) return base;
    return performance.workloadBreakdown.reduce((acc, slice) => {
      acc[slice.status] = slice.count;
      return acc;
    }, { ...base });
  }, [performance]);

  const totalScope = useMemo(
    () => statusCounts.todo + statusCounts.in_progress + statusCounts.review + statusCounts.done,
    [statusCounts]
  );

  const progressPercent = useMemo(
    () => (totalScope ? (statusCounts.done / totalScope) * 100 : 0),
    [statusCounts.done, totalScope]
  );

  const cycleStats = useMemo(() => {
    if (!performance) {
      return { idealPending: 0, backlog: 0, rangeLabel: '—' };
    }

    const start = new Date(performance.range.start);
    const end = new Date(performance.range.end);
    const safeStart = Number.isNaN(start.getTime()) ? new Date() : start;
    const safeEnd = Number.isNaN(end.getTime()) ? safeStart : end;
    const totalDays = Math.max(Math.round((safeEnd.getTime() - safeStart.getTime()) / msPerDay) + 1, 1);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const current = clamp(today.getTime(), safeStart.getTime(), safeEnd.getTime());
    const elapsed = clamp(Math.round((current - safeStart.getTime()) / msPerDay), 0, totalDays);

    const idealPending = Math.max(Math.round(totalScope - (totalScope * elapsed) / totalDays), 0);
    const backlog = Math.max(totalScope - statusCounts.done, 0);

    return {
      idealPending,
      backlog,
      rangeLabel: formatRange(performance.range.start, performance.range.end),
    };
  }, [performance, statusCounts.done, totalScope]);

  const breakdownItems = useMemo(
    () => [
      { label: "Today's ideal pending", value: cycleStats.idealPending, tone: 'text-emerald-500' },
      { label: STATUS_META.todo.label, value: statusCounts.todo, tone: STATUS_META.todo.tone },
      { label: STATUS_META.in_progress.label, value: statusCounts.in_progress, tone: STATUS_META.in_progress.tone },
      { label: 'Scope', value: totalScope, tone: 'text-slate-700' },
    ],
    [cycleStats.idealPending, statusCounts.in_progress, statusCounts.todo, totalScope]
  );

  const otherGroups = useMemo(
    () => [
      { label: STATUS_META.done.label, value: statusCounts.done },
      { label: 'Unstarted', value: statusCounts.todo },
      { label: 'Backlog', value: Math.max(cycleStats.backlog - statusCounts.todo, 0) },
    ],
    [cycleStats.backlog, statusCounts.done, statusCounts.todo]
  );

  const trailingBy = useMemo(
    () => Math.max(statusCounts.todo + statusCounts.in_progress + statusCounts.review - cycleStats.idealPending, 0),
    [cycleStats.idealPending, statusCounts.in_progress, statusCounts.review, statusCounts.todo]
  );

  const burnDownPoints = useMemo(() => performance?.velocityTrend ?? [], [performance]);

  const cycleGroups = useMemo(() => {
    if (!performance) return [] as {
      heading: string;
      countLabel: string;
      accent: string;
      indicator: string;
      rows: {
        title: string;
        progress: string;
        meta: string;
        range: string;
        stats: { icon: typeof ClipboardList; label: string }[];
      }[];
    }[];

    const contributors = performance.teamLeaderboard.length;
    const active = {
      heading: 'Active cycle',
      countLabel: formatNumber(totalScope),
      accent: 'text-sky-500',
      indicator: 'bg-sky-100 text-sky-500 border-sky-200',
      rows: [
        {
          title: 'Cycle momentum',
          progress: `${Math.round(progressPercent)}%`,
          meta: `In progress ${formatNumber(statusCounts.in_progress)} · In review ${formatNumber(statusCounts.review)}`,
          range: cycleStats.rangeLabel,
          stats: [
            { icon: ClipboardList, label: `${formatNumber(totalScope)} scope` },
            {
              icon: Users,
              label: contributors ? `${formatNumber(contributors)} contributors` : 'No team data',
            },
          ],
        },
      ],
    };

    const recent = {
      heading: 'Completed lately',
      countLabel: formatNumber(performance.summary.completed7d),
      accent: 'text-emerald-500',
      indicator: 'bg-emerald-100 text-emerald-500 border-emerald-200',
      rows: [
        {
          title: 'Shipments last 7 days',
          progress: formatNumber(performance.summary.completed7d),
          meta: `Avg cycle ${performance.summary.avgCycleTimeDays ?? '—'} days · Urgent ${formatNumber(
            performance.summary.urgentCount
          )}`,
          range: 'Last 7 days',
          stats: [
            { icon: ClipboardList, label: `${formatNumber(performance.summary.reviewCount)} reviews pending` },
            { icon: Star, label: `${formatNumber(performance.summary.overdueCount)} overdue` },
          ],
        },
      ],
    };

    return [active, recent];
  }, [cycleStats.rangeLabel, performance, progressPercent, statusCounts.in_progress, statusCounts.review, totalScope]);

  const selectedProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return projects.find((project) => project.id === selectedProjectId) ?? null;
  }, [projects, selectedProjectId]);

  const headerTitle = useMemo(() => {
    if (!performance) return 'Delivery cycle';
    const roleCopy: Record<string, string> = {
      admin: 'Org-wide delivery cycle',
      project_manager: 'Project delivery cycle',
      engineer: 'Your delivery cycle',
    };
    if (selectedProject) {
      const codeSuffix = selectedProject.code ? ` (${selectedProject.code})` : '';
      return `${selectedProject.name}${codeSuffix} delivery cycle`;
    }
    return roleCopy[performance.role] || 'Delivery cycle';
  }, [performance, selectedProject]);

  const headerDescription = useMemo(() => {
    if (!performance) {
      return 'Monitor work momentum and burn-down progress across your current time range.';
    }
    const base = `Tracking ${formatNumber(totalScope)} work items across ${cycleStats.rangeLabel.toLowerCase()} with ${formatNumber(
      performance.summary.completed7d
    )} shipped in the last week.`;
    if (selectedProject) {
      return `${selectedProject.name}: ${base}`;
    }
    return base;
  }, [cycleStats.rangeLabel, performance, selectedProject, totalScope]);

  if (authLoading || loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-6">
        <div className="flex items-center gap-3 rounded-full border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-500" /> Loading performance pulse…
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-6">
        <div className="max-w-md text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-6 text-2xl font-semibold text-slate-900">Performance data unavailable</h1>
          <p className="mt-3 text-sm text-slate-500">{error}</p>
        </div>
      </main>
    );
  }

  if (!performance) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-6">
        <div className="max-w-md text-center">
          <Gauge className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-6 text-2xl font-semibold text-slate-900">No momentum tracked yet</h1>
          <p className="mt-3 text-sm text-slate-500">Start logging work to unlock delivery analytics.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white px-6 pb-16 pt-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <ProgressDial percent={progressPercent} />
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-sky-500">Currently active cycle</p>
              <h1 className="mt-2 text-2xl font-semibold text-slate-900">{headerTitle}</h1>
              <p className="mt-3 max-w-md text-sm text-slate-500">{headerDescription}</p>
            </div>
          </div>
          <div className="flex flex-col items-start gap-3 text-sm text-slate-500 sm:items-end">
            <div className="flex w-full flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-400">Project focus</label>
              <div className="relative inline-flex">
                <select
                  value={selectedProjectId ?? ''}
                  onChange={(event) => {
                    const { value } = event.target;
                    setSelectedProjectId(value || null);
                  }}
                  disabled={projectsLoading || !projects.length}
                  className="appearance-none rounded-full border border-slate-200 px-4 py-2 pr-9 text-sm font-semibold text-slate-600 transition focus:border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  <option value="">All projects</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                      {project.code ? ` (${project.code})` : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                {projectsLoading && (
                  <Loader2 className="pointer-events-none absolute right-10 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-sky-400" />
                )}
              </div>
            </div>
            {projectsError ? (
              <p className="text-xs font-semibold text-rose-500">{projectsError}</p>
            ) : null}
            <div className="flex items-center gap-2">
              <button className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-500 transition hover:border-slate-300">
                Export cycle report
              </button>
              <button className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-500 transition hover:border-slate-300">
                Share dashboard
              </button>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Clock3 className="h-3.5 w-3.5" /> {cycleStats.rangeLabel}
            </span>
          </div>
        </header>

        <section className="grid gap-8 lg:grid-cols-[300px_auto]">
          <aside className="space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Breakdown of this cycle’s work items</p>
              <p className="text-sm font-semibold text-rose-500">Trailing by {formatNumber(trailingBy)} work items</p>
              <dl className="space-y-3">
                {breakdownItems.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3"
                  >
                    <dt className="text-sm text-slate-500">{item.label}</dt>
                    <dd className={`text-base font-semibold ${item.tone}`}>{formatNumber(item.value)}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Other stategroups</p>
              <ul className="space-y-2 text-sm text-slate-600">
                {otherGroups.map((group) => (
                  <li
                    key={group.label}
                    className="flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3"
                  >
                    <span>{group.label}</span>
                    <span className="font-semibold text-slate-900">{formatNumber(group.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <article className="space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-semibold text-slate-900">Work Items by stategroups on chart</h2>
              <div className="flex items-center gap-2">
                <button className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-500 transition hover:border-slate-300">
                  Burn-down <ChevronDown className="h-4 w-4" />
                </button>
                <button className="inline-flex items-center justify-center rounded-full border border-slate-200 p-2 text-slate-500 transition hover:border-slate-300">
                  <Eye className="h-4 w-4" />
                </button>
              </div>
            </header>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6">
              <BurnDownChart scope={totalScope} points={burnDownPoints} />
            </div>
          </article>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Cycle timeline</h2>
          <div className="space-y-3">
            {cycleGroups.map((group) => (
              <div key={group.heading} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold uppercase tracking-wide ${group.indicator}`}>
                      {group.countLabel}
                    </span>
                    <p className="text-sm font-semibold text-slate-900">
                      <span className={group.accent}>{group.heading}</span>
                    </p>
                  </div>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </div>

                <div className="divide-y divide-slate-100 bg-white">
                  {group.rows.map((row) => (
                    <div key={row.title} className="grid gap-4 px-5 py-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-500">
                          {row.progress}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{row.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                            <span>{row.meta}</span>
                            {row.stats.map((stat) => (
                              <span key={stat.label} className="inline-flex items-center gap-1 text-slate-500">
                                <stat.icon className="h-3.5 w-3.5" /> {stat.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {row.range}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
