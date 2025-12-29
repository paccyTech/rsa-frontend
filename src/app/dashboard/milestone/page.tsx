'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { CalendarDays, MapPinned, Rocket, Loader2, Plus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../../context/auth-context';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type ProjectOption = {
  id: string;
  name: string;
  code?: string | null;
  status?: string | null;
};

type MilestoneRecord = {
  id: string;
  project_id?: string | null;
  title: string;
  description?: string | null;
  due_date?: string | null;
  status: string;
  progress: number;
};

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'blocked', label: 'Blocked' },
];

const DEFAULT_FORM = {
  title: '',
  description: '',
  dueDate: '',
  status: STATUS_OPTIONS[0].value,
  progress: 0,
};

const formatDate = (value?: string | null) => {
  if (!value) return 'No target date';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const statusTone = (status: string) => {
  switch (status) {
    case 'completed':
      return 'text-emerald-600';
    case 'in_progress':
      return 'text-amber-600';
    case 'blocked':
      return 'text-rose-600';
    default:
      return 'text-slate-500';
  }
};

export default function MilestonePage() {
  const { isAdmin, isProjectManager } = useAuth();
  const canManage = isAdmin || isProjectManager;
  const canDelete = isAdmin;

  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingMilestones, setLoadingMilestones] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState({ ...DEFAULT_FORM });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoadingProjects(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/api/projects`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Unable to load projects');
      }
      const payload = await response.json();
      const items: ProjectOption[] = Array.isArray(payload.data)
        ? payload.data.map((item: any) => ({
            id: item.id,
            name: item.name ?? item.code ?? 'Untitled project',
            code: item.code ?? null,
            status: item.status ?? null,
          }))
        : [];
      setProjects(items);
      setSelectedProjectId((current) => {
        if (current && items.some((project) => project.id === current)) {
          return current;
        }
        return items.length ? items[0].id : null;
      });
    } catch (err) {
      console.error('Failed to load projects', err);
      setError(err instanceof Error ? err.message : 'Unable to load projects');
      setProjects([]);
      setSelectedProjectId(null);
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const fetchMilestones = useCallback(async (projectId: string) => {
    setLoadingMilestones(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/api/projects/${projectId}/milestones`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Unable to load milestones');
      }
      const payload = await response.json();
      const list: MilestoneRecord[] = Array.isArray(payload.data)
        ? payload.data.map((item: any) => ({
            id: item.id,
            project_id: item.project_id ?? projectId,
            title: item.title ?? 'Untitled milestone',
            description: item.description ?? null,
            due_date: item.due_date ?? null,
            status: item.status ?? 'pending',
            progress: Math.max(0, Math.min(100, Number(item.progress ?? 0))),
          }))
        : [];
      setMilestones(list);
    } catch (err) {
      console.error('Failed to load milestones', err);
      setError(err instanceof Error ? err.message : 'Unable to load milestones');
      setMilestones([]);
    } finally {
      setLoadingMilestones(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (selectedProjectId) {
      fetchMilestones(selectedProjectId);
    } else {
      setMilestones([]);
    }
  }, [fetchMilestones, selectedProjectId]);

  const handleProjectChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    setSelectedProjectId(value || null);
  };

  const openCreateModal = () => {
    if (!selectedProjectId) return;
    setFormState({ ...DEFAULT_FORM });
    setEditingId(null);
    setModalOpen(true);
  };

  const openEditModal = (milestone: MilestoneRecord) => {
    setFormState({
      title: milestone.title ?? '',
      description: milestone.description ?? '',
      dueDate: milestone.due_date ?? '',
      status: milestone.status ?? STATUS_OPTIONS[0].value,
      progress: milestone.progress ?? 0,
    });
    setEditingId(milestone.id);
    setModalOpen(true);
  };

  const handleFormChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setFormState((prev) => ({
      ...prev,
      [name]: name === 'progress' ? Number(value) : value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const projectIdForRequest = editingId
      ? selectedProjectId ?? milestones.find((item) => item.id === editingId)?.project_id ?? null
      : selectedProjectId;

    if (!projectIdForRequest) {
      setError('Select a project before managing milestones.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        title: formState.title.trim(),
        description: formState.description.trim() || null,
        due_date: formState.dueDate || null,
        status: formState.status,
        progress: Math.max(0, Math.min(100, Number(formState.progress) || 0)),
      };

      const endpoint = editingId
        ? `${API_BASE}/api/milestones/${editingId}`
        : `${API_BASE}/api/projects/${projectIdForRequest}/milestones`;
      const method = editingId ? 'PUT' : 'POST';

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to save milestone');
      }

      await fetchMilestones(projectIdForRequest);
      setModalOpen(false);
      setFormState({ ...DEFAULT_FORM });
      setEditingId(null);
    } catch (err) {
      console.error('Failed to save milestone', err);
      setError(err instanceof Error ? err.message : 'Failed to save milestone');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (milestoneId: string) => {
    if (!canDelete || !selectedProjectId) return;
    const confirmed = window.confirm('Delete this milestone? This action cannot be undone.');
    if (!confirmed) return;

    setDeletingId(milestoneId);
    setError(null);

    try {
      const response = await fetch(`${API_BASE}/api/milestones/${milestoneId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to delete milestone');
      }

      await fetchMilestones(selectedProjectId);
    } catch (err) {
      console.error('Failed to delete milestone', err);
      setError(err instanceof Error ? err.message : 'Failed to delete milestone');
    } finally {
      setDeletingId(null);
    }
  };

  const insights = useMemo(() => {
    if (!milestones.length) {
      return [
        {
          icon: <Rocket className="h-4 w-4" />,
          label: 'Completion',
          value: 'No milestones yet',
          tone: 'text-slate-400',
        },
        {
          icon: <CalendarDays className="h-4 w-4" />,
          label: 'Next gate',
          value: 'Schedule your first milestone',
          tone: 'text-blue-500',
        },
        {
          icon: <MapPinned className="h-4 w-4" />,
          label: 'Active lanes',
          value: '0 active · 0 blocked',
          tone: 'text-purple-500',
        },
      ];
    }

    const total = milestones.length;
    const avgProgress = Math.round(
      milestones.reduce((sum, milestone) => sum + (milestone.progress ?? 0), 0) / total
    );
    const active = milestones.filter((milestone) =>
      ['pending', 'in_progress'].includes(milestone.status)
    ).length;
    const blocked = milestones.filter((milestone) => milestone.status === 'blocked').length;

    const upcoming = milestones
      .filter((milestone) => milestone.due_date)
      .map((milestone) => ({
        ...milestone,
        due: new Date(milestone.due_date as string),
      }))
      .filter((milestone) => !Number.isNaN(milestone.due.getTime()))
      .sort((a, b) => a.due.getTime() - b.due.getTime());
    const today = new Date();
    const next = upcoming.find((milestone) => milestone.due >= today) ?? upcoming[0];
    const nextLabel = next ? `${formatDate(next.due_date)} · ${next.title}` : 'No scheduled gates';

    return [
      {
        icon: <Rocket className="h-4 w-4" />,
        label: 'Completion',
        value: `${avgProgress}% complete`,
        tone: avgProgress >= 80 ? 'text-emerald-500' : 'text-blue-500',
      },
      {
        icon: <CalendarDays className="h-4 w-4" />,
        label: 'Next gate',
        value: nextLabel,
        tone: 'text-blue-500',
      },
      {
        icon: <MapPinned className="h-4 w-4" />,
        label: 'Active lanes',
        value: `${active} active · ${blocked} blocked`,
        tone: blocked ? 'text-rose-500' : 'text-purple-500',
      },
    ];
  }, [milestones]);

  const statusLabel = (value: string) =>
    STATUS_OPTIONS.find((option) => option.value === value)?.label ?? value;

  return (
    <div className="space-y-12">
      <header className="space-y-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-rose-500">
          <Rocket className="h-3.5 w-3.5" /> ROADMAP COMMAND
        </div>

        <h1 className="text-3xl font-semibold text-slate-900">Keep launch moments aligned</h1>

        <p className="max-w-2xl text-sm text-slate-500">
          Track signature moments, owners, and energy levels so every milestone lands with confidence.
        </p>

        <div className="flex flex-wrap items-center gap-6 pt-4">
          {insights.map((callout) => (
            <div key={callout.label} className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center text-slate-600">
                {callout.icon}
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {callout.label}
                </p>
                <p className={`text-sm font-semibold ${callout.tone}`}>{callout.value}</p>
              </div>
            </div>
          ))}
        </div>
      </header>

      <section className="space-y-6">
        <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active project</span>
            <div className="flex flex-wrap items-center gap-3">
              <select
                className="w-64 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                value={selectedProjectId ?? ''}
                onChange={handleProjectChange}
                disabled={loadingProjects}
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
                {!projects.length && <option value="">No projects available</option>}
              </select>
              {loadingProjects && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
            </div>
          </div>

          {canManage && (
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-500/50"
              onClick={openCreateModal}
              disabled={!selectedProjectId}
            >
              <Plus className="h-4 w-4" />
              New milestone
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
          {loadingMilestones ? (
            <div className="col-span-full flex flex-col items-center gap-3 rounded-3xl border border-dashed border-slate-200 bg-white/70 p-12 text-center text-sm text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              syncing milestones...
            </div>
          ) : !milestones.length ? (
            <div className="col-span-full rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
              {selectedProjectId
                ? 'No milestones yet—record the first launch checkpoint to align the team.'
                : 'Select a project to review milestones.'}
            </div>
          ) : (
            <>
              <div className="lg:col-span-2 space-y-10">
                {milestones.map((milestone, index) => (
                  <article
                    key={milestone.id}
                    className="group relative overflow-hidden rounded-3xl border border-slate-200/60 bg-white/95 p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl"
                  >
                    <div className="absolute inset-x-6 top-0 h-1 rounded-b-full bg-gradient-to-r from-rose-500 via-blue-500 to-purple-500 opacity-40 transition group-hover:opacity-90" />
                    <div className="space-y-6">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Milestone {index + 1}</p>
                          <h2 className="mt-1 text-2xl font-semibold text-slate-900">{milestone.title}</h2>
                          {milestone.description && (
                            <p className="mt-2 text-sm text-slate-500">{milestone.description}</p>
                          )}
                        </div>
                        <div className="flex flex-col items-start gap-2 text-right text-xs font-semibold uppercase tracking-wide text-slate-400 md:items-end">
                          <span>{formatDate(milestone.due_date)}</span>
                          <span className={statusTone(milestone.status)}>{statusLabel(milestone.status)}</span>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-400">
                          <span>Momentum</span>
                          <span>{milestone.progress}% complete</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 transition-all"
                            style={{ width: `${milestone.progress}%` }}
                          />
                        </div>
                      </div>

                      {(canManage || canDelete) && (
                        <div className="flex flex-wrap items-center gap-3 pt-2">
                          {canManage && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
                              onClick={() => openEditModal(milestone)}
                            >
                              <Pencil className="h-4 w-4" />
                              Refine
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 transition hover:border-rose-400 hover:text-rose-700"
                              onClick={() => handleDelete(milestone.id)}
                              disabled={deletingId === milestone.id}
                            >
                              {deletingId === milestone.id ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                  Removing
                                </>
                              ) : (
                                <>
                                  <Trash2 className="h-4 w-4" />
                                  Remove
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              <aside className="space-y-10 rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Launch sync cadence</h2>
                  <ul className="mt-4 space-y-4 text-sm text-slate-500">
                    <li className="flex justify-between">
                      <span>Tuesday 09:00</span>
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Program stand-up
                      </span>
                    </li>
                    <li className="flex justify-between">
                      <span>Thursday 15:30</span>
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Pilot review
                      </span>
                    </li>
                    <li className="flex justify-between">
                      <span>Friday 11:00</span>
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Risk register
                      </span>
                    </li>
                  </ul>
                </div>

                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Risks & mitigations</h2>
                  <ul className="mt-4 space-y-4 text-sm text-slate-500">
                    <li>
                      🚧 <span className="font-semibold text-rose-600">Blocked milestones</span> signal ownership resets.
                    </li>
                    <li>
                      ⚠️ <span className="font-semibold text-amber-600">Align dependencies</span> before the next gate to avoid slippage.
                    </li>
                    <li>
                      ✅ <span className="font-semibold text-emerald-600">Celebrate completed launches</span> and ship retros within 48 hours.
                    </li>
                  </ul>
                </div>
              </aside>
            </>
          )}
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4 py-12 backdrop-blur">
          <div className="relative w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={() => {
                setModalOpen(false);
                setFormState({ ...DEFAULT_FORM });
                setEditingId(null);
              }}
              aria-label="Close milestone modal"
            >
              <span className="sr-only">Close</span>
              ×
            </button>

            <div className="mb-6 pr-8">
              <span className="text-xs font-semibold uppercase tracking-widest text-blue-600">
                {editingId ? 'Update milestone' : 'New milestone'}
              </span>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                {editingId ? 'Refine launch checkpoint' : 'Map the next launch moment'}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Capture clear ownership, confidence, and timeline so squads always know the next gate.
              </p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2 space-y-2">
                  <label htmlFor="title" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Title
                  </label>
                  <input
                    id="title"
                    name="title"
                    value={formState.title}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    placeholder="Close beta window"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="dueDate" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Target date
                  </label>
                  <input
                    type="date"
                    id="dueDate"
                    name="dueDate"
                    value={formState.dueDate}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="status" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </label>
                  <select
                    id="status"
                    name="status"
                    value={formState.status}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="progress" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Progress (%)
                  </label>
                  <input
                    type="number"
                    id="progress"
                    name="progress"
                    min={0}
                    max={100}
                    value={formState.progress}
                    onChange={handleFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="description" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Narrative
                </label>
                <textarea
                  id="description"
                  name="description"
                  value={formState.description}
                  onChange={handleFormChange}
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="What outcome unlocks this milestone?"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-500 hover:border-slate-400 hover:text-slate-700"
                  onClick={() => {
                    setModalOpen(false);
                    setFormState({ ...DEFAULT_FORM });
                    setEditingId(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-slate-900 px-6 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-500/50"
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving
                    </span>
                  ) : (
                    editingId ? 'Update milestone' : 'Create milestone'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
