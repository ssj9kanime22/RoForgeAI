'use client';

import { useRef, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, readFileAsDataUrl } from '@/lib/client';
import type { ChatImage } from '@/lib/types';

export interface Preset {
  id: string;
  label: string;
  width: number;
  height: number;
  size: string;
  hint: string;
}

export const THUMBNAIL_PRESETS: Preset[] = [
  { id: 'thumb', label: 'Game thumbnail 1920×1080', width: 1920, height: 1080, size: '1536x1024', hint: 'Wide hero art with the game title space on the left.' },
  { id: 'icon', label: 'Game icon 512×512', width: 512, height: 512, size: '1024x1024', hint: 'Centered mascot, bold silhouette, readable at 150px.' },
  { id: 'gamepass', label: 'Gamepass 512×512', width: 512, height: 512, size: '1024x1024', hint: 'Product-style art with the item large and centered.' },
  { id: 'badge', label: 'Badge 512×512', width: 512, height: 512, size: '1024x1024', hint: 'Badge emblem with a metallic rim and glow.' },
  { id: 'event', label: 'Event banner 1920×1080', width: 1920, height: 1080, size: '1536x1024', hint: 'Seasonal event key art, leave room for a date.' },
];

export const IMAGE_PRESETS: Preset[] = [
  { id: 'square', label: 'Square 1024×1024', width: 1024, height: 1024, size: '1024x1024', hint: 'General asset.' },
  { id: 'wide', label: 'Wide 1536×1024', width: 1536, height: 1024, size: '1536x1024', hint: 'Scenery or splash art.' },
  { id: 'portrait', label: 'Portrait 1024×1536', width: 1024, height: 1536, size: '1024x1536', hint: 'Character sheets.' },
  { id: 'transparent', label: 'Asset (transparent PNG)', width: 1024, height: 1024, size: '1024x1024', hint: 'Isolated object on a flat background for cutout.' },
];

export default function ImageStudio({ mode }: { mode: 'thumbnail' | 'image' }) {
  const { capabilities, activeProject, toast, settings } = useApp();
  const presets = mode === 'thumbnail' ? THUMBNAIL_PRESETS : IMAGE_PRESETS;
  const [presetId, setPresetId] = useState(presets[0].id);
  const [prompt, setPrompt] = useState('');
  const [references, setReferences] = useState<ChatImage[]>([]);
  const [result, setResult] = useState<string>('');
  const [caption, setCaption] = useState('');
  const [captionColor, setCaptionColor] = useState('#ffffff');
  const [captionSize, setCaptionSize] = useState(96);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tolerance, setTolerance] = useState(32);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const preset = presets.find((item) => item.id === presetId) ?? presets[0];

  async function addReferences(files: FileList | null) {
    if (!files?.length) return;
    const max = settings?.maxImages ?? 50;
    const maxBytes = (settings?.maxFileSizeMb ?? 8) * 1024 * 1024;
    const accepted: ChatImage[] = [];
    for (const file of Array.from(files)) {
      if (references.length + accepted.length >= max) {
        toast(`Up to ${max} reference images per request`, 'error');
        break;
      }
      if (file.size > maxBytes) {
        toast(`${file.name} is larger than ${settings?.maxFileSizeMb ?? 8} MB`, 'error');
        continue;
      }
      const dataUrl = await readFileAsDataUrl(file);
      accepted.push({
        name: file.name,
        mime: file.type || 'image/png',
        data: dataUrl.split(',')[1] ?? '',
        dataUrl,
      });
    }
    setReferences((current) => [...current, ...accepted]);
  }

  async function generate() {
    if (!prompt.trim()) {
      toast('Describe what to create', 'error');
      return;
    }
    if (!capabilities.image) {
      toast(capabilities.status?.image?.reason ?? 'No image provider configured — add one in Settings → AI Providers', 'error');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const system = [
        `Create ${mode === 'thumbnail' ? 'Roblox promotional art' : 'a Roblox asset'}. ${preset.hint}`,
        references.length
          ? 'Reference images are attached: preserve the exact character, pose, clothing, colours and important details. Do not redesign them.'
          : '',
      ]
        .filter(Boolean)
        .join(' ');
      const response = await api<{ dataUrl: string; model: string }>('/api/ai', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'image',
          prompt: `${system}\n\nRequest: ${prompt}`,
          size: preset.size,
          images: references.map(({ name, mime, data }) => ({ name, mime, data })),
        }),
      });
      setResult(response.dataUrl);
      toast(`Generated with ${response.model}`, 'success');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Generation failed';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function composite(): Promise<Blob | null> {
    if (!result) return null;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = result;
    await image.decode().catch(() => undefined);
    const canvas = document.createElement('canvas');
    canvas.width = preset.width;
    canvas.height = preset.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (caption.trim()) {
      ctx.font = `bold ${Math.round((captionSize / 1080) * canvas.height)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = captionColor;
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 18;
      const lines = caption.split('\n');
      lines.forEach((line, index) => {
        ctx.fillText(line, canvas.width / 2, canvas.height * 0.82 + index * captionSize);
      });
    }
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  }

  async function saveToLibrary() {
    const blob = await composite();
    if (!blob) return;
    const form = new FormData();
    const name = `${mode === 'thumbnail' ? 'thumbnail' : 'image'}-${Date.now()}.png`;
    form.set('file', new File([blob], name, { type: 'image/png' }));
    form.set('name', name);
    form.set('category', mode === 'thumbnail' ? 'thumbnail' : 'image');
    if (activeProject) form.set('projectId', activeProject.id);
    try {
      await api('/api/assets', { method: 'POST', body: form });
      toast('Saved to the asset library', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Save failed', 'error');
    }
  }

  async function downloadComposite() {
    const blob = await composite();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${mode}-${preset.width}x${preset.height}.png`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function removeBackground() {
    if (!result) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const [r0, g0, b0] = [data.data[0], data.data[1], data.data[2]];
      for (let i = 0; i < data.data.length; i += 4) {
        const distance =
          Math.abs(data.data[i] - r0) + Math.abs(data.data[i + 1] - g0) + Math.abs(data.data[i + 2] - b0);
        if (distance < tolerance * 3) data.data[i + 3] = 0;
      }
      ctx.putImageData(data, 0, 0);
      setResult(canvas.toDataURL('image/png'));
      toast('Background colour removed — tweak tolerance and repeat if needed', 'success');
    };
    image.src = result;
  }

  return (
    <div className="grid gap-3 xl:grid-cols-[1fr_1.1fr]">
      <section className="panel space-y-2 p-4">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-100">{mode === 'thumbnail' ? 'Thumbnail Studio' : 'Image Studio'}</h2>
          <span className={`chip text-[9px] ${capabilities.image ? 'text-emerald-300' : 'text-amber-300'}`}>
            {capabilities.image ? 'image model ready' : 'no image provider'}
          </span>
        </div>
        {!capabilities.image && capabilities.status?.image?.reason && (
          <p className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-2 text-[10px] leading-relaxed text-amber-200">
            {capabilities.status.image.reason}
          </p>
        )}
        <div>
          <label className="label">Preset</label>
          <select className="input py-1 text-[11px]" value={presetId} onChange={(event) => setPresetId(event.target.value)}>
            {presets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[10px] text-slate-500">{preset.hint}</p>
        </div>
        <div>
          <label className="label">Prompt</label>
          <textarea
            className="input h-28 text-[11px]"
            placeholder={mode === 'thumbnail' ? 'Epic pet simulator thumbnail: dragon pet behind a player, neon sky, bold rim light…' : 'A stylised treasure chest, cartoon Roblox style, flat background'}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
        </div>
        <div>
          <label className="label">Reference images ({references.length}/{settings?.maxImages ?? 50})</label>
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="text-[10px] text-slate-400" onChange={(event) => void addReferences(event.target.files)} />
          {references.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {references.map((reference, index) => (
                <button
                  key={`${reference.name}-${index}`}
                  className="relative h-12 w-12 overflow-hidden rounded border border-sky-400/20"
                  title={`Remove ${reference.name}`}
                  onClick={() => setReferences((current) => current.filter((_, position) => position !== index))}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={reference.dataUrl ?? `data:${reference.mime};base64,${reference.data}`} alt={reference.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="btn btn-primary w-full py-1.5 text-[11px]" disabled={busy} onClick={() => void generate()}>
          {busy ? 'Generating…' : 'Generate'}
        </button>
        {error && (
          <div className="space-y-1 rounded-lg border border-red-400/20 bg-red-400/5 p-2">
            <p className="text-[10px] leading-relaxed text-red-200">{error}</p>
            <p className="text-[10px] text-slate-500">Your prompt and references are kept — fix the cause and retry.</p>
            <button className="btn btn-ghost py-1 text-[10px]" disabled={busy} onClick={() => void generate()}>
              Retry generation
            </button>
          </div>
        )}
        <p className="text-[10px] leading-relaxed text-slate-500">
          Generation uses your configured image model. Nothing is uploaded to Roblox — this produces local PNG art you can
          download, save to the asset library, or attach to a project.
        </p>
      </section>

      <section className="panel space-y-2 p-4">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-slate-200">Canvas {preset.width}×{preset.height}</h3>
          <button className="btn btn-ghost ml-auto py-1 text-[10px]" disabled={!result} onClick={() => void downloadComposite()}>
            Download PNG
          </button>
          <button className="btn btn-ghost py-1 text-[10px]" disabled={!result} onClick={() => void saveToLibrary()}>
            Save to library
          </button>
        </div>
        <div className="relative overflow-hidden rounded-xl border border-sky-400/10 bg-[repeating-conic-gradient(#0b1631_0_25%,#0e1b38_0_50%)] bg-[length:20px_20px]">
          {result ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result} alt="Generated art" className="mx-auto max-h-[46vh] w-full object-contain" />
              {caption.trim() && (
                <p
                  className="pointer-events-none absolute inset-x-0 bottom-2 text-center font-bold"
                  style={{ color: captionColor, fontSize: `${Math.max(12, captionSize / 6)}px`, textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}
                >
                  {caption.split('\n').map((line, index) => (
                    <span key={index} className="block">
                      {line}
                    </span>
                  ))}
                </p>
              )}
            </div>
          ) : (
            <p className="flex h-56 items-center justify-center text-[11px] text-slate-500">Generated art appears here.</p>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />

        <div className="grid gap-2 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label className="label">Caption overlay (optional)</label>
            <input className="input py-1 text-[11px]" value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="PET SIMULATOR 2" />
          </div>
          <div>
            <label className="label">Text colour</label>
            <input type="color" className="input h-8 py-0" value={captionColor} onChange={(event) => setCaptionColor(event.target.value)} />
          </div>
          <div>
            <label className="label">Text size</label>
            <input type="range" min={24} max={200} value={captionSize} onChange={(event) => setCaptionSize(Number(event.target.value))} className="w-full accent-sky-500" />
          </div>
          <div>
            <label className="label">Cutout tolerance</label>
            <input type="range" min={4} max={120} value={tolerance} onChange={(event) => setTolerance(Number(event.target.value))} className="w-full accent-sky-500" />
          </div>
        </div>
        <button className="btn btn-ghost py-1 text-[10px]" disabled={!result} onClick={removeBackground}>
          Remove flat background colour → transparent PNG
        </button>
        <p className="text-[10px] text-slate-500">
          {mode === 'thumbnail'
            ? 'Roblox thumbnails are 1920×1080 and icons 512×512; both presets are applied on export.'
            : 'Reference-guided edits keep the original character and pose intact when you attach a reference.'}
        </p>
      </section>
    </div>
  );
}
