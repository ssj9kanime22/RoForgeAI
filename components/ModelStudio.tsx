'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { useApp } from '@/app/providers';
import { api, download, downloadText } from '@/lib/client';

interface PartMeta {
  id: string;
  name: string;
  shape: 'Block' | 'Ball' | 'Cylinder' | 'Wedge' | 'Mesh';
  color: string;
  material: 'Plastic' | 'SmoothPlastic' | 'Neon' | 'Metal' | 'Wood' | 'Glass';
  anchored: boolean;
}

const SHAPES = ['Block', 'Ball', 'Cylinder', 'Wedge'] as const;
const MATERIALS = ['Plastic', 'SmoothPlastic', 'Neon', 'Metal', 'Wood', 'Glass'] as const;

function geometryFor(shape: PartMeta['shape']): THREE.BufferGeometry {
  switch (shape) {
    case 'Ball':
      return new THREE.SphereGeometry(0.5, 32, 24);
    case 'Cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
    case 'Wedge':
      return new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0);
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

function materialFor(meta: PartMeta): THREE.MeshStandardMaterial {
  const color = new THREE.Color(meta.color);
  const material = new THREE.MeshStandardMaterial({ color });
  if (meta.material === 'Neon') {
    material.emissive = color;
    material.emissiveIntensity = 0.9;
  }
  if (meta.material === 'Metal') {
    material.metalness = 0.9;
    material.roughness = 0.25;
  }
  if (meta.material === 'Glass') {
    material.transparent = true;
    material.opacity = 0.45;
  }
  if (meta.material === 'Wood') {
    material.roughness = 0.85;
  }
  if (meta.material === 'SmoothPlastic') {
    material.roughness = 0.35;
  }
  return material;
}

function hex(value: string) {
  return `#${value}`;
}

export default function ModelStudio() {
  const { toast, activeProject } = useApp();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const objectsRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const [parts, setParts] = useState<PartMeta[]>([
    { id: 'p1', name: 'Baseplate', shape: 'Block', color: '#1f2937', material: 'SmoothPlastic', anchored: true },
  ]);
  const [selectedId, setSelectedId] = useState<string>('p1');
  const [aiPrompt, setAiPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState({ objects: 1, triangles: 12 });

  const selected = parts.find((part) => part.id === selectedId) ?? null;

  // --- scene bootstrap -----------------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060c1c');
    scene.fog = new THREE.Fog('#060c1c', 24, 70);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
    camera.position.set(8, 7, 12);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const grid = new THREE.GridHelper(40, 40, 0x2b4d80, 0x14233f);
    scene.add(grid);
    scene.add(new THREE.AmbientLight(0x8fb4ff, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(9, 14, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x3b82f6, 1.4);
    rim.position.set(-8, 6, -9);
    scene.add(rim);

    // orbit / pan / zoom controls (custom, no extra dependency)
    let dragging: 'orbit' | 'pan' | null = null;
    let lastX = 0;
    let lastY = 0;
    const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(new THREE.Vector3(0, 0, 0)));
    const target = new THREE.Vector3(0, 0, 0);
    const applyCamera = () => {
      const offset = new THREE.Vector3().setFromSpherical(spherical);
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
    };

    const onPointerDown = (event: PointerEvent) => {
      dragging = event.button === 2 || event.shiftKey ? 'pan' : 'orbit';
      lastX = event.clientX;
      lastY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      if (dragging === 'orbit') {
        spherical.theta -= dx * 0.006;
        spherical.phi = Math.max(0.08, Math.min(Math.PI - 0.08, spherical.phi - dy * 0.006));
      } else {
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0).multiplyScalar(-dx * 0.012);
        const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1).multiplyScalar(dy * 0.012);
        target.add(right).add(up);
      }
      applyCamera();
    };
    const onPointerUp = (event: PointerEvent) => {
      dragging = null;
      if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      spherical.radius = Math.max(2.5, Math.min(80, spherical.radius * (1 + Math.sign(event.deltaY) * 0.09)));
      applyCamera();
    };
    const onContext = (event: MouseEvent) => event.preventDefault();

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContext);

    // click to select
    const raycaster = new THREE.Raycaster();
    const onClick = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([...objectsRef.current.values()], false);
      if (hits[0]) {
        const hit = hits[0].object as THREE.Mesh;
        const meta = partsRef.current.find((part) => objectsRef.current.get(part.id) === hit);
        if (meta) setSelectedId(meta.id);
      }
    };
    renderer.domElement.addEventListener('click', onClick);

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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContext);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const partsRef = useRef(parts);
  useEffect(() => {
    partsRef.current = parts;
  }, [parts]);

  // --- sync parts to scene -------------------------------------------------
  const syncScene = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const objects = objectsRef.current;
    const seen = new Set<string>();
    for (const part of parts) {
      seen.add(part.id);
      let mesh = objects.get(part.id);
      if (!mesh) {
        mesh = new THREE.Mesh(geometryFor(part.shape), materialFor(part));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.partId = part.id;
        mesh.position.set(0, 0.5, 0);
        scene.add(mesh);
        objects.set(part.id, mesh);
      }
      const currentGeometry = mesh.geometry.type;
      const wanted = geometryFor(part.shape).type;
      if (currentGeometry !== wanted) {
        mesh.geometry.dispose();
        mesh.geometry = geometryFor(part.shape);
      }
      mesh.material = materialFor(part);
      mesh.name = part.name;
      mesh.userData.shape = part.shape;
    }
    for (const [id, mesh] of objects) {
      if (!seen.has(id)) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        objects.delete(id);
      }
    }
    let triangles = 0;
    for (const mesh of objects.values()) {
      const index = mesh.geometry.getIndex();
      const position = mesh.geometry.getAttribute('position');
      triangles += index ? index.count / 3 : position.count / 3;
    }
    setStats({ objects: objects.size, triangles: Math.round(triangles) });
  }, [parts]);

  useEffect(() => {
    syncScene();
  }, [syncScene]);

  function addPart(shape: PartMeta['shape']) {
    const id = `p${Date.now().toString(36)}`;
    const part: PartMeta = {
      id,
      name: `${shape}${parts.length + 1}`,
      shape,
      color: '#3b82f6',
      material: 'SmoothPlastic',
      anchored: false,
    };
    setParts((current) => [...current, part]);
    setSelectedId(id);
  }

  function updatePart(patch: Partial<PartMeta>) {
    if (!selectedId) return;
    setParts((current) => current.map((part) => (part.id === selectedId ? { ...part, ...patch } : part)));
  }

  function updateTransform(axis: 'position' | 'rotation' | 'scale', index: 0 | 1 | 2, value: number) {
    const mesh = objectsRef.current.get(selectedId);
    if (!mesh) return;
    const vector = mesh[axis] as THREE.Vector3;
    vector.setComponent(index, value);
    setParts((current) => [...current]);
    syncScene();
  }

  function deleteSelected() {
    if (!selectedId) return;
    setParts((current) => current.filter((part) => part.id !== selectedId));
    setSelectedId(parts.find((part) => part.id !== selectedId)?.id ?? '');
  }

  // --- import / export -----------------------------------------------------
  async function importModel(file: File) {
    const scene = sceneRef.current;
    if (!scene) return;
    const text = await file.text();
    try {
      let root: THREE.Object3D | null = null;
      if (file.name.endsWith('.obj')) {
        root = new OBJLoader().parse(text);
      } else {
        root = await new Promise<THREE.Object3D>((resolve, reject) => {
          new GLTFLoader().parse(text, '', (gltf) => resolve(gltf.scene), reject);
        });
      }
      const id = `m${Date.now().toString(36)}`;
      const meta: PartMeta = { id, name: file.name.replace(/\.[^.]+$/, ''), shape: 'Mesh', color: '#60a5fa', material: 'SmoothPlastic', anchored: true };
      root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      scene.add(root);
      const holder = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.001, 0.001));
      holder.add(root);
      holder.userData.partId = id;
      objectsRef.current.set(id, holder);
      setParts((current) => [...current, meta]);
      setSelectedId(id);
      toast(`Imported ${file.name}`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Import failed', 'error');
    }
  }

  async function exportGlb() {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();
    for (const mesh of objectsRef.current.values()) group.add(mesh.clone());
    const exporter = new GLTFExporter();
    const result = await exporter.parseAsync(group, { binary: true });
    const blob = new Blob([result as ArrayBuffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'roforge-model.glb';
    anchor.click();
    URL.revokeObjectURL(url);
    toast('Exported GLB — import it into Studio with the 3D Importer', 'success');
  }

  function exportObj() {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();
    for (const mesh of objectsRef.current.values()) group.add(mesh.clone());
    downloadText('roforge-model.obj', new OBJExporter().parse(group));
  }

  /** Real Roblox model XML for the primitive parts in this scene. */
  function exportRbxmx() {
    const esc = (value: string) => value.replace(/[<>&"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[char] ?? char);
    const items = parts
      .filter((part) => part.shape !== 'Mesh')
      .map((part) => {
        const mesh = objectsRef.current.get(part.id);
        const size = mesh ? mesh.scale : new THREE.Vector3(1, 1, 1);
        const position = mesh ? mesh.position : new THREE.Vector3();
        const color = new THREE.Color(part.color);
        const className = part.shape === 'Ball' ? 'Part' : part.shape === 'Cylinder' ? 'Part' : 'Part';
        const shape = part.shape === 'Ball' ? 'Ball' : part.shape === 'Cylinder' ? 'Cylinder' : part.shape === 'Wedge' ? 'Wedge' : 'Block';
        return `  <Item class="${className}" referent="RBX${part.id}">
    <Properties>
      <string name="Name">${esc(part.name)}</string>
      <Vector3 name="size"><X>${size.x.toFixed(3)}</X><Y>${size.y.toFixed(3)}</Y><Z>${size.z.toFixed(3)}</Z></Vector3>
      <CoordinateFrame name="CFrame"><X>${position.x.toFixed(3)}</X><Y>${position.y.toFixed(3)}</Y><Z>${position.z.toFixed(3)}</Z><R00>1</R00><R01>0</R01><R02>0</R02><R10>0</R10><R11>1</R11><R12>0</R12><R20>0</R20><R21>0</R21><R22>1</R22></CoordinateFrame>
      <token name="shape">${['Block', 'Ball', 'Cylinder', 'Wedge'].indexOf(shape)}</token>
      <Color3uint8 name="Color3uint8">${Math.round(color.r * 255)}${Math.round(color.g * 255)}${Math.round(color.b * 255)}</Color3uint8>
      <bool name="Anchored">${part.anchored ? 'true' : 'false'}</bool>
      <token name="Material">${['Plastic', 'SmoothPlastic', 'Neon', 'Metal', 'Wood', 'Glass'].indexOf(part.material)}</token>
    </Properties>
  </Item>`;
      })
      .join('\n');
    const xml = `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">
<Meta name="ExplicitAutoJoints">true</Meta>
<Item class="Model" referent="RBXModel">
  <Properties>
    <string name="Name">RoForgeModel</string>
  </Properties>
${items}
</Item>
</roblox>`;
    downloadText('roforge-model.rbxmx', xml);
    toast(`Exported ${parts.filter((part) => part.shape !== 'Mesh').length} parts as Roblox model XML`, 'success');
  }

  async function aiBuild() {
    if (!aiPrompt.trim()) {
      toast('Describe the model first', 'error');
      return;
    }
    setBusy(true);
    try {
      const response = await api<{ text: string }>('/api/ai', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'json',
          system:
            'You convert model descriptions into primitive part lists for a Roblox 3D editor. Reply with JSON only: {"parts":[{"name":"string","shape":"Block|Ball|Cylinder|Wedge","size":[x,y,z],"position":[x,y,z],"rotation":[x,y,z],"color":"#rrggbb","material":"Plastic|SmoothPlastic|Neon|Metal|Wood|Glass","anchored":true}]}. Use studs, keep parts aligned, 6-20 parts.',
          prompt: aiPrompt,
        }),
      });
      const jsonText = response.text.slice(response.text.indexOf('{'), response.text.lastIndexOf('}') + 1);
      const parsed = JSON.parse(jsonText) as { parts: Array<Record<string, unknown>> };
      if (!parsed.parts?.length) throw new Error('The model returned no parts');
      const created: PartMeta[] = [];
      for (const [index, raw] of parsed.parts.entries()) {
        const id = `a${Date.now().toString(36)}${index}`;
        const shape = (String(raw.shape ?? 'Block') as PartMeta['shape']) ?? 'Block';
        const meta: PartMeta = {
          id,
          name: String(raw.name ?? `Part${index + 1}`),
          shape: SHAPES.includes(shape as (typeof SHAPES)[number]) ? shape : 'Block',
          color: typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : '#3b82f6',
          material: (MATERIALS.includes(String(raw.material) as (typeof MATERIALS)[number]) ? raw.material : 'SmoothPlastic') as PartMeta['material'],
          anchored: raw.anchored !== false,
        };
        created.push(meta);
        setParts((current) => [...current, meta]);
        await new Promise((resolve) => setTimeout(resolve, 0));
        const mesh = objectsRef.current.get(id);
        const size = Array.isArray(raw.size) ? (raw.size as number[]) : [1, 1, 1];
        const position = Array.isArray(raw.position) ? (raw.position as number[]) : [0, 1, 0];
        const rotation = Array.isArray(raw.rotation) ? (raw.rotation as number[]) : [0, 0, 0];
        if (mesh) {
          mesh.scale.set(size[0] ?? 1, size[1] ?? 1, size[2] ?? 1);
          mesh.position.set(position[0] ?? 0, position[1] ?? 1, position[2] ?? 0);
          mesh.rotation.set(
            THREE.MathUtils.degToRad(rotation[0] ?? 0),
            THREE.MathUtils.degToRad(rotation[1] ?? 0),
            THREE.MathUtils.degToRad(rotation[2] ?? 0),
          );
        }
      }
      syncScene();
      toast(`Built ${created.length} parts from your description`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'AI build failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  const mesh = objectsRef.current.get(selectedId);
  const transform = useMemo(
    () => ({
      position: mesh ? mesh.position.toArray().map((value) => Number(value.toFixed(2))) : [0, 0, 0],
      rotation: mesh ? mesh.rotation.toArray().slice(0, 3).map((value) => Math.round(THREE.MathUtils.radToDeg(Number(value)))) : [0, 0, 0],
      scale: mesh ? mesh.scale.toArray().map((value) => Number(value.toFixed(2))) : [1, 1, 1],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mesh, selectedId, parts],
  );

  return (
    <div className="grid gap-3 xl:grid-cols-[240px_1fr_260px]">
      <section className="panel space-y-2 p-3">
        <h2 className="text-xs font-semibold text-slate-100">Hierarchy</h2>
        <div className="max-h-64 space-y-1 overflow-auto">
          {parts.map((part) => (
            <button
              key={part.id}
              className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] ${
                part.id === selectedId ? 'bg-sky-500/20 text-sky-100' : 'text-slate-300 hover:bg-sky-500/10'
              }`}
              onClick={() => setSelectedId(part.id)}
            >
              <span className="text-[9px] text-slate-500">{part.shape}</span>
              <span className="truncate">{part.name}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1">
          {SHAPES.map((shape) => (
            <button key={shape} className="btn btn-ghost py-1 text-[10px]" onClick={() => addPart(shape)}>
              + {shape}
            </button>
          ))}
        </div>
        <label className="btn btn-ghost block cursor-pointer py-1 text-center text-[10px]">
          Import OBJ / GLTF
          <input
            type="file"
            accept=".obj,.gltf,.glb,model/gltf+json,model/gltf-binary"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importModel(file);
            }}
          />
        </label>
        <div className="space-y-1 border-t border-sky-400/10 pt-2">
          <button className="btn btn-ghost w-full py-1 text-[10px]" onClick={() => void exportGlb()}>Export GLB</button>
          <button className="btn btn-ghost w-full py-1 text-[10px]" onClick={exportObj}>Export OBJ</button>
          <button className="btn btn-primary w-full py-1 text-[10px]" onClick={exportRbxmx}>Export Roblox .rbxmx</button>
        </div>
        <p className="text-[9px] text-slate-500">
          {stats.objects} objects · {stats.triangles} triangles · {activeProject ? activeProject.name : 'no project selected'}
        </p>
      </section>

      <section className="panel overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-sky-400/10 px-3 py-1.5 text-[10px] text-slate-400">
          <span>Drag: orbit</span>
          <span>Shift/right-drag: pan</span>
          <span>Wheel: zoom</span>
          <span className="ml-auto">Click a part to select</span>
        </div>
        <div ref={mountRef} className="h-[62vh] w-full" />
      </section>

      <section className="panel space-y-2 p-3">
        <h2 className="text-xs font-semibold text-slate-100">Properties</h2>
        {selected ? (
          <div className="space-y-2">
            <div>
              <label className="label">Name</label>
              <input className="input py-1 text-[11px]" value={selected.name} onChange={(event) => updatePart({ name: event.target.value })} />
            </div>
            <div>
              <label className="label">Colour</label>
              <input type="color" className="input h-8 py-0" value={selected.color} onChange={(event) => updatePart({ color: event.target.value })} />
            </div>
            <div>
              <label className="label">Material</label>
              <select className="input py-1 text-[11px]" value={selected.material} onChange={(event) => updatePart({ material: event.target.value as PartMeta['material'] })}>
                {MATERIALS.map((material) => (
                  <option key={material} value={material}>{material}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-1 text-[10px] text-slate-400">
              <input type="checkbox" className="accent-sky-500" checked={selected.anchored} onChange={(event) => updatePart({ anchored: event.target.checked })} />
              Anchored
            </label>
            {(['position', 'rotation', 'scale'] as const).map((axis) => (
              <div key={axis}>
                <label className="label">{axis}</label>
                <div className="grid grid-cols-3 gap-1">
                  {[0, 1, 2].map((index) => (
                    <input
                      key={index}
                      type="number"
                      step={axis === 'rotation' ? 15 : 0.25}
                      className="input py-1 text-[10px]"
                      value={transform[axis][index] ?? 0}
                      onChange={(event) => updateTransform(axis, index as 0 | 1 | 2, Number(event.target.value))}
                    />
                  ))}
                </div>
              </div>
            ))}
            <button className="btn btn-ghost w-full py-1 text-[10px] text-red-300" onClick={deleteSelected}>Delete part</button>
          </div>
        ) : (
          <p className="text-[10px] text-slate-500">Select a part in the viewport or hierarchy.</p>
        )}

        <div className="border-t border-sky-400/10 pt-2">
          <label className="label">AI model build</label>
          <textarea
            className="input h-16 text-[10px]"
            placeholder="A sci-fi sword with a glowing blue blade, metal guard and dark handle"
            value={aiPrompt}
            onChange={(event) => setAiPrompt(event.target.value)}
          />
          <button className="btn btn-primary mt-1 w-full py-1 text-[10px]" disabled={busy} onClick={() => void aiBuild()}>
            {busy ? 'Building…' : 'Generate parts'}
          </button>
          <p className="mt-1 text-[9px] text-slate-500">
            Parts are real primitives you can edit, export as .rbxmx for Studio, or as GLB/OBJ. Mesh generation needs an
            external mesh service; RoForge will not claim a mesh exists when it does not.
          </p>
        </div>
      </section>
    </div>
  );
}
