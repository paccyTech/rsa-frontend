'use client';

import { useEffect, useState } from 'react';
import { useTheme } from '@/context/theme-context';
import { Moon, Sun } from 'lucide-react';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button 
        className="p-2 rounded-full bg-white text-gray-600 border border-gray-200 shadow-sm"
        aria-label="Toggle theme"
      >
        <div className="w-5 h-5" />
      </button>
    );
  }

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-full bg-white text-gray-600 border border-gray-200 shadow-sm transition-all duration-200 hover:bg-gray-50 hover:shadow-md dark:bg-white dark:border-gray-300 dark:text-gray-600 dark:hover:bg-gray-100"
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
    >
      {theme === 'light' ? (
        <Moon className="w-5 h-5" />
      ) : (
        <Sun className="w-5 h-5" />
      )}
    </button>
  );
}
