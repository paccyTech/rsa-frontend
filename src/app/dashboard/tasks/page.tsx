'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  AlignLeft,
  Calendar,
  CircleCheck,
  ClipboardList,
  Columns,
  Download,
  FileText,
  FlagTriangleRight,
  Loader2,
  MessageSquareText,
  Paperclip,
  Pencil,
  Plus,
  Target,
  ThermometerSun,
  UploadCloud,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import useMyTasks from '../../../hooks/useMyTasks';

type TaskStatus = 'todo' | 'in_progress' | 'review' | 'blocked' | 'done';
type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

type Project = {
  id: string;
  name: string;
  code?: string | null;
  owner?: string | null;
  status?: string | null;
  progress?: number | null;
  health?: string | null;
  description?: string | null;
  departmentName?: string | null;
  attachmentUrl?: string | null;
  attachmentTitle?: string | null;
};

type ProjectMember = {
  id: string;
  user_id: string;
  role: string;
  first_name: string;
  last_name: string;
  email: string;
  avatarUrl: string | null;
};

type Engineer = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
};

type Task = {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date?: string | null;
  project_id: string;
  assignee_id?: string | null;
  assignee_first_name?: string | null;
  assignee_last_name?: string | null;
  assignee_email?: string | null;
  assignee_avatar_url?: string | null;
  effort_estimate?: number | null;
  project_name?: string | null;
  project_code?: string | null;
};

type TaskStatusRequestState = 'pending' | 'approved' | 'rejected';

type TaskStatusRequest = {
  id: string;
  task_id: string;
  requested_by?: string | null;
  approved_by?: string | null;
  current_status: TaskStatus;
  next_status: TaskStatus;
  comment?: string | null;
  response_comment?: string | null;
  state: TaskStatusRequestState;
  created_at: string;
  updated_at: string;
  approved_at?: string | null;
  task_title?: string | null;
  assignee_id?: string | null;
  requester_first_name?: string | null;
  requester_last_name?: string | null;
  approver_first_name?: string | null;
  approver_last_name?: string | null;
};

type TaskDocumentVersion = {
  id: string;
  version: number | null;
  fileName: string | null;
  fileMime: string | null;
  fileSize: number | null;
  uploadedAt: string | null;
};

type TaskDocument = {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  createdAt?: string | null;
  latestVersion: TaskDocumentVersion | null;
};

type ProjectApi = {
  id?: string;
  name?: string;
  code?: string | null;
  owner?: string | null;
  owner_name?: string | null;
  ownerName?: string | null;
  status?: string | null;
  progress?: number | null;
  health?: string | null;
  description?: string | null;
  department_name?: string | null;
  attachment_url?: string | null;
  attachmentUrl?: string | null;
  attachment_title?: string | null;
  attachmentTitle?: string | null;
  file_url?: string | null;
  fileUrl?: string | null;
  file_name?: string | null;
  fileName?: string | null;
  attachment?: {
    url?: string | null;
    title?: string | null;
    name?: string | null;
    path?: string | null;
  } | null;
};

const statusOptions: { value: TaskStatus; label: string; accent: string }[] = [
  { value: 'todo', label: 'To do', accent: 'bg-slate-200 text-slate-700' },
  { value: 'in_progress', label: 'In progress', accent: 'bg-blue-100 text-blue-600' },
  { value: 'review', label: 'Review', accent: 'bg-amber-100 text-amber-600' },
  { value: 'blocked', label: 'Blocked', accent: 'bg-rose-100 text-rose-600' },
  { value: 'done', label: 'Done', accent: 'bg-emerald-100 text-emerald-600' },
];

const priorityOptions: { value: TaskPriority; label: string; accent: string }[] = [
  { value: 'low', label: 'Low', accent: 'bg-slate-100 text-slate-500' },
  { value: 'medium', label: 'Medium', accent: 'bg-sky-100 text-sky-600' },
  { value: 'high', label: 'High', accent: 'bg-orange-100 text-orange-600' },
  { value: 'urgent', label: 'Urgent', accent: 'bg-rose-100 text-rose-600' },
];

const PROJECT_STATUS_LABELS: Record<string, string> = {
  planned: 'Planning',
  active: 'In flight',
  on_hold: 'On hold',
  completed: 'Completed',
  canceled: 'Canceled',
};

const PROJECT_HEALTH_LABELS: Record<string, string> = {
  'On track': 'bg-emerald-50 text-emerald-600',
  Watching: 'bg-amber-50 text-amber-600',
  'At risk': 'bg-rose-50 text-rose-600',
};

const clampPercentage = (value?: number | null) => {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return undefined;
  }

  return Math.min(100, Math.max(0, value));
};

const resolveAttachmentFields = (project: Partial<ProjectApi> | any) => {
  const attachment = project?.attachment ?? null;

  const attachmentUrl =
    project?.attachment_url ??
    project?.attachmentUrl ??
    project?.file_url ??
    project?.fileUrl ??
    attachment?.url ??
    attachment?.path ??
    null;

  const attachmentTitle =
    project?.attachment_title ??
    project?.attachmentTitle ??
    project?.file_name ??
    project?.fileName ??
    attachment?.title ??
    attachment?.name ??
    null;

  return {
    attachmentUrl: attachmentUrl ?? null,
    attachmentTitle: attachmentTitle ?? null,
  };
};

const mapProjectFromApi = (project: ProjectApi): Project => {
  const resolvedOwner =
    project.owner ??
    project.owner_name ??
    project.ownerName ??
    project.department_name ??
    null;

  const normalizedProgress = clampPercentage(project.progress);
  const { attachmentUrl, attachmentTitle } = resolveAttachmentFields(project);

  return {
    id: project.id ?? '',
    name: project.name ?? 'Untitled project',
    code: project.code ?? null,
    owner: resolvedOwner,
    status: project.status ?? null,
    progress: normalizedProgress ?? null,
    health: project.health ?? null,
    description: project.description ?? null,
    departmentName: project.department_name ?? null,
    attachmentUrl,
    attachmentTitle,
  };
};

const statusIconMap: Record<TaskStatus, { Icon: LucideIcon; color: string }> = {
  todo: { Icon: ClipboardList, color: 'text-slate-500' },
  in_progress: { Icon: Loader2, color: 'text-blue-500' },
  review: { Icon: ThermometerSun, color: 'text-amber-500' },
  blocked: { Icon: AlertTriangle, color: 'text-rose-500' },
  done: { Icon: CircleCheck, color: 'text-emerald-500' },
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isValidUuid = (value: unknown): value is string => {
  return typeof value === 'string' && UUID_REGEX.test(value);
};

const formatFileSize = (value?: number | string | null) => {
  if (value === null || value === undefined) return null;
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;

  const units = ['B', 'KB', 'MB', 'GB'];
  let index = 0;
  let size = numeric;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }
  const precision = size >= 10 || index === 0 ? 0 : 1;
  return `${size.toFixed(precision)} ${units[index]}`;
};

const formatTimestamp = (input?: string | null) => {
  if (!input) return null;
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString();
};

const mapTaskDocumentFromApi = (document: any): TaskDocument => {
  const latestRaw = document?.latest_version ?? document?.latestVersion ?? null;

  const normalizeFileSize = (value: unknown): number | null => {
    if (value === null || value === undefined) return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  return {
    id: document.id ?? '',
    title: document.title ?? document.file_name ?? document.fileName ?? 'Untitled document',
    description: document.description ?? null,
    category: document.category ?? null,
    createdAt: document.created_at ?? document.createdAt ?? null,
    latestVersion: latestRaw
      ? {
          id: latestRaw.id ?? '',
          version: latestRaw.version ?? null,
          fileName: latestRaw.file_name ?? latestRaw.fileName ?? null,
          fileMime: latestRaw.file_mime ?? latestRaw.fileMime ?? null,
          fileSize: normalizeFileSize(latestRaw.file_size ?? latestRaw.fileSize),
          uploadedAt: latestRaw.uploaded_at ?? latestRaw.uploadedAt ?? null,
        }
      : null,
  };
};

export default function TasksPage() {
  const { user, isAdmin, isProjectManager, isEngineer } = useAuth();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [projectDetails, setProjectDetails] = useState<Record<string, Project>>({});
  const [projectMembers, setProjectMembers] = useState<ProjectMember[]>([]);
  const [engineers, setEngineers] = useState<Engineer[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [statusRequests, setStatusRequests] = useState<TaskStatusRequest[]>([]);
  const [resolvedRequests, setResolvedRequests] = useState<TaskStatusRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [requestModalTask, setRequestModalTask] = useState<Task | null>(null);
  const [requestNextStatus, setRequestNextStatus] = useState<TaskStatus | null>(null);
  const [requestComment, setRequestComment] = useState('');
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [resolvingRequestId, setResolvingRequestId] = useState<string | null>(null);
  const [resolverComments, setResolverComments] = useState<Record<string, string>>({});
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [pmNotesModalOpen, setPmNotesModalOpen] = useState(false);
  const [pmNotesTaskTitle, setPmNotesTaskTitle] = useState('');
  const [pmNotesEntries, setPmNotesEntries] = useState<TaskStatusRequest[]>([]);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assigneeId: '',
    status: statusOptions[0].value,
    priority: priorityOptions[1].value,
    dueDate: '',
  });
  const [attachment, setAttachment] = useState<File | null>(null);
  const [taskDocuments, setTaskDocuments] = useState<Record<string, TaskDocument[]>>({});
  const [taskDocumentsLoading, setTaskDocumentsLoading] = useState<Record<string, boolean>>({});
  const [taskDocumentsError, setTaskDocumentsError] = useState<Record<string, string | null>>({});
  const [documentUploadTaskId, setDocumentUploadTaskId] = useState<string | null>(null);
  const [openRequestDocuments, setOpenRequestDocuments] = useState<Record<string, boolean>>({});
  const [requestDocumentsViewed, setRequestDocumentsViewed] = useState<Record<string, boolean>>({});

  const canCreate = useMemo(() => isAdmin || isProjectManager, [isAdmin, isProjectManager]);
  const isEditing = Boolean(editingTaskId);
  const canApproveRequests = useMemo(() => isAdmin || isProjectManager, [isAdmin, isProjectManager]);
  const isEngineerOnly = useMemo(() => !canApproveRequests && isEngineer, [canApproveRequests, isEngineer]);

  const selectedProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return projectDetails[selectedProjectId] ?? projects.find((project) => project.id === selectedProjectId) ?? null;
  }, [projectDetails, projects, selectedProjectId]);

  const assignmentOptions = useMemo(() => {
    const memberOptions = projectMembers.map((member) => ({
      value: member.user_id,
      label: `${member.first_name} ${member.last_name}`.trim(),
      role: member.role,
    }));

    const engineerOptions = engineers
      .filter((engineer) => !projectMembers.some((member) => member.user_id === engineer.id))
      .map((engineer) => ({
        value: engineer.id,
        label: `${engineer.first_name} ${engineer.last_name}`.trim(),
        role: 'engineer',
      }));

    return [...memberOptions, ...engineerOptions];
  }, [projectMembers, engineers]);

  const statusSummary = useMemo(() => {
    return statusOptions.map((status) => ({
      ...status,
      count: tasks.filter((task) => task.status === status.value).length,
    }));
  }, [tasks]);

  const pendingRequestsByTask = useMemo(() => {
    return statusRequests.reduce<Record<string, TaskStatusRequest[]>>((acc, request) => {
      if (!acc[request.task_id]) {
        acc[request.task_id] = [];
      }
      acc[request.task_id].push(request);
      return acc;
    }, {});
  }, [statusRequests]);

  const resolvedRequestsByTask = useMemo(() => {
    return resolvedRequests.reduce<Record<string, TaskStatusRequest[]>>((acc, request) => {
      if (!acc[request.task_id]) {
        acc[request.task_id] = [];
      }
      acc[request.task_id].push(request);
      return acc;
    }, {});
  }, [resolvedRequests]);

  const resetTaskForm = useCallback(() => {
    setTaskForm({
      title: '',
      description: '',
      assigneeId: '',
      status: statusOptions[0].value,
      priority: priorityOptions[1].value,
      dueDate: '',
    });
    setError(null);
    setGeneralError(null);
    setAttachment(null);
  }, []);

  const fetchProjects = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/api/projects`, { credentials: 'include' });
      if (!response.ok) {
        throw new Error('Unable to load projects');
      }
      const data = await response.json();
      const mapped: Project[] = Array.isArray(data.data)
        ? data.data.map((project: ProjectApi) => mapProjectFromApi(project))
        : [];
      setProjects(mapped);
      setSelectedProjectId((prev) => prev || mapped[0]?.id || '');
    } catch (err) {
      console.error(err);
      setGeneralError(err instanceof Error ? err.message : 'Unexpected error while loading projects.');
    }
  }, []);

  const fetchProjectDetails = useCallback(async (projectId: string) => {
    if (!projectId) return;
    try {
      const response = await fetch(`${API_BASE}/api/projects/${projectId}`, { credentials: 'include' });
      if (!response.ok) {
        throw new Error('Unable to load project details');
      }
      const payload = await response.json();
      const projectData = payload?.data ?? {};
      const mapped = mapProjectFromApi({ ...projectData, id: projectId });
      setProjectDetails((prev) => ({ ...prev, [projectId]: mapped }));
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchProjectMembers = useCallback(
    async (projectId: string) => {
      if (!projectId) return;
      setLoadingMembers(true);
      try {
        const response = await fetch(`${API_BASE}/api/projects/${projectId}/members`, { credentials: 'include' });
        if (!response.ok) {
          throw new Error('Unable to load project members');
        }
        const data = await response.json();
        const mapped: ProjectMember[] = Array.isArray(data.data)
          ? data.data.map((member: any) => ({
              id: member.id,
              user_id: member.user_id,
              role: member.role,
              first_name: member.first_name,
              last_name: member.last_name,
              email: member.email,
              avatarUrl: member.avatar_url ?? member.avatarUrl ?? null,
            }))
          : [];
        setProjectMembers(mapped);
      } catch (err) {
        console.error(err);
        setProjectMembers([]);
        setGeneralError(err instanceof Error ? err.message : 'Unexpected error while loading members.');
      } finally {
        setLoadingMembers(false);
      }
    },
    []
  );

  const fetchTaskDocuments = useCallback(async (taskId: string) => {
    if (!taskId) return;

    setTaskDocumentsLoading((prev) => ({ ...prev, [taskId]: true }));
    setTaskDocumentsError((prev) => ({ ...prev, [taskId]: null }));

    try {
      const response = await fetch(`${API_BASE}/api/tasks/${taskId}/documents`, {
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to load task documents');
      }

      const payload = await response.json();
      const items: TaskDocument[] = Array.isArray(payload.data)
        ? payload.data.map((item: any) => mapTaskDocumentFromApi(item))
        : [];

      setTaskDocuments((prev) => ({ ...prev, [taskId]: items }));
    } catch (err) {
      console.error('Failed to load task documents', err);
      setTaskDocuments((prev) => ({ ...prev, [taskId]: [] }));
      setTaskDocumentsError((prev) => ({
        ...prev,
        [taskId]: err instanceof Error ? err.message : 'Unable to load task documents',
      }));
    } finally {
      setTaskDocumentsLoading((prev) => ({ ...prev, [taskId]: false }));
    }
  }, []);

  const handleTaskDocumentUpload = useCallback(
    async (taskId: string, file: File) => {
      if (!taskId || !file) return;
      if (!isValidUuid(taskId)) {
        setTaskDocumentsError((prev) => ({
          ...prev,
          [taskId]: 'Save the task before uploading documents.',
        }));
        setInfoMessage('Create the task first, then attach documents.');
        return;
      }

      setDocumentUploadTaskId(taskId);
      setTaskDocumentsError((prev) => ({ ...prev, [taskId]: null }));

      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('title', file.name);

        const response = await fetch(`${API_BASE}/api/tasks/${taskId}/documents`, {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to upload document');
        }

        await fetchTaskDocuments(taskId);
        setInfoMessage('Document uploaded successfully.');
      } catch (err) {
        console.error('Failed to upload task document', err);
        setTaskDocumentsError((prev) => ({
          ...prev,
          [taskId]: err instanceof Error ? err.message : 'Failed to upload document',
        }));
      } finally {
        setDocumentUploadTaskId(null);
      }
    },
    [fetchTaskDocuments]
  );

  const handleToggleRequestDocuments = useCallback(
    async (requestId: string, taskId: string) => {
      const currentlyOpen = openRequestDocuments[requestId] ?? false;

      if (currentlyOpen) {
        setOpenRequestDocuments((prev) => ({ ...prev, [requestId]: false }));
        return;
      }

      setOpenRequestDocuments((prev) => ({ ...prev, [requestId]: true }));
      setRequestDocumentsViewed((prev) => ({ ...prev, [requestId]: true }));

      if (!(taskDocuments[taskId]?.length)) {
        await fetchTaskDocuments(taskId);
      }
    },
    [fetchTaskDocuments, openRequestDocuments, taskDocuments]
  );

  const fetchTasks = useCallback(async (projectId: string) => {
    if (!projectId) return;
    setLoadingTasks(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/api/projects/${projectId}/tasks`, { 
        credentials: 'include' 
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.message || 'Unable to load tasks';
        
        if (response.status === 403 && errorMessage.includes('not a member')) {
          setTasks([]);
          setGeneralError('You do not have permission to view tasks for this project');
          return;
        }
        
        throw new Error(errorMessage);
      }
      
      const data = await response.json();
      const mapped: Task[] = Array.isArray(data.data) 
        ? data.data.map((task: any) => ({
            id: task.id,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            due_date: task.due_date,
            project_id: task.project_id,
            assignee_id: task.assignee_id,
            assignee_first_name: task.assignee_first_name,
            assignee_last_name: task.assignee_last_name,
            assignee_email: task.assignee_email,
            assignee_avatar_url: task.assignee_avatar_url ?? task.assigneeAvatarUrl ?? null,
          }))
        : [];
      
      setTasks(mapped);
      setGeneralError(null);
    } catch (err) {
      console.error('Error fetching tasks:', err);
      setTasks([]);
      setGeneralError(err instanceof Error ? err.message : 'An error occurred while loading tasks');
    } finally {
      setLoadingTasks(false);
    }
  }, []);

  const fetchStatusRequests = useCallback(
    async (projectId: string) => {
      if (!projectId) return;
      if (!(isAdmin || isProjectManager || isEngineer)) return;

      setLoadingRequests(true);
      try {
        const params = new URLSearchParams();
        params.set('include_resolved', 'true');
        const response = await fetch(`${API_BASE}/api/projects/${projectId}/status-requests?${params.toString()}`, {
          credentials: 'include',
        });
        if (response.status === 403) {
          // User might not have access to this project's approvals yet
          setStatusRequests([]);
          setResolvedRequests([]);
          return;
        }

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load status requests');
        }

        const payload = await response.json();
        const data: TaskStatusRequest[] = Array.isArray(payload.data) ? payload.data : [];
        const pending = data.filter((request) => request.state === 'pending');
        const resolved = data.filter((request) => request.state !== 'pending');
        setStatusRequests(pending);
        setResolvedRequests(resolved);
      } catch (err) {
        console.error('Error fetching status requests:', err);
        setStatusRequests([]);
        setResolvedRequests([]);
        setGeneralError((err as Error)?.message ?? 'Unable to load status requests');
      } finally {
        setLoadingRequests(false);
      }
    },
    [isAdmin, isProjectManager, isEngineer]
  );

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const fetchEngineers = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/users/engineers`, { credentials: 'include' });
        if (!response.ok) {
          throw new Error('Unable to load engineers');
        }
        const data = await response.json();
        const mapped: Engineer[] = Array.isArray(data.data)
          ? data.data.map((engineer: any) => ({
              id: engineer.id,
              first_name: engineer.first_name,
              last_name: engineer.last_name,
              email: engineer.email,
            }))
          : [];
        setEngineers(mapped);
      } catch (err) {
        console.error(err);
      }
    };

    if (isAdmin || isProjectManager) {
      fetchEngineers();
    }
  }, [isAdmin, isProjectManager]);

  useEffect(() => {
    if (!selectedProjectId) {
      setTasks([]);
      setProjectMembers([]);
      setStatusRequests([]);
      setInfoMessage(null);
      return;
    }
    fetchProjectDetails(selectedProjectId);
    fetchTasks(selectedProjectId);
    fetchProjectMembers(selectedProjectId);
    fetchStatusRequests(selectedProjectId);
  }, [
    fetchProjectDetails,
    fetchTasks,
    fetchProjectMembers,
    fetchStatusRequests,
    selectedProjectId,
  ]);

  useEffect(() => {
    if (!infoMessage) return;
    const timeout = window.setTimeout(() => setInfoMessage(null), 6000);
    return () => window.clearTimeout(timeout);
  }, [infoMessage]);

  const handleProjectChange = (event: ChangeEvent<HTMLSelectElement>) => {
    setSelectedProjectId(event.target.value);
  };

  const handleTaskFormChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setTaskForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleTaskFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setAttachment(file);
  };

  const openCreateModal = async () => {
    if (!canCreate || !selectedProjectId) return;
    setEditingTaskId(null);
    resetTaskForm();
    await fetchProjectMembers(selectedProjectId);
    
    // Create a temporary task object for the new task
    const newTask = {
      id: '',
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      project_id: selectedProjectId,
    } as Task;
    
    setRequestModalTask(newTask);
    setCreateModalOpen(true);
  };

  const openEditModal = async (task: Task) => {
    if (!canCreate || !selectedProjectId) return;

    const dueDateValue = task.due_date ? new Date(task.due_date).toISOString().slice(0, 10) : '';

    setTaskForm({
      title: task.title,
      description: task.description || '',
      assigneeId: task.assignee_id || '',
      dueDate: dueDateValue,
      priority: task.priority,
      status: task.status,
    });
    setError(null);
    setGeneralError(null);
    await fetchProjectMembers(selectedProjectId);
    setRequestModalTask(task); // Set the task for document handling
    await fetchTaskDocuments(task.id); // Load existing documents
    setCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setCreateModalOpen(false);
    setCreatingTask(false);
    setEditingTaskId(null);
    setRequestModalTask(null); // Reset the task for document handling
    setError(null);
  };

  const handleSubmitTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProjectId || !canCreate) return;

    setCreatingTask(true);
    setError(null);

    try {
      const endpoint = editingTaskId
        ? `${API_BASE}/api/tasks/${editingTaskId}`
        : `${API_BASE}/api/projects/${selectedProjectId}/tasks`;

      const method = editingTaskId ? 'PUT' : 'POST';

      let response: Response;
      if (attachment || method === 'POST') {
        const formData = new FormData();
        formData.append('title', taskForm.title.trim());
        formData.append('description', taskForm.description.trim());
        formData.append('status', taskForm.status);
        formData.append('priority', taskForm.priority);
        if (taskForm.assigneeId) formData.append('assignee_id', taskForm.assigneeId);
        if (taskForm.dueDate) formData.append('due_date', taskForm.dueDate);
        if (attachment) {
          formData.append('file', attachment);
          formData.append('attachment_title', attachment.name);
        }

        response = await fetch(endpoint, {
          method,
          credentials: 'include',
          body: formData,
        });
      } else {
        const payload = {
          title: taskForm.title.trim(),
          description: taskForm.description.trim() || null,
          status: taskForm.status as TaskStatus,
          priority: taskForm.priority as TaskPriority,
          assignee_id: taskForm.assigneeId || null,
          due_date: taskForm.dueDate || null,
        };

        response = await fetch(endpoint, {
          method,
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload),
        });
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || (editingTaskId ? 'Failed to update task' : 'Failed to create task'));
      }

      await fetchTasks(selectedProjectId);
      setCreateModalOpen(false);
      setEditingTaskId(null);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : editingTaskId
            ? 'An unexpected error occurred while updating the task.'
            : 'An unexpected error occurred while creating the task.'
      );
    } finally {
      setCreatingTask(false);
    }
  };

  const handleImmediateStatusUpdate = async (taskId: string, status: TaskStatus) => {
    setStatusUpdatingId(taskId);
    try {
      const response = await fetch(`${API_BASE}/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to update task');
      }

      const result = await response.json();
      const updated: Task = result.data;
      setTasks((prev) => prev.map((task) => (task.id === updated.id ? { ...task, ...updated } : task)));
      setInfoMessage('Status updated successfully.');
      await fetchStatusRequests(selectedProjectId);
    } catch (err) {
      console.error(err);
      setGeneralError(err instanceof Error ? err.message : 'Failed to update task status.');
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const openStatusRequestModal = async (task: Task, nextStatus: TaskStatus) => {
    setRequestModalTask(task);
    setRequestNextStatus(nextStatus);
    setRequestComment('');
    setRequestError(null);
    await fetchTaskDocuments(task.id);
  };

  const closeStatusRequestModal = () => {
    setRequestModalTask(null);
    setRequestNextStatus(null);
    setRequestComment('');
    setRequestSubmitting(false);
    setRequestError(null);
  };

  const handleStatusSelection = (task: Task, nextStatus: TaskStatus) => {
    if (!nextStatus || nextStatus === task.status) return;

    if (canApproveRequests) {
      void handleImmediateStatusUpdate(task.id, nextStatus);
      return;
    }

    if (isEngineerOnly) {
      const pending = pendingRequestsByTask[task.id]?.some((req) => req.state === 'pending');
      if (pending) {
        setInfoMessage('Your previous status request for this task is still pending review.');
        return;
      }
      openStatusRequestModal(task, nextStatus);
    }
  };

  const handleSubmitStatusRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!requestModalTask || !requestNextStatus) return;

    const docsForTask = taskDocuments[requestModalTask.id] ?? [];
    if (!docsForTask.length) {
      setRequestError('Upload at least one supporting document before submitting for approval.');
      return;
    }

    setRequestSubmitting(true);
    setRequestError(null);
    try {
      const response = await fetch(`${API_BASE}/api/tasks/${requestModalTask.id}/status-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: requestNextStatus, comment: requestComment.trim() || undefined }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to submit status request');
      }

      setInfoMessage('Status change submitted for approval.');
      closeStatusRequestModal();
      await fetchStatusRequests(selectedProjectId);
    } catch (err) {
      console.error(err);
      setRequestError(err instanceof Error ? err.message : 'Failed to submit status request.');
    } finally {
      setRequestSubmitting(false);
    }
  };

  const handleResolverCommentChange = (requestId: string, value: string) => {
    setResolverComments((prev) => ({ ...prev, [requestId]: value }));
  };

  const handleResolveStatusRequest = async (request: TaskStatusRequest, action: 'approve' | 'reject') => {
    setResolvingRequestId(request.id);
    setGeneralError(null);
    try {
      const endpoint = `${API_BASE}/api/status-requests/${request.id}/${action === 'approve' ? 'approve' : 'reject'}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ responseComment: resolverComments[request.id]?.trim() || undefined }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || `Unable to ${action} request`);
      }

      const payload = await response.json();
      const resolvedRequest: TaskStatusRequest | undefined = payload?.data?.request;
      const updatedTask: Task | undefined = payload?.data?.task;

      setStatusRequests((prev) => prev.filter((item) => item.id !== request.id));
      if (updatedTask) {
        setTasks((prev) => prev.map((task) => (task.id === updatedTask.id ? { ...task, ...updatedTask } : task)));
      }

      setResolverComments((prev) => {
        const next = { ...prev };
        delete next[request.id];
        return next;
      });

      setInfoMessage(
        action === 'approve'
          ? 'Task status approved and updated.'
          : 'Status request rejected and the engineer has been notified.'
      );

      if (resolvedRequest?.task_id) {
        await fetchStatusRequests(selectedProjectId);
      }
    } catch (err) {
      console.error(err);
      setGeneralError(err instanceof Error ? err.message : `Failed to ${action} request.`);
    } finally {
      setResolvingRequestId(null);
    }
  };

  const formatPriority = (priority: TaskPriority) => {
    const option = priorityOptions.find((item) => item.value === priority);
    return option ? option.label : priority;
  };

  const formatStatus = (status: TaskStatus) => {
    const option = statusOptions.find((item) => item.value === status);
    return option ? option.label : status;
  };

  const formatDueDate = (input?: string | null) => {
    if (!input) return 'No due date';
    const date = new Date(input);
    if (Number.isNaN(date.getTime())) return 'No due date';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const formatRequestTimestamp = (input?: string | null) => {
    if (!input) return 'Awaiting review';
    const date = new Date(input);
    if (Number.isNaN(date.getTime())) return 'Awaiting review';
    return date.toLocaleString();
  };

  const formatProjectStatus = (status?: string | null) => {
    if (!status) return 'Status unknown';
    return PROJECT_STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
  };

  const getAssigneeInitials = (
    firstName?: string | null,
    lastName?: string | null,
    email?: string | null
  ) => {
    const firstInitial = firstName?.trim()?.[0] ?? '';
    const lastInitial = lastName?.trim()?.[0] ?? '';
    const combined = `${firstInitial}${lastInitial}`.trim();
    if (combined) {
      return combined.toUpperCase();
    }
    if (email?.[0]) {
      return email[0].toUpperCase();
    }
    return 'U';
  };

  const formatProjectProgress = (progress?: number | null) => {
    if (typeof progress !== 'number') return null;
    return clampPercentage(progress) ?? null;
  };

  const userCanUpdateTask = (task: Task) => {
    if (isAdmin || isProjectManager) return true;
    if (isEngineer && user?.id && task.assignee_id === user.id) return true;
    return false;
  };

  const requestModalDocs = requestModalTask ? taskDocuments[requestModalTask.id] ?? [] : [];
  const requestModalDocsLoading = requestModalTask ? taskDocumentsLoading[requestModalTask.id] ?? false : false;
  const requestModalDocsError = requestModalTask ? taskDocumentsError[requestModalTask.id] ?? null : null;
  const requestModalDocUploading = requestModalTask ? documentUploadTaskId === requestModalTask.id : false;

  const handleRequestDocumentInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0] ?? null;
      if (!file || !requestModalTask || !requestModalTask.id) {
        event.target.value = '';
        return;
      }

      void handleTaskDocumentUpload(requestModalTask.id, file).finally(() => {
        event.target.value = '';
      });
    },
    [handleTaskDocumentUpload, requestModalTask]
  );

  const handleOpenPmNotes = useCallback(
    (task: Task) => {
      const notes = (resolvedRequestsByTask[task.id] ?? [])
        .filter((entry) => Boolean(entry.response_comment))
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

      if (notes.length === 0) return;

      setPmNotesTaskTitle(task.title);
      setPmNotesEntries(notes);
      setPmNotesModalOpen(true);
    },
    [resolvedRequestsByTask]
  );

  const handleClosePmNotes = useCallback(() => {
    setPmNotesModalOpen(false);
    setPmNotesTaskTitle('');
    setPmNotesEntries([]);
  }, []);

  return (
    <div className="space-y-10 bg-white text-slate-900">
      <header className="space-y-4">
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
          <Columns className="h-3.5 w-3.5" />
          TASK ORCHESTRATION
        </span>

        <h1 className="text-3xl font-semibold">Track the mission-critical work</h1>
        <p className="max-w-2xl text-sm text-slate-500">
          Coordinate delivery across squads, assign the right engineers, and keep status updates flowing in one place.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 shadow-sm">
            <AlignLeft className="h-4 w-4" />
            <span className="whitespace-nowrap">Project focus</span>
            <select
              className="rounded-xl border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
              value={selectedProjectId}
              onChange={handleProjectChange}
            >
              {projects.length === 0 && <option value="">No projects</option>}
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          {canCreate && selectedProjectId && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Capture task
            </button>
          )}
        </div>

        {selectedProject && (
          <section className="rounded-3xl border border-slate-200 bg-slate-50/60 p-6 shadow-sm">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-blue-600">
                  Project brief
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold text-slate-900">{selectedProject.name}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {selectedProject.status && (
                      <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1">
                        {formatProjectStatus(selectedProject.status)}
                      </span>
                    )}
                    {selectedProject.health && (
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-emerald-600 ${
                          PROJECT_HEALTH_LABELS[selectedProject.health] ?? 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {selectedProject.health}
                      </span>
                    )}
                    {selectedProject.departmentName && (
                      <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1">
                        {selectedProject.departmentName}
                      </span>
                    )}
                  </div>
                </div>

                {selectedProject.description && (
                  <p className="max-w-2xl text-sm leading-relaxed text-slate-600">{selectedProject.description}</p>
                )}

                <div className="flex flex-wrap gap-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
                  {selectedProject.owner && (
                    <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-slate-600">
                      Lead · {selectedProject.owner}
                    </span>
                  )}
                  {selectedProject.code && (
                    <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-slate-600">
                      Code · {selectedProject.code}
                    </span>
                  )}
                </div>

                {selectedProject.attachmentUrl && (
                  <a
                    href={selectedProject.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={selectedProject.attachmentTitle ?? undefined}
                    className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-600 transition hover:border-blue-300 hover:bg-blue-50"
                  >
                    <Download className="h-4 w-4" />
                    {selectedProject.attachmentTitle ?? 'Download attachment'}
                  </a>
                )}
              </div>

              {formatProjectProgress(selectedProject.progress) !== null && (
                <div className="w-full max-w-xs rounded-2xl border border-blue-100 bg-white p-5 shadow-sm md:self-center">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Progress</p>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400"
                      style={{ width: `${formatProjectProgress(selectedProject.progress)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-600">
                    {formatProjectProgress(selectedProject.progress)}%
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-4">
          {statusSummary.map((status) => (
            <div key={status.value} className="rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{status.label}</p>
                  <p className="mt-3 text-3xl font-semibold">{status.count}</p>
                </div>

                {(() => {
                  const iconMeta = statusIconMap[status.value];
                  const StatusIcon = iconMeta?.Icon ?? ClipboardList;
                  return <StatusIcon className={`h-6 w-6 ${iconMeta?.color ?? 'text-slate-400'}`} />;
                })()}
              </div>
              <p className="mt-3 text-sm text-slate-500">
                {status.count === 0 ? 'Nothing queued here yet' : 'Active items owned by the squad'}
              </p>
            </div>
          ))}
        </div>
      </header>

      <section className="rounded-3xl border border-slate-200 p-6 shadow-sm">
        <header className="flex flex-col gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Squad commitments</h2>
            <p className="text-sm text-slate-500">
              {selectedProject ? `${selectedProject.name} · ${tasks.length} open entr${tasks.length === 1 ? 'y' : 'ies'}` : 'Select a project to view tasks'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-500">
              <CircleCheck className="h-3.5 w-3.5" />
              Status synced
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-500">
              <UserRound className="h-3.5 w-3.5" />
              {loadingMembers ? 'Loading team' : `${projectMembers.length} members`}
            </span>
          </div>
        </header>

        {canApproveRequests && (
          <div className="mt-4 rounded-3xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-emerald-700">
                  <FlagTriangleRight className="h-3.5 w-3.5" />
                  Pending approvals
                </span>
                <h3 className="mt-2 text-base font-semibold text-emerald-900">Unblock status updates from the squad</h3>
                <p className="text-sm text-emerald-700">
                  Review engineer-submitted status changes before they roll forward.
                </p>
              </div>
              <span className="rounded-full bg-white px-4 py-1 text-sm font-semibold text-emerald-700 shadow-sm">
                {loadingRequests ? 'Loading…' : `${statusRequests.length} open`}
              </span>
            </div>

            <div className="mt-4 space-y-4">
              {loadingRequests ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-emerald-200 bg-white px-4 py-6 text-sm text-emerald-700">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Fetching requests…
                </div>
              ) : statusRequests.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-emerald-200 bg-white px-4 py-6 text-sm text-emerald-700">
                  No approvals waiting. You’ll be notified whenever engineers queue a status change.
                </div>
              ) : (
                statusRequests.map((request) => {
                  const requesterName = `${request.requester_first_name ?? ''} ${request.requester_last_name ?? ''}`.trim() || 'Engineer';
                  const docsOpen = openRequestDocuments[request.id] ?? false;
                  const docsForTask = taskDocuments[request.task_id] ?? [];
                  const docsLoading = taskDocumentsLoading[request.task_id] ?? false;
                  const docsError = taskDocumentsError[request.task_id] ?? null;
                  const hasViewedDocs = requestDocumentsViewed[request.id] ?? false;
                  return (
                    <div
                      key={request.id}
                      className="space-y-4 rounded-2xl border border-emerald-200 bg-white px-4 py-4 shadow-sm"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            {request.task_title ?? 'Task'}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                              {formatStatus(request.current_status)}
                            </span>
                            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-emerald-600">
                              {formatStatus(request.next_status)}
                            </span>
                            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                              Requested by {requesterName}
                            </span>
                            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                              {formatRequestTimestamp(request.created_at)}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleToggleRequestDocuments(request.id, request.task_id)}
                              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 transition ${
                                docsOpen
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : hasViewedDocs
                                    ? 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-600'
                                    : 'border-rose-200 bg-rose-50 text-rose-600 hover:border-rose-300'
                              }`}
                            >
                              <Paperclip className="h-3.5 w-3.5" />
                              {docsOpen ? 'Hide docs' : 'View docs'}
                              <span className="rounded-full bg-slate-900/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                                {docsForTask.length}
                              </span>
                              {!hasViewedDocs && !docsOpen && (
                                <span className="inline-block h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          {request.comment && (
                            <p className="text-sm text-slate-600">“{request.comment}”</p>
                          )}
                          {!hasViewedDocs && (
                            <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
                              Review supporting documents before approving.
                            </p>
                          )}
                        </div>
                      </div>

                      {docsOpen && (
                        <div className="space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-4">
                          {docsError && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-600">
                              {docsError}
                            </div>
                          )}

                          {docsLoading ? (
                            <div className="flex items-center gap-2 text-sm text-emerald-700">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Loading documents…
                            </div>
                          ) : docsForTask.length === 0 ? (
                            <p className="text-sm text-emerald-700">
                              No documents uploaded yet for this task.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {docsForTask.map((document) => {
                                const latest = document.latestVersion;
                                const downloadUrl = latest?.id
                                  ? `${API_BASE}/api/document-versions/${latest.id}/download`
                                  : null;
                                const uploadedAt = formatTimestamp(latest?.uploadedAt);
                                const fileSize = formatFileSize(latest?.fileSize);

                                return (
                                  <div
                                    key={document.id}
                                    className="flex flex-col gap-3 rounded-xl border border-emerald-100 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                                  >
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                        <FileText className="h-4 w-4 text-emerald-500" />
                                        {document.title}
                                      </div>
                                      {document.description && (
                                        <p className="text-xs text-slate-500">{document.description}</p>
                                      )}
                                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                        {document.category && (
                                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">
                                            {document.category}
                                          </span>
                                        )}
                                        {uploadedAt && (
                                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">
                                            {uploadedAt}
                                          </span>
                                        )}
                                        {fileSize && (
                                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">
                                            {fileSize}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {downloadUrl && (
                                      <a
                                        href={downloadUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wide text-emerald-600 transition hover:border-emerald-300 hover:text-emerald-700"
                                      >
                                        <Download className="h-4 w-4" />
                                        Download
                                      </a>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="space-y-2">
                        <label
                          htmlFor={`resolver-note-${request.id}`}
                          className="text-xs font-semibold uppercase tracking-wide text-slate-500"
                        >
                          Optional note back to the engineer
                        </label>
                        <textarea
                          id={`resolver-note-${request.id}`}
                          value={resolverComments[request.id] ?? ''}
                          onChange={(event) => handleResolverCommentChange(request.id, event.target.value)}
                          rows={3}
                          disabled={resolvingRequestId === request.id}
                          className="w-full rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                          placeholder="Add clarity or next steps for the requestor"
                        />
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                          Resolve request
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveStatusRequest(request, 'reject')}
                            disabled={resolvingRequestId === request.id}
                            className="inline-flex items-center gap-2 rounded-full border border-rose-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-70"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveStatusRequest(request, 'approve')}
                            disabled={resolvingRequestId === request.id || !hasViewedDocs}
                            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-wide transition disabled:cursor-not-allowed disabled:opacity-70 ${
                              resolvingRequestId === request.id || !hasViewedDocs
                                ? 'border-emerald-200 bg-emerald-300 text-white'
                                : 'border-emerald-300 bg-emerald-600 text-white hover:border-emerald-400 hover:bg-emerald-500'
                            }`}
                          >
                            {resolvingRequestId === request.id ? (
                              <span className="inline-flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Working…
                              </span>
                            ) : (
                              'Approve'
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {infoMessage && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {infoMessage}
          </div>
        )}

        {generalError && (
          <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{generalError}</p>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
        )}

        {loadingTasks ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-3 h-5 w-5 animate-spin" />
            Fetching tasks...
          </div>
        ) : tasks.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-4 text-base font-semibold text-slate-700">No tasks captured yet</h3>
            <p className="mt-2 text-sm text-slate-500">
              {canCreate
                ? 'Start by capturing the first milestone, linking owners and due dates for this squad.'
                : 'Project admins haven’t assigned tasks here yet. Check back after the next stand-up.'}
            </p>
            {canCreate && selectedProjectId && (
              <button
                onClick={openCreateModal}
                className="mt-6 inline-flex items-center gap-2 bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Capture the first task
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {tasks.map((task) => {
              const statusMeta = statusOptions.find((item) => item.value === task.status);
              const priorityMeta = priorityOptions.find((item) => item.value === task.priority);
              const assigneeName = task.assignee_first_name
                ? `${task.assignee_first_name} ${task.assignee_last_name ?? ''}`.trim()
                : 'Unassigned';
              const assigneeInitials = task.assignee_first_name || task.assignee_last_name || task.assignee_email
                ? getAssigneeInitials(task.assignee_first_name, task.assignee_last_name, task.assignee_email)
                : '—';
              const assigneeAvatar =
                task.assignee_avatar_url ??
                (task.assignee_id
                  ? projectMembers.find((member) => member.user_id === task.assignee_id)?.avatarUrl ?? null
                  : null);
              const canUpdate = userCanUpdateTask(task);
              const taskPendingRequests = pendingRequestsByTask[task.id] ?? [];
              const hasPending = taskPendingRequests.some((request) => request.state === 'pending');
              const resolvedNotes = (resolvedRequestsByTask[task.id] ?? []).filter((entry) => Boolean(entry.response_comment));
              const hasPmNotes = resolvedNotes.length > 0;

              return (
                <article
                  key={task.id}
                  className="group rounded-2xl border border-slate-200 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="flex items-start gap-3">
                        <div className="mt-1 h-9 w-9 rounded-full bg-emerald-50 text-emerald-600">
                          <div className="flex h-full items-center justify-center text-sm font-semibold">
                            {task.title.charAt(0).toUpperCase()}
                          </div>
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 md:text-base">{task.title}</h3>
                          {task.description && (
                            <p className="mt-1 text-xs text-slate-500 md:text-sm">{task.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                        <span
                          className={`rounded-full px-3 py-1 ${statusMeta?.accent ?? 'bg-slate-100 text-slate-500'}`}
                        >
                          {formatStatus(task.status)}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 ${priorityMeta?.accent ?? 'bg-slate-100 text-slate-500'}`}
                        >
                          {formatPriority(task.priority)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-slate-500">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDueDate(task.due_date)}
                        </span>
                        <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-slate-500">
                          {assigneeAvatar ? (
                            <img
                              src={assigneeAvatar}
                              alt={assigneeName}
                              className="h-6 w-6 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-300 text-[11px] font-semibold text-slate-700">
                              {assigneeName === 'Unassigned' ? '?' : assigneeInitials}
                            </span>
                          )}
                          {assigneeName}
                        </span>
                        {hasPmNotes && (
                          <button
                            type="button"
                            onClick={() => handleOpenPmNotes(task)}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100"
                          >
                            <MessageSquareText className="h-3.5 w-3.5" />
                            View PM Notes
                            <span className="rounded-full bg-emerald-700/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              {resolvedNotes.length}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {canUpdate && (
                      <div className="flex items-center gap-3">
                        {canCreate && (
                          <button
                            type="button"
                            onClick={() => openEditModal(task)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-emerald-500 hover:text-emerald-600"
                            aria-label={`Edit ${task.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        <select
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600 focus:border-emerald-500 focus:outline-none"
                          value={task.status}
                          onChange={(event) => handleStatusSelection(task, event.target.value as TaskStatus)}
                          disabled={
                            statusUpdatingId === task.id ||
                            (isEngineerOnly && hasPending)
                          }
                        >
                          {statusOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {(statusUpdatingId === task.id || (isEngineerOnly && hasPending)) && (
                          <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                        )}
                      </div>
                    )}
                  </div>
                  {hasPending && (
                    <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
                      <ThermometerSun className="mt-0.5 h-4 w-4 flex-none" />
                      <div>
                        <p className="font-semibold text-amber-700">Status awaiting approval</p>
                        {taskPendingRequests[0]?.comment && (
                          <p className="mt-1 text-amber-600">“{taskPendingRequests[0].comment}”</p>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {pmNotesModalOpen && pmNotesEntries.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-slate-900/70 backdrop-blur"
            onClick={handleClosePmNotes}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="absolute right-6 top-6">
              <button
                type="button"
                onClick={handleClosePmNotes}
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                aria-label="Close PM notes"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="pr-10">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-emerald-700">
                <MessageSquareText className="h-3.5 w-3.5" />
                PM Notes
              </div>
              <h3 className="mt-3 text-xl font-semibold text-slate-900">{pmNotesTaskTitle}</h3>
              <p className="mt-2 text-sm text-slate-500">
                Insights and decisions left by project leadership for this task’s status changes.
              </p>
            </div>

            <div className="mt-6 max-h-[60vh] space-y-4 overflow-y-auto pr-2">
              {pmNotesEntries.map((entry) => {
                const approverName = entry.approver_first_name && entry.approver_last_name
                  ? `${entry.approver_first_name} ${entry.approver_last_name}`
                  : 'Project lead';
                const decisionLabel =
                  entry.state === 'approved' ? 'Approved' : entry.state === 'rejected' ? 'Rejected' : 'Decision';
                const toneClass =
                  entry.state === 'approved'
                    ? 'border-emerald-200 bg-emerald-50'
                    : entry.state === 'rejected'
                      ? 'border-rose-200 bg-rose-50'
                      : 'border-slate-200 bg-slate-50';

                return (
                  <div key={entry.id} className={`rounded-2xl border ${toneClass} p-5`}>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{decisionLabel}</p>
                        <p className="text-xs text-slate-500">
                          {formatRequestTimestamp(entry.updated_at)} · by {approverName}
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <span>{formatStatus(entry.current_status)}</span>
                        <span>→</span>
                        <span>{formatStatus(entry.next_status)}</span>
                      </div>
                    </div>

                    {entry.comment && (
                      <div className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-sm text-slate-600">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Engineer request</p>
                        <p className="mt-1">{entry.comment}</p>
                      </div>
                    )}

                    {entry.response_comment && (
                      <div className="mt-3 rounded-xl bg-white px-3 py-3 text-sm text-slate-700">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">PM note</p>
                        <p className="mt-1 whitespace-pre-line">{entry.response_comment}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={handleClosePmNotes}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {createModalOpen && canCreate && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/70 px-4 py-12 backdrop-blur">
          <div className="relative w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={closeCreateModal}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6 space-y-2 pr-10">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-600">
                <ClipboardList className="h-4 w-4" />
                {isEditing ? 'Task update' : 'Task capture'}
              </span>
              <h2 className="text-2xl font-semibold text-slate-900">
                {isEditing ? 'Update task details' : 'Create a new task'}
              </h2>
              {selectedProject && (
                <p className="text-sm text-slate-500">
                  Assign work within <span className="font-semibold text-slate-700">{selectedProject.name}</span>{' '}
                  and {isEditing ? 'refine ownership or timing as plans shift.' : 'highlight the next engineering move.'}
                </p>
              )}
            </div>

            <form onSubmit={handleSubmitTask} className="space-y-5" encType="multipart/form-data">
              <div className="space-y-2">
                <label htmlFor="task-title" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Title
                </label>
                <input
                  id="task-title"
                  name="title"
                  value={taskForm.title}
                  onChange={handleTaskFormChange}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  placeholder="e.g. API contract for docs service"
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="task-description" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Description
                </label>
                <textarea
                  id="task-description"
                  name="description"
                  value={taskForm.description}
                  onChange={handleTaskFormChange}
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  placeholder="Outline context, exit criteria, and dependencies"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="assigneeId" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Assignee
                  </label>
                  <select
                    id="assigneeId"
                    name="assigneeId"
                    value={taskForm.assigneeId}
                    onChange={handleTaskFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  >
                    <option value="">Unassigned</option>
                    {assignmentOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label} · {option.role.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="dueDate" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Due date
                  </label>
                  <input
                    type="date"
                    id="dueDate"
                    name="dueDate"
                    value={taskForm.dueDate}
                    onChange={handleTaskFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Supporting Documents
                </label>
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <label
                    htmlFor="task-document-upload"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white p-4 text-center transition hover:border-emerald-400 hover:bg-emerald-50/50"
                  >
                    <UploadCloud className="h-6 w-6 text-slate-400" />
                    <div className="text-sm font-medium text-slate-700">
                      <span className="font-semibold text-emerald-600">Upload a file</span> or drag and drop
                    </div>
                    <p className="text-xs text-slate-500">PDF, DOC, XLS up to 10MB</p>
                    <input
                      id="task-document-upload"
                      type="file"
                      className="hidden"
                      onChange={handleRequestDocumentInput}
                      disabled={!requestModalTask?.id}
                    />
                  </label>

                  {requestModalDocUploading && (
                    <div className="flex items-center justify-center gap-2 py-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading document...
                    </div>
                  )}

                  {requestModalDocsError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                      {requestModalDocsError}
                    </div>
                  )}

                  {requestModalDocs.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Attached Documents
                      </h4>
                      <div className="space-y-2">
                        {requestModalDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 text-sm"
                          >
                            <div className="flex items-center gap-3">
                              <FileText className="h-5 w-5 flex-none text-slate-400" />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-800">
                                  {doc.latestVersion?.fileName || 'Document'}
                                </p>
                                {doc.latestVersion?.fileSize && (
                                  <p className="text-xs text-slate-500">
                                    {formatFileSize(doc.latestVersion.fileSize)}
                                  </p>
                                )}
                              </div>
                            </div>
                            {doc.latestVersion && (
                              <a
                                href={`${API_BASE}/api/documents/${doc.id}/versions/${doc.latestVersion.id}/download`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                                title="Download document"
                              >
                                <Download className="h-4 w-4" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="priority" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Priority
                  </label>
                  <select
                    id="priority"
                    name="priority"
                    value={taskForm.priority}
                    onChange={handleTaskFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  >
                    {priorityOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="status" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </label>
                  <select
                    id="status"
                    name="status"
                    value={taskForm.status}
                    onChange={handleTaskFormChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error && (
                <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-500 hover:border-slate-400 hover:text-slate-700"
                  onClick={closeCreateModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTask}
                  className={`rounded-full px-6 py-2 text-sm font-semibold text-white transition ${
                    creatingTask ? 'bg-slate-500 cursor-not-allowed' : 'bg-black hover:bg-gray-800'
                  }`}
                >
                  {creatingTask ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving
                    </span>
                  ) : isEditing ? (
                    'Save changes'
                  ) : (
                    'Create task'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {requestModalTask && requestNextStatus && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/70 px-4 py-12 backdrop-blur">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              className="absolute right-6 top-6 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={closeStatusRequestModal}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-2 pr-10">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-600">
                <ThermometerSun className="h-4 w-4" />
                Request manager approval
              </span>
              <h2 className="text-2xl font-semibold text-slate-900">{requestModalTask.title}</h2>
              <p className="text-sm text-slate-500">
                Share the context behind this status change so project leads can unblock it quickly.
              </p>
            </div>

            <form onSubmit={handleSubmitStatusRequest} className="mt-6 space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current status</p>
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-600">
                  {formatStatus(requestModalTask.status)}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Requested status</p>
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-600">
                  {formatStatus(requestNextStatus)}
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="status-request-comment" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Context for approver
                </label>
                <textarea
                  id="status-request-comment"
                  value={requestComment}
                  onChange={(event) => setRequestComment(event.target.value)}
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  placeholder="Summarize what changed and any blockers lead should know about"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Supporting Documents
                </label>
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <label
                    htmlFor="status-request-document-upload"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-white p-4 text-center transition hover:border-emerald-400 hover:bg-emerald-50/50"
                  >
                    <UploadCloud className="h-6 w-6 text-slate-400" />
                    <div className="text-sm font-medium text-slate-700">
                      <span className="font-semibold text-emerald-600">Upload a file</span> or drag and drop
                    </div>
                    <p className="text-xs text-slate-500">PDF, DOC, XLS up to 10MB</p>
                    <input
                      id="status-request-document-upload"
                      type="file"
                      className="hidden"
                      onChange={handleRequestDocumentInput}
                      disabled={!requestModalTask}
                    />
                  </label>

                  {requestModalDocUploading && (
                    <div className="flex items-center justify-center gap-2 py-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading document...
                    </div>
                  )}

                  {requestModalDocsError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                      {requestModalDocsError}
                    </div>
                  )}

                  {requestModalDocs.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Attached Documents
                      </h4>
                      <div className="space-y-2">
                        {requestModalDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 text-sm"
                          >
                            <div className="flex items-center gap-3">
                              <FileText className="h-5 w-5 flex-none text-slate-400" />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-800">
                                  {doc.latestVersion?.fileName || 'Document'}
                                </p>
                                {doc.latestVersion?.fileSize && (
                                  <p className="text-xs text-slate-500">
                                    {formatFileSize(doc.latestVersion.fileSize)}
                                  </p>
                                )}
                              </div>
                            </div>
                            {doc.latestVersion && (
                              <a
                                href={`${API_BASE}/api/documents/${doc.id}/versions/${doc.latestVersion.id}/download`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                                title="Download document"
                              >
                                <Download className="h-4 w-4" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {requestError && (
                <p className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">{requestError}</p>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-500 hover:border-slate-400 hover:text-slate-700"
                  onClick={closeStatusRequestModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={requestSubmitting}
                  className={`rounded-full px-6 py-2 text-sm font-semibold text-white transition ${
                    requestSubmitting ? 'bg-slate-500 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {requestSubmitting ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending
                    </span>
                  ) : (
                    'Submit for approval'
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
