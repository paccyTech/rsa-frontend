'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Check,
  CheckCircle2,
  CheckSquare,
  ListChecks,
  DownloadCloud,
  FileText,
  Filter,
  Loader2,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  Shield,
  Square,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../../../context/auth-context';
import { useToast } from '../../../../context/toast-context';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type UserRole = 'super_admin' | 'admin' | 'project_manager' | 'engineer';
type UserStatus = 'active' | 'suspended' | 'pending';

type ManagedUser = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url?: string | null;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
  last_login_at?: string | null;
  last_activity_at?: string | null;
};

type UserPayload = {
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  role?: UserRole;
  status?: UserStatus;
};

type FormMode = 'create' | 'edit';

type FormState = {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  password: string;
};

const defaultFormState: FormState = {
  firstName: '',
  lastName: '',
  email: '',
  role: 'engineer',
  status: 'active',
  password: '',
};

const roleBadges: Record<UserRole, { label: string; tone: string }> = {
  super_admin: { label: 'Super admin', tone: 'bg-purple-100 text-purple-700 border-purple-200' },
  admin: { label: 'Admin', tone: 'bg-rose-100 text-rose-600 border-rose-200' },
  project_manager: { label: 'PM', tone: 'bg-amber-100 text-amber-700 border-amber-200' },
  engineer: { label: 'Engineer', tone: 'bg-blue-100 text-blue-600 border-blue-200' },
};

const statusBadges: Record<UserStatus, { label: string; tone: string }> = {
  active: { label: 'Active', tone: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  suspended: { label: 'Suspended', tone: 'bg-rose-100 text-rose-600 border-rose-200' },
  pending: { label: 'Pending', tone: 'bg-amber-100 text-amber-700 border-amber-200' },
};

const roleOptions = [
  { label: 'Super admin', value: 'super_admin' as const },
  { label: 'Admin', value: 'admin' as const },
  { label: 'PM', value: 'project_manager' as const },
  { label: 'Engineer', value: 'engineer' as const },
];

const statusOptions = [
  { label: 'Active', value: 'active' as const },
  { label: 'Suspended', value: 'suspended' as const },
  { label: 'Pending', value: 'pending' as const },
];

const ALL_ROLES: UserRole[] = ['super_admin', 'admin', 'project_manager', 'engineer'];

const PERMISSION_DEFINITIONS = [
  { name: 'user:create', description: 'Create new users', category: 'User management' },
  { name: 'user:read', description: 'View user details', category: 'User management' },
  { name: 'user:update', description: 'Update user information', category: 'User management' },
  { name: 'user:delete', description: 'Delete users', category: 'User management' },
  { name: 'user:manage_teams', description: 'Add or remove users from teams', category: 'User management' },
  { name: 'user:manage_roles', description: 'Change user roles', category: 'User management' },
  { name: 'user:manage_sessions', description: 'Manage user sessions', category: 'User management' },

  { name: 'team:create', description: 'Create new teams', category: 'Team management' },
  { name: 'team:read', description: 'View team details', category: 'Team management' },
  { name: 'team:update', description: 'Update team information', category: 'Team management' },
  { name: 'team:delete', description: 'Delete teams', category: 'Team management' },
  { name: 'team:manage_members', description: 'Manage team member assignments', category: 'Team management' },

  { name: 'project:create', description: 'Create new projects', category: 'Project management' },
  { name: 'project:read', description: 'View project details', category: 'Project management' },
  { name: 'project:update', description: 'Update project information', category: 'Project management' },
  { name: 'project:delete', description: 'Delete projects', category: 'Project management' },

  { name: 'audit:read', description: 'View audit logs', category: 'Audit logs' },

  { name: 'settings:manage', description: 'Update system settings', category: 'System settings' },

  { name: 'admin:dashboard:view', description: 'View admin dashboard analytics', category: 'Admin analytics' },
];

const roleAssignmentsBase: Record<UserRole, string[]> = {
  super_admin: PERMISSION_DEFINITIONS.map((permission) => permission.name),
  admin: PERMISSION_DEFINITIONS.map((permission) => permission.name),
  project_manager: [
    'user:read',
    'user:manage_teams',
    'team:manage_members',
    'team:read',
    'project:create',
    'project:read',
    'project:update',
    'admin:dashboard:view',
  ],
  engineer: [
    'user:read',
    'project:read',
    'team:read',
  ],
};

const PERMISSION_CATALOG = PERMISSION_DEFINITIONS.map((definition) => {
  const roles = ALL_ROLES.filter((role) => roleAssignmentsBase[role].includes(definition.name));
  return {
    ...definition,
    roles,
  };
});

const PERMISSION_GROUPS = PERMISSION_CATALOG.reduce<Array<{
  category: string;
  permissions: (typeof PERMISSION_CATALOG)[number][];
}>>((groups, permission) => {
  const existing = groups.find((group) => group.category === permission.category);
  if (existing) {
    existing.permissions.push(permission);
    return groups;
  }
  return [...groups, { category: permission.category, permissions: [permission] }];
}, []);

type DashboardStats = {
  users: {
    total: number;
    byRole: { role: string; count: number }[];
    active: { active: number; total: number; percentage: number };
  };
};

export default function ManageUsersPage() {
  const { user: currentUser, isSuperAdmin, isAdmin, isLoading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && !isSuperAdmin && !isAdmin) {
      router.replace('/dashboard');
    }
  }, [authLoading, isSuperAdmin, isAdmin, router]);

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Verifying administrative access…
        </div>
      </div>
    );
  }

  if (!isSuperAdmin && !isAdmin) {
    return null;
  }

  return <ManageUsersView currentUserId={currentUser?.id ?? ''} />;
}

function ManageUsersView({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<FormMode>('create');
  const [formState, setFormState] = useState<FormState>(defaultFormState);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<UserStatus | 'all'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [metrics, setMetrics] = useState<DashboardStats | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<ManagedUser | null>(null);
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { showToast } = useToast();
  const { isSuperAdmin } = useAuth();

  const fetchUsers = useCallback(
    async (options?: { keepSelection?: boolean }) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: '200' });
        if (search.trim()) params.set('search', search.trim());
        if (roleFilter !== 'all') params.set('role', roleFilter);
        if (statusFilter !== 'all') params.set('status', statusFilter);

        const response = await fetch(`${API_BASE}/api/users?${params.toString()}`, { credentials: 'include' });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load users');
        }
        const payload = await response.json();
        const list: ManagedUser[] = Array.isArray(payload.data) ? payload.data : [];
        setUsers(list);

        if (!options?.keepSelection) {
          setSelectedIds(() => new Set());
        } else {
          setSelectedIds((previous) => {
            const remaining = new Set<string>();
            list.forEach((user) => {
              if (previous.has(user.id)) {
                remaining.add(user.id);
              }
            });
            return remaining;
          });
        }
      } catch (err) {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Unexpected error loading users');
      } finally {
        setLoading(false);
      }
    },
    [roleFilter, search, statusFilter]
  );

  const fetchMetrics = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/api/admin/dashboard/stats`, { credentials: 'include' });
      if (!response.ok) return;
      const data = await response.json();
      setMetrics(data?.data ?? null);
    } catch (error) {
      console.error('Failed to load metrics', error);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    fetchMetrics();
  }, [fetchUsers, fetchMetrics]);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const matchesRole = roleFilter === 'all' || user.role === roleFilter;
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter;
      if (!matchesRole || !matchesStatus) return false;
      if (!search.trim()) return true;
      const query = search.trim().toLowerCase();
      const fullName = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim().toLowerCase();
      return (
        user.email.toLowerCase().includes(query) ||
        fullName.includes(query) ||
        user.role.toLowerCase().includes(query) ||
        user.status.toLowerCase().includes(query)
      );
    });
  }, [users, roleFilter, statusFilter, search]);

  const roleBreakdown = useMemo(
    () =>
      (metrics?.users?.byRole ?? []).map((entry) => ({
        role: entry.role,
        count: Number(entry.count) || 0,
      })),
    [metrics]
  );

  const totalMembers = useMemo(() => {
    const sum = roleBreakdown.reduce((acc, entry) => acc + entry.count, 0);
    if (sum > 0) return sum;
    const reported = Number(metrics?.users?.total ?? 0);
    if (Number.isFinite(reported) && reported > 0) return reported;
    return users.length;
  }, [roleBreakdown, metrics, users.length]);

  const activeMembers = useMemo(() => {
    const value = Number(metrics?.users?.active?.active ?? 0);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }, [metrics]);

  const activeRate = useMemo(() => {
    const provided = Number(metrics?.users?.active?.percentage ?? Number.NaN);
    if (!Number.isNaN(provided)) {
      return Math.max(0, Math.min(100, provided));
    }
    if (totalMembers > 0) {
      return Math.min(100, Math.round((activeMembers / totalMembers) * 1000) / 10);
    }
    return 0;
  }, [metrics, activeMembers, totalMembers]);

  const activeRateLabel = useMemo(() => {
    return Number.isInteger(activeRate)
      ? `${activeRate.toFixed(0)}% active rate`
      : `${activeRate.toFixed(1)}% active rate`;
  }, [activeRate]);

  const roleSparkline = useMemo(() => {
    const breakdown = metrics?.users?.byRole;
    if (Array.isArray(breakdown) && breakdown.length) {
      return breakdown.map((entry) => Number(entry.count) || 0);
    }
    return [totalMembers];
  }, [metrics?.users?.byRole, totalMembers]);

  const engagementSparkline = useMemo(() => {
    const history = (metrics?.users?.active as any)?.history;
    if (Array.isArray(history) && history.length) {
      return history.map((point) => Number(point?.active ?? point?.value ?? 0));
    }
    return [activeMembers];
  }, [metrics?.users?.active, activeMembers]);

  const toggleSelection = (userId: string) => {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (copy.has(userId)) {
        copy.delete(userId);
      } else {
        copy.add(userId);
      }
      return copy;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      if (prev.size === filteredUsers.length) {
        return new Set();
      }
      return new Set(filteredUsers.map((user) => user.id));
    });
  };

  const openCreate = () => {
    setFormMode('create');
    setFormState(defaultFormState);
    setFormOpen(true);
  };

  const openEdit = (user: ManagedUser) => {
    if (user.role === 'super_admin' && !isSuperAdmin) {
      setError('Only a super admin can update another super admin');
      return;
    }
    setFormMode('edit');
    setFormState({
      id: user.id,
      firstName: user.first_name ?? '',
      lastName: user.last_name ?? '',
      email: user.email,
      role: user.role,
      status: user.status,
      password: '',
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setFormState(defaultFormState);
    setFormSubmitting(false);
  };

  const handleFormChange = (field: keyof FormState) => (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormState((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormSubmitting(true);
    setError(null);

    const payload: UserPayload & { password?: string } = {
      email: formState.email.trim(),
      first_name: formState.firstName.trim(),
      last_name: formState.lastName.trim(),
      role: formState.role,
      status: formState.status,
    };

    if (formMode === 'create') {
      payload.password = formState.password;
    }

    try {
      const endpoint =
        formMode === 'create'
          ? `${API_BASE}/api/users`
          : `${API_BASE}/api/users/${formState.id}`;

      const response = await fetch(endpoint, {
        method: formMode === 'create' ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to save user');
      }

      await fetchUsers({ keepSelection: true });
      closeForm();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Unexpected error saving user');
      setFormSubmitting(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setExportingPdf(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const response = await fetch(`${API_BASE}/api/users/export.pdf?${params.toString()}`, {
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to export users to PDF');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rsa-users-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast({
        title: 'PDF export ready',
        description: 'User directory PDF download started.',
        variant: 'success',
        duration: 4000,
      });
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : 'Unexpected error exporting users to PDF';
      setError(message);
      showToast({
        title: 'PDF export failed',
        description: message,
        variant: 'error',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDelete = async (userId: string) => {
    const target = users.find((user) => user.id === userId);
    if (target?.role === 'super_admin' && !isSuperAdmin) {
      setError('Only a super admin can delete another super admin');
      return;
    }
    if (userId === currentUserId) {
      setError('You cannot delete your own account');
      return;
    }

    setUserToDelete(target || null);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;

    setDeletingUserId(userToDelete.id);
    setError(null);
    setDeleteModalOpen(false);

    try {
      const response = await fetch(`${API_BASE}/api/users/${userToDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to delete user');
      }

      await fetchUsers({ keepSelection: true });
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Unexpected error deleting user');
    } finally {
      setDeletingUserId(null);
      setUserToDelete(null);
    }
  };

  const cancelDelete = () => {
    setDeleteModalOpen(false);
    setUserToDelete(null);
  };

  const performBulkRequest = async (
    endpoint: string,
    body: Record<string, unknown>,
    successMessage: string
  ) => {
    if (selectedIds.size === 0) {
      setError('Select at least one user to continue');
      return;
    }

    if (!isSuperAdmin) {
      const includesSuperAdmin = users.some((user) => selectedIds.has(user.id) && user.role === 'super_admin');
      if (includesSuperAdmin) {
        setError('Only a super admin can modify another super admin');
        return;
      }
    }

    setBulkLoading(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ userIds: Array.from(selectedIds), ...body }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Bulk action failed');
      }

      await fetchUsers();
      await fetchMetrics();
      showToast({ title: successMessage, variant: 'success' });
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Unexpected error running bulk action');
      showToast({
        title: 'Bulk action failed',
        description: err instanceof Error ? err.message : 'Unexpected error running bulk action',
        variant: 'error',
      });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const response = await fetch(`${API_BASE}/api/users/export?${params.toString()}`, {
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to export users');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rsa-users-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast({ title: 'Export ready', description: 'User CSV download started.', variant: 'success', duration: 4000 });
    } catch (error) {
      console.error(error);
      setError(error instanceof Error ? error.message : 'Unexpected error exporting users');
      showToast({
        title: 'Export failed',
        description: error instanceof Error ? error.message : 'Unexpected error exporting users',
        variant: 'error',
      });
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.includes('csv')) {
      setError('Please select a CSV file');
      return;
    }

    setImporting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE}/api/users/import`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload.message || 'Import failed');
      }

      await fetchUsers();
      await fetchMetrics();

      const generated = Array.isArray(payload.generatedPasswords) ? payload.generatedPasswords : [];
      const totals = payload.totals ?? { created: 0, updated: 0, skipped: 0 };
      showToast({
        title: 'Import complete',
        description: `Created ${totals.created ?? 0}, updated ${totals.updated ?? 0}, skipped ${totals.skipped ?? 0}.`,
        variant: 'success',
        duration: 6000,
      });

      if (generated.length > 0) {
        showToast({
          title: 'Temporary passwords generated',
          description: generated.map((item: { email: string; password: string }) => `${item.email}: ${item.password}`).join('\n'),
          variant: 'info',
          duration: 8000,
        });
      }

      const errors = Array.isArray(payload.errors) ? payload.errors : [];
      if (errors.length > 0) {
        const warning = `Imported with warnings:\n${errors.join('\n')}`;
        setError(warning);
        showToast({
          title: 'Import completed with warnings',
          description: errors.join('\n'),
          variant: 'warning',
          duration: 8000,
        });
      } else {
        setError(null);
      }
    } catch (error) {
      console.error(error);
      setError(error instanceof Error ? error.message : 'Unexpected error importing users');
      showToast({
        title: 'Import failed',
        description: error instanceof Error ? error.message : 'Unexpected error importing users',
        variant: 'error',
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const selectedCount = selectedIds.size;
  const allSelected = selectedCount > 0 && selectedCount === filteredUsers.length;

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Administration</span>
          <h1 className="text-3xl font-semibold text-slate-900">Manage team accounts</h1>
          <p className="text-sm text-slate-500 max-w-2xl">
            Create, promote, and maintain user access across the RSA delivery studio. Bulk tools and CSV import/export help keep roster data in sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => fetchUsers({ keepSelection: true })}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-blue-300 hover:text-blue-600"
            disabled={loading}
          >
            <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setPermissionsModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-100"
          >
            <ListChecks className="h-4 w-4" />
            Permissions
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New user
          </button>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard
          title="Total members"
          subtitle="Across all roles"
          value={totalMembers}
          trendLabel="Current roster"
          sparkline={roleSparkline}
          sparkLabel="Roles snapshot"
          icon={<Users className="h-5 w-5" />}
          accent="from-sky-500 via-blue-500 to-indigo-500"
        />
        <MetricCard
          title="Active this month"
          subtitle="Logged in within 30 days"
          value={activeMembers}
          trendLabel={metrics?.users?.active ? activeRateLabel : 'Awaiting activity data'}
          sparkline={engagementSparkline}
          sparkLabel="30-day momentum"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="from-emerald-500 via-teal-500 to-cyan-500"
        />
        <RoleDistributionCard byRole={roleBreakdown} total={totalMembers} />
      </section>

      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder="Search name, email, role, status"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Filter className="h-4 w-4" /> Filters
            </div>

            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as UserRole | 'all')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All roles</option>
              {roleOptions.map(({ label, value }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as UserStatus | 'all')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All statuses</option>
              {statusOptions.map(({ label, value }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-blue-300 hover:text-blue-600"
            >
              <DownloadCloud className="h-4 w-4" /> Export CSV
            </button>
            <button
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-gradient-to-r from-rose-600 via-rose-500 to-red-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-rose-500 hover:via-rose-400 hover:to-red-400 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              {exportingPdf ? 'Exporting…' : 'Export PDF'}
            </button>
            <button
              onClick={handleImportClick}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-emerald-300 hover:text-emerald-600"
              disabled={importing}
            >
              <UploadCloud className={`h-4 w-4 ${importing ? 'animate-spin' : ''}`} />
              {importing ? 'Importing…' : 'Import CSV'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleImport}
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-600">
            <Shield className="h-4 w-4" />
            <span className="whitespace-pre-line">{error}</span>
          </div>
        )}

        {selectedCount > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm text-blue-700">
            <Check className="h-4 w-4" />
            <span className="font-semibold">{selectedCount}</span>
            <span>selected</span>
            <div className="mx-2 h-4 w-px bg-blue-200" />
            <button
              onClick={() => performBulkRequest(`${API_BASE}/api/users/bulk/status`, { status: 'active' }, 'Selected users activated')}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
              disabled={bulkLoading}
            >
              Activate
            </button>
            <button
              onClick={() => performBulkRequest(`${API_BASE}/api/users/bulk/status`, { status: 'suspended' }, 'Selected users suspended')}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
              disabled={bulkLoading}
            >
              Suspend
            </button>
            <button
              onClick={() => performBulkRequest(`${API_BASE}/api/users/bulk/status`, { status: 'pending' }, 'Selected users marked pending')}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
              disabled={bulkLoading}
            >
              Mark pending
            </button>
            <div className="mx-2 h-4 w-px bg-blue-200" />
            {isSuperAdmin && (
              <button
                onClick={() => performBulkRequest(`${API_BASE}/api/users/bulk/role`, { role: 'super_admin' }, 'Role updated to super admin')}
                className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                disabled={bulkLoading}
              >
                Elevate to super admin
              </button>
            )}
            <button
              onClick={() => performBulkRequest(`${API_BASE}/api/users/bulk/role`, { role: 'admin' }, 'Role updated to admin')}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
              disabled={bulkLoading}
            >
              Promote to admin
            </button>
            <button
              onClick={() => performBulkRequest(`${API_BASE}/api/users/bulk/role`, { role: 'project_manager' }, 'Role updated to project manager')}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
              disabled={bulkLoading}
            >
              Set as PM
            </button>
            <button
              onClick={() => performBulkRequest(`${API_BASE}/api/users/bulk/role`, { role: 'engineer' }, 'Role updated to engineer')}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
              disabled={bulkLoading}
            >
              Set as engineer
            </button>
            <div className="mx-2 h-4 w-px bg-blue-200" />
            <button
              onClick={() =>
                performBulkRequest(
                  `${API_BASE}/api/users/bulk/delete`,
                  {},
                  'Selected users deleted'
                )
              }
              className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-100"
              disabled={bulkLoading}
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>
        )}

        <div className="mt-6 rounded-3xl border border-slate-200">
          <div className="w-full overflow-x-auto">
            <table className="w-full divide-y divide-slate-200">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">
                  <button
                    onClick={toggleSelectAll}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:border-blue-300 hover:text-blue-600"
                    aria-label={allSelected ? 'Clear selection' : 'Select all'}
                  >
                    {allSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                  </button>
                </th>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Last seen</th>
                <th className="px-6 py-3">Created</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-sm text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-4">
                      <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                      <span>Loading users…</span>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <Users className="h-10 w-10 text-slate-300" />
                      <span>No users found. Adjust your search or filters.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const fullName = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim();
                  const roleBadge = roleBadges[user.role];
                  const statusBadge = statusBadges[user.status];
                  const initials = (user.first_name?.[0] ?? '') + (user.last_name?.[0] ?? '');
                  const lastSeen = user.last_activity_at || user.last_login_at;
                  const selected = selectedIds.has(user.id);

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <button
                          onClick={() => toggleSelection(user.id)}
                          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:border-blue-300 hover:text-blue-600"
                          aria-label={selected ? 'Deselect user' : 'Select user'}
                        >
                          {selected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {user.avatar_url ? (
                            <img
                              src={user.avatar_url}
                              alt={fullName || user.email}
                              className="h-14 w-14 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 text-sm font-semibold uppercase text-white">
                              {initials || user.email[0] || '?'}
                            </div>
                          )}
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900">{fullName || '—'}</span>
                            <span className="text-xs text-slate-400">{user.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${roleBadge.tone}`}
                        >
                          {roleBadge.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadge.tone}`}
                        >
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {lastSeen ? new Date(lastSeen).toLocaleString() : '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEdit(user)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            onClick={() => handleDelete(user.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                            disabled={deletingUserId === user.id}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {deletingUserId === user.id ? 'Deleting…' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 px-4 py-8 backdrop-blur"
        >
          <div className="relative w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              type="button"
              className="absolute right-6 top-6 text-slate-400 transition hover:text-slate-600"
              onClick={closeForm}
              aria-label="Close"
            >
              ×
            </button>

            <div className="space-y-2 pr-6">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {formMode === 'create' ? 'Create user' : 'Update user'}
              </span>
              <h2 className="text-2xl font-semibold text-slate-900">
                {formMode === 'create' ? 'Invite a teammate' : 'Edit account'}
              </h2>
              <p className="text-sm text-slate-500">
                Define the access level, status, and contact details. Passwords can be reset later if needed.
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2 text-sm font-medium text-slate-600">
                  First name
                  <input
                    type="text"
                    value={formState.firstName}
                    onChange={handleFormChange('firstName')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    placeholder="Aline"
                  />
                </label>
                <label className="space-y-2 text-sm font-medium text-slate-600">
                  Last name
                  <input
                    type="text"
                    value={formState.lastName}
                    onChange={handleFormChange('lastName')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    placeholder="Mukamana"
                  />
                </label>
              </div>

              <label className="space-y-2 text-sm font-medium text-slate-600">
                Email
                <input
                  type="email"
                  value={formState.email}
                  onChange={handleFormChange('email')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="user@rsa.gov.rw"
                  required
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2 text-sm font-medium text-slate-600">
                  Role
                  <select
                    value={formState.role}
                    onChange={handleFormChange('role')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {roleOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2 text-sm font-medium text-slate-600">
                  Status
                  <select
                    value={formState.status}
                    onChange={handleFormChange('status')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    {statusOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {formMode === 'create' && (
                <label className="space-y-2 text-sm font-medium text-slate-600">
                  Temporary password
                  <input
                    type="password"
                    value={formState.password}
                    onChange={handleFormChange('password')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    placeholder="At least 6 characters"
                    required
                  />
                </label>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-slate-800"
                disabled={formSubmitting}
              >
                {formSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Shield className="h-4 w-4" />
                    {formMode === 'create' ? 'Create user' : 'Save changes'}
                  </>
                )}
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-800"
                onClick={closeForm}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      <PermissionsModal open={permissionsModalOpen} onClose={() => setPermissionsModalOpen(false)} />

      <DeleteConfirmationModal
        open={deleteModalOpen}
        user={userToDelete}
        onClose={cancelDelete}
        onConfirm={confirmDelete}
        isDeleting={deletingUserId === userToDelete?.id}
      />
    </div>
  );
}

function DeleteConfirmationModal({
  open,
  user,
  onClose,
  onConfirm,
  isDeleting,
}: {
  open: boolean;
  user: ManagedUser | null;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
}) {
  if (!open || !user) return null;

  const fullName = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.email;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4 py-8 backdrop-blur">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100">
          <Trash2 className="h-6 w-6 text-rose-600" />
        </div>

        <h2 className="text-xl font-semibold text-slate-900">Delete user account?</h2>
        <p className="mt-2 text-sm text-slate-500">
          This will permanently delete <span className="font-semibold text-slate-700">{fullName}</span>.
          All their conversations and messages will also be removed. This action cannot be undone.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Deleting…
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                Delete user
              </>
            )}
          </button>
          <button
            onClick={onClose}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-800"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function PermissionsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 px-4 py-8 backdrop-blur">
      <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Permission catalog</span>
            <h2 className="text-2xl font-semibold text-slate-900">Backend permission matrix</h2>
            <p className="text-sm text-slate-500">
              Pulled from the backend seeder and role assignments. Admins receive all permissions; project managers and engineers inherit the subset shown below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-200 p-2 text-slate-400 transition hover:border-slate-300 hover:text-slate-600"
            aria-label="Close permissions list"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-6">
          <div className="space-y-6">
            {PERMISSION_GROUPS.map((group) => (
              <section key={group.category} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{group.category}</h3>
                  <span className="text-xs font-medium text-slate-400">
                    {group.permissions.length} permission{group.permissions.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-3">
                  {group.permissions.map((permission) => {
                    const grantedLabels = permission.roles.length === ALL_ROLES.length
                      ? ['All roles']
                      : permission.roles.map((role) => roleBadges[role].label);

                    return (
                      <article
                        key={permission.name}
                        className="rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 shadow-sm backdrop-blur-sm"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1.5">
                            <p className="text-sm font-semibold text-slate-900">{permission.name}</p>
                            <p className="text-sm text-slate-500">{permission.description}</p>
                            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                              Granted to: {grantedLabels.join(', ')}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {ALL_ROLES.map((role) => {
                              const isGranted = permission.roles.includes(role);
                              return (
                                <span
                                  key={`${permission.name}-${role}`}
                                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                                    isGranted ? roleBadges[role].tone : 'border-slate-200 bg-white text-slate-400'
                                  }`}
                                >
                                  {roleBadges[role].label}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function RoleDistributionCard({
  byRole,
  total,
}: {
  byRole: { role: string; count: number | string }[];
  total: number | string;
}) {
  const safeTotal = Math.max(0, Number(total ?? 0) || 0);

  const roleMeta: Array<{
    role: UserRole;
    label: string;
    accent: string;
    chipClass: string;
  }> = [
    {
      role: 'admin',
      label: 'Admins',
      accent: 'bg-rose-500',
      chipClass: 'text-rose-600 bg-rose-50 border-rose-100',
    },
    {
      role: 'project_manager',
      label: 'Project managers',
      accent: 'bg-amber-500',
      chipClass: 'text-amber-600 bg-amber-50 border-amber-100',
    },
    {
      role: 'engineer',
      label: 'Engineers',
      accent: 'bg-sky-500',
      chipClass: 'text-sky-600 bg-sky-50 border-sky-100',
    },
  ];

  const distribution = roleMeta.map((meta) => {
    const match = byRole.find((entry) => entry.role === meta.role);
    const rawCount = match?.count ?? 0;
    const count = Number(rawCount) || 0;
    const percentageValue = safeTotal > 0 ? Math.round((count / safeTotal) * 1000) / 10 : 0;
    const percentageLabel = Number.isInteger(percentageValue)
      ? `${percentageValue.toFixed(0)}%`
      : `${percentageValue.toFixed(1)}%`;

    return {
      ...meta,
      count,
      percentage: percentageLabel,
    };
  });

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div
        className="pointer-events-none absolute -left-8 top-8 h-40 w-40 rounded-full bg-gradient-to-br from-indigo-500 via-purple-500 to-sky-500 opacity-10 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-4 p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Admin • PM • Engineer</span>
            <p className="text-sm font-semibold text-slate-900">Role distribution</p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-sky-500 text-white shadow-lg">
            <BarChart3 className="h-5 w-5" />
          </div>
        </div>

        <div className="space-y-2">
          {distribution.map(({ role, label, accent, chipClass, count, percentage }) => (
            <div
              key={role}
              className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white/80 px-4 py-2.5 text-sm shadow-sm backdrop-blur"
            >
              <div className="flex items-center gap-3">
                <span className={`h-2.5 w-2.5 rounded-full ${accent}`} />
                <span className="font-semibold text-slate-700">{label}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-base font-semibold text-slate-900">{count.toLocaleString()}</span>
                <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${chipClass}`}>
                  {percentage}
                </span>
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {safeTotal > 0 ? `${safeTotal.toLocaleString()} members in roster` : 'No members yet'}
        </p>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  subtitle,
  value,
  trendLabel,
  sparkLabel,
  sparkline,
  icon,
  accent,
}: {
  title: string;
  subtitle: string;
  value: number | string | null | undefined;
  trendLabel?: string;
  sparkLabel?: string;
  sparkline?: number[];
  icon: ReactNode;
  accent: string;
}) {
  const numericValue = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))
      ? Number(value)
      : null;
  const displayValue = numericValue !== null ? numericValue.toLocaleString() : value ?? '—';

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div
        className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${accent} opacity-20 blur-2xl`}
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-4 p-6">
        <div className="space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{subtitle}</span>
          <p className="text-3xl font-bold text-slate-900">{displayValue}</p>
          <p className="text-sm text-slate-500">{title}</p>
          {trendLabel ? (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {trendLabel}
            </span>
          ) : null}
          {sparkline && sparkline.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-3 text-xs text-slate-500">
              <p className="font-semibold uppercase tracking-wide text-slate-400">
                {sparkLabel ?? 'Trend'}
              </p>
              <div className="flex items-end gap-[3px]">
                {sparkline.map((point, index) => {
                  const safePoint = Number.isFinite(point) ? point : 0;
                  const normalized = Math.max(4, Math.min(32, Math.round(safePoint)));
                  return (
                    <span
                      key={`${title}-spark-${index}`}
                      className="flex-1 rounded-sm bg-gradient-to-t from-blue-500 via-sky-400 to-cyan-300"
                      style={{ height: `${normalized}px` }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-lg`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
