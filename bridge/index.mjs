#!/usr/bin/env node
/**
 * RoForge Bridge — runs on the same machine as Roblox Studio.
 *
 * It owns the official Roblox Studio MCP server over stdio, performs the real MCP
 * handshake, discovers the tools that server actually exposes, and forwards approved
 * calls from RoForge. It binds to loopback only and requires a bearer token.
 *
 *   npm run bridge
 *   ROFORGE_MCP_COMMAND="/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP" npm run bridge
 *
 * Env:
 *   ROFORGE_BRIDGE_PORT      default 4477
 *   ROFORGE_BRIDGE_HOST      default 127.0.0.1
 *   ROFORGE_MCP_COMMAND      explicit MCP server binary
 *   ROFORGE_MCP_ARGS         space separated args for that binary
 *   ROFORGE_MCP_CONFIG       path to an MCP client config (mcpServers form)
 *   ROFORGE_BRIDGE_TOKEN     fixed token instead of the persisted one
 */
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';

const PORT = Number(process.env.ROFORGE_BRIDGE_PORT || 4477);
const HOST = process.env.ROFORGE_BRIDGE_HOST || '127.0.0.1';
const HOME = homedir();
const STATE_DIR = join(HOME, '.roforge');
const TOKEN_FILE = join(STATE_DIR, 'bridge-token');
const INFO_FILE = join(STATE_DIR, 'bridge.json');
const VERSION = '1.1.0';
const INIT_TIMEOUT = 30_000;
const CALL_TIMEOUT = 180_000;
const DANGEROUS = /(delete|destroy|remove|clear|wipe|publish|upload|shutdown|close|insert|execute|run_|runscript|eval|overwrite|rename|move)/i;

function log(...args) {
  console.log(`[bridge ${new Date().toISOString().slice(11, 19)}]`, ...args);
}

/* ---------------------------------------------------------------- token --- */

function loadToken() {
  if (process.env.ROFORGE_BRIDGE_TOKEN) return process.env.ROFORGE_BRIDGE_TOKEN.trim();
  try {
    const saved = readFileSync(TOKEN_FILE, 'utf8').trim();
    if (saved.length >= 24) return saved;
  } catch {
    /* first run */
  }
  const token = randomBytes(32).toString('hex');
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  try {
    chmodSync(TOKEN_FILE, 0o600);
  } catch {
    /* best effort on Windows */
  }
  return token;
}

const TOKEN = loadToken();

/* ------------------------------------------------------ MCP discovery --- */

function readMcpConfig(path) {
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    const servers = parsed?.mcpServers ?? parsed?.servers ?? {};
    for (const [name, entry] of Object.entries(servers)) {
      if (entry && typeof entry.command === 'string' && entry.command.trim()) {
        return {
          name,
          command: entry.command,
          args: Array.isArray(entry.args) ? entry.args.map(String) : [],
          env: entry.env && typeof entry.env === 'object' ? entry.env : {},
          source: path,
        };
      }
    }
  } catch {
    /* ignore unreadable config */
  }
  return null;
}

function discoverServer() {
  if (process.env.ROFORGE_MCP_COMMAND) {
    return {
      name: 'Roblox_Studio',
      command: process.env.ROFORGE_MCP_COMMAND,
      args: (process.env.ROFORGE_MCP_ARGS || '').split(' ').filter(Boolean),
      env: {},
      source: 'ROFORGE_MCP_COMMAND',
    };
  }
  const configPaths = [
    process.env.ROFORGE_MCP_CONFIG,
    join(STATE_DIR, 'mcp.json'),
    join(HOME, '.config', 'roforge', 'mcp.json'),
    join(HOME, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json'),
  ].filter(Boolean);
  for (const path of configPaths) {
    if (existsSync(path)) {
      const found = readMcpConfig(path);
      if (found) return found;
    }
  }
  const candidates = [
    '/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP',
    join(HOME, 'Applications', 'RobloxStudio.app', 'Contents', 'MacOS', 'StudioMCP'),
    join(HOME, 'Applications', 'Roblox Studio.app', 'Contents', 'MacOS', 'StudioMCP'),
    'C:\\Program Files\\Roblox\\Studio\\StudioMCP.exe',
    join(process.env.LOCALAPPDATA || '', 'Roblox', 'StudioMCP.exe'),
    '/usr/local/bin/roblox-studio-mcp',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return { name: 'Roblox_Studio', command: candidate, args: [], env: {}, source: 'auto-detected' };
    }
  }
  return null;
}

/* --------------------------------------------------------- MCP client --- */

class McpClient {
  constructor() {
    this.child = null;
    this.buffer = '';
    this.nextId = 1;
    this.pending = new Map();
    this.status = 'stopped';
    this.error = null;
    this.serverInfo = null;
    this.protocolVersion = null;
    this.tools = [];
    this.command = null;
    this.restartAttempts = 0;
    this.stopping = false;
    this.startedAt = null;
  }

  async start() {
    if (this.child) return;
    const target = discoverServer();
    if (!target) {
      this.status = 'error';
      this.error =
        'No Roblox Studio MCP server found. Set ROFORGE_MCP_COMMAND to your StudioMCP binary, or add it to ~/.roforge/mcp.json as {"mcpServers":{"Roblox_Studio":{"command":"..."}}}.';
      log(this.error);
      return;
    }
    this.command = target.command;
    this.status = 'starting';
    this.error = null;
    log(`starting MCP server: ${target.command} (${target.source})`);

    const child = spawn(target.command, target.args, {
      env: { ...process.env, ...target.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child = child;

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => this.onData(chunk));
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      const text = String(chunk).trim();
      if (text) log('mcp stderr:', text.slice(0, 400));
    });
    child.on('error', (error) => {
      this.status = 'error';
      this.error = `Could not start the Studio MCP server: ${error.message}`;
      log(this.error);
      this.child = null;
    });
    child.on('exit', (code, signal) => {
      this.failPending(`MCP server exited (${signal ?? code})`);
      this.child = null;
      if (this.stopping) {
        this.status = 'stopped';
        return;
      }
      this.status = 'restarting';
      this.error = `Studio MCP server exited (${signal ?? code}). Reconnecting…`;
      log(this.error);
      this.scheduleRestart();
    });

    try {
      const init = await this.request(
        'initialize',
        {
          protocolVersion: '2025-06-18',
          capabilities: { roots: { listChanged: false } },
          clientInfo: { name: 'roforge-bridge', version: VERSION },
        },
        INIT_TIMEOUT,
      );
      this.serverInfo = init?.serverInfo ?? null;
      this.protocolVersion = init?.protocolVersion ?? null;
      this.notify('notifications/initialized', {});
      await this.refreshTools();
      this.status = 'connected';
      this.error = null;
      this.restartAttempts = 0;
      this.startedAt = Date.now();
      log(`connected to ${this.serverInfo?.name ?? 'MCP server'} — ${this.tools.length} tools discovered`);
    } catch (error) {
      this.status = 'error';
      this.error = `MCP handshake failed: ${error.message}`;
      log(this.error);
      this.scheduleRestart();
    }
  }

  scheduleRestart() {
    if (this.stopping) return;
    this.restartAttempts += 1;
    if (this.restartAttempts > 10) {
      this.status = 'error';
      this.error = 'Studio MCP server keeps exiting. Restart Roblox Studio, then press Reconnect.';
      return;
    }
    const delay = Math.min(10_000, 1000 * this.restartAttempts);
    setTimeout(() => {
      if (!this.stopping && !this.child) void this.start();
    }, delay).unref?.();
  }

  onData(chunk) {
    this.buffer += chunk;
    let index = this.buffer.indexOf('\n');
    while (index >= 0) {
      const line = this.buffer.slice(0, index).trim();
      this.buffer = this.buffer.slice(index + 1);
      if (line) this.onLine(line);
      index = this.buffer.indexOf('\n');
    }
    if (this.buffer.length > 8_000_000) this.buffer = '';
  }

  onLine(line) {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      log('ignoring non-JSON MCP output:', line.slice(0, 200));
      return;
    }
    if (message.id !== undefined && this.pending.has(message.id)) {
      const entry = this.pending.get(message.id);
      this.pending.delete(message.id);
      clearTimeout(entry.timer);
      if (message.error) entry.reject(new Error(message.error.message || 'MCP error'));
      else entry.resolve(message.result);
      return;
    }
    if (message.method) {
      // Server-initiated request (sampling/roots). Answer honestly instead of hanging.
      if (message.id !== undefined) this.send({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'Not supported by RoForge Bridge' } });
      else if (message.method === 'notifications/tools/list_changed') void this.refreshTools();
    }
  }

  send(payload) {
    if (!this.child?.stdin.writable) throw new Error('MCP server is not running');
    this.child.stdin.write(`${JSON.stringify(payload)}\n`);
  }

  request(method, params, timeout = INIT_TIMEOUT) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method} timed out after ${Math.round(timeout / 1000)}s`));
      }, timeout);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.send({ jsonrpc: '2.0', id, method, params });
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  notify(method, params) {
    try {
      this.send({ jsonrpc: '2.0', method, params });
    } catch {
      /* server already gone */
    }
  }

  failPending(message) {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error(message));
      this.pending.delete(id);
    }
  }

  async refreshTools() {
    const collected = [];
    let cursor;
    for (let page = 0; page < 20; page += 1) {
      const result = await this.request('tools/list', cursor ? { cursor } : {}, INIT_TIMEOUT);
      collected.push(...(result?.tools ?? []));
      cursor = result?.nextCursor;
      if (!cursor) break;
    }
    this.tools = collected.map((tool) => ({
      name: String(tool.name),
      description: tool.description ?? '',
      inputSchema: tool.inputSchema ?? { type: 'object', properties: {} },
      dangerous: DANGEROUS.test(String(tool.name)) || /delet|destroy|publish|upload|overwrite/i.test(tool.description ?? ''),
    }));
    return this.tools;
  }

  async callTool(name, args) {
    if (this.status !== 'connected') {
      throw new Error(this.error || 'Roblox Studio is not connected');
    }
    const known = this.tools.find((tool) => tool.name === name);
    if (!known) throw new Error(`The Studio MCP server does not expose a tool named "${name}"`);
    const result = await this.request('tools/call', { name, arguments: args ?? {} }, CALL_TIMEOUT);
    const content = Array.isArray(result?.content) ? result.content : [];
    const text = content
      .map((block) => (block?.type === 'text' ? block.text : block?.type === 'image' ? `[image ${block.mimeType ?? ''}]` : JSON.stringify(block)))
      .join('\n')
      .trim();
    return { ok: !result?.isError, result: text || result, raw: result };
  }

  async restart() {
    log('restart requested');
    await this.stop();
    this.stopping = false;
    this.restartAttempts = 0;
    await this.start();
    return { ok: this.status === 'connected', status: this.status, tools: this.tools.length, error: this.error };
  }

  async stop() {
    this.stopping = true;
    this.failPending('Bridge shutting down');
    const child = this.child;
    this.child = null;
    if (child) {
      try {
        child.stdin.end();
        child.kill('SIGTERM');
      } catch {
        /* already gone */
      }
    }
    this.status = 'stopped';
  }

  health() {
    const studio = {
      connected: this.status === 'connected',
      name: this.serverInfo?.name ?? undefined,
      instances: this.serverInfo?.name ? [this.serverInfo.name] : [],
    };
    return {
      ok: this.status === 'connected',
      bridge: { version: VERSION, pid: process.pid, uptimeMs: Date.now() - startedAt },
      mcp: {
        status: this.status,
        error: this.error,
        serverInfo: this.serverInfo,
        protocolVersion: this.protocolVersion,
        toolCount: this.tools.length,
        command: this.command,
      },
      studio,
      tools: this.tools.length,
    };
  }
}

const client = new McpClient();
const startedAt = Date.now();

/* ------------------------------------------------------------ HTTP API --- */

function authorized(request) {
  const header = String(request.headers.authorization || '');
  const provided = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!provided || provided.length !== TOKEN.length) return false;
  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(TOKEN));
  } catch {
    return false;
  }
}

function json(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
  });
  response.end(payload);
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4_000_000) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('Invalid JSON body');
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${HOST}:${PORT}`);

  if (request.method === 'OPTIONS') {
    response.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type' });
    response.end();
    return;
  }
  if (url.pathname === '/' ) {
    json(response, 200, {
      service: 'roforge-bridge',
      version: VERSION,
      status: client.status,
      hint: 'Paste the URL and token printed in this terminal into RoForge → Roblox Studio Connection.',
    });
    return;
  }
  if (!authorized(request)) {
    json(response, 401, { error: 'Invalid or missing bridge token' });
    return;
  }

  try {
    if (url.pathname === '/health' && request.method === 'GET') {
      json(response, 200, client.health());
      return;
    }
    if (url.pathname === '/tools' && request.method === 'GET') {
      if (client.status !== 'connected') {
        json(response, 200, { tools: [], error: client.error || 'Studio MCP is not connected' });
        return;
      }
      json(response, 200, { tools: client.tools, server: client.serverInfo });
      return;
    }
    if (url.pathname === '/reconnect' && request.method === 'POST') {
      const result = await client.restart();
      json(response, 200, result);
      return;
    }
    if (url.pathname === '/call' && request.method === 'POST') {
      const body = await readBody(request);
      const name = String(body.name || '');
      if (!name) {
        json(response, 422, { error: 'Tool name is required' });
        return;
      }
      const tool = client.tools.find((entry) => entry.name === name);
      const destructive = tool?.dangerous ?? DANGEROUS.test(name);
      if (destructive && body.confirm !== true) {
        json(response, 428, {
          error: `"${name}" can modify or delete Studio content and was not confirmed. Approve it in RoForge before running it.`,
        });
        return;
      }
      try {
        const result = await client.callTool(name, body.arguments ?? {});
        json(response, 200, result);
      } catch (error) {
        json(response, 502, { ok: false, error: error.message });
      }
      return;
    }
    json(response, 404, { error: 'Unknown endpoint' });
  } catch (error) {
    json(response, 500, { error: error instanceof Error ? error.message : 'Bridge error' });
  }
});

server.listen(PORT, HOST, async () => {
  const url = `http://${HOST}:${PORT}`;
  try {
    mkdirSync(STATE_DIR, { recursive: true });
    writeFileSync(INFO_FILE, JSON.stringify({ url, token: TOKEN, updatedAt: new Date().toISOString() }, null, 2), { mode: 0o600 });
  } catch {
    /* informational only */
  }
  log(`RoForge Bridge listening on ${url}`);
  log(`Token: ${TOKEN}`);
  log('Paste both into RoForge → Roblox Studio Connection.');
  await client.start();
  if (client.status !== 'connected') {
    log('MCP not connected yet:', client.error);
    log('Roblox Studio must be installed, and the Studio MCP server must be available.');
  }
});

async function shutdown() {
  log('shutting down');
  await client.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref?.();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
