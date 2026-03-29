'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Rocket, Play } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { LaptopMockup } from '@/components/ui/laptop-mockup';
import DemoImage from '@/../public/Demo.png';

export default function Home() {
  const [isDemoOpen, setIsDemoOpen] = useState(false);

  const openDemo = () => setIsDemoOpen(true);
  const closeDemo = () => setIsDemoOpen(false);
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
        <header className="container mx-auto px-6 py-6 sm:py-8">
          <div className="flex items-center justify-between h-24">
            <div className="relative h-full w-96 sm:w-[32rem]">
              <Image 
                src="/rsa-white-logo.png"
                alt="KPI Tracker Pro" 
                fill
                className="object-contain object-left"
                priority
              />
            </div>
            <div className="flex items-center gap-2 sm:gap-3 h-full">
              <Link 
                href="/signup"
                className="rounded-full border border-white/60 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10 sm:px-5 sm:py-2 whitespace-nowrap"
              >
                Get Started
              </Link>
              <Link 
                href="/login"
                className="rounded-full bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 sm:px-5 sm:py-2 whitespace-nowrap"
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
              Rwanda Space Agency - Project Management Tracker 
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:space-x-4 sm:gap-0">
              <Link 
                href="/login" 
                className="inline-block w-full max-w-xs rounded-full bg-gradient-to-r from-blue-600 to-purple-600 px-8 py-3 text-center font-medium transition-opacity hover:opacity-90 sm:w-auto"
              >
                View Dashboard
              </Link>
              <button 
                onClick={openDemo}
                className="group w-full max-w-xs rounded-full border border-gray-600 px-8 py-3 text-center font-medium transition-colors hover:bg-gray-800/50 sm:w-auto flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 group-hover:text-blue-400 transition-colors" />
                Watch Demo
              </button>
              
              <Modal isOpen={isDemoOpen} onClose={closeDemo} className="max-w-2xl">
                <div className="p-2">
                  <div className="text-center mb-4">
                    <h2 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent mb-2">
                      RSA PM Pro Demo
                    </h2>
                  </div>
                  
                  <div className="relative">
                    <LaptopMockup 
                      screenshot={DemoImage} 
                      alt="RSA PM Pro Dashboard Preview" 
                      className="scale-90"
                    />
                  </div>
                  
                  <div className="mt-4 text-center">
                    <div className="flex justify-center gap-3">
                      <Link 
                        href="/features"
                        className="inline-flex items-center justify-center rounded-full border border-gray-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800/50"
                        onClick={closeDemo}
                      >
                        Explore Features
                      </Link>
                    </div>
                  </div>
                </div>
              </Modal>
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