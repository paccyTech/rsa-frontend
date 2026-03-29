'use client';

import { useEffect, useMemo, useState } from 'react';
import { Shield, RefreshCcw, Loader2, Search } from 'lucide-react';
import { useAuth } from '../../../../context/auth-context';
import { useRouter } from 'next/navigation';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type AuditLog = {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  user_email?: string | null;
  user_first_name?: string | null;
  user_last_name?: string | null;
  user_avatar_url?: string | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const formatName = (first?: string | null, last?: string | null) => {
  const parts = [first, last].filter(Boolean);
  return parts.length ? parts.join(' ') : null;
};

const AuditLogsPage = () => {
  const { isSuperAdmin, isLoading: authLoading, user } = useAuth();
  const router = useRouter();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!authLoading && !isSuperAdmin) {
      router.replace('/dashboard');
    }
  }, [authLoading, isSuperAdmin, router]);

  useEffect(() => {
    if (!isSuperAdmin) return;

    const controller = new AbortController();

    const fetchLogs = async () => {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({ limit: '50' });
        const response = await fetch(`${API_BASE}/api/audit-logs?${params.toString()}`, {
          credentials: 'include',
          signal: controller.signal,
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(payload.message || 'Unable to load audit logs');
        }

        const payload = await response.json();
        setLogs(payload.data ?? []);
        setPagination(payload.pagination ?? null);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError((err as Error).message || 'Unexpected error loading audit logs');
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();

    return () => {
      controller.abort();
    };
  }, [isSuperAdmin, refreshKey]);

  const filteredLogs = useMemo(() => {
    if (!search.trim()) return logs;
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      const name = formatName(log.user_first_name, log.user_last_name)?.toLowerCase() ?? '';
      return (
        (log.action?.toLowerCase() || '').includes(q) ||
        (log.user_email?.toLowerCase() || '').includes(q) ||
        name.includes(q) ||
        (log.entity_type?.toLowerCase() || '').includes(q)
      );
    });
  }, [logs, search]);

  if (authLoading || !isSuperAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Validating permissions…
        </div>
      </div>
    );
  }

  const renderAvatar = (log: AuditLog) => {
    if (log.user_avatar_url) {
      return (
        <img
          src={log.user_avatar_url}
          alt={log.user_email ?? 'User avatar'}
          className="h-14 w-14 rounded-full object-cover"
        />
      );
    }

    const initials =
      (log.user_first_name?.charAt(0) ?? '') + (log.user_last_name?.charAt(0) ?? log.user_email?.charAt(0) ?? 'U');

    return (
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-slate-500 via-blue-500 to-indigo-500 text-sm font-semibold text-white">
        {initials.toUpperCase()}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 bg-white p-6 sm:p-10">
      <header className="flex flex-col gap-2">
        <div className="inline-flex items-center gap-3 text-slate-500">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
            <Shield className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Audit trail</h1>
            <p className="text-sm text-slate-500">
              Monitor privileged activity across the workspace. Entries include who acted, when, and from where.
            </p>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full items-center gap-3 sm:max-w-md">
          <div className="relative flex flex-1 items-center rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm">
            <Search className="mr-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by user, action, or entity"
              className="w-full bg-transparent text-slate-700 outline-none placeholder:text-slate-400"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-600"
          >
            <RefreshCcw className="h-4 w-4" /> Refresh
          </button>
          {pagination && (
            <span className="text-xs uppercase tracking-wide text-slate-400">
              Showing {filteredLogs.length} of {pagination.total} entries
            </span>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200">
        <div className="hidden items-center justify-between bg-slate-50 px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:flex">
          <div className="flex-1">User</div>
          <div className="flex-[0.9]">Action</div>
          <div className="flex-[0.8]">IP address</div>
          <div className="flex-[0.8] text-right">Timestamp</div>
        </div>

        {loading ? (
          <div className="flex min-h-[240px] items-center justify-center bg-white">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading audit trail…
            </div>
          </div>
        ) : error ? (
          <div className="bg-white px-6 py-10 text-center text-sm text-rose-600">
            {error}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="bg-white px-6 py-12 text-center text-sm text-slate-500">
            No audit entries match your filters yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 bg-white">
            {filteredLogs.map((log) => {
              const fullName = formatName(log.user_first_name, log.user_last_name);
              const timestamp = new Date(log.created_at);
              const formatted = new Intl.DateTimeFormat('en', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(timestamp);

              return (
                <li key={log.id} className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
                  <div className="flex flex-1 items-center gap-3">
                    {renderAvatar(log)}
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-slate-800">
                        {fullName ?? log.user_email ?? 'System'}
                      </span>
                      <span className="text-xs uppercase tracking-wide text-slate-400">
                        {log.user_email ?? 'service account'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 text-sm text-slate-600 sm:flex-[0.9]">
                    <span className="font-medium text-slate-700 sm:hidden">Action</span>
                    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-blue-600">
                      {log.action}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2 text-sm text-slate-600 sm:flex-[0.8]">
                    <span className="font-medium text-slate-700 sm:hidden">IP</span>
                    <span className="font-mono text-xs text-slate-500">{log.ip_address ?? '—'}</span>
                  </div>

                  <div className="flex flex-col gap-2 text-right text-sm text-slate-600 sm:flex-[0.8]">
                    <span className="font-medium text-slate-700 sm:hidden">Timestamp</span>
                    <span>{formatted}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {logs.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-slate-50/80 p-6 text-sm text-slate-500">
          <h2 className="mb-3 text-base font-semibold text-slate-700">About this log</h2>
          <p className="leading-relaxed">
            Each entry captures the actor, the action performed, the resource that was affected, and the originating IP
            address. Raw before / after payloads are retained server-side so you can investigate operational changes with
            confidence.
          </p>
          <p className="mt-3 leading-relaxed">
            Need deeper analytics or exports? Reach out to the platform team – the audit trail API supports pagination
            and server-side filtering by actor, action type, entity, and date range.
          </p>
        </section>
      )}
    </div>
  );
};

export default AuditLogsPage;
