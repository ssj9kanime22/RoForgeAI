import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from './lib/session';

/**
 * Request-level session gate for the studio workspace (Next 16 `proxy` file).
 *
 * The studio pages are statically prerendered, so without this gate an
 * unauthenticated visitor receives an empty HTML shell and is only sent to the
 * login screen once client JavaScript runs (`components/AppShell.tsx`). Gating
 * here keeps the protected shell off the wire, works without JavaScript, and
 * gives the unauthenticated contract a stable shape:
 *
 *   GET /             -> 307 Location /login
 *   GET /login        -> 200
 *   GET /api/projects -> 401 (API routes enforce their own session check)
 *
 * Only the presence of the session cookie is checked here; the cookie is still
 * validated against the session store on every API request, so a forged cookie
 * yields nothing but an empty shell.
 */
export default function proxy(request: NextRequest) {
  if (request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    '/',
    '/projects',
    '/assistant',
    '/game-builder',
    '/code',
    '/ui-studio',
    '/model-studio',
    '/animation',
    '/sound',
    '/thumbnail',
    '/image',
    '/assets',
    '/roblox',
    '/skills',
    '/tasks',
    '/settings',
  ],
};
