'use client';

import { useAuth } from '../context/auth-context';

interface RoleGuardProps {
  children: React.ReactNode;
  roles: string | string[];
  fallback?: React.ReactNode;
}

export function RoleGuard({ children, roles, fallback = null }: RoleGuardProps) {
  const { hasRole } = useAuth();
  
  if (!hasRole(roles as any)) {
    return <>{fallback}</>;
  }
  
  return <>{children}</>;
}

interface AdminOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function AdminOnly({ children, fallback = null }: AdminOnlyProps) {
  const { isAdmin } = useAuth();
  
  if (!isAdmin) {
    return <>{fallback}</>;
  }
  
  return <>{children}</>;
}

interface ProjectManagerOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function ProjectManagerOnly({ children, fallback = null }: ProjectManagerOnlyProps) {
  const { isProjectManager } = useAuth();
  
  if (!isProjectManager) {
    return <>{fallback}</>;
  }
  
  return <>{children}</>;
}

interface EngineerOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function EngineerOnly({ children, fallback = null }: EngineerOnlyProps) {
  const { isEngineer } = useAuth();
  
  if (!isEngineer) {
    return <>{fallback}</>;
  }
  
  return <>{children}</>;
}

interface CanAccessProps {
  children: React.ReactNode;
  permission: 'create' | 'update' | 'delete' | 'read';
  resource: 'project' | 'task' | 'user' | 'department' | 'report';
  fallback?: React.ReactNode;
}

export function CanAccess({ children, permission, resource, fallback = null }: CanAccessProps) {
  const { isAdmin, isProjectManager, isEngineer } = useAuth();
  
  const hasPermission = () => {
    // Admin has all permissions
    if (isAdmin) return true;
    
    // Project Manager permissions
    if (isProjectManager) {
      switch (resource) {
        case 'project':
        case 'task':
        case 'report':
          return ['create', 'update', 'read'].includes(permission);
        case 'user':
        case 'department':
          return permission === 'read';
        default:
          return false;
      }
    }
    
    // Engineer permissions
    if (isEngineer) {
      switch (resource) {
        case 'task':
          return ['update', 'read'].includes(permission);
        case 'project':
        case 'report':
          return permission === 'read';
        case 'user':
        case 'department':
          return false;
        default:
          return false;
      }
    }
    
    return false;
  };
  
  if (!hasPermission()) {
    return <>{fallback}</>;
  }
  
  return <>{children}</>;
}
