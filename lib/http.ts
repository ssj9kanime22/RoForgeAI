import { NextResponse } from 'next/server';
import { HttpError, requireUser } from './auth';
import { ProviderError } from './providers';
import type { User } from './types';

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data as object, { status });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError('Invalid JSON body', 400);
  }
}

export function handleError(error: unknown) {
  if (error instanceof HttpError) return fail(error.message, error.status);
  if (error instanceof ProviderError) {
    // Provider failures keep their own status so the client can tell a missing key
    // (428) or rejected key (401) apart from a real server fault.
    console.warn('[roforge] provider error', error.status, error.message);
    return fail(error.message, error.status || 502);
  }
  const message = error instanceof Error ? error.message : 'Unexpected server error';
  console.error('[roforge]', error);
  return fail(message, 500);
}

/** Wrap an authenticated route handler. */
export function route<Ctx>(handler: (user: User, request: Request, ctx: Ctx) => Promise<Response>) {
  return async (request: Request, ctx: Ctx): Promise<Response> => {
    try {
      const user = await requireUser();
      return await handler(user, request, ctx);
    } catch (error) {
      return handleError(error);
    }
  };
}

export function assertString(value: unknown, field: string, max = 200_000): string {
  if (typeof value !== 'string' || value.length === 0) throw new HttpError(`${field} is required`, 422);
  if (value.length > max) throw new HttpError(`${field} is too long`, 422);
  return value;
}

export function optionalString(value: unknown, max = 200_000): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (value.length > max) throw new HttpError('Value is too long', 422);
  return value;
}
