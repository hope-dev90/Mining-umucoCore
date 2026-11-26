// The same explore pages (minerals, rocks, map, learn…) render in two shells:
// the public site and the signed-in Mining dashboard (/dashboard/...).
// These helpers keep links inside whichever shell the visitor is in.

export const DASHBOARD_BASE = '/dashboard';

export const inDashboard = () =>
  typeof window !== 'undefined' && window.location.pathname.startsWith(DASHBOARD_BASE);

// appPath('/minerals/gold') → '/dashboard/minerals/gold' when inside the dashboard.
export function appPath(path) {
  if (!path || !path.startsWith('/') || path.startsWith(DASHBOARD_BASE) || !inDashboard()) return path;
  if (path === '/') return DASHBOARD_BASE;
  return DASHBOARD_BASE + path;
}
