/**
 * GitHub delivery for projects: pushes a project's files as a real commit using
 * the Git Data API. Tokens are stored encrypted server-side and never returned
 * to the browser.
 */

const API = 'https://api.github.com';

export class GithubError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

async function gh<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'x-github-api-version': '2022-11-28',
      'content-type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(30_000),
    cache: 'no-store',
  });
  const text = await response.text();
  const json = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message = (json as { message?: string })?.message ?? `GitHub HTTP ${response.status}`;
    throw new GithubError(message, response.status);
  }
  return json as T;
}

export function parseRepo(repo: string): { owner: string; name: string } {
  const cleaned = repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
  const [owner, name] = cleaned.split('/');
  if (!owner || !name) throw new GithubError('Use the owner/repository format, e.g. octocat/my-game', 422);
  return { owner, name };
}

export async function githubUser(token: string): Promise<{ login: string; name?: string; html_url: string }> {
  return gh(token, '/user');
}

export async function repoInfo(token: string, repo: string) {
  const { owner, name } = parseRepo(repo);
  return gh<{ full_name: string; default_branch: string; private: boolean; html_url: string }>(
    token,
    `/repos/${owner}/${name}`,
  );
}

export interface PushResult {
  commitSha: string;
  url: string;
  branch: string;
  files: number;
}

export async function pushProjectFiles(input: {
  token: string;
  repo: string;
  branch: string;
  folder: string;
  files: { path: string; content: string }[];
  message: string;
}): Promise<PushResult> {
  const { owner, name } = parseRepo(input.repo);
  const branch = input.branch.trim() || (await repoInfo(input.token, input.repo)).default_branch;
  const folder = input.folder.replace(/^\/+|\/+$/g, '');
  const base = `/repos/${owner}/${name}`;

  let headSha: string | null = null;
  let baseTree: string | undefined;
  try {
    const ref = await gh<{ object: { sha: string } }>(input.token, `${base}/git/ref/heads/${branch}`);
    headSha = ref.object.sha;
    const commit = await gh<{ tree: { sha: string } }>(input.token, `${base}/git/commits/${headSha}`);
    baseTree = commit.tree.sha;
  } catch (error) {
    if (!(error instanceof GithubError) || error.status !== 404) throw error;
  }

  const tree: { path: string; mode: '100644'; type: 'blob'; sha: string }[] = [];
  for (const file of input.files) {
    const blob = await gh<{ sha: string }>(input.token, `${base}/git/blobs`, {
      method: 'POST',
      body: JSON.stringify({ content: file.content, encoding: 'utf-8' }),
    });
    tree.push({ path: folder ? `${folder}/${file.path}` : file.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  const treeResponse = await gh<{ sha: string }>(input.token, `${base}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({ tree, ...(baseTree ? { base_tree: baseTree } : {}) }),
  });

  const commitResponse = await gh<{ sha: string; html_url: string }>(input.token, `${base}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({
      message: input.message,
      tree: treeResponse.sha,
      parents: headSha ? [headSha] : [],
    }),
  });

  if (headSha) {
    await gh(input.token, `${base}/git/refs/heads/${branch}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commitResponse.sha, force: false }),
    });
  } else {
    await gh(input.token, `${base}/git/refs`, {
      method: 'POST',
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commitResponse.sha }),
    });
  }

  return {
    commitSha: commitResponse.sha,
    url: `https://github.com/${owner}/${name}/commit/${commitResponse.sha}`,
    branch,
    files: tree.length,
  };
}
