'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  DownloadCloud,
  FileText,
  Loader2,
  MapPin,
  RefreshCcw,
  Users,
  Flag,
  ListTodo,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../../../../context/auth-context';
import { useRouter } from 'next/navigation';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type ProjectContributor = {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  joinedAt: string;
};

type ProjectDocumentVersion = {
  id: string;
  version: number;
  fileName: string;
  fileMime: string;
  fileSize: number | null;
  uploadedAt: string;
  downloadUrl: string | null;
};

type ProjectDocument = {
  id: string;
  title: string;
  category: string;
  description: string | null;
  uploadedBy: string | null;
  uploadedAt: string;
  isArchived: boolean;
  latestVersion: ProjectDocumentVersion | null;
};

type ProjectMilestone = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: string | null;
  progress: number | null;
  createdAt: string;
};

type ProjectTask = {
  id: string;
  title: string;
  status: string | null;
  priority: string | null;
  dueDate: string | null;
  updatedAt: string;
  assignee: {
    id: string | null;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    avatarUrl: string | null;
  } | null;
};

type ProjectReport = {
  id: string;
  title: string;
  summary: string | null;
  createdAt: string;
  createdBy: string | null;
};

type ProjectRecord = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  status: string | null;
  department_id: string | null;
  department_name?: string | null;
  budget: number | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
  contributors: ProjectContributor[];
  documents: ProjectDocument[];
  milestones: ProjectMilestone[];
  tasks: ProjectTask[];
  reports: ProjectReport[];
};

type TimelineEntry = {
  label: string;
  date: string | null;
  tone: 'primary' | 'muted';
  description?: string;
};

const statusTokens: Record<string, { label: string; tone: string }> = {
  planned: { label: 'Planned', tone: 'bg-indigo-50 text-indigo-600 border-indigo-200' },
  in_progress: { label: 'In progress', tone: 'bg-blue-50 text-blue-600 border-blue-200' },
  review: { label: 'In review', tone: 'bg-amber-50 text-amber-600 border-amber-200' },
  delayed: { label: 'Delayed', tone: 'bg-rose-50 text-rose-600 border-rose-200' },
  completed: { label: 'Completed', tone: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
  archived: { label: 'Archived', tone: 'bg-slate-100 text-slate-500 border-slate-200' },
};

const ArchivesPage = () => {
  const { isSuperAdmin, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!authLoading && !isSuperAdmin) {
      router.replace('/dashboard');
    }
  }, [authLoading, isSuperAdmin, router]);

  useEffect(() => {
    if (!isSuperAdmin) return;

    const controller = new AbortController();

    const fetchProjects = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE}/api/projects`, {
          credentials: 'include',
          signal: controller.signal,
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(payload.message || 'Unable to load archives');
        }

        const payload = await response.json();
        const raw: ProjectRecord[] = payload.data ?? [];
        const normalized = Array.isArray(raw)
          ? raw.map((project) => ({
              ...project,
              contributors: Array.isArray(project.contributors) ? project.contributors : [],
              documents: Array.isArray(project.documents) ? project.documents : [],
              milestones: Array.isArray(project.milestones) ? project.milestones : [],
              tasks: Array.isArray(project.tasks) ? project.tasks : [],
              reports: Array.isArray(project.reports) ? project.reports : [],
            }))
          : [];
        setProjects(normalized);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError((err as Error).message || 'Unexpected error loading project archives');
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();

    return () => controller.abort();
  }, [isSuperAdmin, refreshKey]);

  const sortedProjects = useMemo(() => {
    return [...projects].sort((a, b) => {
      const aDate = new Date(a.created_at).getTime();
      const bDate = new Date(b.created_at).getTime();
      return bDate - aDate;
    });
  }, [projects]);

  const describeTimeline = (project: ProjectRecord): TimelineEntry[] => {
    return [
      {
        label: 'Project created',
        date: project.created_at,
        tone: 'primary',
        description: 'Administrative record generated',
      },
      {
        label: 'Kick-off',
        date: project.start_date,
        tone: 'primary',
        description: project.start_date ? 'Delivery window opened' : 'No start date recorded',
      },
      {
        label: 'Target completion',
        date: project.end_date,
        tone: 'muted',
        description: project.end_date ? 'Current planned finish' : 'Not yet scheduled',
      },
      {
        label: 'Last update',
        date: project.updated_at,
        tone: 'muted',
        description: 'Most recent change registered in the system',
      },
    ];
  };

  const initialsForContributor = (contributor: ProjectContributor) => {
    const first = contributor.firstName?.charAt(0) ?? '';
    const last = contributor.lastName?.charAt(0) ?? contributor.email?.charAt(0) ?? '';
    return `${first}${last}`.toUpperCase() || 'U';
  };

  const formatDateTime = (value: string | null, fallback = 'Not recorded') => {
    if (!value) return fallback;
    try {
      return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
    } catch (error) {
      return fallback;
    }
  };

  const prettyStatus = (value: string | null) => {
    if (!value) return 'Unknown';
    return value
      .split('_')
      .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
      .join(' ');
  };

  if (authLoading || !isSuperAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Validating permissions…
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 bg-white p-6 sm:p-10">
      <header className="flex flex-col gap-2">
        <div className="inline-flex items-center gap-3 text-slate-500">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
            <Archive className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Project archives</h1>
            <p className="text-sm text-slate-500">
              Browse historical delivery records to understand past initiatives, timelines, and stewardship.
            </p>
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <Calendar className="h-4 w-4 text-blue-500" />
          <span>Chronological overview of {sortedProjects.length} recorded projects</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-600"
          >
            <RefreshCcw className="h-4 w-4" /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center bg-white">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading archived projects…
          </div>
        </div>
      ) : error ? (
        <div className="bg-white px-6 py-10 text-center text-sm text-rose-600">{error}</div>
      ) : sortedProjects.length === 0 ? (
        <div className="bg-white px-6 py-12 text-center text-sm text-slate-500">
          No projects have been archived yet. Once delivery teams mark projects as completed, they will appear here with
          their historical timeline.
        </div>
      ) : (
        <section className="grid gap-5">
          {sortedProjects.map((project) => {
            const contributors = Array.isArray(project.contributors) ? project.contributors : [];
            const documents = Array.isArray(project.documents) ? project.documents : [];
            const milestones = Array.isArray(project.milestones) ? project.milestones : [];
            const tasks = Array.isArray(project.tasks) ? project.tasks : [];
            const reports = Array.isArray(project.reports) ? project.reports : [];
            const statusKey = project.status?.toLowerCase() ?? 'planned';
            const statusToken = statusTokens[statusKey] ?? statusTokens.planned;
            const department = project.department_name || project.department_id;
            const timeline = describeTimeline(project);

            return (
              <article key={project.id} className="rounded-3xl border border-slate-200 bg-white shadow-sm shadow-slate-100">
                <div className="flex flex-col gap-4 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-semibold text-slate-900">{project.name}</h2>
                      {project.code && (
                        <span className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {project.code}
                        </span>
                      )}
                    </div>
                    {project.description && (
                      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">{project.description}</p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
                      {department && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {department}
                        </span>
                      )}
                      {typeof project.budget === 'number' && (
                        <span>Budget: ${project.budget.toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-start gap-2 text-sm text-slate-600 sm:items-end">
                    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${statusToken.tone}`}>
                      {statusToken.label}
                    </span>
                    <span className="text-xs text-slate-400">
                      Last touched {new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(project.updated_at))}
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 px-6 py-5 sm:grid-cols-2 lg:grid-cols-4">
                  {timeline.map((entry) => (
                    <div key={entry.label} className="flex flex-col gap-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{entry.label}</div>
                      <div className={`text-sm font-medium ${entry.tone === 'primary' ? 'text-slate-800' : 'text-slate-500'}`}>
                        {formatDateTime(entry.date)}
                      </div>
                      {entry.description && <div className="text-xs text-slate-400">{entry.description}</div>}
                    </div>
                  ))}
                </div>

                <div className="grid gap-6 border-t border-slate-100 px-6 py-6 lg:grid-cols-5">
                  <section className="lg:col-span-2">
                    <header className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <Users className="h-4 w-4 text-blue-600" /> Contributors
                    </header>
                    {contributors.length === 0 ? (
                      <p className="text-xs text-slate-400">No collaborators recorded.</p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {contributors.map((member) => (
                          <li key={`${project.id}-member-${member.id}`} className="flex items-center gap-3">
                            {member.avatarUrl ? (
                              <img
                                src={member.avatarUrl}
                                alt={member.email}
                                className="h-14 w-14 rounded-full object-cover"
                              />
                            ) : (
                              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 text-sm font-semibold text-white">
                                {initialsForContributor(member)}
                              </span>
                            )}
                            <div className="flex flex-col">
                              <span className="text-sm font-medium text-slate-800">
                                {member.firstName || member.lastName
                                  ? `${member.firstName ?? ''} ${member.lastName ?? ''}`.trim()
                                  : member.email}
                              </span>
                              <span className="text-xs text-slate-400">
                                {member.role ? prettyStatus(member.role) : 'Contributor'} · Joined {formatDateTime(member.joinedAt)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="lg:col-span-3">
                    <header className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <FileText className="h-4 w-4 text-blue-600" /> Documents
                    </header>
                    {documents.length === 0 ? (
                      <p className="text-xs text-slate-400">No project documents archived.</p>
                    ) : (
                      <ul className="grid gap-3">
                        {documents.map((document) => (
                          <li
                            key={`${project.id}-document-${document.id}`}
                            className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex flex-col">
                              <span className="text-sm font-semibold text-slate-800">{document.title}</span>
                              <span className="text-xs uppercase tracking-wide text-slate-400">
                                {document.category || 'uncategorized'} · Uploaded {formatDateTime(document.uploadedAt)}
                              </span>
                              {document.description && (
                                <span className="text-xs text-slate-500">{document.description}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              {document.latestVersion?.downloadUrl ? (
                                <a
                                  href={document.latestVersion.downloadUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1 text-xs font-semibold text-blue-600 transition hover:border-blue-200"
                                >
                                  <DownloadCloud className="h-4 w-4" /> Download
                                </a>
                              ) : (
                                <span className="text-xs text-slate-400">No download</span>
                              )}
                              <span className="text-xs text-slate-400">
                                v{document.latestVersion?.version ?? 1} · {document.latestVersion?.fileMime || 'n/a'}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>

                <div className="grid gap-6 border-t border-slate-100 px-6 py-6 lg:grid-cols-3">
                  <section className="lg:col-span-1">
                    <header className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <Flag className="h-4 w-4 text-blue-600" /> Milestones
                    </header>
                    {milestones.length === 0 ? (
                      <p className="text-xs text-slate-400">No milestones tracked.</p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {milestones.map((milestone) => (
                          <li key={`${project.id}-milestone-${milestone.id}`} className="rounded-2xl border border-slate-200 p-3">
                            <div className="text-sm font-semibold text-slate-800">{milestone.title}</div>
                            <div className="text-xs text-slate-500">{milestone.description ?? 'No description recorded.'}</div>
                            <div className="mt-2 flex flex-wrap gap-3 text-xs uppercase tracking-wide text-slate-400">
                              <span>Status: {prettyStatus(milestone.status)}</span>
                              <span>Due {formatDateTime(milestone.dueDate)}</span>
                              {typeof milestone.progress === 'number' && <span>{milestone.progress}% complete</span>}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="lg:col-span-1">
                    <header className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <ListTodo className="h-4 w-4 text-blue-600" /> Tasks snapshot
                    </header>
                    {tasks.length === 0 ? (
                      <p className="text-xs text-slate-400">No tasks registered for this archive.</p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {tasks.slice(0, 5).map((task) => (
                          <li key={`${project.id}-task-${task.id}`} className="rounded-2xl border border-slate-200 p-3">
                            <div className="text-sm font-semibold text-slate-800">{task.title}</div>
                            <div className="text-xs uppercase tracking-wide text-slate-400">
                              {prettyStatus(task.status)} · Priority {prettyStatus(task.priority)}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                              <span>Due {formatDateTime(task.dueDate, 'No due date')}</span>
                              {task.assignee && (
                                <span>
                                  Owner: {task.assignee.firstName || task.assignee.lastName
                                    ? `${task.assignee.firstName ?? ''} ${task.assignee.lastName ?? ''}`.trim()
                                    : task.assignee.email ?? 'Unassigned'}
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                        {tasks.length > 5 && (
                          <span className="text-xs text-slate-400">+ {tasks.length - 5} additional tasks stored in history</span>
                        )}
                      </ul>
                    )}
                  </section>

                  <section className="lg:col-span-1">
                    <header className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                      <ClipboardCheck className="h-4 w-4 text-blue-600" /> Reports
                    </header>
                    {reports.length === 0 ? (
                      <p className="text-xs text-slate-400">No formal reports filed.</p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {reports.map((report) => (
                          <li key={`${project.id}-report-${report.id}`} className="rounded-2xl border border-slate-200 p-3">
                            <div className="text-sm font-semibold text-slate-800">{report.title}</div>
                            <div className="text-xs text-slate-500">{report.summary ?? 'No summary provided.'}</div>
                            <div className="mt-2 text-xs uppercase tracking-wide text-slate-400">
                              Logged {formatDateTime(report.createdAt)} · By {report.createdBy ?? 'unknown'}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {sortedProjects.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-slate-50/80 p-6 text-sm text-slate-500">
          <h2 className="mb-3 text-base font-semibold text-slate-700">Archival overview</h2>
          <p className="leading-relaxed">
            This view consolidates completed and historical projects so leadership and compliance teams can
            understand when initiatives launched, who sponsored them, and when milestones shifted. Use the refresh
            control above to synchronize with the source of record.
          </p>
          <p className="mt-3 leading-relaxed">
            Need to drill into a specific project? Open the project detail page from the Projects area for live data,
            attachments, and related conversations.
          </p>
        </section>
      )}
    </div>
  );
};

export default ArchivesPage;
