'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, downloadText } from '@/lib/client';
import {
  addChild,
  defaultDoc,
  docToJson,
  docToLuau,
  findNode,
  flatten,
  makeNode,
  removeNode,
  sanitizeDoc,
  updateNode,
  type UiClass,
  type UiDoc,
  type UiNode,
} from '@/lib/uidoc';

const PALETTE: UiClass[] = ['Frame', 'TextLabel', 'TextButton', 'ImageLabel', 'ScrollingFrame', 'CanvasGroup'];
const DEVICES = [
  { id: 'desktop', label: 'Desktop 1280×720', width: 1280, height: 720 },
  { id: 'mobile', label: 'Mobile 390×844', width: 390, height: 844 },
  { id: 'tablet', label: 'Tablet 768×1024', width: 768, height: 1024 },
];

export default function UiStudio() {
  const { activeProject, toast, capabilities } = useApp();
  const [doc, setDoc] = useState<UiDoc>(defaultDoc);
  const [selectedId, setSelectedId] = useState<string>(() => defaultDoc().root.id);
  const [device, setDevice] = useState('desktop');
  const [zoom, setZoom] = useState(0.62);
  const [showCode, setShowCode] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ id: string; startX: number; startY: number; mode: 'move' | 'resize'; base: UiNode } | null>(null);

  const dims = DEVICES.find((item) => item.id === device) ?? DEVICES[0];
  const selected = useMemo(() => findNode(doc.root, selectedId), [doc, selectedId]);
  const luau = useMemo(() => docToLuau(doc), [doc]);

  useEffect(() => {
    function onMove(event: PointerEvent) {
      const state = drag.current;
      if (!state || !canvasRef.current) return;
      const scale = zoom;
      const dx = (event.clientX - state.startX) / scale;
      const dy = (event.clientY - state.startY) / scale;
      const base = state.base;
      if (state.mode === 'move') {
        setDoc((current) => ({
          ...current,
          root: updateNode(current.root, state.id, {
            position: {
              xScale: base.position.xScale,
              xOffset: Math.round(base.position.xOffset + dx),
              yScale: base.position.yScale,
              yOffset: Math.round(base.position.yOffset + dy),
            },
          }),
        }));
      } else {
        setDoc((current) => ({
          ...current,
          root: updateNode(current.root, state.id, {
            size: {
              xScale: base.size.xScale,
              xOffset: Math.max(16, Math.round(base.size.xOffset + dx)),
              yScale: base.size.yScale,
              yOffset: Math.max(16, Math.round(base.size.yOffset + dy)),
            },
          }),
        }));
      }
    }
    function onUp() {
      drag.current = null;
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [zoom]);

  function patch(patchValue: Partial<UiNode>) {
    if (!selected) return;
    setDoc((current) => ({ ...current, root: updateNode(current.root, selected.id, patchValue) }));
  }

  async function generate() {
    if (!prompt.trim()) return;
    if (!capabilities.text) {
      toast('Configure an AI provider in Settings first', 'error');
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ data: unknown; text: string }>('/api/ai', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'json',
          system:
            'You are a Roblox UI engineer. Return ONLY JSON for a UI document: {"screenName":string,"root":node}. node = {"className":"Frame|TextLabel|TextButton|ImageLabel|ScrollingFrame|CanvasGroup","name":string,"position":{xScale,xOffset,yScale,yOffset},"size":{xScale,xOffset,yScale,yOffset},"anchor":{x,y},"backgroundColor":"#rrggbb","backgroundTransparency":number,"text":string,"textColor":"#rrggbb","textSize":number,"textBold":boolean,"cornerRadius":number,"strokeThickness":number,"strokeColor":"#rrggbb","layout":"none|list|grid","layoutPadding":number,"layoutCellSize":number,"children":[node]}. Canvas is 1280x720. Use scale+offset responsibly, keep contrast high, max depth 5, no text overflow.',
          prompt: reference
            ? `Recreate this reference UI as a Roblox ScreenGui. Match layout, proportions, colours and typography closely. Instruction: ${prompt}`
            : prompt,
          images: reference ? [reference] : [],
          maxTokens: 6000,
        }),
      });
      const parsed = sanitizeDoc(data.data);
      setDoc(parsed);
      setSelectedId(parsed.root.id);
      toast('UI generated — adjust anything you like', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Generation failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function saveToProject() {
    if (!activeProject) {
      toast('Select a project first', 'error');
      return;
    }
    try {
      await api(`/api/projects/${activeProject.id}/files`, {
        method: 'POST',
        body: JSON.stringify({
          path: `ui/${doc.screenName}.ui.json`,
          kind: 'ui',
          content: docToJson(doc),
        }),
      });
      await api(`/api/projects/${activeProject.id}/files`, {
        method: 'POST',
        body: JSON.stringify({
          path: `StarterPlayer/StarterPlayerScripts/${doc.screenName}.client.lua`,
          kind: 'script',
          scriptType: 'LocalScript',
          content: luau,
        }),
      });
      toast('Saved UI document + LocalScript to the project', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Save failed', 'error');
    }
  }

  function renderNode(node: UiNode, root = false) {
    const left = node.position.xScale * dims.width + node.position.xOffset - node.anchor.x * (node.size.xScale * dims.width + node.size.xOffset);
    const top = node.position.yScale * dims.height + node.position.yOffset - node.anchor.y * (node.size.yScale * dims.height + node.size.yOffset);
    const width = node.size.xScale * dims.width + node.size.xOffset;
    const height = node.size.yScale * dims.height + node.size.yOffset;
    const isSelected = node.id === selectedId;
    return (
      <div
        key={node.id}
        onPointerDown={(event) => {
          event.stopPropagation();
          setSelectedId(node.id);
          drag.current = { id: node.id, startX: event.clientX, startY: event.clientY, mode: 'move', base: node };
        }}
        style={{
          position: 'absolute',
          left: node.position.xScale * dims.width + node.position.xOffset,
          top: node.position.yScale * dims.height + node.position.yOffset,
          width,
          height,
          transform: `translate(${-node.anchor.x * 100}%, ${-node.anchor.y * 100}%)`,
          backgroundColor: node.backgroundColor,
          opacity: 1 - node.backgroundTransparency,
          borderRadius: node.cornerRadius ?? 0,
          border: node.strokeThickness ? `${node.strokeThickness}px solid ${node.strokeColor ?? '#60a5fa'}` : 'none',
          color: node.textColor ?? '#e8f1ff',
          fontSize: (node.textSize ?? 14) * 0.85,
          fontWeight: node.textBold ? 700 : 500,
          display: 'flex',
          alignItems: 'center',
          justifyContent: node.className === 'TextButton' ? 'center' : 'flex-start',
          padding: node.className === 'TextButton' ? 0 : 10,
          cursor: 'grab',
          overflow: 'hidden',
          boxShadow: isSelected ? '0 0 0 2px #38bdf8 inset' : 'none',
          outline: node.id === selectedId ? '1px dashed rgba(56,189,248,0.9)' : 'none',
        }}
      >
        {node.image ? (
          <img src={node.image} alt={node.name} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 1 - (node.imageTransparency ?? 0) }} />
        ) : (
          <span className="truncate">{node.text ?? (root ? '' : '')}</span>
        )}
        {node.id === selectedId && (
          <span
            onPointerDown={(event) => {
              event.stopPropagation();
              drag.current = { id: node.id, startX: event.clientX, startY: event.clientY, mode: 'resize', base: node };
            }}
            style={{
              position: 'absolute',
              right: -6,
              bottom: -6,
              width: 12,
              height: 12,
              background: '#38bdf8',
              borderRadius: 3,
              cursor: 'nwse-resize',
            }}
          />
        )}
        {node.children.map((child) => renderNode(child))}
      </div>
    );
  }

  return (
    <div className="grid gap-3 xl:grid-cols-[190px_1fr_290px]">
      <aside className="panel space-y-3 p-3">
        <div>
          <h2 className="text-xs font-semibold text-slate-200">Elements</h2>
          <div className="mt-2 grid grid-cols-2 gap-1">
            {PALETTE.map((className) => (
              <button
                key={className}
                className="rounded-md border border-sky-400/15 bg-slate-950/50 px-1.5 py-1 text-[9px] text-slate-300 hover:border-sky-400/40"
                onClick={() => {
                  const node = makeNode(className);
                  const parentId = selected?.id ?? doc.root.id;
                  setDoc((current) => ({ ...current, root: addChild(current.root, parentId, node) }));
                  setSelectedId(node.id);
                }}
              >
                {className}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-[11px] font-semibold text-slate-300">Hierarchy</h3>
          <ul className="mt-1 max-h-72 space-y-0.5 overflow-auto">
            {flatten(doc.root).map(({ node, depth }) => (
              <li key={node.id}>
                <button
                  className={`flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] ${
                    node.id === selectedId ? 'bg-sky-500/20 text-sky-200' : 'text-slate-400 hover:bg-white/5'
                  }`}
                  style={{ paddingLeft: 4 + depth * 10 }}
                  onClick={() => setSelectedId(node.id)}
                >
                  <span className="truncate">{node.name}</span>
                  <span className="ml-auto text-[8px] text-slate-600">{node.className}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-1">
          <button
            className="btn btn-ghost w-full py-1 text-[10px]"
            onClick={() => {
              setDoc(defaultDoc());
              setSelectedId(doc.root.id);
            }}
          >
            Reset document
          </button>
          <button className="btn btn-ghost w-full py-1 text-[10px]" onClick={() => downloadText(`${doc.screenName}.lua`, luau)}>
            Export Luau
          </button>
          <button className="btn btn-ghost w-full py-1 text-[10px]" onClick={() => downloadText(`${doc.screenName}.ui.json`, docToJson(doc))}>
            Export JSON
          </button>
          <button className="btn btn-primary w-full py-1 text-[10px]" onClick={() => void saveToProject()}>
            Save to project
          </button>
        </div>
      </aside>

      <section className="panel flex min-h-0 flex-col p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <select className="input w-auto py-1 text-[10px]" value={device} onChange={(event) => setDevice(event.target.value)}>
            {DEVICES.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
          <input
            className="input w-28 py-1 text-[10px]"
            value={doc.screenName}
            onChange={(event) => setDoc({ ...doc, screenName: event.target.value.replace(/[^A-Za-z0-9_]/g, '') || 'Hud' })}
          />
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.05}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-24 accent-sky-500"
          />
          <span className="text-[10px] text-slate-500">{Math.round(zoom * 100)}%</span>
          <button className={`btn btn-ghost py-1 text-[10px] ${showCode ? 'text-sky-300' : ''}`} onClick={() => setShowCode(!showCode)}>
            {showCode ? 'Preview' : 'Luau output'}
          </button>
          <span className="ml-auto text-[10px] text-slate-500">{dims.width}×{dims.height}</span>
        </div>
        <div className="mt-2 flex-1 overflow-auto rounded-xl border border-sky-400/10 bg-[#040a18] p-3">
          {showCode ? (
            <pre className="whitespace-pre font-mono text-[10px] leading-relaxed text-slate-300">{luau}</pre>
          ) : (
            <div
              style={{
                width: dims.width * zoom,
                height: dims.height * zoom,
                margin: '0 auto',
                position: 'relative',
              }}
            >
              <div
                ref={canvasRef}
                onPointerDown={() => setSelectedId(doc.root.id)}
                style={{
                  width: dims.width,
                  height: dims.height,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  position: 'absolute',
                  background:
                    'radial-gradient(circle at 30% 20%, rgba(59,130,246,0.22), transparent 60%), linear-gradient(160deg,#0a1530,#050a18)',
                  borderRadius: 8,
                  overflow: 'hidden',
                  outline: '1px solid rgba(96,165,250,0.25)',
                }}
              >
                {renderNode(doc.root, true)}
              </div>
            </div>
          )}
        </div>
      </section>

      <aside className="panel space-y-2 p-3">
        <h2 className="text-xs font-semibold text-slate-200">Properties</h2>
        {selected && (
          <div className="space-y-1.5">
            <label className="label">Name</label>
            <input className="input py-1 text-[10px]" value={selected.name} onChange={(event) => patch({ name: event.target.value })} />
            <div className="grid grid-cols-2 gap-1">
              <div>
                <label className="label">Background</label>
                <input type="color" className="h-7 w-full rounded border border-sky-400/20 bg-transparent" value={selected.backgroundColor} onChange={(event) => patch({ backgroundColor: event.target.value })} />
              </div>
              <div>
                <label className="label">Transparency</label>
                <input type="number" step={0.05} min={0} max={1} className="input py-1 text-[10px]" value={selected.backgroundTransparency} onChange={(event) => patch({ backgroundTransparency: Number(event.target.value) })} />
              </div>
            </div>
            <label className="label">Position (scale / offset)</label>
            <div className="grid grid-cols-4 gap-1">
              {(['xScale', 'xOffset', 'yScale', 'yOffset'] as const).map((key) => (
                <input
                  key={key}
                  type="number"
                  step={key.endsWith('Scale') ? 0.01 : 1}
                  className="input py-1 text-[10px]"
                  value={selected.position[key]}
                  onChange={(event) => patch({ position: { ...selected.position, [key]: Number(event.target.value) } })}
                />
              ))}
            </div>
            <label className="label">Size (scale / offset)</label>
            <div className="grid grid-cols-4 gap-1">
              {(['xScale', 'xOffset', 'yScale', 'yOffset'] as const).map((key) => (
                <input
                  key={key}
                  type="number"
                  step={key.endsWith('Scale') ? 0.01 : 1}
                  className="input py-1 text-[10px]"
                  value={selected.size[key]}
                  onChange={(event) => patch({ size: { ...selected.size, [key]: Number(event.target.value) } })}
                />
              ))}
            </div>
            <label className="label">Anchor</label>
            <div className="grid grid-cols-2 gap-1">
              <input type="number" step={0.1} className="input py-1 text-[10px]" value={selected.anchor.x} onChange={(event) => patch({ anchor: { ...selected.anchor, x: Number(event.target.value) } })} />
              <input type="number" step={0.1} className="input py-1 text-[10px]" value={selected.anchor.y} onChange={(event) => patch({ anchor: { ...selected.anchor, y: Number(event.target.value) } })} />
            </div>
            <div className="grid grid-cols-2 gap-1">
              <div>
                <label className="label">Corner</label>
                <input type="number" min={0} className="input py-1 text-[10px]" value={selected.cornerRadius ?? 0} onChange={(event) => patch({ cornerRadius: Number(event.target.value) })} />
              </div>
              <div>
                <label className="label">Stroke</label>
                <input type="number" min={0} step={0.5} className="input py-1 text-[10px]" value={selected.strokeThickness ?? 0} onChange={(event) => patch({ strokeThickness: Number(event.target.value) })} />
              </div>
            </div>
            {(selected.className === 'TextLabel' || selected.className === 'TextButton') && (
              <>
                <label className="label">Text</label>
                <input className="input py-1 text-[10px]" value={selected.text ?? ''} onChange={(event) => patch({ text: event.target.value })} />
                <div className="grid grid-cols-3 gap-1">
                  <input type="color" className="h-7 w-full rounded border border-sky-400/20 bg-transparent" value={selected.textColor ?? '#e8f1ff'} onChange={(event) => patch({ textColor: event.target.value })} />
                  <input type="number" className="input py-1 text-[10px]" value={selected.textSize ?? 18} onChange={(event) => patch({ textSize: Number(event.target.value) })} />
                  <label className="flex items-center gap-1 text-[10px] text-slate-400">
                    <input type="checkbox" className="accent-sky-500" checked={Boolean(selected.textBold)} onChange={(event) => patch({ textBold: event.target.checked })} />
                    bold
                  </label>
                </div>
              </>
            )}
            {selected.className === 'ImageLabel' && (
              <>
                <label className="label">Image URL (rbxassetid:// or https)</label>
                <input className="input py-1 text-[10px]" value={selected.image ?? ''} onChange={(event) => patch({ image: event.target.value })} />
              </>
            )}
            <label className="label">Layout</label>
            <select className="input py-1 text-[10px]" value={selected.layout ?? 'none'} onChange={(event) => patch({ layout: event.target.value as UiNode['layout'] })}>
              <option value="none">none</option>
              <option value="list">UIListLayout</option>
              <option value="grid">UIGridLayout</option>
            </select>
            <button
              className="btn btn-ghost w-full py-1 text-[10px] text-red-300"
              disabled={selected.id === doc.root.id}
              onClick={() => {
                setDoc((current) => ({ ...current, root: removeNode(current.root, selected.id) }));
                setSelectedId(doc.root.id);
              }}
            >
              Delete element
            </button>
          </div>
        )}
        <div className="mt-3 border-t border-sky-400/10 pt-2">
          <h3 className="text-[11px] font-semibold text-slate-300">AI generate / recreate</h3>
          <textarea
            className="input mt-1 min-h-[70px] text-[10px]"
            placeholder="A shop UI with a coin counter, 3 pet cards in a grid and a green purchase button…"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
          <label className="mt-1 flex cursor-pointer items-center gap-1 text-[10px] text-sky-300">
            {reference ? 'Reference image attached' : 'Attach reference screenshot'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setReference(String(reader.result));
                reader.readAsDataURL(file);
              }}
            />
          </label>
          {reference && (
            <button className="text-[9px] text-slate-500 underline" onClick={() => setReference(null)}>
              remove reference
            </button>
          )}
          <button className="btn btn-primary mt-1 w-full py-1 text-[10px]" disabled={busy} onClick={() => void generate()}>
            {busy ? 'Generating…' : 'Generate UI'}
          </button>
        </div>
      </aside>
    </div>
  );
}
