'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, formatBytes, formatWhen } from '@/lib/client';
import type { Asset } from '@/lib/types';

const CATEGORIES = ['all', 'image', 'thumbnail', 'icon', 'model', 'sound', 'animation', 'script', 'template', 'ui', 'other'];

export default function AssetsPage() {
  const { activeProject, projects, toast } = useApp();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'project' | 'all'>('all');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Asset | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (query.trim()) params.set('q', query.trim());
    if (scope === 'project' && activeProject) params.set('projectId', activeProject.id);
    const data = await api<{ assets: Asset[] }>(`/api/assets?${params.toString()}`);
    setAssets(data.assets);
  }, [category, query, scope, activeProject]);

  useEffect(() => {
    void load();
  }, [load]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.set('file', file);
        form.set('name', file.name);
        if (activeProject) form.set('projectId', activeProject.id);
        await api('/api/assets', { method: 'POST', body: form });
      }
      await load();
      toast(`${files.length} asset${files.length === 1 ? '' : 's'} stored`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Upload failed', 'error');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const projectName = useMemo(() => {
    const map = new Map(projects.map((project) => [project.id, project.name]));
    return (id?: string | null) => (id ? map.get(id) ?? 'Project' : 'Unassigned');
  }, [projects]);

  return (
    <div className="space-y-3">
      <section className="panel flex flex-wrap items-center gap-2 p-3">
        <h2 className="text-sm font-semibold text-slate-100">Asset library</h2>
        <span className="chip text-[9px] text-slate-400">{assets.length} assets</span>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <input className="input w-40 py-1 text-[11px]" placeholder="Search assets" value={query} onChange={(event) => setQuery(event.target.value)} />
          <select className="input w-32 py-1 text-[11px]" value={category} onChange={(event) => setCategory(event.target.value)}>
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select className="input w-36 py-1 text-[11px]" value={scope} onChange={(event) => setScope(event.target.value as 'project' | 'all')}>
            <option value="all">All projects</option>
            <option value="project">{activeProject ? activeProject.name : 'Active project'}</option>
          </select>
          <input ref={inputRef} type="file" multiple className="hidden" onChange={(event) => void upload(event.target.files)} />
          <button className="btn btn-primary py-1 text-[10px]" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? 'Uploading…' : 'Upload files'}
          </button>
        </div>
      </section>

      {assets.length === 0 ? (
        <section className="panel p-6 text-center text-[11px] text-slate-400">
          Nothing stored yet. Upload images, thumbnails, models, sounds, animations or scripts — generated studio output lands
          here too.
        </section>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {assets.map((asset) => (
            <article key={asset.id} className="panel overflow-hidden">
              <button
                className="block h-32 w-full bg-black/40"
                onClick={() => setPreview(asset)}
                title="Preview"
              >
                {asset.mime.startsWith('image/') ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/assets/${asset.id}`} alt={asset.name} className="h-full w-full object-contain" />
                ) : (
                  <span className="flex h-full items-center justify-center text-[10px] uppercase tracking-widest text-slate-500">
                    {asset.category}
                  </span>
                )}
              </button>
              <div className="p-2">
                <p className="truncate text-[11px] font-medium text-slate-100" title={asset.name}>
                  {asset.name}
                </p>
                <p className="text-[9px] text-slate-500">
                  {formatBytes(asset.size)} · {projectName(asset.projectId)} · {formatWhen(asset.createdAt)}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px]">
                  <a className="text-sky-300 hover:underline" href={`/api/assets/${asset.id}?download=1`}>
                    download
                  </a>
                  <button
                    className={asset.favorite ? 'text-amber-300' : 'text-slate-400 hover:text-amber-300'}
                    onClick={async () => {
                      await api(`/api/assets/${asset.id}`, { method: 'PATCH', body: JSON.stringify({ favorite: !asset.favorite }) });
                      await load();
                    }}
                  >
                    {asset.favorite ? '★ favorite' : '☆ favorite'}
                  </button>
                  <button
                    className="text-red-300 hover:underline"
                    onClick={async () => {
                      if (!window.confirm(`Delete ${asset.name}?`)) return;
                      await api(`/api/assets/${asset.id}`, { method: 'DELETE' });
                      await load();
                    }}
                  >
                    delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreview(null)}>
          <div className="panel-solid max-h-full w-full max-w-2xl overflow-auto p-3" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center gap-2">
              <p className="truncate text-xs font-semibold text-slate-100">{preview.name}</p>
              <button className="btn btn-ghost ml-auto py-1 text-[10px]" onClick={() => setPreview(null)}>
                Close
              </button>
            </div>
            {preview.mime.startsWith('image/') && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/assets/${preview.id}`} alt={preview.name} className="mt-2 max-h-[70vh] w-full object-contain" />
            )}
            {preview.mime.startsWith('audio/') && <audio className="mt-2 w-full" controls src={`/api/assets/${preview.id}`} />}
            {!preview.mime.startsWith('image/') && !preview.mime.startsWith('audio/') && (
              <p className="mt-2 text-[11px] text-slate-400">No inline preview for {preview.mime}. Use download.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
