'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Rocket } from 'lucide-react';

export default function Home() {
  useEffect(() => {
    // Generate stars client-side only
    const container = document.getElementById('stars-container');
    if (container) {
      container.innerHTML = ''; // Clear any existing content
      
      for (let i = 0; i < 100; i++) {
        const star = document.createElement('div');
        star.className = 'absolute rounded-full bg-white';
        star.style.width = Math.random() * 3 + 'px';
        star.style.height = Math.random() * 3 + 'px';
        star.style.left = Math.random() * 100 + 'vw';
        star.style.top = Math.random() * 100 + 'vh';
        star.style.opacity = (Math.random() * 0.8 + 0.2).toString();
        container.appendChild(star);
      }
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-black text-white">
      {/* Stars Background - Client-side only */}
      <div id="stars-container" className="fixed inset-0 overflow-hidden" />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="container mx-auto px-6 py-8">
          <div className="flex justify-between items-center">
            <div className="h-16 w-48 relative">
              <Image 
                src="/rsa-white-logo.png"
                alt="KPI Tracker Pro" 
                fill
                className="object-contain"
                priority
              />
            </div>
            <div className="flex items-center space-x-4">
              <Link 
                href="/signup"
                className="px-6 py-2 border border-white/50 text-white rounded-full font-medium hover:bg-white/10 transition-colors"
              >
                Get Started
              </Link>
              <Link 
                href="/login"
                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full font-medium hover:opacity-90 transition-opacity"
              >
                Sign In
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-grow flex items-center">
          <div className="container mx-auto px-6 text-center">
            <h1 className="text-5xl md:text-7xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-600 flex items-center justify-center gap-4">
              <span>RSA PM Pro</span>
              <Rocket className="w-14 h-14 md:w-16 md:h-16 text-blue-400" aria-hidden />
            </h1>
            <p className="text-xl md:text-2xl text-gray-300 max-w-3xl mx-auto mb-12">
              Empower Your Workforce with Smart Performance Tracking and Analytics
            </p>
            <div className="space-x-4">
              <Link 
                href="/login" 
                className="inline-block px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full font-medium hover:opacity-90 transition-opacity"
              >
                View Dashboard
              </Link>
              <button className="px-8 py-3 border border-gray-600 rounded-full font-medium hover:bg-gray-800/50 transition-colors">
                Watch Demo
              </button>
            </div>
          </div>
        </main>

        <footer className="py-8 text-center text-gray-500 text-sm">
          <p>© {new Date().getFullYear()} RSA Project Management Pro. All rights reserved.</p>
        </footer>
      </div>
    </div>
  );
}