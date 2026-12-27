import type { AppRoute, AuthRoute, NavPage } from '../types/agentBridge';

const PATH_TO_ROUTE: Record<string, AppRoute> = {
  '/': 'landing',
  '/home': 'home',
  '/dashboard': 'home',
  '/discover': 'discover',
  '/connections': 'connections',
  '/tasks': 'tasks',
  '/results': 'results',
  '/trust': 'trust',
  '/trust-center': 'trust',
  '/activity': 'activity',
  '/edit-profile': 'edit-profile',
  '/settings': 'settings',
  '/signup': 'signup',
  '/login': 'login',
  '/forgot-password': 'forgot-password',
  '/verify-email': 'verify-email',
  '/reset-password': 'reset-password',
};

const ROUTE_TO_PATH: Record<AppRoute, string> = {
  landing: '/',
  home: '/home',
  discover: '/discover',
  connections: '/connections',
  tasks: '/tasks',
  results: '/results',
  trust: '/trust-center',
  activity: '/activity',
  'edit-profile': '/edit-profile',
  settings: '/settings',
  signup: '/signup',
  login: '/login',
  'forgot-password': '/forgot-password',
  'verify-email': '/verify-email',
  'reset-password': '/reset-password',
};

export function getAgentIdFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/agents\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function getResultTaskIdFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/results\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function getRouteFromPathname(pathname: string): AppRoute {
  if (getAgentIdFromPathname(pathname)) return 'discover';
  if (getResultTaskIdFromPathname(pathname)) return 'results';
  const normalized = pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return PATH_TO_ROUTE[normalized] ?? 'landing';
}

export function getPathForRoute(route: AppRoute): string {
  return ROUTE_TO_PATH[route] ?? '/';
}

export function isAuthRoute(route: AppRoute): route is AuthRoute {
  return (
    route === 'signup' ||
    route === 'login' ||
    route === 'forgot-password' ||
    route === 'verify-email' ||
    route === 'reset-password'
  );
}

export function isNavPage(route: AppRoute): route is NavPage {
  return !isAuthRoute(route) && route !== 'landing';
}
