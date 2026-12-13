import { NextResponse } from 'next/server';
import {
  HttpError,
  changePassword,
  createSession,
  destroySession,
  getCurrentUser,
  loginUser,
  openRegistration,
  registerUser,
  requireUser,
  sanitizeUser,
  userCount,
} from '@/lib/auth';
import { fail, handleError, ok, readJson } from '@/lib/http';

export async function POST(request: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  try {
    if (action === 'register') {
      const body = await readJson<{ email?: string; password?: string; name?: string }>(request);
      if (!openRegistration()) {
        return fail(
          'Registration is closed on this server. The owner can reopen it by removing ROFORGE_CLOSE_REGISTRATION.',
          403,
        );
      }
      const user = registerUser(String(body.email ?? ''), String(body.password ?? ''), String(body.name ?? ''));
      await createSession(user.id);
      return ok({ user: sanitizeUser(user) }, 201);
    }

    if (action === 'login') {
      const body = await readJson<{ email?: string; password?: string }>(request);
      const user = loginUser(String(body.email ?? ''), String(body.password ?? ''));
      await createSession(user.id);
      return ok({ user: sanitizeUser(user) });
    }

    if (action === 'logout') {
      await destroySession();
      return ok({ ok: true });
    }

    if (action === 'password') {
      const user = await requireUser();
      const body = await readJson<{ current?: string; next?: string }>(request);
      changePassword(user.id, String(body.current ?? ''), String(body.next ?? ''));
      await createSession(user.id);
      return ok({ ok: true });
    }

    return fail('Unknown auth action', 404);
  } catch (error) {
    return handleError(error);
  }
}

export async function GET(_request: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  try {
    if (action !== 'me') return fail('Unknown auth action', 404);
    const user = await getCurrentUser();
    return ok({
      user: user ? sanitizeUser(user) : null,
      registrationOpen: openRegistration(),
      firstUser: userCount() === 0,
    });
  } catch (error) {
    if (error instanceof HttpError) return fail(error.message, error.status);
    return NextResponse.json({ user: null, registrationOpen: openRegistration() });
  }
}
