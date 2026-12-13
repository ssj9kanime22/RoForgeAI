/**
 * Name of the HttpOnly session cookie.
 *
 * Kept in its own module, free of server-only imports, so the request-level
 * session gate (`middleware.ts`) can read it without pulling `next/headers` and
 * the file-backed store into the edge bundle.
 */
export const SESSION_COOKIE = 'roforge_session';
