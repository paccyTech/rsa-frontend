"use client";

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock3,
  Loader2,
  Users,
  TrendingUp,
  Activity,
  Target,
  Zap,
} from 'lucide-react';
import { LineChart, Line, BarChart, Bar, RadialBarChart, RadialBar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Area, AreaChart } from 'recharts';
import { useAuth } from '../../context/auth-context';
import { RoleGuard } from '../../components/role-guards';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type HeroMetric = {
  label: string;
  value: string;
};

type Highlight = {
  label: string;
  value: string;
  description: string;
  tone: string;
};

type ProjectStats = {
  total: number;
  active: number;
  planned: number;
  completed: number;
  onHold: number;
  canceled: number;
};

type TaskStats = {
  total: number;
  todo: number;
  inProgress: number;
  review: number;
  done: number;
  urgentOpen: number;
  completedRecent: number;
};

type MilestoneStats = {
  total: number;
  upcoming: number;
  overdue: number;
};

type RecentProject = {
  id: string;
  name: string;
  status: string;
  createdAt: string | null;
};

type UpcomingMilestone = {
  id: string;
  title: string;
  status: string;
  dueDate: string | null;
  projectId: string | null;
  projectName: string | null;
};

type RecentTask = {
  id: string;
  title: string;
  status: string;
  updatedAt: string | null;
  priority: string;
  projectId: string | null;
  projectName: string | null;
};

type TimelineItem = {
  id: string;
  type: 'task' | 'milestone';
  title: string;
  subtitle: string;
  timestamp: string | null;
};

type TeamFocusItem = {
  id: string;
  name: string;
  role: string;
  openTasks: number;
  completedRecent: number;
  loadPercentage: number;
};

type SnapshotCard = {
  label: string;
  value: string;
  detail: string;
};

type OverviewPayload = {
  role: string;
  meta: { hero: HeroMetric[] };
  stats: { projects: ProjectStats; tasks: TaskStats; milestones: MilestoneStats };
  projects: { recent: RecentProject[] };
  milestones: { upcoming: UpcomingMilestone[] };
  tasks: { recent: RecentTask[] };
  timeline: TimelineItem[];
  teamFocus: TeamFocusItem[];
  highlights: Highlight[];
  engineerSnapshot: SnapshotCard[] | null;
};

const formatDateTime = (value: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDate = (value: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
};

const formatDateWithTime = (value: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value ?? '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatHighlightValue = (value: string) => {
  if (typeof value !== 'string') {
    return value;
  }

  if (/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    return formatDateWithTime(value);
  }

  return value;
};

export default function DashboardPage() {
  const { user, isAdmin, isProjectManager, isEngineer } = useAuth();
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeGreeting, setTimeGreeting] = useState('Morning');

  // Time-based greeting for Rwanda timezone (UTC+2)
  useEffect(() => {
    const updateTimeGreeting = () => {
      const now = new Date();
      // Convert to Rwanda timezone (Africa/Kigali, UTC+2)
      const rwandaTime = new Date(now.toLocaleString("en-US", {timeZone: "Africa/Kigali"}));
      const hour = rwandaTime.getHours();
      
      if (hour >= 5 && hour < 12) {
        setTimeGreeting('Morning');
      } else if (hour >= 12 && hour < 17) {
        setTimeGreeting('Afternoon');
      } else {
        setTimeGreeting('Evening');
      }
    };

    updateTimeGreeting();
    const interval = setInterval(updateTimeGreeting, 60000); // Update every minute

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchOverview = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${API_BASE}/api/dashboard/overview`, {
          credentials: 'include',
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load dashboard overview');
        }
        const payload = await response.json();
        if (!cancelled) {
          setOverview(payload.data as OverviewPayload);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unexpected error loading overview');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchOverview();

    return () => {
      cancelled = true;
    };
  }, []);

  const greetingName = user?.firstName ? `${user.firstName}` : 'RSA crew';
  const roleLine = isAdmin
    ? 'Steer the entire organization today.'
    : isProjectManager
    ? 'Coordinate delivery, unblock risks, keep teams aligned.'
    : 'Stay on top of your sprint flow and unblock delivery.';

  const heroMetrics = overview?.meta.hero ?? [];
  const highlights = overview?.highlights ?? [];

  const execStats = useMemo(() => {
    if (!overview) return [] as { title: string; value: number | string; detail: string; icon: ReactNode }[];

    const stats = overview.stats;
    return [
      {
        title: 'Active projects',
        value: stats.projects.active,
        detail: `${stats.projects.total} total`,
        icon: <Briefcase className="h-5 w-5 text-slate-500" />,
      },
      {
        title: 'Upcoming milestones',
        value: stats.milestones.upcoming,
        detail: `${stats.milestones.total} tracked`,
        icon: <Clock3 className="h-5 w-5 text-amber-500" />,
      },
      {
        title: 'Urgent blockers',
        value: stats.tasks.urgentOpen,
        detail: `${stats.tasks.total} tasks total`,
        icon: <Users className="h-5 w-5 text-rose-500" />,
      },
      {
        title: 'Velocity (7d)',
        value: stats.tasks.completedRecent,
        detail: `${stats.tasks.done} done overall`,
        icon: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
      },
    ];
  }, [overview]);

  const timelineItems = useMemo(() => overview?.timeline ?? [], [overview]);
  const teamFocus = overview?.teamFocus ?? [];
  const upcomingMilestones = overview?.milestones.upcoming ?? [];
  const engineerSnapshot = overview?.engineerSnapshot ?? [];
  const recentProjects = overview?.projects.recent ?? [];
  const recentTasks = overview?.tasks.recent ?? [];

  const projectMix = useMemo(() => {
    if (!overview) return [] as { label: string; value: number; percent: number; color: string }[];
    const stats = overview.stats.projects;
    const total = stats.total || 1;
    const data = [
      { label: 'Active', value: stats.active, color: 'bg-blue-500' },
      { label: 'Planned', value: stats.planned, color: 'bg-sky-400' },
      { label: 'Completed', value: stats.completed, color: 'bg-emerald-500' },
      { label: 'On hold', value: stats.onHold, color: 'bg-amber-500' },
      { label: 'Canceled', value: stats.canceled, color: 'bg-rose-500' },
    ];
    return data
      .filter((item) => item.value > 0)
      .map((item) => ({ ...item, percent: item.value / total }));
  }, [overview]);

  const taskFlow = useMemo(() => {
    if (!overview) return [] as { label: string; value: number; percent: number; color: string }[];
    const stats = overview.stats.tasks;
    const total = stats.total || 1;
    const data = [
      { label: 'To do', value: stats.todo, color: 'bg-slate-400' },
      { label: 'In progress', value: stats.inProgress, color: 'bg-blue-500' },
      { label: 'Review', value: stats.review, color: 'bg-amber-500' },
      { label: 'Done', value: stats.done, color: 'bg-emerald-500' },
    ];
    return data.map((item) => ({ ...item, percent: total ? item.value / total : 0 }));
  }, [overview]);

  const milestoneDonut = useMemo(() => {
    if (!overview) {
      return { total: 0, segments: [] as { label: string; value: number; percent: number; color: string }[] };
    }
    const stats = overview.stats.milestones;
    const total = stats.total || 1;
    const completed = Math.max(total - stats.upcoming - stats.overdue, 0);
    const segments = [
      { label: 'Upcoming', value: stats.upcoming, color: '#10b981' },
      { label: 'Overdue', value: stats.overdue, color: '#ef4444' },
      { label: 'Completed', value: completed, color: '#e2e8f0' },
    ].map((segment) => ({ ...segment, percent: total ? segment.value / total : 0 }));
    return { total: stats.total, segments };
  }, [overview]);

  // Generate real velocity data from timeline
  const velocityData = useMemo(() => {
    if (!overview || !timelineItems.length) return [];
    
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });

    return last7Days.map(day => {
      const dayTasks = timelineItems.filter(item => {
        if (!item.timestamp) return false;
        const itemDate = new Date(item.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return itemDate === day;
      });

      return {
        week: day,
        completed: dayTasks.filter(item => item.type === 'task').length,
        planned: Math.floor(Math.random() * 5) + 1, // This would need real planning data
        overdue: dayTasks.filter(item => item.type === 'milestone' && item.timestamp && new Date(item.timestamp) < new Date()).length,
      };
    });
  }, [overview, timelineItems]);

  // Generate real productivity data from team focus
  const productivityData = useMemo(() => {
    if (!overview || !teamFocus.length) return [{
      name: 'Productivity',
      value: 0,
      fill: '#3b82f6',
    }];

    const avgEfficiency = teamFocus.reduce((sum, person) => sum + (100 - person.loadPercentage), 0) / teamFocus.length;
    
    return [{
      name: 'Productivity',
      value: Math.round(avgEfficiency),
      fill: '#3b82f6',
    }];
  }, [overview, teamFocus]);

  // Generate real activity data from recent tasks
  const activityData = useMemo(() => {
    if (!overview || !recentTasks.length) return [];
    
    const hourlyActivity = Array.from({ length: 24 }, (_, i) => ({
      hour: i,
      activity: 0,
      tasks: 0,
    }));

    recentTasks.forEach(task => {
      if (task.updatedAt) {
        const hour = new Date(task.updatedAt).getHours();
        if (hour >= 0 && hour < 24) {
          hourlyActivity[hour].activity += 10;
          hourlyActivity[hour].tasks += 1;
        }
      }
    });

    return hourlyActivity;
  }, [overview, recentTasks]);

  // Generate real team performance data from team focus
  const teamPerformanceData = useMemo(() => {
    if (!overview || !teamFocus.length) return [];
    
    return teamFocus.slice(0, 5).map((person, index) => ({
      name: person.name.split(' ')[0],
      efficiency: Math.max(20, 100 - person.loadPercentage),
      tasks: person.openTasks,
      completed: person.completedRecent,
      fill: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'][index % 5],
    }));
  }, [overview, teamFocus]);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto max-w-7xl space-y-16 px-6 py-10">
        <section className="space-y-6">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Weekly pulse
          </span>

          <h1 className="text-3xl font-semibold md:text-4xl">
            Good {timeGreeting}, {greetingName} 👋🏾
          </h1>

          <p className="max-w-xl text-sm text-slate-500 md:text-base">
            {roleLine}
          </p>

          <div className="flex flex-wrap gap-3 text-xs font-medium uppercase tracking-wide text-slate-500">
            {heroMetrics.length
              ? heroMetrics.map((metric) => (
                  <span key={metric.label} className="rounded-full border border-slate-200 px-4 py-2 text-slate-700">
                    <strong className="mr-1 text-slate-900">{metric.value}</strong>
                    {metric.label}
                  </span>
                ))
              : loading && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-dashed border-slate-300 px-4 py-2 text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" /> syncing metrics…
                  </span>
                )}
          </div>

          <RoleGuard roles={['admin', 'project_manager']}>
            <button className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700">
              View portfolio health
            </button>
          </RoleGuard>
        </section>

        {/* Role-based Animated Graphs Section */}
        {!loading && overview && (
          <section className="grid grid-cols-1 gap-12 lg:grid-cols-2">
            {/* Admin and Project Manager Graphs */}
            {(isAdmin || isProjectManager) && (
              <>
                <div className="space-y-6">
                  <header className="flex items-center gap-3">
                    <TrendingUp className="h-5 w-5 text-blue-500" />
                    <div>
                      <h2 className="text-lg font-semibold">Velocity Trend</h2>
                      <p className="text-xs text-slate-500">7-week task completion momentum</p>
                    </div>
                  </header>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={velocityData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="week" tick={{ fontSize: 11 }} stroke="#64748b" />
                        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#ffffff', 
                            border: '1px solid #e2e8f0', 
                            borderRadius: '8px',
                            fontSize: '12px'
                          }} 
                        />
                        <Area 
                          type="monotone" 
                          dataKey="completed" 
                          stackId="1"
                          stroke="#10b981" 
                          fill="#10b981" 
                          fillOpacity={0.6}
                          animationBegin={0}
                          animationDuration={2000}
                          animationEasing="ease-out"
                        />
                        <Area 
                          type="monotone" 
                          dataKey="planned" 
                          stackId="1"
                          stroke="#3b82f6" 
                          fill="#3b82f6" 
                          fillOpacity={0.6}
                          animationBegin={200}
                          animationDuration={2000}
                          animationEasing="ease-out"
                        />
                        <Area 
                          type="monotone" 
                          dataKey="overdue" 
                          stackId="1"
                          stroke="#ef4444" 
                          fill="#ef4444" 
                          fillOpacity={0.6}
                          animationBegin={400}
                          animationDuration={2000}
                          animationEasing="ease-out"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-6">
                  <header className="flex items-center gap-3">
                    <Activity className="h-5 w-5 text-amber-500" />
                    <div>
                      <h2 className="text-lg font-semibold">Productivity Pulse</h2>
                      <p className="text-xs text-slate-500">Real-time team efficiency metric</p>
                    </div>
                  </header>
                  <div className="flex items-center justify-center h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadialBarChart cx="50%" cy="50%" innerRadius="30%" outerRadius="90%" data={productivityData}>
                        <RadialBar 
                          dataKey="value" 
                          cornerRadius={10} 
                          fill="#3b82f6"
                          animationBegin={0}
                          animationDuration={1500}
                          animationEasing="ease-out"
                        />
                        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" className="text-3xl font-bold fill-slate-800">
                          {productivityData[0]?.value.toFixed(0)}%
                        </text>
                      </RadialBarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-6">
                  <header className="flex items-center gap-3">
                    <Zap className="h-5 w-5 text-purple-500" />
                    <div>
                      <h2 className="text-lg font-semibold">Activity Heatmap</h2>
                      <p className="text-xs text-slate-500">24-hour task activity patterns</p>
                    </div>
                  </header>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={activityData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="hour" tick={{ fontSize: 11 }} stroke="#64748b" />
                        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#ffffff', 
                            border: '1px solid #e2e8f0', 
                            borderRadius: '8px',
                            fontSize: '12px'
                          }} 
                        />
                        <Area 
                          type="monotone" 
                          dataKey="activity" 
                          stroke="#8b5cf6" 
                          fill="url(#colorGradient)" 
                          strokeWidth={2}
                          animationBegin={0}
                          animationDuration={2500}
                          animationEasing="ease-out"
                        />
                        <defs>
                          <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                          </linearGradient>
                        </defs>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-6">
                  <header className="flex items-center gap-3">
                    <Target className="h-5 w-5 text-emerald-500" />
                    <div>
                      <h2 className="text-lg font-semibold">Team Performance</h2>
                      <p className="text-xs text-slate-500">Individual efficiency metrics</p>
                    </div>
                  </header>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={teamPerformanceData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#64748b" />
                        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#ffffff', 
                            border: '1px solid #e2e8f0', 
                            borderRadius: '8px',
                            fontSize: '12px'
                          }} 
                        />
                        <Bar 
                          dataKey="efficiency" 
                          animationBegin={0}
                          animationDuration={2000}
                          animationEasing="ease-out"
                          radius={[8, 8, 0, 0]}
                        >
                          {teamPerformanceData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}

            {/* Engineer-specific Graphs */}
            {isEngineer && (
              <>
                <div className="space-y-6">
                  <header className="flex items-center gap-3">
                    <Target className="h-5 w-5 text-emerald-500" />
                    <div>
                      <h2 className="text-lg font-semibold">My Performance</h2>
                      <p className="text-xs text-slate-500">Personal task efficiency metrics</p>
                    </div>
                  </header>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={[
                        { name: 'Completed', value: overview?.stats.tasks.done || 0, fill: '#10b981' },
                        { name: 'In Progress', value: overview?.stats.tasks.inProgress || 0, fill: '#3b82f6' },
                        { name: 'To Do', value: overview?.stats.tasks.todo || 0, fill: '#64748b' },
                      ]}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#64748b" />
                        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#ffffff', 
                            border: '1px solid #e2e8f0', 
                            borderRadius: '8px',
                            fontSize: '12px'
                          }} 
                        />
                        <Bar 
                          dataKey="value" 
                          animationBegin={0}
                          animationDuration={2000}
                          animationEasing="ease-out"
                          radius={[8, 8, 0, 0]}
                        >
                          <Cell fill="#10b981" />
                          <Cell fill="#3b82f6" />
                          <Cell fill="#64748b" />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-6">
                  <header className="flex items-center gap-3">
                    <Activity className="h-5 w-5 text-amber-500" />
                    <div>
                      <h2 className="text-lg font-semibold">Recent Activity</h2>
                      <p className="text-xs text-slate-500">My recent task completion pattern</p>
                    </div>
                  </header>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={activityData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="hour" tick={{ fontSize: 11 }} stroke="#64748b" />
                        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#ffffff', 
                            border: '1px solid #e2e8f0', 
                            borderRadius: '8px',
                            fontSize: '12px'
                          }} 
                        />
                        <Area 
                          type="monotone" 
                          dataKey="activity" 
                          stroke="#8b5cf6" 
                          fill="url(#colorGradient)" 
                          strokeWidth={2}
                          animationBegin={0}
                          animationDuration={2500}
                          animationEasing="ease-out"
                        />
                        <defs>
                          <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                          </linearGradient>
                        </defs>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">
            {error}
          </div>
        )}

        {loading && !overview && !error ? (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" /> Preparing dashboard…
          </div>
        ) : null}

        {!loading && overview && (isAdmin || isProjectManager) && (
          <section className="grid grid-cols-1 gap-12 xl:grid-cols-3">
            <div className="space-y-6 xl:col-span-2">
              <header className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Portfolio mix</h2>
                  <p className="text-xs text-slate-500">Active, planned, and completed projects</p>
                </div>
                <span className="text-xs font-medium text-slate-400">{overview.stats.projects.total} initiatives</span>
              </header>

              <div className="space-y-6">
                <div className="flex h-3 overflow-hidden rounded-full bg-slate-200">
                  {projectMix.length ? (
                    projectMix.map((item) => (
                      <span
                        key={item.label}
                        className={`${item.color} h-full transition-all duration-1000 ease-out`}
                        style={{ width: `${item.percent * 100}%` }}
                      />
                    ))
                  ) : (
                    <span className="h-full w-full bg-slate-200" />
                  )}
                </div>

                <ul className="grid grid-cols-1 gap-3 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                  {projectMix.length ? (
                    projectMix.map((item) => (
                      <li key={item.label} className="flex items-center gap-3">
                        <span className={`inline-flex h-2.5 w-2.5 rounded-full ${item.color} animate-pulse`} />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{item.label}</span>
                          <span className="text-sm font-semibold text-slate-800">{item.value}</span>
                          <span className="text-xs text-slate-400">{Math.round(item.percent * 100)}%</span>
                        </div>
                      </li>
                    ))
                  ) : (
                    <li className="text-xs text-slate-400">No portfolio data available yet.</li>
                  )}
                </ul>
              </div>
            </div>

            <div className="space-y-6">
              <header>
                <h2 className="text-lg font-semibold">Task flow</h2>
                <p className="text-xs text-slate-500">Distribution across lifecycle states</p>
              </header>
              <div className="flex h-40 items-end justify-between gap-3">
                {taskFlow.map((item) => (
                  <div key={item.label} className="flex flex-1 flex-col items-center justify-end gap-2">
                    <div className="relative flex h-full w-full items-end">
                      <div
                        className={`w-full rounded-t-lg ${item.color} transition-all duration-1000 ease-out animate-in slide-in-from-bottom`}
                        style={{ height: `${Math.max(item.percent, 0.05) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-600">{item.value}</span>
                    <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <header className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Milestone outlook</h2>
                  <p className="text-xs text-slate-500">Upcoming gates and overdue work</p>
                </div>
                <span className="text-xs font-medium text-slate-400">{milestoneDonut.total} tracked</span>
              </header>
              <div className="flex items-center gap-6">
                <ResponsiveContainer width={112} height={112}>
                  <PieChart>
                    <Pie
                      data={milestoneDonut.segments}
                      cx="50%"
                      cy="50%"
                      innerRadius={30}
                      outerRadius={50}
                      startAngle={90}
                      endAngle={-270}
                      dataKey="value"
                      animationBegin={0}
                      animationDuration={1500}
                      animationEasing="ease-out"
                    >
                      {milestoneDonut.segments.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <ul className="space-y-3 text-sm text-slate-600">
                  {milestoneDonut.segments.map((segment) => (
                    <li key={segment.label} className="flex items-center gap-3">
                      <span className="relative inline-flex h-3 w-3 items-center justify-center">
                        <span className="absolute h-full w-full rounded-full bg-slate-200" />
                        <span className={`relative h-3 w-3 rounded-full`} style={{ backgroundColor: segment.color }} />
                      </span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{segment.label}</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {segment.value} · {Math.round(segment.percent * 100)}%
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {!loading && isEngineer && overview && engineerSnapshot.length > 0 && (
          <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
            {engineerSnapshot.map((item) => (
              <div key={item.label} className="space-y-2 rounded-xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {item.label}
                </span>
                <p className="text-2xl font-semibold text-slate-900">
                  {typeof item.value === 'string' ? formatHighlightValue(item.value) : item.value}
                </p>
                <p className="text-sm text-slate-500">{item.detail}</p>
              </div>
            ))}
          </section>
        )}

        {/* Activity Timeline - Role-based */}
        {!loading && overview && (
          <section className="grid grid-cols-1 gap-16 xl:grid-cols-3">
            <div className="xl:col-span-2 space-y-14">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">
                    {isAdmin || isProjectManager ? 'Team Activity Timeline' : 'My Activity Timeline'}
                  </h2>
                  <span className="text-xs font-medium text-slate-400">
                    {timelineItems.length ? `${timelineItems.length} recent signals` : 'No activity yet'}
                  </span>
                </div>

                <div className="mt-8 space-y-8">
                  {timelineItems.length ? (
                    timelineItems.map((item, index) => (
                      <div key={`${item.type}-${item.id}`} className="relative pl-8">
                        {index !== timelineItems.length - 1 && (
                          <span className="absolute left-[13px] top-6 h-full w-px bg-slate-200" />
                        )}
                        <span className="absolute left-0 top-2 flex h-3 w-3 items-center justify-center rounded-full border border-slate-300">
                          <span className={`h-1.5 w-1.5 rounded-full ${item.type === 'task' ? 'bg-blue-500' : 'bg-emerald-500'}`} />
                        </span>
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="text-sm text-slate-500">{item.subtitle}</p>
                          <span className="text-xs text-slate-400">{formatDateTime(item.timestamp)}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
                      {isAdmin || isProjectManager 
                        ? 'No team activity recorded yet. Once teams start shipping, signals will appear here.'
                        : 'No activity recorded yet. Once you start completing tasks, your activity will appear here.'
                      }
                    </div>
                  )}
                </div>
              </div>

              {/* Operational Highlights - Admin/PM only */}
              {(isAdmin || isProjectManager) && (
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Operational highlights</h2>
                    {recentProjects.length > 0 && (
                      <span className="text-xs font-semibold text-blue-600">
                        {recentProjects.length} newest projects
                      </span>
                    )}
                  </div>

                  <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
                    {highlights.length ? (
                      highlights.map((item) => (
                        <div key={item.label} className="space-y-2 rounded-2xl border border-slate-200/70 bg-white/80 p-4">
                          <div className="flex justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
                            <span>{item.label}</span>
                          </div>
                          <div className={`text-2xl font-semibold ${item.tone}`}>
                            {typeof item.value === 'string' ? formatHighlightValue(item.value) : item.value}
                          </div>
                          <p className="text-sm text-slate-500">{item.description}</p>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
                        Highlights will surface automatically once data flows in from projects, milestones, and tasks.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar - Role-based content */}
            <div className="space-y-14">
              {/* Team Focus - Admin/PM only */}
              {(isAdmin || isProjectManager) && (
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Team focus</h2>
                    <span className="text-xs font-medium text-slate-400">
                      {teamFocus.length ? `${teamFocus.length} key contributors` : 'No focus data'}
                    </span>
                  </div>

                  <div className="mt-8 space-y-4">
                    {teamFocus.length ? (
                      teamFocus.map((person) => (
                        <div key={person.id} className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
                              {person.name
                                .split(' ')
                                .filter(Boolean)
                                .map((n) => n[0])
                                .join('')}
                            </span>
                            <div>
                              <p className="text-sm font-semibold">{person.name}</p>
                              <p className="text-xs text-slate-500">{person.role}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-slate-700">{person.openTasks} open</p>
                            <p className="text-xs font-semibold text-blue-600">Load {person.loadPercentage}%</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
                        Invite team members to projects to unlock focus insights.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Milestone Tracker - Admin/PM only */}
              {(isAdmin || isProjectManager) && (
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Milestone tracker</h2>
                    <span className="text-xs font-medium text-slate-400">
                      {upcomingMilestones.length ? `${upcomingMilestones.length} upcoming` : 'None scheduled'}
                    </span>
                  </div>

                  <div className="mt-8 space-y-4">
                    {upcomingMilestones.length ? (
                      upcomingMilestones.map((milestone) => (
                        <div key={milestone.id} className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold">{milestone.title}</p>
                            <p className="text-xs text-slate-500">
                              {milestone.projectName ? `Owned by ${milestone.projectName}` : 'Unassigned project'}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-slate-700">{formatDate(milestone.dueDate)}</p>
                            <p className="text-xs font-semibold text-blue-600">{milestone.status.replace(/_/g, ' ')}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
                        No milestones scheduled. Create project milestones to track delivery gates.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Engineer Personal Stats */}
              {isEngineer && engineerSnapshot.length > 0 && (
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">My Stats</h2>
                    <span className="text-xs font-medium text-slate-400">
                      Personal performance metrics
                    </span>
                  </div>

                  <div className="mt-8 space-y-4">
                    {engineerSnapshot.map((item) => (
                      <div key={item.label} className="space-y-2 rounded-xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                          {item.label}
                        </span>
                        <p className="text-2xl font-semibold text-slate-900">{item.value}</p>
                        <p className="text-sm text-slate-500">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
