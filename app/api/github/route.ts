import { getSettings, getSecret, hasSecret, saveSettings, setSecret } from '@/lib/settings';
import { githubUser, parseRepo, pushProjectFiles, repoInfo } from '@/lib/github';
import { assertProject, listFiles, addMemory } from '@/lib/projects';
import { fail, ok, readJson, route } from '@/lib/http';
import { deleteSecret } from '@/lib/settings';

export const GET = route(async (user) => {
  const settings = getSettings(user.id);
  const hasToken = hasSecret(user.id, 'github', 'token');
  let login: string | null = null;
  if (hasToken) {
    try {
      login = (await githubUser(getSecret(user.id, 'github', 'token'))).login;
    } catch {
      login = null;
    }
  }
  return ok({
    connected: Boolean(hasToken && settings.githubRepo),
    hasToken,
    login,
    repo: settings.githubRepo,
    branch: settings.githubBranch,
    folder: settings.githubFolder,
  });
});

export const POST = route(async (user, request) => {
  const body = await readJson<{
    action?: string;
    token?: string;
    repo?: string;
    branch?: string;
    folder?: string;
    projectId?: string;
    message?: string;
  }>(request);
  const action = body.action ?? 'save';

  if (action === 'disconnect') {
    deleteSecret(user.id, 'github', 'token');
    saveSettings(user.id, { githubRepo: '', githubBranch: 'main' });
    return ok({ ok: true });
  }

  if (action === 'save' || action === 'test') {
    if (body.token) setSecret(user.id, 'github', 'token', body.token.trim());
    if (body.repo !== undefined) {
      if (body.repo) parseRepo(body.repo);
      saveSettings(user.id, { githubRepo: body.repo.trim() });
    }
    if (body.branch !== undefined) saveSettings(user.id, { githubBranch: body.branch.trim() || 'main' });
    if (body.folder !== undefined) saveSettings(user.id, { githubFolder: body.folder.trim() });
    if (!hasSecret(user.id, 'github', 'token')) return fail('A GitHub personal access token is required (repo scope).', 422);
    const token = getSecret(user.id, 'github', 'token');
    const account = await githubUser(token);
    const settings = getSettings(user.id);
    let repo = null;
    if (settings.githubRepo) {
      const info = await repoInfo(token, settings.githubRepo);
      repo = { fullName: info.full_name, defaultBranch: info.default_branch, private: info.private, url: info.html_url };
    }
    return ok({ login: account.login, repo });
  }

  if (action === 'push') {
    const token = getSecret(user.id, 'github', 'token');
    if (!token) return fail('Connect GitHub first in Settings → GitHub.', 422);
    const settings = getSettings(user.id);
    const repo = (body.repo || settings.githubRepo).trim();
    if (!repo) return fail('Set a repository (owner/name) before pushing.', 422);
    const project = assertProject(user.id, String(body.projectId ?? ''));
    const files = listFiles(project.id).filter((file) => file.kind !== 'folder');
    const result = await pushProjectFiles({
      token,
      repo,
      branch: body.branch || settings.githubBranch || 'main',
      folder: body.folder ?? settings.githubFolder ?? '',
      files: files.map((file) => ({ path: file.path, content: file.content })),
      message: body.message || `RoForge: sync ${project.name}`,
    });
    addMemory(project.id, 'decision', `Pushed ${result.files} files to ${repo}@${result.branch} (${result.commitSha.slice(0, 7)}).`);
    return ok({ result });
  }

  return fail('Unknown action', 422);
});
