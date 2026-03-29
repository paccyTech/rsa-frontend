import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || process.env.API_BASE_URL || 'http://localhost:5000';

const decodeBase64 = (value: string): string => {
  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(value);
  }

  if (typeof Buffer === 'function') {
    return Buffer.from(value, 'base64').toString('utf-8');
  }

  throw new Error('No base64 decoder available');
};

const decodeRoleFromToken = (token: string | undefined): string | null => {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length < 2) return null;
  const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), '=');

  try {
    const decoded = decodeBase64(padded);
    const data = JSON.parse(decoded) as { role?: string };
    return typeof data.role === 'string' ? data.role : null;
  } catch (error) {
    console.warn('Failed to decode JWT in middleware', error);
    return null;
  }
};

export async function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  const cookieHeader = request.headers.get('cookie') ?? '';
  const { pathname } = request.nextUrl;

  const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/signup');
  const isMaintenancePage = pathname.startsWith('/maintenance');

  let maintenanceEnabled = false;
  let maintenanceMessage: string | null = null;

  try {
    const response = await fetch(`${API_BASE}/api/system/status`, {
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    });

    if (response.ok) {
      const payload = await response.json().catch(() => ({}));
      const maintenance = payload?.data?.maintenance ?? payload?.maintenance ?? {};
      maintenanceEnabled = Boolean(maintenance?.enabled);
      maintenanceMessage = typeof maintenance?.message === 'string' ? maintenance.message : null;
    }
  } catch (error) {
    console.warn('Failed to read system status from middleware', error);
  }

  let role = decodeRoleFromToken(token);

  if (!role && token) {
    try {
      const whoami = await fetch(`${API_BASE}/api/auth/me`, {
        headers: {
          cookie: cookieHeader,
        },
        cache: 'no-store',
      });

      if (whoami.ok) {
        const payload = await whoami.json().catch(() => ({}));
        const data = payload?.data ?? payload?.user ?? null;
        if (data && typeof data.role === 'string') {
          role = data.role;
        }
      }
    } catch (error) {
      console.warn('Failed to resolve user role in middleware fallback', error);
    }
  }

  const isSuperAdmin = role === 'super_admin';

  if (maintenanceEnabled && !isSuperAdmin) {
    if (!isMaintenancePage) {
      const maintenanceUrl = request.nextUrl.clone();
      maintenanceUrl.pathname = '/maintenance';
      if (maintenanceMessage) {
        maintenanceUrl.searchParams.set('message', maintenanceMessage);
      } else {
        maintenanceUrl.searchParams.delete('message');
      }

      if (isAuthPage) {
        return NextResponse.next();
      }

      return NextResponse.redirect(maintenanceUrl);
    }

    return NextResponse.next();
  }

  if (isMaintenancePage && !maintenanceEnabled) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.searchParams.delete('message');
    return NextResponse.redirect(redirectUrl);
  }

  if (isAuthPage || isMaintenancePage) {
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/signup', '/maintenance'],
};