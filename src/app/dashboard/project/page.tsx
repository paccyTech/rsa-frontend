  'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { ChangeEvent, FormEvent } from 'react';
import { DragDropUpload } from '../../../components/upload/drag-drop-upload';
import {
  AlignLeft,
  Calendar,
  CircleCheck,
  ClipboardList,
  Columns,
  Download,
  FlagTriangleRight,
  History,
  Loader2,
  Mail,
  MessageCircle,
  Paperclip,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Copy,
  Trash2,
  Upload,
  UsersRound,
  X,
  ListFilter, 
  Building2 
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { useChat } from '../../../context/chat-context';
import { ReadOnlyGuard, useReadOnly } from '../../../components/read-only-guard';

type ProjectCard = {
  name: string;
  owner: string | null;
  status: string;
  progress: number;
  health: string;
  description: string;
  id?: string;
  departmentId?: string | null;
  departmentName?: string | null;
  contributors?: number;
  members?: ProjectMemberView[];
};

type ProjectWithId = ProjectCard & { id: string };

type Department = {
  id: string;
  name: string;
  description?: string | null;
};

type ProjectMember = {
  id: string;
  project_id: string;
  user_id: string;
  role: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar_url?: string | null;
  user_role?: string | null;
};

type ProjectMemberView = {
  id: string;
  name: string;
  email: string;
  role: string;
  initials: string;
  avatarUrl: string | null;
};

type ProjectTaskView = {
  id: string;
  title: string;
  status: string;
  priority: string | null;
  dueDate: string | null;
  assigneeName: string | null;
};

type DocumentItem = {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  category: string;
  isArchived: boolean;
  uploadedBy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

type DocumentVersionView = {
  id: string;
  version: number;
  changeLog: string | null;
  fileName: string | null;
  fileSize: number | string | null;
  fileMime: string | null;
  uploadedBy: string | null;
  createdAt: string | null;
};

type DocumentUploadForm = {
  title: string;
  description: string;
  category: string;
  changeLog: string;
};

type DocumentCategoryOption = {
  value: string;
  label: string;
  tone: string;
};

type ProjectApi = {
  id?: string;
  name?: string;
  owner?: string | null;
  owner_name?: string | null;
  ownerName?: string | null;
  status?: string | null;
  progress?: number | null;
  health?: string | null;
  description?: string | null;
  department_id?: string | null;
  department_name?: string | null;
  department?: {
    id?: string | null;
    name?: string | null;
  } | null;
};


const statusOptions = [
  { label: 'Planning', value: 'planned' },
  { label: 'In flight', value: 'active' },
  { label: 'On hold', value: 'on_hold' },
  { label: 'Completed', value: 'completed' },
  { label: 'Canceled', value: 'canceled' },
];
const STATUS_LABELS: Record<string, string> = {
  planned: 'Planning',
  active: 'In flight',
  on_hold: 'On hold',
  completed: 'Completed',
  canceled: 'Canceled',
};
const healthOptions = ['On track', 'Watching', 'At risk'];
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

const DOCUMENT_CATEGORY_OPTIONS: DocumentCategoryOption[] = [
  { value: 'brief', label: 'Project brief', tone: 'bg-indigo-50 text-indigo-600' },
  { value: 'contract', label: 'Contract & legal', tone: 'bg-amber-50 text-amber-600' },
  { value: 'design', label: 'Design asset', tone: 'bg-emerald-50 text-emerald-600' },
  { value: 'spec', label: 'Functional spec', tone: 'bg-blue-50 text-blue-600' },
  { value: 'report', label: 'Report', tone: 'bg-rose-50 text-rose-600' },
  { value: 'other', label: 'Other', tone: 'bg-slate-100 text-slate-500' },
];

const DOCUMENT_CATEGORY_LOOKUP = DOCUMENT_CATEGORY_OPTIONS.reduce<Record<string, DocumentCategoryOption>>((acc, option) => {
  acc[option.value] = option;
  return acc;
}, {});

const DOCUMENT_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'All' },
  ...DOCUMENT_CATEGORY_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
];

const DEFAULT_DOCUMENT_FORM: DocumentUploadForm = {
  title: '',
  description: '',
  category: DOCUMENT_CATEGORY_OPTIONS[0].value,
  changeLog: '',
};

const formatFileSize = (size?: number | string | null): string => {
  if (size === null || size === undefined) return '—';
  const numeric = typeof size === 'string' ? Number(size) : size;
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return '—';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  let value = numeric;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const precision = value >= 10 || unitIndex === 0 ? 0 : 1;
  return `${value.toFixed(precision)} ${units[unitIndex]}`;
};

const formatTimestamp = (value?: string | null): string => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

const mapDocumentFromApi = (item: any): DocumentItem => {
  const id = item?.id ?? item?.document_id ?? item?.documentId;
  return {
    id: id ? String(id) : crypto.randomUUID(),
    projectId: item?.project_id ? String(item.project_id) : item?.projectId ? String(item.projectId) : '',
    title: item?.title ?? 'Untitled document',
    description: item?.description ?? null,
    category: item?.category ?? 'other',
    isArchived: Boolean(item?.is_archived ?? item?.isArchived ?? false),
    uploadedBy: item?.uploaded_by_name ?? item?.uploaded_by ?? item?.uploadedBy ?? null,
    createdAt: item?.created_at ?? item?.createdAt ?? null,
    updatedAt: item?.updated_at ?? item?.updatedAt ?? item?.created_at ?? item?.createdAt ?? null,
  };
};

const mapDocumentVersionFromApi = (item: any): DocumentVersionView => {
  const id = item?.id ?? item?.version_id ?? item?.versionId;
  return {
    id: id ? String(id) : crypto.randomUUID(),
    version: Number(item?.version ?? 0) || 1,
    changeLog: item?.change_log ?? item?.changeLog ?? null,
    fileName: item?.file_name ?? item?.fileName ?? null,
    fileSize: item?.file_size ?? item?.fileSize ?? null,
    fileMime: item?.file_mime ?? item?.fileMime ?? null,
    uploadedBy: item?.uploaded_by_name ?? item?.uploaded_by ?? item?.uploadedBy ?? null,
    createdAt: item?.created_at ?? item?.createdAt ?? null,
  };
};

const PULSE_STATUS_LABELS: Record<string, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  review: 'In review',
  done: 'Completed',
};

const PULSE_STATUS_CLASSES: Record<string, string> = {
  todo: 'bg-slate-100 text-slate-600',
  in_progress: 'bg-blue-100 text-blue-600',
  review: 'bg-amber-100 text-amber-600',
  done: 'bg-emerald-100 text-emerald-600',
};

const PRIORITY_BADGES: Record<string, string> = {
  low: 'bg-slate-100 text-slate-500',
  medium: 'bg-indigo-100 text-indigo-600',
  high: 'bg-amber-100 text-amber-600',
  urgent: 'bg-rose-100 text-rose-600',
};

const toTitleCase = (value: string): string =>
  value
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDueDate = (iso: string | null): string => {
  if (!iso) return 'No due date';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function ProjectPage() {
  return (
    <ReadOnlyGuard roles={['admin', 'project_manager', 'engineer']}>
      <ProjectPageContent />
    </ReadOnlyGuard>
  );
}

function ProjectPageContent() {
  const { isAdmin, isProjectManager, user } = useAuth();
  const { isReadOnly } = useReadOnly();
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [briefProject, setBriefProject] = useState<ProjectCard | null>(null);
  const [pulseProject, setPulseProject] = useState<ProjectCard | null>(null);
  const [pulseLoading, setPulseLoading] = useState(false);
  const [pulseError, setPulseError] = useState<string | null>(null);
  const [pulseTasks, setPulseTasks] = useState<ProjectTaskView[]>([]);
  const [contactsProject, setContactsProject] = useState<ProjectCard | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const { startDirectConversation } = useChat();
  const [contactChatPendingId, setContactChatPendingId] = useState<string | null>(null);
  const [contactChatError, setContactChatError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentModalOpen, setDepartmentModalOpen] = useState(false);
  const [departmentSubmitting, setDepartmentSubmitting] = useState(false);
  const [departmentError, setDepartmentError] = useState<string | null>(null);
  const [departmentDeletingId, setDepartmentDeletingId] = useState<string | null>(null);
  const [departmentForm, setDepartmentForm] = useState({
    id: '',
    name: '',
    description: '',
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState({
    name: '',
    owner: '',
    code: '',
    departmentId: '',
    status: statusOptions[0].value,
    health: healthOptions[0],
    progress: 0,
    description: '',
    startDate: '',
    targetDate: '',
    budget: '',
  });
  const [attachment, setAttachment] = useState<File | null>(null);

  const [documentsProject, setDocumentsProject] = useState<ProjectWithId | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [documentForm, setDocumentForm] = useState<DocumentUploadForm>({ ...DEFAULT_DOCUMENT_FORM });
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentSubmitting, setDocumentSubmitting] = useState(false);
  const [documentDeletingId, setDocumentDeletingId] = useState<string | null>(null);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [documentVersions, setDocumentVersions] = useState<DocumentVersionView[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [versionChangeLog, setVersionChangeLog] = useState('');
  const [versionSubmitting, setVersionSubmitting] = useState(false);
  const [documentCategoryFilter, setDocumentCategoryFilter] = useState<string>('all');

  const canCreate = useMemo(() => (isAdmin || isProjectManager) && !isReadOnly, [isAdmin, isProjectManager, isReadOnly]);
  const canManageDocuments = useMemo(() => (isAdmin || isProjectManager) && !isReadOnly, [isAdmin, isProjectManager, isReadOnly]);
  const canUploadDocuments = canManageDocuments;
  const canDeleteDocuments = useMemo(() => (isAdmin || isProjectManager) && !isReadOnly, [isAdmin, isProjectManager, isReadOnly]);

  const selectedDocument = useMemo(() => {
    if (!selectedDocumentId) return null;
    return documents.find((doc) => doc.id === selectedDocumentId) ?? null;
  }, [documents, selectedDocumentId]);

  const selectedCategory = useMemo(() => {
    if (!selectedDocument) return null;
    return DOCUMENT_CATEGORY_LOOKUP[selectedDocument.category] ?? null;
  }, [selectedDocument]);

  const latestVersion = useMemo(() => (documentVersions.length > 0 ? documentVersions[0] : null), [documentVersions]);

  const filteredDocuments = useMemo(() => {
    if (documentCategoryFilter === 'all') {
      return documents;
    }
    return documents.filter((doc) => doc.category === documentCategoryFilter);
  }, [documents, documentCategoryFilter]);

  useEffect(() => {
    if (!filteredDocuments.length) {
      if (selectedDocumentId !== null) {
        setSelectedDocumentId(null);
      }
      return;
    }

    const exists = filteredDocuments.some((doc) => doc.id === selectedDocumentId);
    if (!exists) {
      setSelectedDocumentId(filteredDocuments[0].id);
    }
  }, [filteredDocuments, selectedDocumentId]);

  const resetForm = useCallback(() => {
    setFormState({
      name: '',
      owner: '',
      code: '',
      departmentId: '',
      status: statusOptions[0].value,
      health: healthOptions[0],
      progress: 0,
      description: '',
      startDate: '',
      targetDate: '',
      budget: '',
    });
    setError(null);
    setAttachment(null);
  }, []);

  const handleOpen = () => {
    if (!canCreate) return;
    resetForm();
    setModalOpen(true);
  };

  const handleClose = () => {
    setModalOpen(false);
    setSubmitting(false);
    setError(null);
  };

  const handleBriefClose = () => {
    setBriefProject(null);
  };

  const handleOpenPulse = useCallback(
    async (project: ProjectCard & { id?: string }) => {
      if (!project.id) return;
      setPulseProject(project);
      setPulseLoading(true);
      setPulseError(null);
      setPulseTasks([]);

      try {
        const response = await fetch(`${API_BASE}/api/projects/${project.id}`, {
          credentials: 'include',
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load project pulse');
        }

        const payload = await response.json();
        const projectData = payload.data ?? {};

        const tasks: ProjectTaskView[] = Array.isArray(projectData.tasks)
          ? projectData.tasks.map((task: any) => ({
              id: String(task.id ?? Math.random().toString(36).slice(2)),
              title: task.title ?? 'Untitled task',
              status: task.status ?? 'todo',
              priority: task.priority ?? null,
              dueDate: task.due_date ?? task.dueDate ?? null,
              assigneeName: task.assignee_name ?? task.assigneeName ?? null,
            }))
          : [];

        setPulseTasks(tasks);
        setPulseError(null);
      } catch (error) {
        setPulseError((error as Error).message || 'Unexpected error loading pulse');
        setPulseTasks([]);
      } finally {
        setPulseLoading(false);
      }
    },
    []
  );

  const handleClosePulse = () => {
    setPulseProject(null);
    setPulseTasks([]);
    setPulseError(null);
  };

  const handleOpenContacts = (project: ProjectCard) => {
    setContactsProject(project);
  };

  const handleCloseContacts = () => {
    setContactsProject(null);
    setContactChatPendingId(null);
    setContactChatError(null);
  };

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      window.setTimeout(() => setCopiedEmail(null), 2000);
    } catch (error) {
      console.error('Unable to copy email', error);
    }
  };

  const handleStartContactChat = async (userId: string) => {
    setContactChatError(null);
    setContactChatPendingId(userId);
    try {
      await startDirectConversation(userId);
      handleCloseContacts();
      router.push('/dashboard/chat');
    } catch (error) {
      console.error(error);
      setContactChatError(error instanceof Error ? error.message : 'Unable to start chat');
    } finally {
      setContactChatPendingId(null);
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setFormState((prev) => ({
      ...prev,
      [name]: name === 'progress' ? Number(value) : value,
    }));
  };

  const handleAttachmentSelect = (files: FileList) => {
    const file = files?.[0] ?? null;
    setAttachment(file);
  };

  const handleDepartmentInputChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target;
    setDepartmentForm((prev) => ({ ...prev, [name]: value }));
  };

  const openDepartmentModal = (department?: Department) => {
    if (!isAdmin) return;
    if (department) {
      setDepartmentForm({
        id: department.id,
        name: department.name,
        description: department.description ?? '',
      });
    } else {
      setDepartmentForm({ id: '', name: '', description: '' });
    }
    setDepartmentError(null);
    setDepartmentSubmitting(false);
    setDepartmentDeletingId(null);
    setDepartmentModalOpen(true);
  };

  const handleDepartmentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin) return;

    setDepartmentSubmitting(true);
    setDepartmentError(null);

    try {
      const payload = {
        name: departmentForm.name.trim(),
        description: departmentForm.description.trim() || null,
      };

      const endpoint = departmentForm.id
        ? `${API_BASE}/api/departments/${departmentForm.id}`
        : `${API_BASE}/api/departments`;

      const response = await fetch(endpoint, {
        method: departmentForm.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to save department');
      }

      await fetchDepartments();
      setDepartmentSubmitting(false);
      setDepartmentModalOpen(false);
    } catch (err) {
      console.error(err);
      setDepartmentError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setDepartmentSubmitting(false);
    }
  };

  const handleDepartmentDelete = async (id: string) => {
    if (!isAdmin) return;
    if (!window.confirm('Delete this department? This cannot be undone.')) {
      return;
    }

    setDepartmentDeletingId(id);
    setDepartmentError(null);
    try {
      const response = await fetch(`${API_BASE}/api/departments/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to delete department');
      }

      await fetchDepartments();
    } catch (err) {
      console.error(err);
      setDepartmentError(err instanceof Error ? err.message : 'Unable to delete department');
    } finally {
      setDepartmentDeletingId(null);
    }
  };

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/api/projects`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Unable to load projects');
      }
      const data = await response.json();
      const projects: ProjectCard[] = Array.isArray(data.data)
        ? data.data.map((project: ProjectApi) => {
            const resolvedOwner =
              project.owner ?? project.owner_name ?? project.ownerName ?? project.department_name ?? project.department?.name ?? null;

            return {
              id: project.id,
              name: project.name,
              owner: resolvedOwner,
              status: project.status ?? 'planned',
              progress: project.progress ?? 0,
              health: project.health ?? 'On track',
              description: project.description ?? 'No narrative captured yet.',
              departmentId: project.department_id ?? project.department?.id ?? null,
              departmentName: project.department_name ?? project.department?.name ?? null,
            };
          })
        : [];

      const contributorCounts: Record<string, number> = {};
      const memberDetails: Record<string, ProjectMemberView[]> = {};

      await Promise.all(
        projects
          .filter((project: ProjectCard): project is ProjectCard & { id: string } => Boolean(project.id))
          .map(async (project: ProjectCard & { id: string }) => {
            try {
              const res = await fetch(`${API_BASE}/api/projects/${project.id}/members`, { credentials: 'include' });
              if (!res.ok) {
                throw new Error('Failed to load members');
              }
              const payload = await res.json();
              const rawMembers: ProjectMember[] = Array.isArray(payload.data) ? payload.data : [];
              const members: ProjectMemberView[] = rawMembers.map((member) => {
                const firstName = member.first_name ?? '';
                const lastName = member.last_name ?? '';
                const name = `${firstName} ${lastName}`.trim() || member.email || 'Unnamed';
                const initials = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || (member.email?.[0]?.toUpperCase() ?? 'U');
                return {
                  id: member.user_id ?? member.id,
                  name,
                  email: member.email ?? 'unknown@rsa.local',
                  role: member.user_role ?? member.role ?? 'contributor',
                  initials,
                  avatarUrl: member.avatar_url ?? null,
                };
              });
              contributorCounts[project.id] = members.length;
              memberDetails[project.id] = members;
            } catch (memberErr) {
              console.error(`Unable to fetch members for project ${project.id}:`, memberErr);
              contributorCounts[project.id] = 0;
              memberDetails[project.id] = [];
            }
          })
      );

      setProjects(
        projects.map((project) =>
          project.id
            ? {
                ...project,
                contributors: contributorCounts[project.id] ?? 0,
                members: memberDetails[project.id] ?? [],
              }
            : project
        )
      );
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Unexpected error loading projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  const resetDocumentForm = useCallback(() => {
    setDocumentForm({ ...DEFAULT_DOCUMENT_FORM });
    setDocumentFile(null);
    setDocumentsError(null);
  }, []);

  const fetchDocuments = useCallback(
    async (projectId: string) => {
      setDocumentsLoading(true);
      setDocumentsError(null);
      try {
        const response = await fetch(`${API_BASE}/api/projects/${projectId}/documents`, {
          credentials: 'include',
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load documents');
        }

        const payload = await response.json();
        const items: DocumentItem[] = Array.isArray(payload.data)
          ? payload.data.map((item: any) => mapDocumentFromApi(item))
          : [];
        setDocuments(items);
        if (items.length) {
          setSelectedDocumentId((prev) => prev && items.some((doc) => doc.id === prev) ? prev : items[0].id);
        } else {
          setSelectedDocumentId(null);
          setDocumentVersions([]);
        }
      } catch (error) {
        console.error(error);
        setDocumentsError(error instanceof Error ? error.message : 'Unexpected error loading documents');
        setDocuments([]);
        setSelectedDocumentId(null);
        setDocumentVersions([]);
      } finally {
        setDocumentsLoading(false);
      }
    },
    []
  );

  const fetchDocumentVersions = useCallback(
    async (documentId: string) => {
      setVersionsLoading(true);
      setVersionsError(null);
      try {
        const response = await fetch(`${API_BASE}/api/documents/${documentId}/versions`, {
          credentials: 'include',
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load document versions');
        }

        const payload = await response.json();
        const versions: DocumentVersionView[] = Array.isArray(payload.data)
          ? payload.data.map((item: any) => mapDocumentVersionFromApi(item))
          : [];
        setDocumentVersions(versions);
      } catch (error) {
        console.error(error);
        setVersionsError(error instanceof Error ? error.message : 'Unexpected error loading versions');
        setDocumentVersions([]);
      } finally {
        setVersionsLoading(false);
      }
    },
    []
  );

  const handleOpenDocuments = useCallback(
    async (project: ProjectCard & { id?: string }) => {
      if (!project.id) return;
      setDocumentsProject({ ...project, id: project.id });
      setDocumentVersions([]);
      setSelectedDocumentId(null);
      resetDocumentForm();
      await fetchDocuments(project.id);
    },
    [fetchDocuments, resetDocumentForm]
  );

  const handleCloseDocuments = () => {
    setDocumentsProject(null);
    setDocuments([]);
    setDocumentVersions([]);
    setSelectedDocumentId(null);
    resetDocumentForm();
    setVersionFile(null);
    setVersionChangeLog('');
    setDocumentFile(null);
    setDocumentCategoryFilter('all');
  };

  const handleDocumentFieldChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setDocumentForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleDocumentFileSelect = (files: FileList) => {
    const file = files?.[0] ?? null;
    setDocumentFile(file);
  };

  const handleDocumentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!documentsProject?.id || !documentFile) {
      setDocumentsError('Attach a file before uploading');
      return;
    }

    setDocumentSubmitting(true);
    setDocumentsError(null);

    try {
      const formData = new FormData();
      formData.append('title', documentForm.title.trim() || documentFile.name);
      if (documentForm.description.trim()) formData.append('description', documentForm.description.trim());
      formData.append('category', documentForm.category);
      if (documentForm.changeLog.trim()) {
        formData.append('change_log', documentForm.changeLog.trim());
      }
      formData.append('file', documentFile);

      const response = await fetch(`${API_BASE}/api/projects/${documentsProject.id}/documents`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to upload document');
      }

      await fetchDocuments(documentsProject.id);
      resetDocumentForm();
      setDocumentFile(null);
    } catch (error) {
      console.error(error);
      setDocumentsError(error instanceof Error ? error.message : 'Unexpected error uploading document');
    } finally {
      setDocumentSubmitting(false);
    }
  };

  const handleDocumentDelete = async (documentId: string) => {
    if (!documentsProject?.id || !canDeleteDocuments) return;
    if (!window.confirm('Delete this document and all versions?')) {
      return;
    }

    setDocumentDeletingId(documentId);
    setDocumentsError(null);
    try {
      const response = await fetch(`${API_BASE}/api/documents/${documentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to delete document');
      }

      await fetchDocuments(documentsProject.id);
    } catch (error) {
      console.error(error);
      setDocumentsError(error instanceof Error ? error.message : 'Unexpected error deleting document');
    } finally {
      setDocumentDeletingId(null);
    }
  };

  const handleSelectDocument = useCallback(
    async (documentId: string) => {
      setSelectedDocumentId(documentId);
      await fetchDocumentVersions(documentId);
    },
    [fetchDocumentVersions]
  );

  const handleVersionFileSelect = (files: FileList) => {
    const file = files?.[0] ?? null;
    setVersionFile(file);
  };

  const handleVersionSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedDocumentId || !versionFile) {
      setVersionsError('Select a file before uploading a new version');
      return;
    }

    setVersionSubmitting(true);
    setVersionsError(null);

    try {
      const formData = new FormData();
      if (versionChangeLog.trim()) {
        formData.append('change_log', versionChangeLog.trim());
      }
      formData.append('file', versionFile);

      const response = await fetch(`${API_BASE}/api/documents/${selectedDocumentId}/versions`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to upload version');
      }

      await fetchDocumentVersions(selectedDocumentId);
      await fetchDocuments(documentsProject?.id ?? '');
      setVersionFile(null);
      setVersionChangeLog('');
    } catch (error) {
      console.error(error);
      setVersionsError(error instanceof Error ? error.message : 'Unexpected error uploading version');
    } finally {
      setVersionSubmitting(false);
    }
  };

  const handleDownloadVersion = (versionId: string) => {
    window.open(`${API_BASE}/api/document-versions/${versionId}/download`, '_blank', 'noopener,noreferrer');
  };

  const fetchDepartments = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/api/departments`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Unable to load departments');
      }
      const data = await response.json();
      setDepartments(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('name', formState.name.trim());
      if (formState.code.trim()) formData.append('code', formState.code.trim());
      if (formState.departmentId) formData.append('department_id', formState.departmentId);
      formData.append('description', formState.description.trim());
      if (formState.startDate) formData.append('start_date', formState.startDate);
      if (formState.targetDate) formData.append('end_date', formState.targetDate);
      formData.append('status', formState.status);
      if (formState.budget) formData.append('budget', String(Number(formState.budget)));
      formData.append('created_by', user.id);
      if (attachment) {
        formData.append('file', attachment);
        formData.append('attachment_title', attachment.name);
      }

      const response = await fetch(`${API_BASE}/api/projects`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to create project');
      }

      const data = await response.json();
      const project = data.data ?? {};

      const resolvedOwner =
        project.owner ?? project.owner_name ?? project.ownerName ?? (formState.owner.trim() || null);

      const newProject: ProjectCard = {
        id: project.id,
        name: project.name ?? formState.name.trim(),
        owner: resolvedOwner,
        status: project.status ?? formState.status,
        progress: project.progress ?? Math.min(100, Math.max(0, Number(formState.progress) || 0)),
        health: project.health ?? formState.health,
        description: (project.description ?? formState.description.trim()) || 'No narrative captured yet.',
        departmentId: project.department_id ?? null,
        departmentName: project.department_name ?? null,
        contributors: 0,
        members: [],
      };

      setProjects((prev) => [newProject, ...prev]);
      handleClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An error occurred while creating the project.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchDepartments();
  }, [fetchProjects, fetchDepartments]);

  return (
    <div className="space-y-10 bg-white text-slate-900">
      {/* Header */}
      <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-600">
            <Sparkles className="h-4 w-4" />
            PROJECT OPERATIONS
          </div>

          <h1 className="mt-3 text-3xl font-semibold">
            Portfolio runway
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Track cross-functional delivery, health, and confidence levels for every initiative in the RSA studio.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button className="inline-flex items-center gap-2 border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600">
            <ListFilter className="h-4 w-4" />
            Filters
          </button>

          <button
            className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white transition ${
              canCreate ? 'bg-slate-900 hover:bg-slate-800' : 'bg-slate-500/50 cursor-not-allowed'
            }`}
            onClick={handleOpen}
            disabled={!canCreate}
          >
            <Plus className="h-4 w-4" />
            New project
          </button>
        </div>
      </header>

      {/* Projects */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        {loading && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            Loading latest projects...
          </div>
        )}
        {!loading && projects.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            No projects yet—create the first initiative to populate this view.
          </div>
        )}
        {projects.map((project) => (
          <article
            key={project.id ?? project.name}
            className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/70 bg-white/90 p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl"
          >
            <div className="absolute inset-x-6 top-0 h-1 rounded-b-full bg-gradient-to-r from-blue-500 via-sky-400 to-indigo-500 opacity-60 transition group-hover:opacity-100" />
            <div className="space-y-5">
            {/* Title */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{project.name}</h2>
                <p className="mt-1 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                  {STATUS_LABELS[project.status] ?? project.status}
                </p>
              </div>

              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
                {project.health}
              </span>
            </div>

            {/* Description */}
            <p className="text-sm text-slate-600">
              {project.description}
            </p>

            {/* Meta */}
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{project.owner ?? project.departmentName ?? 'Unassigned squad'}</span>
              <span className="inline-flex items-center gap-2">
                <UsersRound className="h-3.5 w-3.5" />
                {project.contributors ?? 0} contributor{(project.contributors ?? 0) === 1 ? '' : 's'}
              </span>
            </div>

            {project.members && project.members.length > 0 && (
              <div className="mt-3 flex items-center gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {project.members.slice(0, 5).map((member) => (
                      member.avatarUrl ? (
                        <img
                          key={member.id}
                          src={member.avatarUrl}
                          alt={`${member.name}'s avatar`}
                          className="h-9 w-9 rounded-full border-2 border-white object-cover shadow-sm"
                        />
                      ) : (
                        <span
                          key={member.id}
                          className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-slate-200 text-xs font-semibold uppercase text-slate-600 shadow-sm"
                        >
                          {member.initials}
                        </span>
                      )
                    ))}
                  </div>
                  {project.members.length > 5 && (
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-xs font-semibold text-slate-500 shadow-sm">
                      +{project.members.length - 5}
                    </span>
                  )}
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-white text-base font-semibold text-slate-400 shadow-sm transition hover:border-blue-400 hover:text-blue-600">
                  +
                </span>
              </div>
            )}

            {/* Progress */}
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 transition-all"
                  style={{ width: `${project.progress}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Progress</span>
                <span>{project.progress}%</span>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
                onClick={() => setBriefProject(project)}
              >
                <AlignLeft className="h-4 w-4" />
                View brief
              </button>
              <button
                type="button"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white transition hover:bg-blue-500"
                onClick={() => handleOpenPulse(project)}
              >
                <FlagTriangleRight className="h-4 w-4" />
                Pulse
              </button>
              <button
                type="button"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-600"
                onClick={() => handleOpenContacts(project)}
              >
                <MessageCircle className="h-4 w-4" />
                Team contacts
              </button>
              <button
                type="button"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600 transition hover:border-violet-300 hover:text-violet-600"
                onClick={() => handleOpenDocuments(project)}
              >
                <Paperclip className="h-4 w-4" />
                Documents
              </button>
            </div>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-900/5 via-slate-900/0" />
          </article>
        ))}
      </section>

      {pulseProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 px-4 py-12 backdrop-blur"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleClosePulse();
            }
          }}
        >
          <div className="relative w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={handleClosePulse}
              aria-label="Close pulse"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-5 pr-4">
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Project pulse</span>
                <h2 className="text-2xl font-semibold text-slate-900">{pulseProject.name}</h2>
                <p className="text-sm text-slate-500">
                  Snapshot of current delivery health, review load, and priority focus.
                </p>
              </div>

              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
                  <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                    {STATUS_LABELS[pulseProject.status] ?? pulseProject.status}
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Health</p>
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
                    {pulseProject.health}
                  </span>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Progress</p>
                  <p className="text-sm font-semibold text-slate-700">{pulseProject.progress}%</p>
                </div>
              </div>

              <DragDropUpload
                label="Attachment (optional)"
                description="Accepted formats: PDF, Office docs, images, ZIP (max 20MB)."
                onSelect={handleAttachmentSelect}
                currentFileName={attachment?.name ?? null}
              />

              {pulseLoading ? (
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                  Gathering latest pulse metrics...
                </div>
              ) : pulseError ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
                  <p className="font-semibold">Unable to load project pulse.</p>
                  <p className="mt-1">{pulseError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (pulseProject) {
                        handleOpenPulse(pulseProject);
                      }
                    }}
                    className="mt-4 inline-flex items-center gap-2 rounded-full border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-600 shadow-sm transition hover:bg-rose-100"
                  >
                    Try again
                  </button>
                </div>
              ) : pulseTasks.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  No active tasks in this pulse window. Ship something to generate movement.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Active workstreams</h3>
                    <span className="text-xs font-semibold text-slate-400">
                      {pulseTasks.length} task{pulseTasks.length === 1 ? '' : 's'} in focus
                    </span>
                  </div>
                  <div className="space-y-3">
                    {pulseTasks.map((task) => {
                      const statusLabel = PULSE_STATUS_LABELS[task.status] ?? toTitleCase(task.status);
                      const statusClass = PULSE_STATUS_CLASSES[task.status] ?? 'bg-slate-100 text-slate-600';
                      const priorityClass = task.priority ? PRIORITY_BADGES[task.priority] ?? PRIORITY_BADGES.medium : null;

                      return (
                        <div key={task.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{task.title}</p>
                              <p className="text-xs text-slate-500">
                                {task.assigneeName ? `Owned by ${task.assigneeName}` : 'Unassigned'} • {formatDueDate(task.dueDate)}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${statusClass}`}>
                                {statusLabel}
                              </span>
                              {priorityClass ? (
                                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${priorityClass}`}>
                                  {toTitleCase(task.priority ?? '')}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleClosePulse}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
                >
                  Close pulse
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {documentsProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 px-4 py-12 backdrop-blur"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseDocuments();
            }
          }}
        >
          <div className="relative w-full max-w-5xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={handleCloseDocuments}
              aria-label="Close documents modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-6 pr-4">
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-600">Document hub</span>
                <h2 className="text-2xl font-semibold text-slate-900">{documentsProject.name}</h2>
                <p className="text-sm text-slate-500">
                  Centralize briefs, specs, and legal artifacts for the squad. Track versions and ship updates with confidence.
                </p>
              </div>

              {documentsError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                  {documentsError}
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
                <aside className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Documents</span>
                    <span className="text-xs font-semibold text-slate-400">{filteredDocuments.length}</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {DOCUMENT_FILTER_OPTIONS.map((option) => {
                      const isActive = option.value === documentCategoryFilter;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setDocumentCategoryFilter(option.value)}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            isActive
                              ? 'border-violet-500 bg-violet-50 text-violet-600'
                              : 'border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:text-violet-600'
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="max-h-[380px] space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-2">
                    {documentsLoading ? (
                      <div className="flex items-center justify-center gap-2 rounded-xl bg-white p-4 text-sm text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
                        Loading documents…
                      </div>
                    ) : documents.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500">
                        No documents yet. Upload the initial brief to set the foundation.
                      </div>
                    ) : filteredDocuments.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-violet-200 bg-white p-4 text-xs text-violet-600">
                        No documents match this filter.
                      </div>
                    ) : (
                      filteredDocuments.map((doc) => {
                        const isActive = doc.id === selectedDocumentId;
                        const badge = DOCUMENT_CATEGORY_LOOKUP[doc.category] ?? DOCUMENT_CATEGORY_LOOKUP.other;
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => handleSelectDocument(doc.id)}
                            className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                              isActive
                                ? 'border-violet-300 bg-white shadow-sm'
                                : 'border-transparent bg-white hover:border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-slate-800">{doc.title}</p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {doc.uploadedBy ? `Uploaded by ${doc.uploadedBy}` : 'Unknown owner'}
                                </p>
                              </div>
                              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-widest ${badge.tone}`}>
                                {badge.label}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-slate-400">{formatTimestamp(doc.updatedAt)}</p>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {canUploadDocuments && (
                    <form onSubmit={handleDocumentSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="document-title">
                          Title
                        </label>
                        <input
                          id="document-title"
                          name="title"
                          value={documentForm.title}
                          onChange={handleDocumentFieldChange}
                          placeholder="Sprint 01 Project Brief"
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="document-category">
                          Category
                        </label>
                        <select
                          id="document-category"
                          name="category"
                          value={documentForm.category}
                          onChange={handleDocumentFieldChange}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100"
                        >
                          {DOCUMENT_CATEGORY_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="document-description">
                          Description
                        </label>
                        <textarea
                          id="document-description"
                          name="description"
                          rows={2}
                          value={documentForm.description}
                          onChange={handleDocumentFieldChange}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100"
                          placeholder="Context or highlights to skim"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="document-change-log">
                          Change log
                        </label>
                        <textarea
                          id="document-change-log"
                          name="changeLog"
                          rows={2}
                          value={documentForm.changeLog}
                          onChange={handleDocumentFieldChange}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100"
                          placeholder="What’s new in this upload?"
                        />
                      </div>

                      <div className="space-y-2">
                        <DragDropUpload
                          label="Attachment"
                          description="Drop a file or browse to attach documentation"
                          onSelect={handleDocumentFileSelect}
                          currentFileName={documentFile?.name ?? null}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={documentSubmitting}
                        className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white transition ${
                          documentSubmitting ? 'bg-slate-400 cursor-not-allowed' : 'bg-violet-600 hover:bg-violet-500'
                        }`}
                      >
                        {documentSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        {documentSubmitting ? 'Uploading…' : 'Upload document'}
                      </button>
                    </form>
                  )}
                </aside>

                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                  {selectedDocument ? (
                    <div className="space-y-6">
                      <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Selected document</p>
                          <h3 className="text-xl font-semibold text-slate-900">{selectedDocument.title}</h3>
                          <p className="text-sm text-slate-500">{selectedDocument.description || 'No description provided.'}</p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-500">
                              <History className="h-3 w-3" /> Updated {formatTimestamp(selectedDocument.updatedAt)}
                            </span>
                            {selectedCategory && (
                              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold uppercase tracking-widest ${selectedCategory.tone}`}>
                                {selectedCategory.label}
                              </span>
                            )}
                            {latestVersion && (
                              <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-500">
                                v{latestVersion.version}
                              </span>
                            )}
                          </div>
                        </div>

                        {canDeleteDocuments && (
                          <button
                            type="button"
                            onClick={() => handleDocumentDelete(selectedDocument.id)}
                            disabled={documentDeletingId === selectedDocument.id}
                            className="inline-flex items-center gap-2 rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-70"
                          >
                            {documentDeletingId === selectedDocument.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                            {documentDeletingId === selectedDocument.id ? 'Deleting…' : 'Delete document'}
                          </button>
                        )}
                      </header>

                      <div className="grid gap-4 md:grid-cols-2">
                        <article className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Latest version</p>
                          {latestVersion ? (
                            <div className="space-y-2 text-sm text-slate-600">
                              <p className="font-semibold text-slate-800">v{latestVersion.version}</p>
                              <p>{latestVersion.changeLog || 'No change log supplied.'}</p>
                              <p className="text-xs text-slate-400">
                                {latestVersion.uploadedBy ? `Uploaded by ${latestVersion.uploadedBy}` : 'Unknown uploader'} • {formatTimestamp(latestVersion.createdAt)}
                              </p>
                              <p className="text-xs text-slate-400">{latestVersion.fileName} • {formatFileSize(latestVersion.fileSize)}</p>
                            </div>
                          ) : (
                            <p className="text-sm text-slate-500">No version metadata yet.</p>
                          )}
                        </article>

                        <article className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Upload new version</p>
                          <form onSubmit={handleVersionSubmit} className="space-y-3">
                            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="version-change-log">
                              Change log
                            </label>
                            <textarea
                              id="version-change-log"
                              rows={2}
                              value={versionChangeLog}
                              onChange={(event) => setVersionChangeLog(event.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-100"
                              placeholder="Summarize what changed"
                            />
                            <DragDropUpload
                              label="Upload new version"
                              description="Drop a revision file or click to browse"
                              onSelect={handleVersionFileSelect}
                              currentFileName={versionFile?.name ?? null}
                            />
                            <button
                              type="submit"
                              disabled={versionSubmitting}
                              className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white transition ${
                                versionSubmitting ? 'bg-slate-400 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800'
                              }`}
                            >
                              {versionSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                              {versionSubmitting ? 'Uploading…' : 'Publish version'}
                            </button>
                          </form>
                          {versionsError && <p className="text-xs text-rose-600">{versionsError}</p>}
                        </article>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Version history</p>
                          <span className="text-xs font-semibold text-slate-400">{documentVersions.length}</span>
                        </div>

                        <div className="max-h-[220px] space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
                          {versionsLoading ? (
                            <div className="flex items-center justify-center gap-2 rounded-xl bg-white p-4 text-sm text-slate-500">
                              <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
                              Loading versions…
                            </div>
                          ) : documentVersions.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-xs text-slate-500">
                              No version history yet.
                            </div>
                          ) : (
                            documentVersions.map((version) => (
                              <div key={version.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <span className="font-semibold text-slate-800">Version {version.version}</span>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadVersion(version.id)}
                                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:border-violet-300 hover:text-violet-600"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                      Download
                                    </button>
                                  </div>
                                </div>
                                <p className="text-xs text-slate-500">{version.changeLog || 'No notes captured.'}</p>
                                <p className="text-xs text-slate-400">
                                  {version.uploadedBy ? `Uploaded by ${version.uploadedBy}` : 'Unknown uploader'} • {formatTimestamp(version.createdAt)}
                                </p>
                                <p className="text-xs text-slate-400">{version.fileName} • {formatFileSize(version.fileSize)}</p>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                      <Paperclip className="h-10 w-10 text-slate-400" />
                      <p className="mt-3 text-sm font-semibold text-slate-700">Select a document to view details.</p>
                      <p className="mt-1 text-xs text-slate-500">Choose an item from the sidebar to unlock version history and controls.</p>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleCloseDocuments}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-600 transition hover:border-violet-300 hover:text-violet-600"
                    >
                      Close
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </div>
      )}

      {contactsProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 px-4 py-12 backdrop-blur"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseContacts();
            }
          }}
        >
          <div className="relative w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={handleCloseContacts}
              aria-label="Close contacts"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-6 pr-4">
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Team contacts</span>
                <h2 className="text-2xl font-semibold text-slate-900">{contactsProject.name}</h2>
                <p className="text-sm text-slate-500">
                  Reach your core collaborators instantly. Copy emails or trigger a chat handoff.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-500">
                  <UsersRound className="h-3.5 w-3.5" />
                  {contactsProject.members?.length ?? 0} teammates
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-blue-600">
                  <MessageCircle className="h-3.5 w-3.5" />
                  Collaboration hub
                </span>
              </div>

              <div className="space-y-4">
                {contactChatError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                    {contactChatError}
                  </div>
                )}
                {contactsProject.members && contactsProject.members.length > 0 ? (
                  contactsProject.members.map((member) => (
                    <div
                      key={member.id}
                      className="flex flex-col gap-3 rounded-2xl border border-slate-200 px-4 py-3 transition hover:border-emerald-200 hover:bg-emerald-50/40 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        {member.avatarUrl ? (
                          <img
                            src={member.avatarUrl}
                            alt={member.name}
                            className="h-14 w-14 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold uppercase text-slate-600">
                            {member.initials}
                          </span>
                        )}
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{member.name}</p>
                          <p className="text-xs uppercase tracking-wide text-slate-400">{member.role}</p>
                          <p className="text-xs text-slate-500">{member.email}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`mailto:${member.email}`}
                          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-600"
                        >
                          <Mail className="h-3.5 w-3.5" /> Email
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyEmail(member.email)}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            copiedEmail === member.email
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-600'
                              : 'border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-600'
                          }`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {copiedEmail === member.email ? 'Copied' : 'Copy email'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartContactChat(member.id)}
                          disabled={contactChatPendingId === member.id}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            contactChatPendingId === member.id
                              ? 'border-blue-200 bg-blue-50 text-blue-500 cursor-not-allowed'
                              : 'border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600'
                          }`}
                          title="Open chat"
                        >
                          {contactChatPendingId === member.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <MessageCircle className="h-3.5 w-3.5" />
                          )}
                          {contactChatPendingId === member.id ? 'Opening…' : 'Start chat'}
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
                    No members synced yet. Invite contributors to unlock collaboration tooling.
                  </div>
                )}
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold text-slate-800">Suggested actions</h3>
                <ul className="space-y-2 text-sm text-slate-600">
                  <li>• Spin up a focused chat channel for the project and link it here.</li>
                  <li>• Schedule a weekly sync with key owners to keep the runway clear.</li>
                  <li>• Share the latest brief before sending messages to align context.</li>
                </ul>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCloseContacts}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-600"
                >
                  Close contacts
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {briefProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 px-4 py-12 backdrop-blur"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleBriefClose();
            }
          }}
        >
          <div className="relative w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={handleBriefClose}
              aria-label="Close brief"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-5 pr-6">
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Project brief</span>
                <h2 className="text-2xl font-semibold text-slate-900">{briefProject.name}</h2>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1">
                    {STATUS_LABELS[briefProject.status] ?? briefProject.status}
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-emerald-600">
                    {briefProject.health}
                  </span>
                </div>
              </div>

              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Owning squad</p>
                  <p className="text-sm font-medium text-slate-700">
                    {briefProject.owner ?? briefProject.departmentName ?? 'Unassigned squad'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Contributors</p>
                  <p className="text-sm font-medium text-slate-700">
                    {briefProject.contributors ?? (briefProject.members?.length ?? 0)} teammates
                  </p>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Progress</p>
                  <div className="flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400"
                        style={{ width: `${Math.min(100, Math.max(0, briefProject.progress ?? 0))}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-500">
                      {Math.min(100, Math.max(0, briefProject.progress ?? 0))}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Narrative</p>
                <p className="text-sm leading-relaxed text-slate-600">
                  {briefProject.description || 'No narrative captured yet.'}
                </p>
              </div>

              {briefProject.members && briefProject.members.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Core team</p>
                  <div className="flex flex-wrap gap-3">
                    {briefProject.members.slice(0, 6).map((member) => (
                      <div key={member.id} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
                        {member.avatarUrl ? (
                          <img src={member.avatarUrl} alt={member.name} className="h-8 w-8 rounded-full object-cover" />
                        ) : (
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold uppercase text-slate-600">
                            {member.initials}
                          </span>
                        )}
                        <div className="text-xs text-slate-600">
                          <p className="font-semibold text-slate-800">{member.name}</p>
                          <p className="text-[11px] uppercase tracking-wide text-slate-400">{member.role}</p>
                        </div>
                      </div>
                    ))}
                    {briefProject.members.length > 6 && (
                      <span className="inline-flex items-center rounded-full border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-400">
                        +{briefProject.members.length - 6} more
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleBriefClose}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-600"
                >
                  Close brief
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/60 px-4 py-12 backdrop-blur">
          <div className="relative w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={handleClose}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6 space-y-2 pr-10">
              <span className="text-xs font-semibold uppercase tracking-widest text-blue-600">New initiative</span>
              <h2 className="text-2xl font-semibold text-slate-900">Spin up a project</h2>
              <p className="text-sm text-slate-500">
                Capture the core details, timelines, and ownership. You can fine-tune contributors and documents after creation.
              </p>
            </div>

            <form className="grid max-h-[75vh] grid-cols-1 gap-6 overflow-y-auto pr-2 md:grid-cols-2" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label htmlFor="name" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project name</label>
                <input
                  id="name"
                  name="name"
                  value={formState.name}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="Orbital analytics platform"
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="code" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project code</label>
                <input
                  id="code"
                  name="code"
                  value={formState.code}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="RSA-OPS-204"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="owner" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Owning squad</label>
                <input
                  id="owner"
                  name="owner"
                  value={formState.owner}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="Team Mercury"
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="departmentId" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Department</label>
                <div className="flex items-center gap-3">
                  <select
                    id="departmentId"
                    name="departmentId"
                    value={formState.departmentId}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">No department</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openDepartmentModal()}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-blue-500 hover:text-blue-600"
                      aria-label="Manage departments"
                    >
                      <Building2 className="h-5 w-5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="status" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current status</label>
                <select
                  id="status"
                  name="status"
                  value={formState.status}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  {statusOptions.map(({ label, value }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="health" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Health signal</label>
                <select
                  id="health"
                  name="health"
                  value={formState.health}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  {healthOptions.map((health) => (
                    <option key={health} value={health}>
                      {health}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="startDate" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kickoff</label>
                <input
                  type="date"
                  id="startDate"
                  name="startDate"
                  value={formState.startDate}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="targetDate" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Target launch</label>
                <input
                  type="date"
                  id="targetDate"
                  name="targetDate"
                  value={formState.targetDate}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="md:col-span-2 space-y-2">
                <label htmlFor="progress" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Percent complete</label>
                <input
                  type="number"
                  id="progress"
                  name="progress"
                  min={0}
                  max={100}
                  value={formState.progress}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="md:col-span-2 space-y-2">
                <label htmlFor="description" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Launch narrative</label>
                <textarea
                  id="description"
                  name="description"
                  value={formState.description}
                  onChange={handleChange}
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="What is the north star impact for this project?"
                />
              </div>

              <div className="md:col-span-2 space-y-2">
                <label htmlFor="budget" className="text-xs font-semibold uppercase tracking-wide text-slate-500">Budget (optional)</label>
                <input
                  type="number"
                  id="budget"
                  name="budget"
                  min={0}
                  value={formState.budget}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="md:col-span-2 space-y-2">
                <DragDropUpload
                  label="Attachment (optional)"
                  description="Accepted formats: PDF, Office docs, images, ZIP (max 20MB)."
                  onSelect={handleAttachmentSelect}
                  currentFileName={attachment?.name ?? null}
                />
              </div>

              <div className="md:col-span-2 flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-500 hover:border-slate-400 hover:text-slate-700"
                  onClick={handleClose}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`rounded-full px-6 py-2 text-sm font-semibold text-white transition ${
                    submitting ? 'bg-slate-500 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving
                    </span>
                  ) : (
                    'Create project'
                  )}
                </button>
              </div>
            </form>

            {error && (
              <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </p>
            )}
          </div>
        </div>
      )}

      {departmentModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/70 px-4 py-12 backdrop-blur">
          <div className="relative w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={() => setDepartmentModalOpen(false)}
              aria-label="Close department modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6 space-y-2 pr-10">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-blue-600">
                <Building2 className="h-4 w-4" />
                Department governance
              </span>
              <h2 className="text-2xl font-semibold text-slate-900">
                {departmentForm.id ? 'Edit department' : 'Create department'}
              </h2>
              <p className="text-sm text-slate-500">
                Organize squads by function and keep ownership aligned with your operating model.
              </p>
            </div>

            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={() => setDepartmentModalOpen(false)}
              aria-label="Close department modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="grid gap-6 md:grid-cols-2">
              {!isReadOnly && (
                <form onSubmit={handleDepartmentSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <label htmlFor="department-name" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Name
                    </label>
                    <input
                      id="department-name"
                      name="name"
                      value={departmentForm.name}
                      onChange={handleDepartmentInputChange}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      placeholder="Mission Operations"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="department-description" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Description
                    </label>
                    <textarea
                      id="department-description"
                      name="description"
                      value={departmentForm.description}
                      onChange={handleDepartmentInputChange}
                      rows={4}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      placeholder="High-level overview of responsibilities"
                    />
                  </div>

                  {departmentError && (
                    <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                      {departmentError}
                    </p>
                  )}

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-500 hover:border-slate-400 hover:text-slate-700"
                      onClick={() => setDepartmentModalOpen(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={departmentSubmitting}
                      className={`rounded-full px-6 py-2 text-sm font-semibold text-white transition ${
                        departmentSubmitting ? 'bg-slate-500 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800'
                      }`}
                    >
                      {departmentSubmitting ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving
                        </span>
                      ) : (
                        departmentForm.id ? 'Update department' : 'Create department'
                      )}
                    </button>
                  </div>
                </form>
              )}

              <div className="max-h-[60vh] space-y-4 overflow-y-auto">
                {departments.map((dept) => (
                  <div
                    key={dept.id}
                    className="flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{dept.name}</p>
                      {dept.description && (
                        <p className="mt-1 text-xs text-slate-500">{dept.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDepartmentModal(dept)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-blue-500 hover:text-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label={`Edit ${dept.name}`}
                        disabled={isReadOnly}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDepartmentDelete(dept.id)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-red-500 hover:text-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label={`Delete ${dept.name}`}
                        disabled={departmentDeletingId === dept.id || isReadOnly}
                      >
                        {departmentDeletingId === dept.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
