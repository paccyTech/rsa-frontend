'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Loader2, Sparkle, SwitchCamera, ToggleLeft, ToggleRight } from 'lucide-react';
import { useAuth } from '../../../../context/auth-context';
import { useToast } from '../../../../context/toast-context';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

interface MaintenancePayload {
  maintenance: {
    enabled: boolean;
    message: string | null;
  };
}

export default function MaintenanceControlsPage() {
  const { isSuperAdmin, maintenance, refreshMaintenance, isLoading } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const [enabled, setEnabled] = useState<boolean>(maintenance.enabled);
  const [message, setMessage] = useState<string>(maintenance.message ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isLoading && !isSuperAdmin) {
      router.replace('/dashboard');
    }
  }, [isSuperAdmin, isLoading, router]);

  useEffect(() => {
    setEnabled(maintenance.enabled);
    setMessage(maintenance.message ?? '');
  }, [maintenance.enabled, maintenance.message]);

  useEffect(() => {
    const controller = new AbortController();
    void refreshMaintenance(controller.signal);
    return () => controller.abort();
  }, [refreshMaintenance]);

  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
  }, [message]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setLocalError(null);

    try {
      const payload: MaintenancePayload = {
        maintenance: {
          enabled,
          message: message.trim().length ? message.trim() : null,
        },
      };

      const response = await fetch(`${API_BASE}/api/admin/system/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data?.message || 'Unable to update maintenance mode');
      }

      showToast({
        title: enabled ? 'Maintenance enabled' : 'Maintenance disabled',
        description: enabled
          ? 'The platform is now in maintenance mode. Only super admins can log in.'
          : 'Maintenance mode has been lifted. All users can access the platform.',
        variant: 'success',
      });

      await refreshMaintenance();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error updating maintenance mode';
      setLocalError(message);
      showToast({
        title: 'Update failed',
        description: message,
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isSuperAdmin) {
    return null;
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 py-10">
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-blue-200 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </button>

      <header className="space-y-3">
        <div className="inline-flex items-center gap-3 rounded-full border border-purple-200 bg-purple-50 px-4 py-2 text-sm font-semibold text-purple-600">
          <Sparkle className="h-4 w-4" /> Super admin controls
        </div>
        <h1 className="text-3xl font-semibold text-slate-900">Maintenance mode</h1>
        <p className="max-w-2xl text-sm text-slate-500">
          Pause the RSA delivery platform for planned updates or emergency fixes. When enabled, only super administrators
          can log in. Provide a clear message so teams know what to expect.
        </p>
      </header>

      <section className="grid gap-6 md:grid-cols-5">
        <div className="space-y-6 md:col-span-3">
          <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Maintenance status</p>
                <p className="text-xs text-slate-500">Toggle to immediately enable or disable maintenance mode.</p>
              </div>
              <button
                type="button"
                onClick={() => setEnabled((current) => !current)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  enabled
                    ? 'border-rose-500 bg-gradient-to-r from-rose-500 to-rose-600 text-white hover:from-rose-500 hover:to-rose-500 focus-visible:outline-rose-400'
                    : 'border-emerald-500 bg-gradient-to-r from-emerald-400 to-emerald-600 text-white hover:from-emerald-400 hover:to-emerald-500 focus-visible:outline-emerald-400'
                }`}
              >
                {enabled ? <ToggleRight className="h-5 w-5" /> : <ToggleLeft className="h-5 w-5" />}
                {enabled ? 'Maintenance enabled' : 'Maintenance disabled'}
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="maintenance-message" className="text-sm font-semibold text-slate-700">
                Maintenance message
              </label>
              <textarea
                id="maintenance-message"
                ref={textareaRef}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Describe what work is happening, who to contact, and when access is expected to resume."
                className="w-full resize-none overflow-hidden rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                rows={4}
                maxLength={600}
              />
              <p className="text-xs text-slate-400">{message.length}/600 characters</p>
            </div>

            {localError && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-600">
                <AlertTriangle className="h-4 w-4" />
                <span className="whitespace-pre-line">{localError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkle className="h-4 w-4" />}
                {isSubmitting ? 'Saving…' : 'Save changes'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEnabled(maintenance.enabled);
                  setMessage(maintenance.message ?? '');
                  setLocalError(null);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-900"
              >
                <SwitchCamera className="h-4 w-4" />
                Reset form
              </button>
            </div>
          </form>
        </div>

        <aside className="space-y-4 md:col-span-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">When maintenance is enabled</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <span className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-rose-500" />
                All non-super-admin logins are blocked.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-rose-500" />
                Active sessions are signed out on their next request.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-rose-500" />
                A maintenance banner is shown on the login page with your message.
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
            <h2 className="text-sm font-semibold text-slate-900">Best practices</h2>
            <ul className="mt-3 space-y-2">
              <li>• Communicate an estimated completion time and status channel.</li>
              <li>• Lift maintenance as soon as critical tasks are complete.</li>
              <li>• Consider scheduling during low-traffic windows when possible.</li>
            </ul>
          </div>
        </aside>
      </section>
    </div>
  );
}
