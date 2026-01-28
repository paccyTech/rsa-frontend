'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = useMemo(() => searchParams.get('token') ?? '', [searchParams]);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    const container = document.getElementById('stars-container');
    if (!container) return;
    container.innerHTML = '';

    for (let i = 0; i < 100; i++) {
      const star = document.createElement('div');
      star.className = 'absolute rounded-full bg-white animate-pulse';
      star.style.width = Math.random() * 3 + 'px';
      star.style.height = Math.random() * 3 + 'px';
      star.style.left = Math.random() * 100 + 'vw';
      star.style.top = Math.random() * 100 + 'vh';
      star.style.opacity = (Math.random() * 0.8 + 0.2).toString();
      star.style.animationDuration = Math.random() * 3 + 2 + 's';
      star.style.animationDelay = Math.random() * 2 + 's';
      container.appendChild(star);
    }
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token) {
      setMessage({ text: 'Reset token missing. Please use the link from your email.', type: 'error' });
      return;
    }

    if (password.length < 6) {
      setMessage({ text: 'Password must be at least 6 characters long.', type: 'error' });
      return;
    }

    if (password !== confirmPassword) {
      setMessage({ text: 'Passwords do not match.', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Unable to reset password.');
      }

      setMessage({ text: 'Password updated successfully. Redirecting to login…', type: 'success' });
      setTimeout(() => router.push('/login'), 2000);
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : 'Something went wrong while resetting your password.',
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div id="stars-container" className="fixed inset-0 overflow-hidden" />

      <div
        className={`relative z-10 flex min-h-screen transition-all duration-1000 ease-out ${
          isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <div className="relative hidden w-1/2 items-center justify-center p-12 lg:flex">
          <div className="relative h-96 w-full max-w-md">
            <div className="absolute inset-0 rounded-full bg-blue-600/10 blur-3xl" />
            <div className="relative h-full w-full">
              <Image
                src="/rsa-white-logo.png"
                alt="Rwanda Space Agency"
                fill
                className="object-contain drop-shadow-lg"
                priority
              />
            </div>
          </div>
        </div>

        <div className="flex w-full items-center justify-center bg-black/80 p-8 backdrop-blur-sm lg:w-1/2">
          <div
            className={`w-full max-w-md space-y-6 transition-all duration-700 ease-out delay-300 ${
              isLoaded ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
            }`}
          >
            <div className="mb-12 flex justify-center lg:hidden">
              <Link href="/" className="relative h-16 w-48">
                <Image src="/rsa-white-logo.png" alt="Rwanda Space Agency" fill className="object-contain" priority />
              </Link>
            </div>

            <div className="mb-6 flex items-center text-sm text-gray-400">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 text-gray-400 transition-all duration-300 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" /> Back to login
              </Link>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800">
                <Lock className="h-6 w-6 text-blue-400" />
              </span>
              <div>
                <h1 className="text-3xl font-bold text-white">Create a new password</h1>
                <p className="mt-1 text-sm text-gray-400">Secure your account with a fresh passphrase.</p>
              </div>
            </div>

            {message && (
              <div
                className={`rounded-lg border p-4 text-sm ${
                  message.type === 'success'
                    ? 'border-green-800/50 bg-green-900/30 text-green-300'
                    : 'border-red-800/50 bg-red-900/30 text-red-300'
                }`}
              >
                {message.text}
              </div>
            )}

            {!token && (
              <div className="rounded-lg border border-red-800/40 bg-red-900/20 p-4 text-sm text-red-300">
                Password reset token is missing or invalid. Please use the link provided in your email.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-300">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-lg border border-gray-700 bg-gray-900/50 px-4 py-3 pr-12 text-sm text-white placeholder-gray-500 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-0"
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    disabled={isSubmitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-gray-200"
                    disabled={isSubmitting}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-medium text-gray-300">
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className="w-full rounded-lg border border-gray-700 bg-gray-900/50 px-4 py-3 pr-12 text-sm text-white placeholder-gray-500 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-0"
                    placeholder="Retype new password"
                    minLength={6}
                    disabled={isSubmitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-gray-200"
                    disabled={isSubmitting}
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !token}
                className={`w-full rounded-full bg-gradient-to-r from-blue-600 to-purple-600 px-8 py-3 text-base font-medium text-white transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-black ${
                  isSubmitting || !token
                    ? 'cursor-not-allowed opacity-60'
                    : 'hover:scale-[1.02] hover:opacity-90 hover:shadow-lg hover:shadow-blue-500/30'
                }`}
              >
                {isSubmitting ? 'Updating…' : 'Save new password'}
              </button>
            </form>

            <div className="pt-4 text-center text-xs text-gray-500">
              Having trouble?{' '}
              <Link href="/support" className="font-medium text-blue-400 hover:text-blue-300">
                Contact support
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResetPassword() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-black text-white">
          <span className="animate-pulse text-sm text-gray-400">Loading reset flow…</span>
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
