'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{text: string; type: 'success' | 'error'} | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setIsLoaded(true);
  }, []);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setMessage({ text: 'Please enter your email address.', type: 'error' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setMessage({ text: 'Please enter a valid email address.', type: 'error' });
      return;
    }

    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: trimmedEmail }),
      });

      const data = await response
        .json()
        .catch(() => ({ message: null }));

      if (!response.ok) {
        const message =
          typeof data?.message === 'string' && data.message.trim().length
            ? data.message.trim()
            : Array.isArray(data?.errors) && data.errors.length
              ? data.errors
                  .map((error: { msg?: string; message?: string }) => (error.msg || error.message || '').trim())
                  .filter(Boolean)
                  .join('\n')
              : 'Failed to send reset email. Please try again later.';

        throw new Error(message);
      }

      setMessage({
        text: 'If an account with that email exists, you will receive a password reset link.',
        type: 'success'
      });
    } catch (error) {
      console.error('Error:', error);
      setMessage({
        text: error instanceof Error ? error.message : 'Failed to send reset email',
        type: 'error'
      });
    } finally {
      setIsLoading(false);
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
          <div className="relative w-full max-w-md h-96">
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

        {/* Right side - Forgot Password Form */}
        <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-black/80 backdrop-blur-sm">
          <div className={`w-full max-w-md space-y-6 transition-all duration-700 ease-out delay-300 ${
            isLoaded ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
          }`}>
            <div className="lg:hidden mb-12 flex justify-center">
              <Link href="/" className="relative w-48 h-16">
                <Image 
                  src="/rsa-white-logo.png" 
                  alt="Rwanda Space Agency" 
                  fill
                  className="object-contain"
                  priority
                />
              </Link>
            </div>

            <div className="text-center">
              <h1 className="text-3xl font-bold">Reset your password</h1>
              <p className="mt-2 text-gray-400">
                Enter your email and we'll send you a link to reset your password.
              </p>
            </div>

            {message && (
              <div className={`p-4 rounded-md ${
                message.type === 'success' 
                  ? 'bg-green-900/30 text-green-400 border border-green-800/50' 
                  : 'bg-red-900/30 text-red-400 border border-red-800/50'
              }`}>
                {message.text}
              </div>
            )}

            <form className="space-y-6" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="w-full pl-10 pr-4 py-3 bg-gray-900/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full py-3 px-6 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium text-base transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-black transform ${
                    isLoading ? 'opacity-70 cursor-not-allowed scale-95' : 'hover:opacity-90 hover:scale-[1.02] hover:shadow-lg hover:shadow-blue-500/30'
                  }`}
                >
                  {isLoading ? 'Sending...' : 'Send Reset Link'}
                </button>
              </div>

              <div className="text-center">
                <Link 
                  href="/login" 
                  className="inline-flex items-center text-sm text-gray-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  Back to login
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
