'use client';

import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export type UserRole = 'super_admin' | 'admin' | 'project_manager' | 'engineer';

export type MaintenanceState = {
  enabled: boolean;
  message: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
};

const DEFAULT_MAINTENANCE_STATE: MaintenanceState = {
  enabled: false,
  message: null,
  updatedAt: null,
  updatedBy: null,
};

const normaliseMaintenance = (value: unknown): MaintenanceState => {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_MAINTENANCE_STATE };
  }

  const payload = value as Record<string, unknown>;
  return {
    enabled: Boolean(payload.enabled),
    message: typeof payload.message === 'string' && payload.message.trim().length ? payload.message.trim() : null,
    updatedAt:
      typeof payload.updatedAt === 'string'
        ? payload.updatedAt
        : typeof payload.updated_at === 'string'
          ? payload.updated_at
          : null,
    updatedBy:
      typeof payload.updatedBy === 'string'
        ? payload.updatedBy
        : typeof payload.updated_by === 'string'
          ? payload.updated_by
          : null,
  };
};

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  avatarUrl: string | null;
  title: string | null;
  teamSignal: string | null;
  workingHours: string | null;
  timezone: string | null;
  notifyEmail: boolean;
  prefersDarkMode: boolean;
  betaFeatures: boolean;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  maintenance: MaintenanceState;
}

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
  hasRole: (role: UserRole | UserRole[]) => boolean;
  isAdmin: boolean;
  isProjectManager: boolean;
  isEngineer: boolean;
  isSuperAdmin: boolean;
  refreshMaintenance: (signal?: AbortSignal) => Promise<MaintenanceState | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthAction =
  | { type: 'LOGIN_START' }
  | { type: 'LOGIN_SUCCESS'; payload: { user: User; token: string } }
  | { type: 'LOGIN_FAILURE' }
  | { type: 'LOGOUT' }
  | { type: 'UPDATE_USER'; payload: Partial<User> }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_MAINTENANCE'; payload: MaintenanceState };

const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'LOGIN_START':
      return { ...state, isLoading: true };
    case 'LOGIN_SUCCESS':
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isLoading: false,
        isAuthenticated: true,
      };
    case 'LOGIN_FAILURE':
      return {
        ...state,
        user: null,
        token: null,
        isLoading: false,
        isAuthenticated: false,
      };
    case 'LOGOUT':
      return {
        ...state,
        user: null,
        token: null,
        isLoading: false,
        isAuthenticated: false,
      };
    case 'UPDATE_USER':
      return {
        ...state,
        user: state.user ? { ...state.user, ...action.payload } : null,
      };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_MAINTENANCE':
      return { ...state, maintenance: action.payload };
    default:
      return state;
  }
};

const initialState: AuthState = {
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
  maintenance: DEFAULT_MAINTENANCE_STATE,
};

const normalizeUser = (user: any): User => ({
  id: user.id,
  email: user.email,
  firstName: user.first_name ?? user.firstName ?? '',
  lastName: user.last_name ?? user.lastName ?? '',
  role: (user.role ?? 'engineer') as UserRole,
  avatarUrl: user.avatar_url ?? user.avatarUrl ?? null,
  title: user.title ?? null,
  teamSignal: user.team_signal ?? user.teamSignal ?? null,
  workingHours: user.working_hours ?? user.workingHours ?? null,
  timezone: user.timezone ?? user.timeZone ?? null,
  notifyEmail:
    typeof user.notify_email === 'boolean'
      ? user.notify_email
      : typeof user.notifyEmail === 'boolean'
        ? user.notifyEmail
        : true,
  prefersDarkMode:
    typeof user.prefers_dark_mode === 'boolean'
      ? user.prefers_dark_mode
      : typeof user.prefersDarkMode === 'boolean'
        ? user.prefersDarkMode
        : false,
  betaFeatures:
    typeof user.beta_features === 'boolean'
      ? user.beta_features
      : typeof user.betaFeatures === 'boolean'
        ? user.betaFeatures
        : false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  const loadMaintenance = useCallback(
    async (signal?: AbortSignal): Promise<MaintenanceState | null> => {
      try {
        const response = await fetch(`${API_BASE}/api/system/status`, {
          credentials: 'include',
          signal,
        });

        if (!response.ok) {
          throw new Error(`Failed to load maintenance status (${response.status})`);
        }

        const payload = await response.json().catch(() => ({}));
        const maintenance = normaliseMaintenance(
          payload?.data?.maintenance ?? payload?.maintenance ?? payload
        );
        dispatch({ type: 'SET_MAINTENANCE', payload: maintenance });
        return maintenance;
      } catch (error) {
        if ((error as Error).name === 'AbortError') {
          return null;
        }
        console.error('Failed to load maintenance status', error);
        return null;
      }
    },
    [dispatch]
  );

  const login = async (email: string, password: string) => {
    dispatch({ type: 'LOGIN_START' });
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        throw new Error('Login failed');
      }

      const data = await response.json();

      const rawUser = data.user ?? data.data;

      if (!rawUser) {
        throw new Error('Unable to resolve user from login response');
      }

      const user = normalizeUser(rawUser);

      const maintenance = await loadMaintenance();

      if (maintenance?.enabled && user.role !== 'super_admin') {
        try {
          await fetch(`${API_BASE}/api/auth/logout`, {
            method: 'POST',
            credentials: 'include',
          });
        } catch (logoutError) {
          console.warn('Failed to clear session after maintenance rejection', logoutError);
        }
        throw new Error(maintenance.message ?? 'The system is currently under maintenance. Please try again later.');
      }

      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: { user, token: data.token ?? null },
      });
    } catch (error) {
      dispatch({ type: 'LOGIN_FAILURE' });
      throw error;
    }
  };

  const logout = async () => {
    try {
      // Call backend logout to clear server-side cookie
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear client-side state and redirect
      dispatch({ type: 'LOGOUT' });
      window.location.href = '/login';
    }
  };

  const updateUser = useCallback((userData: Partial<User>) => {
    dispatch({ type: 'UPDATE_USER', payload: userData });
  }, []);

  const hasRole = (role: UserRole | UserRole[]): boolean => {
    if (!state.user) return false;
    if (Array.isArray(role)) {
      return role.includes(state.user.role);
    }
    return state.user.role === role;
  };

  const isAdmin = hasRole('admin');
  const isProjectManager = hasRole('project_manager');
  const isEngineer = hasRole('engineer');

  // Check for existing token on mount
  useEffect(() => {
    const controller = new AbortController();
    const checkAuth = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/auth/me`, {
          credentials: 'include',
          signal: controller.signal,
        });

        if (response.status === 503) {
          const payload = await response.json().catch(() => ({}));
          const maintenance = normaliseMaintenance(
            payload?.data?.maintenance ?? payload?.maintenance ?? payload
          );
          dispatch({ type: 'SET_MAINTENANCE', payload: maintenance });
          dispatch({ type: 'SET_LOADING', payload: false });
          return;
        }

        if (response.ok) {
          const data = await response.json();
          const rawUser = data.user ?? data.data;

          if (rawUser) {
            dispatch({
              type: 'LOGIN_SUCCESS',
              payload: { user: normalizeUser(rawUser), token: data.token ?? null },
            });
            await loadMaintenance();
            return;
          }
        }

        dispatch({ type: 'SET_LOADING', payload: false });
      } catch (error) {
        if ((error as Error).name === 'AbortError') {
          return;
        }
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    };

    checkAuth();

    return () => {
      controller.abort();
    };
  }, [loadMaintenance]);

  useEffect(() => {
    const controller = new AbortController();
    void loadMaintenance(controller.signal);

    const interval = window.setInterval(() => {
      void loadMaintenance();
    }, 60000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [loadMaintenance]);

  const value: AuthContextType = {
    ...state,
    login,
    logout,
    updateUser,
    hasRole,
    isAdmin,
    isProjectManager,
    isEngineer,
    isSuperAdmin: hasRole('super_admin'),
    refreshMaintenance: loadMaintenance,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
