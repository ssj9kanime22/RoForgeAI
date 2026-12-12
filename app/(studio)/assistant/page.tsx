'use client';

import AiPanel from '@/components/AiPanel';
import { useApp } from '@/app/providers';
import Link from 'next/link';

export default function AssistantPage() {
  const { activeProject, capabilities } = useApp();

  return (
    <div className="flex h-[calc(100vh-6.5rem)] flex-col gap-3 lg:flex-row">
      <div className="panel hidden w-64 shrink-0 flex-col p-4 lg:flex">
        <h2 className="text-sm font-semibold text-slate-100">Assistant workspace</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Full-screen conversation view. The same assistant is docked on every other page, so a task keeps running while
          you move between studios.
        </p>
        <div className="mt-4 space-y-2 text-[11px]">
          <p className="text-slate-500">Active project</p>
          <p className="text-slate-200">{activeProject?.name ?? 'None selected'}</p>
          <p className="text-slate-500">Provider</p>
          <p className={capabilities.text ? 'text-emerald-300' : 'text-amber-300'}>
            {capabilities.text ? 'Configured' : 'Not configured'}
          </p>
          <p className="text-slate-500">Vision</p>
          <p className={capabilities.vision ? 'text-emerald-300' : 'text-slate-400'}>
            {capabilities.vision ? 'Ready for screenshots' : 'Not available'}
          </p>
        </div>
        <div className="mt-auto space-y-1 text-[11px]">
          <Link href="/projects" className="block text-sky-300 hover:underline">Manage projects & memory</Link>
          <Link href="/skills" className="block text-sky-300 hover:underline">Tune AI skills</Link>
          <Link href="/tasks" className="block text-sky-300 hover:underline">Task history</Link>
        </div>
      </div>
      <div className="panel min-h-0 flex-1 overflow-hidden">
        <AiPanel />
      </div>
    </div>
  );
}
