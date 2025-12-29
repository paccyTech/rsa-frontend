'use client';

import React, { createContext, useContext } from 'react';
import { useAuth } from '../context/auth-context';
import type { UserRole } from '../context/auth-context';

interface ReadOnlyContextType {
  isReadOnly: boolean;
}

const ReadOnlyContext = createContext<ReadOnlyContextType | undefined>(undefined);

export function useReadOnly() {
  const context = useContext(ReadOnlyContext);
  if (context === undefined) {
    throw new Error('useReadOnly must be used within a ReadOnlyGuard');
  }
  return context;
}

interface ReadOnlyGuardProps {
  children: React.ReactNode;
  roles: UserRole | UserRole[];
  fallback?: React.ReactNode;
}

export function ReadOnlyGuard({ children, roles, fallback = null }: ReadOnlyGuardProps) {
  const { hasRole, user } = useAuth();
  
  if (!hasRole(roles)) {
    return <>{fallback}</>;
  }
  
  // Check if user should have read-only access
  const isReadOnly = user?.role === 'engineer';
  
  return (
    <ReadOnlyContext.Provider value={{ isReadOnly }}>
      {children}
    </ReadOnlyContext.Provider>
  );
}

interface ReadOnlyModeProps {
  children: React.ReactNode;
  readOnly: boolean;
  fallback?: React.ReactNode;
}

export function ReadOnlyMode({ children, readOnly, fallback = null }: ReadOnlyModeProps) {
  if (readOnly) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
