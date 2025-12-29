'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, Camera, CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { useAuth, type User, type UserRole } from '../../../context/auth-context';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

type ProfileForm = {
  firstName: string;
  lastName: string;
  email: string;
  title: string;
  teamSignal: string;
  workingHours: string;
  timezone: string;
  notifyEmail: boolean;
  prefersDarkMode: boolean;
  betaFeatures: boolean;
};

type PreferenceToggleKey = 'notifyEmail' | 'prefersDarkMode' | 'betaFeatures';

const preferenceToggles: { key: PreferenceToggleKey; label: string; description: string }[] = [
  {
    key: 'notifyEmail',
    label: 'Email notifications',
    description: 'Weekly digests, launch alerts, and escalation notices.',
  },
  {
    key: 'prefersDarkMode',
    label: 'Dark mode',
    description: 'Adopts across dashboard, reports, and presentations.',
  },
  {
    key: 'betaFeatures',
    label: 'Beta features',
    description: 'Early access to experimental velocity widgets.',
  },
];

const teamSignals = ['Studio leadership', 'Delivery lead', 'Contributor', 'Executive sponsor', 'Operations'];

const timezoneOptions = [
  'UTC +02 · Kigali',
  'UTC +01 · Lagos',
  'UTC · Coordinated Universal Time',
  'UTC -05 · New York',
  'UTC +03 · Nairobi',
  'UTC +05:30 · Mumbai',
];

const mapUserToForm = (user: User | null): ProfileForm => ({
  firstName: user?.firstName ?? '',
  lastName: user?.lastName ?? '',
  email: user?.email ?? '',
  title: user?.title ?? '',
  teamSignal: user?.teamSignal ?? '',
  workingHours: user?.workingHours ?? '',
  timezone: user?.timezone ?? '',
  notifyEmail: user?.notifyEmail ?? true,
  prefersDarkMode: user?.prefersDarkMode ?? false,
  betaFeatures: user?.betaFeatures ?? false,
});

const normalizeApiUser = (data: any): User => ({
  id: data.id,
  email: data.email ?? '',
  firstName: data.first_name ?? data.firstName ?? '',
  lastName: data.last_name ?? data.lastName ?? '',
  role: (data.role ?? 'engineer') as UserRole,
  avatarUrl: data.avatar_url ?? data.avatarUrl ?? null,
  title: data.title ?? null,
  teamSignal: data.team_signal ?? data.teamSignal ?? null,
  workingHours: data.working_hours ?? data.workingHours ?? null,
  timezone: data.timezone ?? data.timeZone ?? null,
  notifyEmail:
    typeof data.notify_email === 'boolean'
      ? data.notify_email
      : typeof data.notifyEmail === 'boolean'
        ? data.notifyEmail
        : true,
  prefersDarkMode:
    typeof data.prefers_dark_mode === 'boolean'
      ? data.prefers_dark_mode
      : typeof data.prefersDarkMode === 'boolean'
        ? data.prefersDarkMode
        : false,
  betaFeatures:
    typeof data.beta_features === 'boolean'
      ? data.beta_features
      : typeof data.betaFeatures === 'boolean'
        ? data.betaFeatures
        : false,
});

const toNullableString = (value: string) => {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState<ProfileForm>(() => mapUserToForm(user));
  const [originalProfile, setOriginalProfile] = useState<ProfileForm>(() => mapUserToForm(user));
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarStatus, setAvatarStatus] = useState<'idle' | 'uploading' | 'deleting'>('idle');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let ignore = false;
    const controller = new AbortController();

    const loadProfile = async () => {
      setLoading(true);
      try {
        const response = await fetch(`${API_BASE}/api/users/me`, {
          credentials: 'include',
          signal: controller.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load profile');
        }

        const payload = await response.json();
        const rawUser = payload.data ?? payload.user ?? payload;

        if (!rawUser) {
          throw new Error('Profile response missing user data');
        }

        if (ignore) return;

        const normalized = normalizeApiUser(rawUser);
        const mapped = mapUserToForm(normalized);
        setProfile(mapped);
        setOriginalProfile(mapped);
        setAvatarUrl(normalized.avatarUrl ?? null);
        updateUser(normalized);
        setMessage(null);
      } catch (error) {
        if (ignore) return;
        if ((error as Error).name === 'AbortError') return;
        setMessage({ type: 'error', text: (error as Error).message || 'Unable to load profile' });
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadProfile();

    return () => {
      ignore = true;
      controller.abort();
    };
  }, [updateUser]);

  const initials = useMemo(() => {
    const first = profile.firstName?.[0] ?? '';
    const last = profile.lastName?.[0] ?? '';
    const fallback = profile.email?.[0] ?? 'R';
    return (first + last).toUpperCase() || fallback.toUpperCase();
  }, [profile.firstName, profile.lastName, profile.email]);

  const isDirty = useMemo(() => JSON.stringify(profile) !== JSON.stringify(originalProfile), [profile, originalProfile]);

  const handleInputChange = (field: keyof ProfileForm) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = event.target.type === 'checkbox' ? (event.target as HTMLInputElement).checked : event.target.value;
    setProfile((prev) => ({ ...prev, [field]: value as never }));
  };

  const handleToggleChange = (field: PreferenceToggleKey, value: boolean) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!isDirty) return;
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch(`${API_BASE}/api/users/me`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: profile.firstName.trim(),
          last_name: profile.lastName.trim(),
          email: profile.email.trim(),
          title: toNullableString(profile.title),
          team_signal: toNullableString(profile.teamSignal),
          working_hours: toNullableString(profile.workingHours),
          timezone: toNullableString(profile.timezone),
          notify_email: profile.notifyEmail,
          prefers_dark_mode: profile.prefersDarkMode,
          beta_features: profile.betaFeatures,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to update profile');
      }

      const payload = await response.json();
      const rawUser = payload.data ?? payload.user ?? payload;
      const normalized = normalizeApiUser(rawUser);
      const mapped = mapUserToForm(normalized);

      setProfile(mapped);
      setOriginalProfile(mapped);
      setAvatarUrl(normalized.avatarUrl ?? null);
      updateUser(normalized);
      setMessage({ type: 'success', text: 'Profile updated successfully.' });
    } catch (error) {
      setMessage({ type: 'error', text: (error as Error).message || 'Unable to update profile' });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAvatarStatus('uploading');
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const response = await fetch(`${API_BASE}/api/users/me/avatar`, {
        method: 'PUT',
        credentials: 'include',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to update avatar');
      }

      const payload = await response.json();
      const rawUser = payload.data ?? payload.user ?? payload;
      const normalized = normalizeApiUser(rawUser);
      setAvatarUrl(normalized.avatarUrl ?? null);
      updateUser(normalized);
      setMessage({ type: 'success', text: 'Avatar updated.' });
    } catch (error) {
      setMessage({ type: 'error', text: (error as Error).message || 'Unable to update avatar' });
    } finally {
      setAvatarStatus('idle');
    }
  };

  const handleAvatarDelete = async () => {
    if (!avatarUrl) return;
    setAvatarStatus('deleting');
    setMessage(null);

    try {
      const response = await fetch(`${API_BASE}/api/users/me/avatar`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Unable to remove avatar');
      }

      const payload = await response.json();
      const rawUser = payload.data ?? payload.user ?? payload;
      const normalized = normalizeApiUser(rawUser);
      setAvatarUrl(normalized.avatarUrl ?? null);
      updateUser(normalized);
      setMessage({ type: 'success', text: 'Avatar removed.' });
    } catch (error) {
      setMessage({ type: 'error', text: (error as Error).message || 'Unable to remove avatar' });
    } finally {
      setAvatarStatus('idle');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-4 text-slate-600">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-sm">Loading your settings…</p>
      </div>
    );
  }

  return (
    <div className="space-y-14 bg-white text-slate-900">
      <header className="space-y-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account</span>

        <h1 className="text-3xl font-semibold">Shape your workspace</h1>

        <p className="max-w-2xl text-sm text-slate-500">
          Tune profile, preferences, and trust settings so the RSA studio fits how you run programs.
        </p>

        {message && (
          <div
            className={`flex items-center gap-2 rounded border px-3 py-2 text-sm ${
              message.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-600'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <span>{message.text}</span>
          </div>
        )}
      </header>

      <section className="grid grid-cols-1 gap-14 lg:grid-cols-3">
        <div className="space-y-10 lg:col-span-2">
          <div className="flex flex-col gap-6 rounded border border-slate-200 p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Profile</h2>
                <p className="text-sm text-slate-500">Keep details aligned with your org directory.</p>
              </div>

              <button
                onClick={handleSave}
                disabled={saving || !isDirty}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition-colors ${
                  saving || !isDirty
                    ? 'cursor-not-allowed bg-slate-400'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save changes
              </button>
            </div>

            <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
              <div className="relative h-20 w-20 overflow-hidden rounded-full bg-slate-200">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Profile avatar" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-xl font-semibold text-slate-500">
                    {initials}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-xs text-slate-500">Upload a square PNG, JPG, or WEBP under 5 MB.</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={avatarStatus !== 'idle'}
                    className={`inline-flex items-center gap-2 border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
                      avatarStatus !== 'idle'
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                        : 'border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white'
                    }`}
                  >
                    {avatarStatus === 'uploading' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Camera className="h-4 w-4" />
                    )}
                    Upload new
                  </button>

                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={handleAvatarDelete}
                      disabled={avatarStatus !== 'idle'}
                      className={`inline-flex items-center gap-2 border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
                        avatarStatus !== 'idle'
                          ? 'cursor-not-allowed border-rose-100 bg-rose-50 text-rose-300'
                          : 'border-rose-500 text-rose-600 hover:bg-rose-600 hover:text-white'
                      }`}
                    >
                      {avatarStatus === 'deleting' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 rounded border border-slate-200 p-6 md:grid-cols-2">
            <label className="space-y-2 text-sm font-semibold text-slate-600">
              First name
              <input
                value={profile.firstName}
                onChange={handleInputChange('firstName')}
                className="w-full border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-600">
              Last name
              <input
                value={profile.lastName}
                onChange={handleInputChange('lastName')}
                className="w-full border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-600 md:col-span-2">
              Preferred email
              <input
                type="email"
                value={profile.email}
                onChange={handleInputChange('email')}
                className="w-full border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-600">
              Title &amp; role
              <input
                value={profile.title}
                onChange={handleInputChange('title')}
                className="w-full border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-600">
              Team signal
              <select
                value={profile.teamSignal}
                onChange={handleInputChange('teamSignal')}
                className="w-full border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select a team signal</option>
                {teamSignals.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
                {profile.teamSignal && !teamSignals.includes(profile.teamSignal) ? (
                  <option value={profile.teamSignal}>{profile.teamSignal}</option>
                ) : null}
              </select>
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-600">
              Working hours
              <input
                value={profile.workingHours}
                onChange={handleInputChange('workingHours')}
                placeholder="08:30 – 17:30 (CAT)"
                className="w-full border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-600">
              Time zone
              <select
                value={profile.timezone}
                onChange={handleInputChange('timezone')}
                className="w-full border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select a time zone</option>
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
                {profile.timezone && !timezoneOptions.includes(profile.timezone) ? (
                  <option value={profile.timezone}>{profile.timezone}</option>
                ) : null}
              </select>
            </label>
          </div>
        </div>

        <aside className="space-y-12">
          <div className="space-y-4 rounded border border-slate-200 p-6">
            <h2 className="text-lg font-semibold">Workspace preferences</h2>

            <div className="space-y-3">
              {preferenceToggles.map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-start justify-between gap-4 border border-slate-200 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{toggle.label}</p>
                    <p className="mt-1 text-xs text-slate-500">{toggle.description}</p>
                  </div>

                  <input
                    type="checkbox"
                    checked={profile[toggle.key]}
                    onChange={(event) => handleToggleChange(toggle.key, event.target.checked)}
                    className="mt-1 h-4 w-4 accent-slate-900"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded border border-slate-200 p-6">
            <h2 className="text-lg font-semibold">Security</h2>

            <button className="flex w-full justify-between border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:text-blue-600">
              Change password
              <span className="text-xs text-slate-400">3 months ago</span>
            </button>

            <button className="flex w-full justify-between border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:text-blue-600">
              Enable two-factor authentication
              <span className="text-xs text-slate-400">Recommended</span>
            </button>

            <button className="flex w-full justify-between border border-rose-300 px-4 py-3 text-sm font-semibold text-rose-600 hover:bg-rose-50">
              Terminate other sessions
              <span className="text-xs text-rose-400">Active: 2 devices</span>
            </button>
          </div>
        </aside>
      </section>
    </div>
  );
}
