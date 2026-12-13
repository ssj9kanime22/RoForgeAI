'use client';

import { useEffect } from 'react';

/**
 * Catches render/runtime errors inside a studio route so a failed generation or a bad
 * provider response shows a recoverable panel instead of blanking the whole workspace.
 */
export default function StudioError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[roforge] route error', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl space-y-3 p-4">
      <section className="panel space-y-3 p-5">
        <h2 className="text-sm font-semibold text-slate-100">This workspace hit an error</h2>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Your project files, prompts and settings are saved. Retrying reloads this workspace without losing the rest of
          the app.
        </p>
        <pre className="max-h-40 overflow-auto rounded-lg bg-black/50 p-2 text-[10px] text-red-200">
          {error.message || 'Unknown error'}
        </pre>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary py-1 text-[11px]" onClick={reset}>
            Retry workspace
          </button>
          <button className="btn btn-ghost py-1 text-[11px]" onClick={() => window.location.assign('/')}>
            Back to Home
          </button>
          <button className="btn btn-ghost py-1 text-[11px]" onClick={() => window.location.assign('/settings')}>
            Check AI providers
          </button>
        </div>
      </section>
    </div>
  );
}
