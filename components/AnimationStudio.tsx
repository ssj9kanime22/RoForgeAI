'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useApp } from '@/app/providers';
import { api, downloadText } from '@/lib/client';

type Joint = 'root' | 'torso' | 'head' | 'armL' | 'armR' | 'legL' | 'legR';
const JOINTS: Joint[] = ['root', 'torso', 'head', 'armL', 'armR', 'legL', 'legR'];

interface Keyframe {
  time: number; // seconds
  pose: Record<Joint, [number, number, number]>; // degrees
}

const REST: Record<Joint, [number, number, number]> = {
  root: [0, 0, 0],
  torso: [0, 0, 0],
  head: [0, 0, 0],
  armL: [0, 0, 10],
  armR: [0, 0, -10],
  legL: [0, 0, 0],
  legR: [0, 0, 0],
};

function lerpPose(a: Keyframe, b: Keyframe, t: number): Record<Joint, [number, number, number]> {
  const result = {} as Record<Joint, [number, number, number]>;
  const span = b.time - a.time || 1;
  const ratio = Math.max(0, Math.min(1, (t - a.time) / span));
  for (const joint of JOINTS) {
    const from = a.pose[joint] ?? REST[joint];
    const to = b.pose[joint] ?? REST[joint];
    result[joint] = [
      from[0] + (to[0] - from[0]) * ratio,
      from[1] + (to[1] - from[1]) * ratio,
      from[2] + (to[2] - from[2]) * ratio,
    ];
  }
  return result;
}

export default function AnimationStudio() {
  const { toast } = useApp();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const jointsRef = useRef<Record<string, THREE.Object3D>>({});
  const [duration, setDuration] = useState(1.6);
  const [keyframes, setKeyframes] = useState<Keyframe[]>([
    { time: 0, pose: REST },
    { time: 0.8, pose: { ...REST, armL: [0, 0, 70], armR: [0, 0, -70], head: [0, 0, 0] } },
    { time: 1.6, pose: REST },
  ]);
  const [selectedTime, setSelectedTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);

  // scene
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060c1c');
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 1.6, 7);
    camera.lookAt(0, 1.1, 0);
    scene.add(new THREE.AmbientLight(0x9dc0ff, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(4, 8, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x3b82f6, 1.2);
    rim.position.set(-5, 4, -6);
    scene.add(rim);
    scene.add(new THREE.GridHelper(10, 10, 0x1f3a63, 0x122240));

    const skin = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    const root = new THREE.Group();
    root.position.set(0, 0, 0);
    scene.add(root);

    const torso = new THREE.Group();
    torso.position.set(0, 1.35, 0);
    root.add(torso);
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.42), skin);
    torso.add(torsoMesh);

    const head = new THREE.Group();
    head.position.set(0, 0.72, 0);
    torso.add(head);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.4 })));

    const armL = new THREE.Group();
    armL.position.set(-0.53, 0.34, 0);
    torso.add(armL);
    const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.82, 0.26), dark);
    armLMesh.position.set(0, -0.4, 0);
    armL.add(armLMesh);

    const armR = new THREE.Group();
    armR.position.set(0.53, 0.34, 0);
    torso.add(armR);
    const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.82, 0.26), dark);
    armRMesh.position.set(0, -0.4, 0);
    armR.add(armRMesh);

    const legL = new THREE.Group();
    legL.position.set(-0.2, -0.48, 0);
    torso.add(legL);
    const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), dark);
    legLMesh.position.set(0, -0.45, 0);
    legL.add(legLMesh);

    const legR = new THREE.Group();
    legR.position.set(0.2, -0.48, 0);
    torso.add(legR);
    const legRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), dark);
    legRMesh.position.set(0, -0.45, 0);
    legR.add(legRMesh);

    jointsRef.current = { root, torso, head, armL, armR, legL, legR };

    const resize = () => {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  const applyPose = useCallback((pose: Record<Joint, [number, number, number]>) => {
    for (const joint of JOINTS) {
      const object = jointsRef.current[joint];
      if (!object) continue;
      const [x, y, z] = pose[joint] ?? REST[joint];
      object.rotation.set(THREE.MathUtils.degToRad(x), THREE.MathUtils.degToRad(y), THREE.MathUtils.degToRad(z));
    }
  }, []);

  const sorted = useMemo(() => [...keyframes].sort((a, b) => a.time - b.time), [keyframes]);
  const poseAt = useCallback(
    (time: number) => {
      if (sorted.length === 0) return REST;
      if (time <= sorted[0].time) return sorted[0].pose;
      if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].pose;
      for (let index = 0; index < sorted.length - 1; index += 1) {
        if (time >= sorted[index].time && time <= sorted[index + 1].time) {
          return lerpPose(sorted[index], sorted[index + 1], time);
        }
      }
      return sorted[0].pose;
    },
    [sorted],
  );

  useEffect(() => {
    applyPose(poseAt(selectedTime));
  }, [selectedTime, poseAt, applyPose]);

  // playback
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now() - selectedTime * 1000;
    const step = () => {
      const now = (performance.now() - start) / 1000;
      const time = now % duration;
      setSelectedTime(Number(time.toFixed(2)));
      applyPose(poseAt(time));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration, poseAt, applyPose, selectedTime]);

  function captureKeyframe() {
    const pose = { ...poseAt(selectedTime) };
    setKeyframes((current) => {
      const others = current.filter((frame) => Math.abs(frame.time - selectedTime) > 0.02);
      return [...others, { time: Number(selectedTime.toFixed(2)), pose }];
    });
    toast(`Keyframe captured at ${selectedTime.toFixed(2)}s`, 'success');
  }

  function setJoint(joint: Joint, axis: number, value: number) {
    const pose = { ...poseAt(selectedTime) };
    const current = [...(pose[joint] ?? REST[joint])] as [number, number, number];
    current[axis] = value;
    pose[joint] = current;
    setKeyframes((frames) => {
      const others = frames.filter((frame) => Math.abs(frame.time - selectedTime) > 0.02);
      return [...others, { time: Number(selectedTime.toFixed(2)), pose }].sort((a, b) => a.time - b.time);
    });
    applyPose(pose);
  }

  async function aiAnimate() {
    if (!prompt.trim()) {
      toast('Describe the animation', 'error');
      return;
    }
    setBusy(true);
    try {
      const response = await api<{ text: string }>('/api/ai', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'json',
          system:
            'You are a Roblox animation director. Reply with JSON only: {"duration":number,"keyframes":[{"time":number,"pose":{"root":[x,y,z],"torso":[x,y,z],"head":[x,y,z],"armL":[x,y,z],"armR":[x,y,z],"legL":[x,y,z],"legR":[x,y,z]}}]}. Angles are degrees, first keyframe time 0, last equals duration, 3-6 keyframes. Arm left/right rotate on Z for raising; legs rotate on X for walking.',
          prompt: `Animation: ${prompt}. Duration target ${duration}s.`,
        }),
      });
      const jsonText = response.text.slice(response.text.indexOf('{'), response.text.lastIndexOf('}') + 1);
      const parsed = JSON.parse(jsonText) as { duration?: number; keyframes?: Keyframe[] };
      if (!parsed.keyframes?.length) throw new Error('The model returned no keyframes');
      const frames = parsed.keyframes
        .map((frame) => ({ time: Number(frame.time ?? 0), pose: { ...REST, ...frame.pose } }))
        .sort((a, b) => a.time - b.time);
      setKeyframes(frames);
      setDuration(Number(parsed.duration ?? frames[frames.length - 1].time ?? 1.6));
      setSelectedTime(0);
      toast(`${frames.length} keyframes generated`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'AI animation failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  function exportAnimation() {
    const payload = {
      format: 'roforge-animation',
      version: 1,
      duration,
      keyframes: sorted.map((frame) => ({ time: frame.time, pose: frame.pose })),
    };
    downloadText('roforge-animation.json', JSON.stringify(payload, null, 2));
  }

  function exportPlaybackScript() {
    const lines = sorted.map((frame) => {
      const entries = JOINTS.map((joint) => {
        const [x, y, z] = frame.pose[joint] ?? REST[joint];
        return `${joint} = CFrame.Angles(math.rad(${x}), math.rad(${y}), math.rad(${z}))`;
      }).join(', ');
      return `\ttable.insert(keyframes, { time = ${frame.time}, pose = { ${entries} } })`;
    });
    const script = `-- RoForge generated animation playback (${duration}s loop)
-- Apply to a rig with Motor6D joints named: root, torso, head, armL, armR, legL, legR
local TweenService = game:GetService("TweenService")
local rig = script.Parent

local keyframes = {}
${lines.join('\n')}
table.sort(keyframes, function(a, b) return a.time < b.time end)

local function applyPose(pose)
\tfor jointName, cframe in pairs(pose) do
\t\tlocal joint = rig:FindFirstChild(jointName, true)
\t\tif joint and joint:IsA("Motor6D") then
\t\t\tjoint.C0 = joint.C0 * cframe
\t\tend
\tend
end

for index = 1, #keyframes do
\tlocal frame = keyframes[index]
\tlocal nextFrame = keyframes[index + 1] or keyframes[1]
\tapplyPose(frame.pose)
\ttask.wait(math.max(0.01, nextFrame.time - frame.time))
end
`;
    downloadText('RoForgeAnimation.server.lua', script);
    toast('Exported playback script — paste it under your rig in Studio', 'success');
  }

  return (
    <div className="grid gap-3 xl:grid-cols-[1fr_320px]">
      <section className="panel overflow-hidden p-0">
        <div ref={mountRef} className="h-[46vh] w-full" />
        <div className="border-t border-sky-400/10 p-2">
          <div className="flex items-center gap-2">
            <button className="btn btn-primary py-1 text-[10px]" onClick={() => setPlaying((value) => !value)}>
              {playing ? 'Pause' : 'Play'}
            </button>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.02}
              value={selectedTime}
              onChange={(event) => {
                setPlaying(false);
                setSelectedTime(Number(event.target.value));
              }}
              className="flex-1 accent-sky-500"
            />
            <span className="w-14 text-right text-[10px] text-slate-400">{selectedTime.toFixed(2)}s</span>
          </div>
          <div className="relative mt-2 h-12 rounded-lg border border-sky-400/10 bg-black/40">
            {sorted.map((frame) => (
              <button
                key={`${frame.time}-${frame.pose.armL[2]}`}
                className="absolute top-1 h-10 w-1.5 -translate-x-1/2 rounded bg-sky-400/80 hover:bg-cyan-300"
                style={{ left: `${(frame.time / Math.max(duration, 0.01)) * 100}%` }}
                title={`${frame.time.toFixed(2)}s`}
                onClick={() => {
                  setPlaying(false);
                  setSelectedTime(frame.time);
                }}
              />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-4">
            <button className="btn btn-ghost py-1 text-[10px]" onClick={captureKeyframe}>Capture keyframe</button>
            <button
              className="btn btn-ghost py-1 text-[10px]"
              onClick={() => {
                setKeyframes((current) => current.filter((frame) => Math.abs(frame.time - selectedTime) > 0.02));
                toast('Keyframe removed', 'success');
              }}
            >
              Delete keyframe
            </button>
            <button className="btn btn-ghost py-1 text-[10px]" onClick={exportAnimation}>Export JSON</button>
            <button className="btn btn-primary py-1 text-[10px]" onClick={exportPlaybackScript}>Export Luau</button>
          </div>
        </div>
      </section>

      <section className="panel space-y-2 p-3">
        <h2 className="text-xs font-semibold text-slate-100">Rig & keyframes</h2>
        <div className="flex items-center gap-2">
          <label className="label mb-0">Duration</label>
          <input
            type="number"
            step={0.1}
            min={0.2}
            max={30}
            className="input w-20 py-1 text-[10px]"
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
          />
          <span className="text-[10px] text-slate-500">{sorted.length} keyframes</span>
        </div>

        <div className="max-h-72 space-y-2 overflow-auto pr-1">
          {JOINTS.map((joint) => (
            <div key={joint}>
              <p className="text-[10px] font-medium text-slate-300">{joint}</p>
              <div className="grid grid-cols-3 gap-1">
                {[0, 1, 2].map((axis) => (
                  <input
                    key={axis}
                    type="number"
                    step={5}
                    className="input py-0.5 text-[10px]"
                    value={Math.round((poseAt(selectedTime)[joint] ?? REST[joint])[axis])}
                    onChange={(event) => setJoint(joint, axis, Number(event.target.value))}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-sky-400/10 pt-2">
          <label className="label">AI animation</label>
          <textarea
            className="input h-16 text-[10px]"
            placeholder="Confident idle breathing loop with a small head bob"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
          <button className="btn btn-primary mt-1 w-full py-1 text-[10px]" disabled={busy} onClick={() => void aiAnimate()}>
            {busy ? 'Generating…' : 'Generate keyframes'}
          </button>
          <p className="mt-1 text-[9px] leading-relaxed text-slate-500">
            Exports a real keyframe JSON plus a Luau playback script for Motor6D joints. Roblox&apos;s proprietary .rbxanim
            binary must be produced by Studio&apos;s Animation Editor; RoForge does not fake that file.
          </p>
        </div>
      </section>
    </div>
  );
}
