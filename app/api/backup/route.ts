import { listProjects, listFiles, projectMemory } from '@/lib/projects';
import { listChats, listMessages } from '@/lib/chats';
import { listSkills } from '@/lib/skills';
import { listTasks } from '@/lib/tasks';
import { getSettings } from '@/lib/settings';
import { ok, route } from '@/lib/http';

/**
 * Full JSON backup of everything this user owns, excluding secrets. Import the
 * file on another RoForge instance (web or desktop) to restore the workspace.
 */
export const GET = route(async (user) => {
  const settings = getSettings(user.id);
  const safeSettings = { ...settings } as Record<string, unknown>;
  const projects = listProjects(user.id).map((project) => {
    const files = listFiles(project.id);
    const chats = listChats(user.id, project.id).map((chat) => ({
      ...chat,
      messages: listMessages(chat.id),
    }));
    return {
      project,
      files: files.map((file) => ({ path: file.path, kind: file.kind, scriptType: file.scriptType, content: file.content })),
      memory: projectMemory(project.id),
      chats,
      tasks: listTasks(user.id, project.id).map((task) => ({ ...task, logs: task.logs.slice(-50) })),
    };
  });
  const payload = {
    format: 'roforge-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: safeSettings,
    skills: listSkills(user.id).filter((skill) => !skill.builtIn),
    projects,
  };
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      'content-type': 'application/json',
      'content-disposition': `attachment; filename="roforge-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
});
