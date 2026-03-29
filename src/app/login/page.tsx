'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/auth-context';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const router = useRouter();
  const {
    login: authLogin,
    isAuthenticated,
    isLoading: authLoading,
    maintenance,
    refreshMaintenance,
    isSuperAdmin,
  } = useAuth();

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [authLoading, isAuthenticated, router]);

  // Page load animation
  useEffect(() => {
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void refreshMaintenance(controller.signal);

    return () => {
      controller.abort();
    };
  }, [refreshMaintenance]);

  // Stars background effect with animation
  useEffect(() => {
    const container = document.getElementById('stars-container');
    if (container) {
      container.innerHTML = '';
      
      for (let i = 0; i < 100; i++) {
        const star = document.createElement('div');
        star.className = 'absolute rounded-full bg-white animate-pulse';
        star.style.width = Math.random() * 3 + 'px';
        star.style.height = Math.random() * 3 + 'px';
        star.style.left = Math.random() * 100 + 'vw';
        star.style.top = Math.random() * 100 + 'vh';
        star.style.opacity = (Math.random() * 0.8 + 0.2).toString();
        star.style.animationDuration = (Math.random() * 3 + 2) + 's';
        star.style.animationDelay = Math.random() * 2 + 's';
        container.appendChild(star);
      }
    }
  }, []);

  const maintenanceActive = maintenance.enabled && !isSuperAdmin;
  const maintenanceMessage = maintenance.message ?? 'The platform is currently under maintenance. Please try again later.';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      await authLogin(email, password);
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred during login');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div id="stars-container" className="fixed inset-0 overflow-hidden" />

      <div className={`relative z-10 min-h-screen flex transition-all duration-1000 ease-out ${
        isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      }`}>
        {/* Left side - Logo */}
        <div className="hidden lg:flex w-1/2 items-center justify-center p-12 relative">
          <div className="relative w-full max-w-lg h-[28rem]">
            <div className="absolute inset-0 bg-blue-600/10 rounded-full blur-3xl"></div>
            <div className="relative w-full h-full">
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

        {/* Right side - Login Form */}
        <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-black/80 backdrop-blur-sm">
          <div className={`w-full max-w-md space-y-6 transition-all duration-700 ease-out delay-300 ${
            isLoaded ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
          }`}>
            <div className="lg:hidden mb-12 flex justify-center">
              <Link href="/" className="relative w-56 h-20">
                <Image 
                  src="/rsa-white-logo.png" 
                  alt="Rwanda Space Agency" 
                  fill
                  className="object-contain"
                  priority
                />
              </Link>
            </div>
            
            {/* Back Home Button */}
            <div className="mb-6">
              <Link 
                href="/" 
                className="inline-flex items-center text-gray-400 hover:text-white transition-all duration-300 text-sm transform hover:translate-x-1"
              >
                ← Back Home
              </Link>
            </div>
            
            <h2 className={`text-3xl font-bold text-white mb-2 transition-all duration-700 ease-out delay-400 ${
              isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
            }`}>Welcome Back</h2>
            <p
              className={`text-gray-300 mb-8 transition-all duration-700 ease-out delay-500 ${
                isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
              }`}
            >
              {maintenanceActive
                ? 'Maintenance mode is active. Only administrators can access the platform.'
                : 'Sign in to your account'}
            </p>

            {maintenanceActive && (
              <div className="mb-6 space-y-3 rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-100">
                <div className="font-semibold uppercase tracking-wide text-rose-200">Maintenance in progress</div>
                <p className="leading-relaxed text-rose-100/90 whitespace-pre-line">{maintenanceMessage}</p>
                <p className="text-xs text-rose-200/80">Administrators can lift maintenance from the dashboard once work is complete.</p>
              </div>
            )}

            {error && (
              <div className={`mb-6 p-3 bg-red-900/50 text-red-200 rounded-lg text-sm border border-red-800/50 transition-all duration-500 ease-out ${
                error ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
              }`}>
                {error}
              </div>
            )}
            
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-900/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 transform focus:scale-[1.02] focus:shadow-lg focus:shadow-blue-500/20"
                  placeholder="you@example.com"
                  disabled={submitting}
                />
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label htmlFor="password" className="block text-sm font-medium text-gray-300">
                    Password
                  </label>
                  <Link href="/forgot-password" className="text-sm text-blue-400 hover:text-blue-300 transition-colors">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-12 bg-gray-900/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 transform focus:scale-[1.02] focus:shadow-lg focus:shadow-blue-500/20"
                    placeholder="••••••••"
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300 transition-all duration-300 transform hover:scale-110"
                    disabled={submitting}
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>
              
              <div>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full py-4 px-8 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium text-base transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-black transform hover:scale-[1.02] hover:shadow-lg hover:shadow-blue-500/30 ${
                    submitting
                      ? 'opacity-70 cursor-not-allowed scale-95'
                      : 'hover:opacity-90'
                  }`}
                >
                  {submitting ? 'Signing in...' : 'Sign in'}
                </button>
              </div>
            </form>
            
            <div className="mt-8 text-center text-sm text-gray-400">
              <p>
                Don't have an account?{' '}
                <Link 
                  href="/signup" 
                  className={`font-medium text-blue-400 hover:text-blue-300 transition-colors ${
                    submitting ? 'pointer-events-none opacity-70' : ''
                  }`}
                >
                  Sign up
                </Link>
              </p>
            </div>

            <div className="mt-12 text-center text-xs text-gray-500">
              <p>© {new Date().getFullYear()} Rwanda Space Agency. All rights reserved.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}