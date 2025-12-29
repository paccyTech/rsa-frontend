'use client';

import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export type UserRole = 'admin' | 'project_manager' | 'engineer';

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
}

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (user: Partial<User>) => void;
  hasRole: (role: UserRole | UserRole[]) => boolean;
  isAdmin: boolean;
  isProjectManager: boolean;
  isEngineer: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthAction =
  | { type: 'LOGIN_START' }
  | { type: 'LOGIN_SUCCESS'; payload: { user: User; token: string } }
  | { type: 'LOGIN_FAILURE' }
  | { type: 'LOGOUT' }
  | { type: 'UPDATE_USER'; payload: Partial<User> }
  | { type: 'SET_LOADING'; payload: boolean };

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
    default:
      return state;
  }
};

const initialState: AuthState = {
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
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

      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: { user: normalizeUser(rawUser), token: data.token ?? null },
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
    const checkAuth = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/auth/me`, {
          credentials: 'include',
        });

        if (response.ok) {
          const data = await response.json();
          const rawUser = data.user ?? data.data;

          if (rawUser) {
            dispatch({
              type: 'LOGIN_SUCCESS',
              payload: { user: normalizeUser(rawUser), token: data.token ?? null },
            });
            return;
          }
        }

        dispatch({ type: 'SET_LOADING', payload: false });
      } catch (error) {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    };

    checkAuth();
  }, []);

  const value: AuthContextType = {
    ...state,
    login,
    logout,
    updateUser,
    hasRole,
    isAdmin,
    isProjectManager,
    isEngineer,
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
