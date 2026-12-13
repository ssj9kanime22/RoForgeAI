import JSZip from 'jszip';
import { find, findOne, insert, newId, now, readTable, remove, update } from './store';
import { HttpError } from './auth';
import { starterFiles, ROBLOX_SERVICES, type TemplateFile } from './templates';
import type { FileVersion, MemoryEntry, Project, ProjectFile, ScriptType } from './types';

const FILES = 'projectFiles';
const VERSIONS = 'fileVersions';
const PROJECTS = 'projects';
const MEMORY = 'memory';

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'roforge-project'
  );
}

export function normalizePath(raw: string): string {
  const cleaned = String(raw ?? '')
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .trim();
  if (!cleaned) throw new HttpError('A file path is required', 422);
  if (cleaned.split('/').some((segment) => segment === '..' || segment === '.')) {
    throw new HttpError('Invalid file path', 422);
  }
  if (cleaned.length > 240) throw new HttpError('File path is too long', 422);
  return cleaned;
}

export function extensionFor(kind: ProjectFile['kind'], scriptType?: ScriptType): string {
  if (kind === 'script') {
    if (scriptType === 'ModuleScript') return '.luau';
    if (scriptType === 'LocalScript') return '.client.luau';
    return '.server.luau';
  }
  if (kind === 'json') return '.json';
  if (kind === 'ui') return '.ui.json';
  if (kind === 'animation') return '.anim.json';
  if (kind === 'model') return '.model.json';
  return '';
}

export function assertProject(userId: string, projectId: string): Project {
  const project = findOne<Project>(PROJECTS, (p) => p.id === projectId && p.userId === userId);
  if (!project) throw new HttpError('Project not found', 404);
  return project;
}

export function getProject(userId: string, projectId: string): Project {
  return assertProject(userId, projectId);
}

export function listProjects(userId: string): (Project & { fileCount: number })[] {
  const projects = find<Project>(PROJECTS, (p) => p.userId === userId && !p.archived);
  const files = readTable<ProjectFile>(FILES);
  return projects
    .map((project) => ({
      ...project,
      fileCount: files.filter((file) => file.projectId === project.id).length,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createProject(
  userId: string,
  input: { name: string; description?: string; genre?: string; color?: string; template?: string },
): Project {
  const name = (input.name || '').trim();
  if (!name) throw new HttpError('Project name is required', 422);
  const project: Project = {
    id: newId('prj'),
    userId,
    name,
    description: input.description ?? '',
    genre: input.genre ?? 'Simulator',
    color: input.color ?? '#3b82f6',
    createdAt: now(),
    updatedAt: now(),
    archived: false,
  };
  insert(PROJECTS, project);

  if (input.template !== 'empty') {
    for (const file of starterFiles(name, project.genre)) {
      insertProjectFile(project.id, file);
    }
  }
  insert<MemoryEntry>(MEMORY, {
    id: newId('mem'),
    projectId: project.id,
    kind: 'architecture',
    content: `Project "${name}" created as a ${project.genre} experience. Starter systems: player data (DataStore), server-authoritative currency, HUD, bootstrap scripts.`,
    createdAt: now(),
    updatedAt: now(),
  });
  return project;
}

export function updateProject(userId: string, projectId: string, patch: Partial<Project>): Project {
  assertProject(userId, projectId);
  const allowed: Partial<Project> = {};
  for (const key of ['name', 'description', 'genre', 'color', 'archived'] as const) {
    if (key in patch) (allowed as Record<string, unknown>)[key] = patch[key];
  }
  allowed.updatedAt = now();
  return update<Project>(PROJECTS, projectId, allowed) as Project;
}

export function deleteProject(userId: string, projectId: string): void {
  assertProject(userId, projectId);
  remove(PROJECTS, (p) => p.id === projectId);
  remove<ProjectFile>(FILES, (f) => f.projectId === projectId);
  remove<FileVersion>(VERSIONS, (v) => v.projectId === projectId);
  remove<MemoryEntry>(MEMORY, (m) => m.projectId === projectId);
  remove<{ projectId?: string }>('chats', (c) => c.projectId === projectId);
  remove<{ projectId?: string }>('tasks', (t) => t.projectId === projectId);
}

export function listFiles(projectId: string): ProjectFile[] {
  return readTable<ProjectFile>(FILES)
    .filter((file) => file.projectId === projectId)
    .sort((a, b) => a.path.localeCompare(b.path));
}

export function getFile(projectId: string, path: string): ProjectFile | undefined {
  const normalized = normalizePath(path);
  return findOne<ProjectFile>(FILES, (file) => file.projectId === projectId && file.path === normalized);
}

export function getFileById(userId: string, fileId: string): ProjectFile {
  const file = findOne<ProjectFile>(FILES, (f) => f.id === fileId);
  if (!file) throw new HttpError('File not found', 404);
  assertProject(userId, file.projectId);
  return file;
}

export function insertProjectFile(
  projectId: string,
  input: TemplateFile | { path: string; content: string; kind?: ProjectFile['kind']; scriptType?: ScriptType },
): ProjectFile {
  const path = normalizePath(input.path);
  if (getFile(projectId, path)) throw new HttpError(`"${path}" already exists`, 409);
  const kind: ProjectFile['kind'] =
    input.kind ?? (input.scriptType ? 'script' : path.endsWith('.json') ? 'json' : 'script');
  const file: ProjectFile = {
    id: newId('fil'),
    projectId,
    path,
    kind,
    scriptType: input.scriptType,
    content: input.content ?? '',
    createdAt: now(),
    updatedAt: now(),
    version: 1,
  };
  insert(FILES, file);
  touchProject(projectId);
  return file;
}

export function createFolder(projectId: string, path: string): ProjectFile {
  const normalized = normalizePath(path);
  if (getFile(projectId, normalized)) throw new HttpError('That path already exists', 409);
  const folder: ProjectFile = {
    id: newId('fld'),
    projectId,
    path: normalized,
    kind: 'folder',
    content: '',
    createdAt: now(),
    updatedAt: now(),
    version: 1,
  };
  insert(FILES, folder);
  touchProject(projectId);
  return folder;
}

export function saveFile(
  fileId: string,
  content: string,
  options: { label?: string; scriptType?: ScriptType } = {},
): ProjectFile {
  const existing = findOne<ProjectFile>(FILES, (f) => f.id === fileId);
  if (!existing) throw new HttpError('File not found', 404);
  if (existing.content === content && existing.scriptType === (options.scriptType ?? existing.scriptType)) {
    return existing;
  }
  insert<FileVersion>(VERSIONS, {
    id: newId('ver'),
    fileId,
    projectId: existing.projectId,
    content: existing.content,
    label: options.label ?? 'Autosave',
    createdAt: now(),
  });
  const next = update<ProjectFile>(FILES, fileId, {
    content,
    scriptType: options.scriptType ?? existing.scriptType,
    updatedAt: now(),
    version: existing.version + 1,
  }) as ProjectFile;
  touchProject(existing.projectId);
  return next;
}

export function writePath(
  projectId: string,
  path: string,
  content: string,
  scriptType?: ScriptType,
): ProjectFile {
  const existing = getFile(projectId, path);
  if (existing) {
    return saveFile(existing.id, content, { label: 'AI edit', scriptType: scriptType ?? existing.scriptType });
  }
  return insertProjectFile(projectId, { path, content, scriptType, kind: scriptType ? 'script' : undefined });
}

export function deletePath(projectId: string, path: string): number {
  const normalized = normalizePath(path);
  const matches = find<ProjectFile>(
    FILES,
    (file) => file.projectId === projectId && (file.path === normalized || file.path.startsWith(`${normalized}/`)),
  );
  if (!matches.length) throw new HttpError('Path not found', 404);
  for (const file of matches) {
    remove(FILES, (row) => row.id === file.id);
    remove<FileVersion>(VERSIONS, (row) => row.fileId === file.id);
  }
  touchProject(projectId);
  return matches.length;
}

export function renamePath(projectId: string, from: string, to: string): number {
  const source = normalizePath(from);
  const target = normalizePath(to);
  if (getFile(projectId, target)) throw new HttpError('Target path already exists', 409);
  const matches = find<ProjectFile>(
    FILES,
    (file) => file.projectId === projectId && (file.path === source || file.path.startsWith(`${source}/`)),
  );
  if (!matches.length) throw new HttpError('Path not found', 404);
  for (const file of matches) {
    const nextPath = file.path === source ? target : `${target}${file.path.slice(source.length)}`;
    update<ProjectFile>(FILES, file.id, { path: nextPath, updatedAt: now() });
  }
  touchProject(projectId);
  return matches.length;
}

export function listVersions(fileId: string): FileVersion[] {
  return find<FileVersion>(VERSIONS, (v) => v.fileId === fileId).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function restoreVersion(fileId: string, versionId: string): ProjectFile {
  const version = findOne<FileVersion>(VERSIONS, (v) => v.id === versionId && v.fileId === fileId);
  if (!version) throw new HttpError('Version not found', 404);
  return saveFile(fileId, version.content, { label: 'Restored version' });
}

export function touchProject(projectId: string): void {
  update<Project>(PROJECTS, projectId, { updatedAt: now() });
}

export interface TreeNode {
  name: string;
  path: string;
  kind: ProjectFile['kind'];
  id?: string;
  scriptType?: ScriptType;
  children: TreeNode[];
}

export function buildTree(files: ProjectFile[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const index = new Map<string, TreeNode>();

  const ensure = (segments: string[], kind: ProjectFile['kind'], meta?: ProjectFile): TreeNode => {
    let current = roots;
    let path = '';
    let node: TreeNode | undefined;
    for (let i = 0; i < segments.length; i += 1) {
      path = path ? `${path}/${segments[i]}` : segments[i];
      let found = index.get(path);
      if (!found) {
        found = {
          name: segments[i],
          path,
          kind: i === segments.length - 1 ? kind : 'folder',
          id: meta?.id,
          scriptType: i === segments.length - 1 ? meta?.scriptType : undefined,
          children: [],
        };
        index.set(path, found);
        current.push(found);
      }
      if (i === segments.length - 1 && meta) {
        found.kind = kind;
        found.id = meta.id;
        found.scriptType = meta.scriptType;
      }
      current = found.children;
      node = found;
    }
    return node!;
  };

  for (const file of files) {
    ensure(file.path.split('/'), file.kind, file);
  }

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.kind === 'folder' && b.kind !== 'folder') return -1;
      if (b.kind === 'folder' && a.kind !== 'folder') return 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((node) => sortNodes(node.children));
  };
  sortNodes(roots);
  return roots;
}

export function projectMemory(projectId: string): MemoryEntry[] {
  return find<MemoryEntry>(MEMORY, (m) => m.projectId === projectId).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function addMemory(projectId: string, kind: MemoryEntry['kind'], content: string): MemoryEntry {
  const entry: MemoryEntry = {
    id: newId('mem'),
    projectId,
    kind,
    content: content.trim().slice(0, 4000),
    createdAt: now(),
    updatedAt: now(),
  };
  insert(MEMORY, entry);
  return entry;
}

export function updateMemory(projectId: string, id: string, content: string): MemoryEntry {
  const existing = findOne<MemoryEntry>(MEMORY, (m) => m.id === id && m.projectId === projectId);
  if (!existing) throw new HttpError('Memory entry not found', 404);
  return update<MemoryEntry>(MEMORY, id, { content, updatedAt: now() }) as MemoryEntry;
}

export function deleteMemory(projectId: string, id: string): void {
  remove<MemoryEntry>(MEMORY, (m) => m.id === id && m.projectId === projectId);
}

/** Rojo-compatible project tree, so exported code opens in any Rojo workflow. */
function rojoTree(files: ProjectFile[]): Record<string, unknown> {
  const root: Record<string, any> = {};
  const ensure = (segments: string[]) => {
    let node = root;
    for (const segment of segments) {
      node[segment] = node[segment] ?? {};
      node = node[segment];
    }
    return node;
  };
  for (const file of files) {
    if (file.kind === 'folder') continue;
    const segments = file.path.split('/');
    const fileName = segments.pop()!;
    const parent = ensure(segments);
    const baseName = fileName.replace(/\.(server|client)\.luau$|\.luau$|\.json$/, '');
    parent[baseName] = { $path: `${segments.join('/')}/${fileName}` };
  }
  return root;
}

export async function exportProjectZip(project: Project): Promise<{ fileName: string; data: Buffer }> {
  const files = listFiles(project.id);
  const memory = projectMemory(project.id);
  const zip = new JSZip();
  const root = zip.folder(slugify(project.name))!;

  root.file(
    'project.json',
    JSON.stringify(
      {
        format: 'roforge-project',
        version: 1,
        exportedAt: now(),
        project: {
          name: project.name,
          description: project.description,
          genre: project.genre,
          color: project.color,
        },
        files: files.map((file) => ({
          path: file.path,
          kind: file.kind,
          scriptType: file.scriptType,
          content: file.content,
        })),
        memory: memory.map((entry) => ({ kind: entry.kind, content: entry.content })),
      },
      null,
      2,
    ),
  );

  for (const file of files) {
    if (file.kind === 'folder') continue;
    root.file(`src/${file.path}${extensionFor(file.kind, file.scriptType)}`, file.content);
  }

  const services: Record<string, unknown> = {};
  for (const service of ROBLOX_SERVICES) {
    services[service] = { $className: service === 'StarterPlayerScripts' ? 'StarterPlayer' : service };
  }
  root.file(
    'default.project.json',
    JSON.stringify(
      {
        name: project.name,
        tree: {
          $className: 'DataModel',
          ...Object.fromEntries(
            ROBLOX_SERVICES.map((service) => [
              service,
              { $className: service, $path: `src/${service}` },
            ]),
          ),
          _roforge: { services },
        },
      },
      null,
      2,
    ),
  );

  root.file(
    'README.md',
    `# ${project.name}\n\n${project.description || 'Built with RoForge.'}\n\n` +
      `- Genre: ${project.genre}\n- Files: ${files.length}\n- Exported: ${now()}\n\n` +
      `## Layout\n\n- \`project.json\` — lossless RoForge project (re-import this into RoForge web or desktop).\n` +
      `- \`src/<Service>/...\` — Roblox scripts by service (\`.server.luau\`, \`.client.luau\`, \`.luau\`).\n` +
      `- \`default.project.json\` — Rojo project file.\n\n` +
      `## Open in Roblox Studio\n\n1. Install [Rojo](https://rojo.space) and its Studio plugin.\n` +
      `2. Run \`rojo serve\` in this folder.\n3. Connect the Rojo plugin in Studio and sync.\n\n` +
      `Or copy each script from \`src/\` into the matching service manually.\n\n` +
      `Project memory:\n\n${memory.map((entry) => `- (${entry.kind}) ${entry.content}`).join('\n') || '- none'}\n`,
  );

  const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { fileName: `${slugify(project.name)}.roforge.zip`, data };
}

export async function importProjectZip(
  userId: string,
  buffer: Buffer,
  fallbackName: string,
): Promise<Project> {
  const zip = await JSZip.loadAsync(buffer);
  const projectEntry = Object.keys(zip.files).find((name) => name.endsWith('project.json'));
  if (!projectEntry) throw new HttpError('This zip has no project.json — export it from RoForge first', 422);
  const parsed = JSON.parse(await zip.files[projectEntry].async('string')) as {
    project?: { name?: string; description?: string; genre?: string; color?: string };
    files?: { path: string; kind?: ProjectFile['kind']; scriptType?: ScriptType; content: string }[];
    memory?: { kind: MemoryEntry['kind']; content: string }[];
  };
  const name = parsed.project?.name?.trim() || fallbackName.replace(/\.(roforge\.)?zip$/i, '');
  const project = createProject(userId, {
    name,
    description: parsed.project?.description ?? '',
    genre: parsed.project?.genre ?? 'Simulator',
    color: parsed.project?.color ?? '#3b82f6',
    template: 'empty',
  });
  remove<ProjectFile>(FILES, (file) => file.projectId === project.id);
  remove<MemoryEntry>(MEMORY, (entry) => entry.projectId === project.id);

  for (const file of parsed.files ?? []) {
    try {
      insertProjectFile(project.id, {
        path: file.path,
        content: file.content ?? '',
        kind: file.kind,
        scriptType: file.scriptType,
      });
    } catch {
      /* skip duplicates from hand-edited archives */
    }
  }
  for (const entry of parsed.memory ?? []) {
    insert<MemoryEntry>(MEMORY, {
      id: newId('mem'),
      projectId: project.id,
      kind: entry.kind ?? 'note',
      content: entry.content,
      createdAt: now(),
      updatedAt: now(),
    });
  }
  touchProject(project.id);
  return project;
}
