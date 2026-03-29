'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertCircle,
  BarChart,
  Bell,
  CheckSquare,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  FileText,
  Folder,
  Home,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquare,
  Search,
  Settings,
  Shield,
  Users,
  X,
  Archive,
  Sparkle,
} from 'lucide-react';
import { useAuth } from '../../context/auth-context';
import { ChatProvider } from '../../context/chat-context';
import { RoleGuard, AdminOnly, ProjectManagerOnly } from '../../components/role-guards';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type NotificationTone = 'alert' | 'note' | 'message';

type NotificationBadge = {
  accent: string;
  badgeClass: string;
  label: string;
  icon: typeof AlertCircle;
};

type NotificationResponseItem = {
  id?: string | number;
  type?: string | null;
  title?: string | null;
  message?: string | null;
  link?: string | null;
  read?: boolean | null;
  created_at?: string | null;
  createdAt?: string | null;
};

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  timestamp: string;
  relativeTime: string;
  link: string | null;
  tone: NotificationTone;
  type: string | null;
  categoryLabel: string;
};

const toneMap: Record<string, NotificationTone> = {
  alert: 'alert',
  warning: 'alert',
  risk: 'alert',
  overdue: 'alert',
  issue: 'alert',
  escalation: 'alert',
  feedback: 'message',
  comment: 'message',
  mention: 'message',
  review: 'message',
  message: 'message',
  info: 'note',
  note: 'note',
  update: 'note',
};

const toneTokens: Record<NotificationTone, NotificationBadge> = {
  alert: {
    accent: 'text-rose-600',
    badgeClass: 'bg-rose-50 text-rose-600',
    label: 'Needs attention',
    icon: AlertCircle,
  },
  note: {
    accent: 'text-indigo-600',
    badgeClass: 'bg-indigo-50 text-indigo-600',
    label: 'Workflow note',
    icon: FileText,
  },
  message: {
    accent: 'text-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-600',
    label: 'Collaboration',
    icon: MessageSquare,
  },
};

const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const formatRelativeTime = (iso?: string | null): string => {
  if (!iso) return 'moments ago';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'moments ago';
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const units: Array<{ unit: Intl.RelativeTimeFormatUnit; value: number }> = [
    { unit: 'year', value: 1000 * 60 * 60 * 24 * 365 },
    { unit: 'month', value: 1000 * 60 * 60 * 24 * 30 },
    { unit: 'week', value: 1000 * 60 * 60 * 24 * 7 },
    { unit: 'day', value: 1000 * 60 * 60 * 24 },
    { unit: 'hour', value: 1000 * 60 * 60 },
    { unit: 'minute', value: 1000 * 60 },
    { unit: 'second', value: 1000 },
  ];

  for (const { unit, value } of units) {
    if (abs >= value || unit === 'second') {
      const delta = Math.round(diff / value);
      return relativeTimeFormatter.format(delta, unit);
    }
  }

  return 'moments ago';
};

const toTitleCase = (value?: string | null) => {
  if (!value) return 'Notification';
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const resolveCategoryLabel = (type?: string | null): string => {
  if (!type) return 'Update';
  const key = type.toLowerCase();
  if (key.includes('message') || key.includes('chat') || key.includes('comment')) {
    return 'Message';
  }
  if (key.includes('task')) {
    return 'Task';
  }
  if (key.includes('project')) {
    return 'Project';
  }
  if (key.includes('milestone')) {
    return 'Milestone';
  }
  return 'Update';
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  const { user, logout, isSuperAdmin, isAdmin } = useAuth();
  const [unreadNotifications, setUnreadNotifications] = useState<number | null>(null);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [panelNotifications, setPanelNotifications] = useState<NotificationItem[]>([]);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [markingIds, setMarkingIds] = useState<Set<string>>(new Set());
  const notificationsAnchorRef = useRef<HTMLButtonElement | null>(null);
  const notificationsPanelRef = useRef<HTMLDivElement | null>(null);

  const displayName = user ? `${user.firstName} ${user.lastName}`.trim() || user.email : 'Guest';
  const displayRole = user?.role ? user.role.replace('_', ' ') : 'member';
  const avatarInitials = (user?.firstName?.[0] ?? '') + (user?.lastName?.[0] ?? '');

  useEffect(() => {
    if (!user) {
      setUnreadNotifications(null);
      setNotificationsError(null);
      return;
    }

    let active = true;

    const fetchNotifications = async () => {
      try {
        const url = new URL(`${API_BASE}/api/notifications`);
        url.searchParams.set('_', Date.now().toString());

        const response = await fetch(url.toString(), {
          credentials: 'include',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
          },
        });

        if (response.status === 304) {
          if (active) {
            setNotificationsError(null);
          }
          return;
        }

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load notifications');
        }

        const payload = await response.json();
        const items = (payload.data ?? payload.notifications ?? payload) as Array<{ read?: boolean }>;
        const unreadCount = Array.isArray(items) ? items.filter((item) => !item.read).length : 0;

        if (active) {
          setUnreadNotifications(unreadCount);
          setNotificationsError(null);
        }
      } catch (error) {
        if (active) {
          setUnreadNotifications(null);
          setNotificationsError((error as Error).message);
        }
      }
    };

    fetchNotifications();

    const handleVisibility = () => {
      if (!document.hidden) {
        fetchNotifications();
      }
    };

    const intervalId = window.setInterval(fetchNotifications, 60000);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user?.id]);

  const normalizeNotification = (item: NotificationResponseItem): NotificationItem => {
    const toneKey = (item.type ?? item.title ?? '').toLowerCase();
    const tone: NotificationTone = toneMap[toneKey] ?? (toneKey.includes('alert') ? 'alert' : toneKey.includes('feedback') ? 'message' : 'note');
    const timestamp = item.created_at ?? item.createdAt ?? new Date().toISOString();
    const categoryLabel = resolveCategoryLabel(item.type ?? item.title ?? null);

    return {
      id: String(item.id ?? `notification-${Math.random().toString(36).slice(2)}`),
      title: item.title?.trim() || toTitleCase(item.type) || 'Notification',
      message: item.message?.trim() || 'No additional context provided.',
      read: Boolean(item.read),
      timestamp,
      relativeTime: formatRelativeTime(timestamp),
      link: item.link ?? null,
      tone,
      type: item.type ?? null,
      categoryLabel,
    };
  };

  const fetchPanelNotifications = useCallback(async () => {
    setLoadingNotifications(true);
    setPanelError(null);
    try {
      const url = new URL(`${API_BASE}/api/notifications`);
      url.searchParams.set('_', Date.now().toString());

      const response = await fetch(url.toString(), {
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      });

      if (response.status === 304) {
        setLoadingNotifications(false);
        return;
      }

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload.message || 'Unable to load notifications');
      }

      const rawItems: NotificationResponseItem[] = Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload.notifications)
          ? payload.notifications
          : [];

      const mapped = rawItems.map(normalizeNotification);
      setPanelNotifications(mapped);
      const unreadCount = mapped.filter((notification) => !notification.read).length;
      setUnreadNotifications(unreadCount);
      setNotificationsError(null);
    } catch (error) {
      setPanelError((error as Error).message || 'Unexpected error while loading notifications');
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  const handleMarkAllRead = useCallback(async () => {
    if (markingAllRead) return;
    setMarkingAllRead(true);
    try {
      await fetch(`${API_BASE}/api/notifications/read-all`, {
        method: 'PUT',
        credentials: 'include',
      });
      setPanelNotifications((current) => current.map((notification) => ({ ...notification, read: true })));
      setUnreadNotifications(0);
    } catch (error) {
      setPanelError((error as Error).message || 'Unable to mark all notifications as read');
    } finally {
      setMarkingAllRead(false);
    }
  }, [markingAllRead]);

  const handleMarkNotificationRead = useCallback(async (notificationId: string) => {
    setMarkingIds((prev) => new Set(prev).add(notificationId));
    try {
      await fetch(`${API_BASE}/api/notifications/${notificationId}/read`, {
        method: 'PUT',
        credentials: 'include',
      });
      setPanelNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId ? { ...notification, read: true } : notification
        )
      );
      setUnreadNotifications((current) =>
        typeof current === 'number' ? Math.max(0, current - 1) : current
      );
    } catch (error) {
      setPanelError((error as Error).message || 'Unable to mark notification as read');
    } finally {
      setMarkingIds((prev) => {
        const next = new Set(prev);
        next.delete(notificationId);
        return next;
      });
    }
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;
    void fetchPanelNotifications();
  }, [notificationsOpen, fetchPanelNotifications]);

  useEffect(() => {
    if (!notificationsOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const panel = notificationsPanelRef.current;
      const anchor = notificationsAnchorRef.current;
      if (!panel || !anchor) return;
      if (panel.contains(event.target as Node) || anchor.contains(event.target as Node)) return;
      setNotificationsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [notificationsOpen]);

  const visibleNotifications = useMemo(
    () => panelNotifications.filter((notification) => !notification.read),
    [panelNotifications]
  );

  const notificationsSummary = useMemo(() => {
    if (loadingNotifications) return 'Loading…';
    if (panelError) return panelError;
    if (!visibleNotifications.length) return 'You are all caught up';
    return `${visibleNotifications.length} update${visibleNotifications.length === 1 ? '' : 's'}`;
  }, [loadingNotifications, panelError, visibleNotifications]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarCollapsed(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getNavItems = () => {
    const baseItems = [
      {
        name: 'Overview',
        href: '/dashboard',
        icon: <Home className="h-5 w-5" />,
        description: 'Team pulse at a glance',
      },
      {
        name: 'Messages',
        href: '/dashboard/chat',
        icon: <MessageCircle className="h-5 w-5" />,
        description: 'Real-time collaboration threads',
      },
    ];

    const roleBasedItems = [];
    
    // Engineers can see tasks only
    if (user?.role === 'engineer') {
      roleBasedItems.push(
        {
          name: 'Tasks',
          href: '/dashboard/tasks',
          icon: <CheckSquare className="h-5 w-5" />,
          description: 'Assignments across squads',
        }
      );
    }

    // Project Managers and Admins can see tasks, worklogs, projects, milestones, reports
    if (user?.role === 'project_manager' || user?.role === 'admin' || isSuperAdmin) {
      roleBasedItems.push(
        {
          name: 'Tasks',
          href: '/dashboard/tasks',
          icon: <CheckSquare className="h-5 w-5" />,
          description: 'Assignments across squads',
        },
        {
          name: 'Worklogs',
          href: '/dashboard/worklogs',
          icon: <Clock className="h-5 w-5" />,
          description: 'Time tracking and velocity',
        }
      );
    }

    // Project Managers, Admins, and Engineers can see projects (read-only for engineers)
    if (user?.role === 'project_manager' || user?.role === 'admin' || user?.role === 'engineer' || isSuperAdmin) {
      roleBasedItems.push(
        {
          name: 'Projects',
          href: '/dashboard/project',
          icon: <Folder className="h-5 w-5" />,
          description: 'Roadmaps and delivery',
        }
      );
    }

    // Engineers get read-only milestones, while Project Managers and Admins also access Reports
    if (user?.role === 'engineer' || user?.role === 'project_manager' || user?.role === 'admin' || isSuperAdmin) {
      roleBasedItems.push({
        name: 'Milestones',
        href: '/dashboard/milestone',
        icon: <Users className="h-5 w-5" />,
        description: 'Cross-team commitments',
      });
    }

    if (user?.role === 'project_manager' || user?.role === 'admin') {
      roleBasedItems.push({
        name: 'Reports',
        href: '/dashboard/report',
        icon: <FileText className="h-5 w-5" />,
        description: 'Stakeholder summaries',
      });
    }

    // Super admins see elevated controls
    if (isSuperAdmin) {
      roleBasedItems.push(
        {
          name: 'Maintenance',
          href: '/dashboard/admin/maintenance',
          icon: <Sparkle className="h-5 w-5" />,
          description: 'System availability controls',
        },
        {
          name: 'Manage users',
          href: '/dashboard/admin/users',
          icon: <Users className="h-5 w-5" />,
          description: 'Administer accounts & roles',
        },
        {
          name: 'Audit logs',
          href: '/dashboard/admin/audit-logs',
          icon: <Shield className="h-5 w-5" />,
          description: 'Trace privileged activity',
        },
        {
          name: 'Archives',
          href: '/dashboard/admin/archives',
          icon: <Archive className="h-5 w-5" />,
          description: 'Project history timelines',
        }
      );
    } else if (isAdmin) {
      roleBasedItems.push(
        {
          name: 'Performance',
          href: '/dashboard/performance',
          icon: <BarChart className="h-5 w-5" />,
          description: 'Metrics and scorecards',
        },
        {
          name: 'Manage users',
          href: '/dashboard/admin/users',
          icon: <Users className="h-5 w-5" />,
          description: 'Administer accounts & roles',
        },
        {
          name: 'Archives',
          href: '/dashboard/admin/archives',
          icon: <Archive className="h-5 w-5" />,
          description: 'Project history timelines',
        }
      );
    }

    // Settings is available for all authenticated users
    roleBasedItems.push({
      name: 'Settings',
      href: '/dashboard/settings',
      icon: <Settings className="h-5 w-5" />,
      description: 'Preferences & controls',
    });

    return [...baseItems, ...roleBasedItems];
  };

  const navItems = getNavItems();

  return (
    <div className="relative flex h-screen overflow-hidden bg-slate-100/60">
      {sidebarOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 flex-shrink-0 transform overflow-visible border-r border-slate-200 bg-white text-slate-700 shadow-xl transition-all duration-300 ease-in-out lg:relative lg:inset-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${sidebarCollapsed ? 'lg:w-[92px]' : 'lg:w-72'}`}
      >
        <div className="flex h-full flex-col">
          <div
            className={`border-b border-slate-200 ${
              sidebarCollapsed
                ? 'flex flex-col items-center gap-3 px-4 py-5'
                : 'flex items-center justify-between px-6 py-6'
            }`}
          >
            <div
              className={sidebarCollapsed ? 'flex items-center justify-center' : 'flex flex-1 items-center'}
            >
              <img
                src={sidebarCollapsed ? '/logo1.png' : '/rsa-logo.png'}
                alt="RSA Studio"
                className={sidebarCollapsed ? 'h-11 w-auto' : 'h-20 w-auto'}
              />
            </div>
            <div
              className={`flex items-center gap-2 ${sidebarCollapsed ? 'justify-center' : ''}`}
            >
              <button
                type="button"
                className="hidden rounded-full border border-slate-200 bg-white p-2 text-slate-500 transition hover:border-blue-200 hover:text-blue-600 lg:inline-flex"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!sidebarCollapsed}
              >
                {sidebarCollapsed ? <ChevronsRight className="h-5 w-5" /> : <ChevronsLeft className="h-5 w-5" />}
              </button>
              <button
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 lg:hidden"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <nav className={`flex-1 overflow-y-auto py-6 ${sidebarCollapsed ? 'px-3' : 'px-4'}`}>
            <ul className="space-y-2">
              {navItems.map((item) => {
                const isActive = pathname === item.href;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-label={sidebarCollapsed ? item.name : undefined}
                      className={`group relative flex items-center ${
                        sidebarCollapsed ? 'justify-center gap-0 px-2' : 'gap-3 px-4'
                      } rounded-2xl py-3 transition hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 shadow-sm shadow-blue-100'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center transition ${
                          isActive
                            ? 'text-blue-600'
                            : 'text-blue-400 group-hover:text-blue-500'
                          }`}
                      >
                        {item.icon}
                      </span>
                      <span className={`flex flex-col ${sidebarCollapsed ? 'lg:sr-only' : ''}`}>
                        <span className="text-sm font-semibold">{item.name}</span>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          {item.description}
                        </span>
                      </span>
                      {sidebarCollapsed && (
                        <span className="pointer-events-none absolute left-full top-1/2 hidden -translate-y-1/2 translate-x-3 rounded-lg bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-md transition group-hover:opacity-100 lg:block">
                          {item.name}
                        </span>
                      )}
                      {isActive && (
                        <span
                          className={`pointer-events-none absolute top-1/2 h-10 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-blue-500 via-sky-400 to-cyan-400 ${
                            sidebarCollapsed ? 'left-1' : '-left-2'
                          }`}
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className={`border-t border-slate-200 ${sidebarCollapsed ? 'px-3 py-4' : 'px-6 py-6'}`}>
            <button
              type="button"
              onClick={logout}
              className={`flex w-full items-center rounded-2xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 ${
                sidebarCollapsed ? 'justify-center gap-0 px-2 py-2' : 'justify-between px-4 py-3'
              }`}
              aria-label="Logout"
            >
              <span className={sidebarCollapsed ? 'lg:sr-only' : ''}>Logout</span>
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 min-h-0 min-w-0 flex-col bg-white">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-slate-200/60 bg-white/90 px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 lg:hidden"
              onClick={() => {
                setSidebarCollapsed(false);
                setSidebarOpen(true);
              }}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative hidden w-72 items-center rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-500 shadow-sm shadow-slate-200/50 lg:flex">
              <Search className="mr-3 h-4 w-4" />
              <input
                className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
                placeholder="Find project, person, or ritual"
                type="search"
              />
            </div>
          </div>

          <div className="relative flex items-center gap-4">
            <button
              className={`relative rounded-full border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition hover:text-slate-900 hover:bg-slate-50 ${
                notificationsError ? 'ring-1 ring-rose-200' : ''
              }`}
              aria-label="Notifications"
              title={notificationsError ?? 'Notifications'}
              type="button"
              onClick={() => setNotificationsOpen((current) => !current)}
              ref={notificationsAnchorRef}
            >
              <Bell className="h-4 w-4" />
              {typeof unreadNotifications === 'number' && unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex min-h-[16px] min-w-[16px] items-center justify-center rounded-full bg-blue-500 px-[5px] text-[10px] font-semibold leading-none text-white">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <div
                ref={notificationsPanelRef}
                className="absolute right-0 top-12 z-30 w-96 max-w-[90vw] rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur"
              >
                <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Notifications center</p>
                    <p className="text-xs text-slate-500">{notificationsSummary}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {visibleNotifications.length > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={markingAllRead}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500 transition hover:border-blue-200 hover:text-blue-600 disabled:opacity-60"
                      >
                        {markingAllRead ? 'Marking…' : 'Mark all read'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500 transition hover:border-blue-200 hover:text-blue-600"
                      onClick={() => {
                        setNotificationsOpen(false);
                      }}
                    >
                      Close
                    </button>
                  </div>
                </header>

                <div className="mt-4 space-y-3">
                  {loadingNotifications ? (
                    <div className="flex items-center justify-center py-10 text-sm font-semibold text-slate-500">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Syncing updates…
                    </div>
                  ) : panelError ? (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                      {panelError}
                    </div>
                  ) : visibleNotifications.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                      You're all caught up for now.
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {visibleNotifications.map((notification) => {
                        const tone = toneTokens[notification.tone];
                        const Icon = tone.icon;
                        const isMarking = markingIds.has(notification.id);
                        return (
                          <li
                            key={notification.id}
                            className={`rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                              notification.read ? '' : 'ring-1 ring-blue-200'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span className={`mt-1 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 ${tone.accent}`}>
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className={`font-semibold ${tone.accent}`}>{notification.title}</p>
                                  {!notification.read && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-600">
                                      New
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                  {notification.categoryLabel}
                                </p>
                                <p className="text-slate-600">{notification.message}</p>
                                {notification.link && (
                                  <a
                                    href={notification.link}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                                  >
                                    View details
                                  </a>
                                )}
                                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${tone.badgeClass}`}>
                                    {tone.label}
                                  </span>
                                  <time dateTime={notification.timestamp}>{notification.relativeTime}</time>
                                </div>
                              </div>
                              {!notification.read && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkNotificationRead(notification.id)}
                                  disabled={isMarking}
                                  className="ml-2 inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-600 transition hover:bg-blue-50 disabled:opacity-60"
                                >
                                  {isMarking ? 'Marking…' : 'Mark read'}
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/90 px-3 py-2 shadow-sm">
              {isSuperAdmin ? (
                <img
                  src="/logo1.png"
                  alt="Super Admin"
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={`${displayName}'s avatar`}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 text-xs font-bold text-white uppercase">
                  {avatarInitials || 'U'}
                </div>
              )}
              <div className="hidden text-left text-sm leading-tight text-slate-700 sm:block">
                <p className="font-semibold truncate max-w-[10rem]">{displayName}</p>
                <p className="text-xs text-slate-400 capitalize">{displayRole}</p>
              </div>
          </div>
        </div>
      </header>

      <main className="relative flex-1 overflow-y-auto px-6 py-10 lg:px-10">
        <ChatProvider>
          <div className="mx-auto w-full max-w-7xl space-y-10">
            {children}
          </div>
        </ChatProvider>
      </main>
    </div>
  </div>
);
}