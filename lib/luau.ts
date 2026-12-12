const KEYWORDS = new Set([
  'and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function', 'if', 'in', 'local', 'nil', 'not',
  'or', 'repeat', 'return', 'then', 'true', 'until', 'while', 'continue', 'export', 'type', 'declare',
]);

const GLOBALS = new Set([
  'game', 'workspace', 'script', 'print', 'warn', 'error', 'task', 'wait', 'spawn', 'delay', 'require', 'pairs',
  'ipairs', 'next', 'pcall', 'xpcall', 'tostring', 'tonumber', 'type', 'typeof', 'table', 'string', 'math', 'os',
  'Instance', 'Vector3', 'Vector2', 'CFrame', 'UDim2', 'UDim', 'Color3', 'BrickColor', 'Enum', 'TweenInfo',
  'Ray', 'Random', 'tick', 'self', 'assert', 'select', 'unpack', 'setmetatable', 'getmetatable', 'coroutine',
]);

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Lightweight Luau highlighter for the editor overlay. */
export function highlightLuau(code: string): string {
  const pattern =
    /(--\[\[[\s\S]*?\]\]|--[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\[\[[\s\S]*?\]\])|(\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_]\w*)/g;
  let out = '';
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const index = match.index ?? 0;
    out += escapeHtml(code.slice(last, index));
    const [token, comment, str, num, word] = match;
    if (comment) out += `<span style="color:#64748b;font-style:italic">${escapeHtml(token)}</span>`;
    else if (str) out += `<span style="color:#86efac">${escapeHtml(token)}</span>`;
    else if (num) out += `<span style="color:#fbbf24">${escapeHtml(token)}</span>`;
    else if (word && KEYWORDS.has(word)) out += `<span style="color:#93c5fd;font-weight:600">${escapeHtml(token)}</span>`;
    else if (word && GLOBALS.has(word)) out += `<span style="color:#67e8f9">${escapeHtml(token)}</span>`;
    else out += escapeHtml(token);
    last = index + token.length;
  }
  return out + escapeHtml(code.slice(last));
}

/** Normalise indentation for Luau blocks (a real, reversible formatting pass). */
export function formatLuau(code: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  let depth = 0;
  const out: string[] = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const dedent = /^(end|else|elseif|until)\b/.test(trimmed) || /^\}/.test(trimmed);
    if (dedent) depth = Math.max(0, depth - 1);
    out.push('    '.repeat(depth) + trimmed.replace(/\s+$/, ''));
    const opens =
      /\b(function|if|for|while|do|repeat)\b/.test(trimmed) &&
      !/\bend\b/.test(trimmed) &&
      !/\bthen\b.*\bend\b/.test(trimmed);
    const closesInline = (trimmed.match(/\bend\b/g) ?? []).length;
    if (opens) depth += 1;
    if (/^(else|elseif)\b/.test(trimmed)) depth += 1;
    if (closesInline > 1) depth = Math.max(0, depth - (closesInline - 1));
    if (/^until\b/.test(trimmed)) depth = Math.max(0, depth);
  }
  return out.join('\n');
}

export interface LuauTokenHint {
  label: string;
  insert: string;
  detail: string;
}

export const LUAU_HINTS: LuauTokenHint[] = [
  { label: 'game:GetService', insert: 'game:GetService("ReplicatedStorage")', detail: 'Service access' },
  { label: 'Instance.new', insert: 'Instance.new("Part")', detail: 'Create an instance' },
  { label: 'task.wait', insert: 'task.wait(1)', detail: 'Yield' },
  { label: 'task.spawn', insert: 'task.spawn(function()\n\t\nend)', detail: 'Run immediately' },
  { label: 'pcall', insert: 'local ok, err = pcall(function()\n\t\nend)', detail: 'Protected call' },
  { label: 'RemoteEvent', insert: 'Instance.new("RemoteEvent")', detail: 'Client/server message' },
  { label: 'DataStore', insert: 'game:GetService("DataStoreService"):GetDataStore("PlayerData")', detail: 'Persistence' },
  { label: 'Tween', insert: 'game:GetService("TweenService"):Create(', detail: 'Animate a property' },
  { label: 'UIGridLayout', insert: 'Instance.new("UIGridLayout")', detail: 'Grid layout' },
  { label: 'for pairs', insert: 'for index, value in pairs(t) do\n\t\nend', detail: 'Iterate table' },
];

/** Extract an exported module surface so the explorer can describe scripts. */
export function describeScript(code: string): string {
  const lines = code.split('\n').length;
  const functions = (code.match(/\bfunction\b/g) ?? []).length;
  const remotes = (code.match(/RemoteEvent|RemoteFunction/g) ?? []).length;
  return `${lines} lines · ${functions} functions · ${remotes} remotes`;
}
