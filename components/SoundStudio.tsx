'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, formatBytes } from '@/lib/client';

interface Clip {
  id: string;
  name: string;
  buffer: AudioBuffer;
  duration: number;
  size: number;
}

function encodeWav(buffer: AudioBuffer, start: number, end: number, gain: number): Blob {
  const sampleRate = buffer.sampleRate;
  const from = Math.floor(start * sampleRate);
  const to = Math.min(buffer.length, Math.floor(end * sampleRate));
  const length = Math.max(1, to - from);
  const channels = buffer.numberOfChannels;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const data: Float32Array[] = [];
  for (let channel = 0; channel < channels; channel += 1) data.push(buffer.getChannelData(channel));
  let offset = 44;
  for (let index = 0; index < length; index += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, data[channel][from + index] * gain));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export default function SoundStudio() {
  const { toast, activeProject, settings } = useApp();
  const contextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [gain, setGain] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [generator, setGenerator] = useState({ type: 'laser', duration: 0.6, pitch: 880 });
  const [busy, setBusy] = useState(false);

  const selected = clips.find((clip) => clip.id === selectedId) ?? null;

  const ensureContext = useCallback(() => {
    if (!contextRef.current) contextRef.current = new AudioContext();
    if (contextRef.current.state === 'suspended') void contextRef.current.resume();
    return contextRef.current;
  }, []);

  const drawWaveform = useCallback((clip: Clip | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = canvas.clientWidth || 640;
    const height = canvas.clientHeight || 120;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#060c1c';
    ctx.fillRect(0, 0, width, height);
    if (!clip) {
      ctx.fillStyle = '#64748b';
      ctx.font = '11px system-ui';
      ctx.fillText('Import audio to see the waveform', 12, height / 2);
      return;
    }
    const data = clip.buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / width));
    ctx.strokeStyle = '#60a5fa';
    ctx.beginPath();
    for (let x = 0; x < width; x += 1) {
      let min = 1;
      let max = -1;
      for (let index = 0; index < step; index += 1) {
        const value = data[x * step + index] ?? 0;
        if (value < min) min = value;
        if (value > max) max = value;
      }
      const y1 = (1 - max) * (height / 2);
      const y2 = (1 - min) * (height / 2);
      ctx.moveTo(x, y1);
      ctx.lineTo(x, y2);
    }
    ctx.stroke();
    // trim overlay
    const ratioStart = start / clip.duration;
    const ratioEnd = end / clip.duration;
    ctx.fillStyle = 'rgba(6,12,28,0.72)';
    ctx.fillRect(0, 0, width * ratioStart, height);
    ctx.fillRect(width * ratioEnd, 0, width * (1 - ratioEnd), height);
    ctx.strokeStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(width * ratioStart, 0);
    ctx.lineTo(width * ratioStart, height);
    ctx.moveTo(width * ratioEnd, 0);
    ctx.lineTo(width * ratioEnd, height);
    ctx.stroke();
  }, [start, end]);

  useEffect(() => {
    drawWaveform(selected);
  }, [selected, drawWaveform]);

  async function importFiles(files: FileList | null) {
    if (!files?.length) return;
    const maxBytes = (settings?.maxFileSizeMb ?? 8) * 1024 * 1024 * 4;
    setBusy(true);
    try {
      const context = ensureContext();
      for (const file of Array.from(files)) {
        if (file.size > maxBytes) {
          toast(`${file.name} is too large`, 'error');
          continue;
        }
        const buffer = await context.decodeAudioData(await file.arrayBuffer());
        const clip: Clip = { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: file.name, buffer, duration: buffer.duration, size: file.size };
        setClips((current) => [...current, clip]);
        setSelectedId(clip.id);
        setStart(0);
        setEnd(Number(clip.duration.toFixed(2)));
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not decode that audio file', 'error');
    } finally {
      setBusy(false);
    }
  }

  function stop() {
    sourceRef.current?.stop();
    sourceRef.current = null;
    setPlaying(false);
  }

  function play() {
    if (!selected) return;
    stop();
    const context = ensureContext();
    const source = context.createBufferSource();
    const gainNode = context.createGain();
    gainNode.gain.value = gain;
    source.buffer = selected.buffer;
    source.connect(gainNode).connect(context.destination);
    source.start(0, start, Math.max(0.05, end - start));
    source.onended = () => setPlaying(false);
    sourceRef.current = source;
    setPlaying(true);
  }

  function generate() {
    const context = ensureContext();
    const sampleRate = context.sampleRate;
    const length = Math.floor(generator.duration * sampleRate);
    const buffer = context.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      const t = index / sampleRate;
      const progress = index / length;
      if (generator.type === 'laser') {
        const frequency = generator.pitch * Math.pow(0.25, progress);
        data[index] = Math.sin(2 * Math.PI * frequency * t) * (1 - progress) * 0.8;
      } else if (generator.type === 'explosion') {
        data[index] = (Math.random() * 2 - 1) * Math.pow(1 - progress, 2.2) * 0.9;
      } else if (generator.type === 'coin') {
        const frequency = progress < 0.5 ? generator.pitch : generator.pitch * 1.5;
        data[index] = Math.sin(2 * Math.PI * frequency * t) * (1 - progress) * 0.6;
      } else {
        const frequency = generator.pitch * (1 + 0.02 * Math.sin(2 * Math.PI * 5 * t));
        data[index] = Math.sin(2 * Math.PI * frequency * t) * 0.35 * (1 - progress * 0.4);
      }
    }
    const clip: Clip = {
      id: `g${Date.now().toString(36)}`,
      name: `${generator.type}-${Date.now().toString(36)}.wav`,
      buffer,
      duration: generator.duration,
      size: buffer.length * 2,
    };
    setClips((current) => [...current, clip]);
    setSelectedId(clip.id);
    setStart(0);
    setEnd(generator.duration);
    toast('Generated a real audio buffer — trim, play and export it', 'success');
  }

  async function exportWav() {
    if (!selected) return;
    const blob = encodeWav(selected.buffer, start, end, gain);
    const name = selected.name.replace(/\.[^.]+$/, '') + '-trimmed.wav';
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
    toast(`Exported ${name}`, 'success');
  }

  async function saveToLibrary() {
    if (!selected) return;
    const blob = encodeWav(selected.buffer, start, end, gain);
    const form = new FormData();
    const name = selected.name.replace(/\.[^.]+$/, '') + '-trimmed.wav';
    form.set('file', new File([blob], name, { type: 'audio/wav' }));
    form.set('name', name);
    form.set('category', 'sound');
    if (activeProject) form.set('projectId', activeProject.id);
    try {
      await api('/api/assets', { method: 'POST', body: form });
      toast('Saved to the asset library', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Save failed', 'error');
    }
  }

  return (
    <div className="grid gap-3 xl:grid-cols-[240px_1fr]">
      <section className="panel space-y-2 p-3">
        <h2 className="text-xs font-semibold text-slate-100">Sounds</h2>
        <label className="btn btn-primary block cursor-pointer py-1 text-center text-[10px]">
          {busy ? 'Decoding…' : 'Import audio'}
          <input type="file" accept="audio/*" multiple className="hidden" onChange={(event) => void importFiles(event.target.files)} />
        </label>
        <div className="max-h-56 space-y-1 overflow-auto">
          {clips.length === 0 && <p className="text-[10px] text-slate-500">No clips yet.</p>}
          {clips.map((clip) => (
            <button
              key={clip.id}
              className={`w-full rounded-md px-2 py-1 text-left text-[10px] ${
                clip.id === selectedId ? 'bg-sky-500/20 text-sky-100' : 'text-slate-300 hover:bg-sky-500/10'
              }`}
              onClick={() => {
                stop();
                setSelectedId(clip.id);
                setStart(0);
                setEnd(Number(clip.duration.toFixed(2)));
              }}
            >
              <span className="block truncate">{clip.name}</span>
              <span className="text-[9px] text-slate-500">{clip.duration.toFixed(2)}s · {formatBytes(clip.size)}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1 border-t border-sky-400/10 pt-2">
          <label className="label">Generate SFX</label>
          <select className="input py-1 text-[10px]" value={generator.type} onChange={(event) => setGenerator({ ...generator, type: event.target.value })}>
            <option value="laser">Laser zap</option>
            <option value="explosion">Explosion burst</option>
            <option value="coin">Coin pickup</option>
            <option value="hum">Ambient hum</option>
          </select>
          <div className="flex gap-1">
            <input type="number" step={0.1} min={0.1} max={5} className="input py-1 text-[10px]" value={generator.duration} onChange={(event) => setGenerator({ ...generator, duration: Number(event.target.value) })} />
            <input type="number" step={20} min={60} max={4000} className="input py-1 text-[10px]" value={generator.pitch} onChange={(event) => setGenerator({ ...generator, pitch: Number(event.target.value) })} />
          </div>
          <button className="btn btn-ghost w-full py-1 text-[10px]" onClick={generate}>Generate clip</button>
        </div>
        <p className="text-[9px] leading-relaxed text-slate-500">
          Uploading audio to Roblox requires the official asset upload API with your credentials; RoForge exports the file
          and never claims an upload happened.
        </p>
      </section>

      <section className="panel space-y-2 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xs font-semibold text-slate-100">{selected ? selected.name : 'Sound Studio'}</h2>
          <button className="btn btn-primary ml-auto py-1 text-[10px]" disabled={!selected} onClick={play}>{playing ? 'Restart' : 'Play'}</button>
          <button className="btn btn-ghost py-1 text-[10px]" disabled={!playing} onClick={stop}>Stop</button>
          <button className="btn btn-ghost py-1 text-[10px]" disabled={!selected} onClick={() => void exportWav()}>Export WAV</button>
          <button className="btn btn-ghost py-1 text-[10px]" disabled={!selected} onClick={() => void saveToLibrary()}>Save to library</button>
        </div>
        <canvas ref={canvasRef} className="h-32 w-full rounded-lg border border-sky-400/10" />
        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <label className="label">Trim start (s)</label>
            <input
              type="number"
              step={0.01}
              min={0}
              max={Math.max(0, end - 0.05)}
              className="input py-1 text-[10px]"
              value={start}
              onChange={(event) => setStart(Math.max(0, Math.min(end - 0.05, Number(event.target.value))))}
            />
          </div>
          <div>
            <label className="label">Trim end (s)</label>
            <input
              type="number"
              step={0.01}
              min={start + 0.05}
              max={selected?.duration ?? 0}
              className="input py-1 text-[10px]"
              value={end}
              onChange={(event) => setEnd(Math.max(start + 0.05, Number(event.target.value)))}
            />
          </div>
          <div>
            <label className="label">Volume ×{gain.toFixed(2)}</label>
            <input type="range" min={0} max={2} step={0.01} value={gain} className="w-full accent-sky-500" onChange={(event) => setGain(Number(event.target.value))} />
          </div>
        </div>
        <p className="text-[10px] text-slate-500">
          {selected
            ? `${selected.duration.toFixed(2)}s · ${selected.buffer.sampleRate} Hz · ${selected.buffer.numberOfChannels} channel(s). Export writes a real 16-bit PCM WAV of the trimmed region at the chosen volume.`
            : 'Import a sound or generate one to begin.'}
        </p>
      </section>
    </div>
  );
}
