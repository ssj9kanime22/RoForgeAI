#!/usr/bin/env node
/**
 * RoForge Bridge — local Roblox Studio MCP connector.
 *
 * Runs on 127.0.0.1 only. It owns a child process running the Roblox Studio MCP
 * server (configured with ROFORGE_MCP_COMMAND), speaks the MCP stdio transport
 * (newline-delimited JSON-RPC 2.0), discovers the server's real tool list and
 * forwards approved tool calls. It never invents tools and never exposes the
 * child process to the public internet.
 *
 *   node bridge/index.mjs
 *
 * Environment:
 *   ROFORGE_MCP_COMMAND   Command that launches the Studio MCP server (required)
 *   ROFORGE_MCP_ARGS      Optional JSON array of arguments
 *   ROFORGE_BRIDGE_PORT   Default 4477
 *   ROFORGE_BRIDGE_TOKEN  Shared secret; generated and cached if omitted
 *   ROFORGE_ALLOWED_ORIGINS Comma separated browser origins allowed (default: localhost)
 */
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.ROFORGE_BRIDGE_PORT || 4477);
const HOST = '127.0.0.1';
const STATE_DIR = path.join(os.homedir(), '.roforge');
const TOKEN_FILE = path.join(STATE_DIR, 'bridge-token');
const PROTOCOL_VERSION = process.env.ROFORGE_MCP_PROTOCOL || '2024-11-05';
const ALLOWED_ORIGINS = (process.env.ROFORGE_ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

function loadToken() {
  if (process.env.ROFORGE_BRIDGE_TOKEN) return process.env.ROFORGE_BRIDGE_TOKEN;
  try {
    const existing = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
    if (existing.length >= 24) return existing;
  } catch {
    /* first run */
  }
  const token = crypto.randomBytes(24).toString('hex');
  fs.mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  return token;
}

const TOKEN = loadToken();

/** Tools whose name implies destruction require an explicit confirm flag. */
const DESTRUCTIVE = /(delete|destroy|remove|clear|purge|reset|overwrite|wipe)/i;

const state = {
  child: null,
  status: process.env.ROFORGE_MCP_COMMAND ? 'starting' : 'unconfigured',
  error: null,
  serverInfo: null,
  tools: [],
  nextId: 1,
  pending: new Map(),
  buffer: '',
  startedAt: Date.now(),
};

function log(...args) {
  console.log(`[bridge ${new Date().toISOString()}]`, ...args);
}

function send(message) {
  if (!state.child?.stdin.writable) throw new Error('MCP server is not running');
  state.child.stdin.write(`${JSON.stringify(message)}\n`);
}

function request(method, params, timeoutMs = 20000) {
  const id = state.nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      state.pending.delete(id);
      reject(new Error(`MCP request timed out: ${method}`));
    }, timeoutMs);
    state.pending.set(id, { resolve, reject, timer });
    try {
      send({ jsonrpc: '2.0', id, method, params });
    } catch (error) {
      clearTimeout(timer);
      state.pending.delete(id);
      reject(error);
    }
  });
}

function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  let message;
  try {
    message = JSON.parse(trimmed);
  } catch {
    log('non-JSON output from MCP server:', trimmed.slice(0, 300));
    return;
  }
  if (message.id !== undefined && state.pending.has(message.id)) {
    const { resolve, reject, timer } = state.pending.get(message.id);
    clearTimeout(timer);
    state.pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message || 'MCP error'));
    else resolve(message.result);
    return;
  }
  if (message.method === 'notifications/message') {
    log('server:', message.params?.data ?? message.params);
  }
}

async function startMcp() {
  const command = process.env.ROFORGE_MCP_COMMAND;
  if (!command) {
    state.status = 'unconfigured';
    log('ROFORGE_MCP_COMMAND is not set — set it to your Roblox Studio MCP server command.');
    return;
  }
  const args = process.env.ROFORGE_MCP_ARGS ? JSON.parse(process.env.ROFORGE_MCP_ARGS) : [];
  log('starting MCP server:', command, args.join(' '));
  const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], env: process.env, shell: process.platform === 'win32' });
  state.child = child;
  state.status = 'starting';

  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    state.buffer += chunk;
    let index = state.buffer.indexOf('\n');
    while (index >= 0) {
      handleLine(state.buffer.slice(0, index));
      state.buffer = state.buffer.slice(index + 1);
      index = state.buffer.indexOf('\n');
    }
  });
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => log('mcp stderr:', chunk.trim().slice(0, 400)));
  child.on('exit', (code, signal) => {
    log(`MCP server exited (code ${code}, signal ${signal})`);
    state.status = 'stopped';
    state.child = null;
    for (const [, entry] of state.pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error('MCP server stopped'));
    }
    state.pending.clear();
  });

  try {
    const init = await request('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { roots: { listChanged: false } },
      clientInfo: { name: 'roforge-bridge', version: '1.0.0' },
    });
    state.serverInfo = init?.serverInfo ?? null;
    send({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });
    await refreshTools();
    state.status = 'connected';
    log('connected to', state.serverInfo?.name ?? 'MCP server', `with ${state.tools.length} tools`);
  } catch (error) {
    state.status = 'error';
    state.error = error.message;
    log('MCP handshake failed:', error.message);
  }
}

async function refreshTools() {
  const collected = [];
  let cursor;
  for (let page = 0; page < 20; page += 1) {
    const result = await request('tools/list', cursor ? { cursor } : {});
    if (Array.isArray(result?.tools)) collected.push(...result.tools);
    cursor = result?.nextCursor;
    if (!cursor) break;
  }
  state.tools = collected;
  return collected;
}

function json(res, status, body, origin) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
    ...(origin ? { 'access-control-allow-origin': origin, vary: 'origin' } : {}),
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 5_000_000) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function authorized(req) {
  const header = req.headers['x-roforge-bridge-token'];
  const provided = Array.isArray(header) ? header[0] : header;
  if (!provided) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const allowedOrigin = origin && ALLOWED_ORIGINS.includes(origin) ? origin : null;
  if (origin && !allowedOrigin) return json(res, 403, { error: 'Origin not allowed' });

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': allowedOrigin ?? '',
      'access-control-allow-headers': 'content-type, x-roforge-bridge-token',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-max-age': '600',
    });
    return res.end();
  }

  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);

  if (url.pathname === '/health' && req.method === 'GET') {
    return json(res, 200, {
      ok: state.status === 'connected',
      bridge: { version: '1.0.0', port: PORT, uptimeMs: Date.now() - state.startedAt },
      mcp: { status: state.status, error: state.error, serverInfo: state.serverInfo, toolCount: state.tools.length },
    }, allowedOrigin);
  }

  if (!authorized(req)) return json(res, 401, { error: 'Missing or invalid bridge token' }, allowedOrigin);

  if (url.pathname === '/tools' && req.method === 'GET') {
    try {
      if (state.status !== 'connected') throw new Error(state.error || `MCP server is ${state.status}`);
      const tools = url.searchParams.get('refresh') === '1' ? await refreshTools() : state.tools;
      return json(res, 200, { tools }, allowedOrigin);
    } catch (error) {
      return json(res, 503, { error: error.message }, allowedOrigin);
    }
  }

  if (url.pathname === '/call' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const name = body.name;
      if (!name || typeof name !== 'string') return json(res, 400, { error: 'Tool name is required' }, allowedOrigin);
      const tool = state.tools.find((entry) => entry.name === name);
      if (!tool) return json(res, 404, { error: `Unknown tool: ${name}`, hint: 'Call GET /tools first' }, allowedOrigin);
      if (DESTRUCTIVE.test(name) && body.confirm !== true) {
        return json(res, 428, { error: 'This tool can destroy content and needs confirm: true', requiresConfirm: true }, allowedOrigin);
      }
      if (state.status !== 'connected') throw new Error(state.error || `MCP server is ${state.status}`);
      const result = await request('tools/call', { name, arguments: body.arguments ?? {} }, 60000);
      return json(res, 200, { result }, allowedOrigin);
    } catch (error) {
      return json(res, 502, { error: error.message }, allowedOrigin);
    }
  }

  if (url.pathname === '/shutdown' && req.method === 'POST') {
    json(res, 200, { ok: true }, allowedOrigin);
    setTimeout(() => shutdown(), 50);
    return;
  }

  return json(res, 404, { error: 'Not found' }, allowedOrigin);
});

function shutdown() {
  log('shutting down');
  try {
    state.child?.kill();
  } catch {
    /* ignore */
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, HOST, () => {
  log(`listening on http://${HOST}:${PORT}`);
  log(`bridge token: ${TOKEN}`);
  log('paste this token into RoForge → Roblox Studio Connection');
  void startMcp();
});
