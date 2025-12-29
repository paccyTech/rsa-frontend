import { useEffect, useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export type MyTask = {
  id: string;
  title: string;
  status: 'todo' | 'in_progress' | 'review' | 'blocked' | 'done';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date: string | null;
  effort_estimate: number | null;
  project_id: string;
  project_name: string | null;
  project_code: string | null;
  assignee_first_name: string | null;
  assignee_last_name: string | null;
  assignee_email: string | null;
};

type MyTasksState = {
  tasks: MyTask[];
  loading: boolean;
  error: string | null;
  reload: () => void;
};

export default function useMyTasks(): MyTasksState {
  const [tasks, setTasks] = useState<MyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE}/api/tasks/my`, {
          credentials: 'include',
          signal: controller.signal,
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.message || 'Unable to load tasks');
        }

        const rawTasks = Array.isArray(payload.data) ? payload.data : [];
        if (!active) return;
        setTasks(rawTasks);
      } catch (err) {
        if (!active) return;
        if ((err as Error).name === 'AbortError') return;
        setError((err as Error).message || 'Unexpected error loading tasks');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadToken]);

  return {
    tasks,
    loading,
    error,
    reload: () => setReloadToken((token) => token + 1),
  };
}
