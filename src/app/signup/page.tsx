'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [isEmailSent, setIsEmailSent] = useState(false);
  const [error, setError] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // Generate stars client-side only with animation
    const container = document.getElementById('stars-container');
    if (container) {
      container.innerHTML = ''; // Clear any existing content
      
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

  // Page load animation
  useEffect(() => {
    setIsLoaded(true);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Basic email validation
    if (!email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    
    // In a real app, you would send this to your backend
    console.log('Verification email sent to:', email);
    setIsEmailSent(true);
  };

  const handleResendEmail = () => {
    console.log('Resending verification email to:', email);
    // In a real app, you would resend the verification email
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
                className="object-contain"
                priority
              />
            </div>
          </div>
        </div>

        {/* Right side - Signup Form */}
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
            
            {/* Back Home Button */}
            <div className="mb-6">
              <Link 
                href="/" 
                className="inline-flex items-center text-gray-400 hover:text-white transition-all duration-300 text-sm transform hover:translate-x-1"
              >
                ← Back Home
              </Link>
            </div>
            
            {!isEmailSent ? (
              <>
                <h2 className={`text-3xl font-bold text-white mb-2 transition-all duration-700 ease-out delay-400 ${
                  isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
                }`}>Create Account</h2>
                <p className={`text-gray-300 mb-8 transition-all duration-700 ease-out delay-500 ${
                  isLoaded ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
                }`}>Enter your email to get started</p>
                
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
                    />
                  </div>
                  
                  <div>
                    <button
                      type="submit"
                      className="w-full py-4 px-8 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium text-base transition-all duration-300 transform hover:scale-[1.02] hover:shadow-lg hover:shadow-blue-500/30 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-black"
                    >
                      Continue with Email
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className={`text-center transition-all duration-700 ease-out ${
                isEmailSent ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
              }`}>
                <div className={`mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-900/30 mb-6 transition-all duration-500 ease-out delay-200 ${
                  isEmailSent ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-0 rotate-180'
                }`}>
                  <svg 
                    className="h-6 w-6 text-green-400" 
                    fill="none" 
                    viewBox="0 0 24 24" 
                    stroke="currentColor"
                  >
                    <path 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth={2} 
                      d="M5 13l4 4L19 7" 
                    />
                  </svg>
                </div>
                <h2 className={`text-3xl font-bold text-white mb-4 transition-all duration-700 ease-out delay-300 ${
                  isEmailSent ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
                }`}>Check your email</h2>
                <p className={`text-gray-300 mb-8 transition-all duration-700 ease-out delay-400 ${
                  isEmailSent ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
                }`}>
                  We've sent a signup link to <span className="text-white font-medium">{email}</span>
                </p>
                <p className={`text-gray-400 text-sm mb-8 transition-all duration-700 ease-out delay-500 ${
                  isEmailSent ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
                }`}>
                  Didn't receive an email?{' '}
                  <button 
                    onClick={handleResendEmail}
                    className="text-blue-400 hover:text-blue-300 font-medium transition-all duration-300 transform hover:scale-105"
                  >
                    Resend
                  </button>
                </p>
                <Link 
                  href="/login" 
                  className="inline-flex items-center text-blue-400 hover:text-blue-300 font-medium transition-all duration-300 transform hover:translate-x-1"
                >
                  Back to login
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}