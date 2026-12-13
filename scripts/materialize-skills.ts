/**
 * Renders lib/skills/library-*.ts into real .agents/skills/<name>/SKILL.md files.
 * Run with: npx tsx scripts/materialize-skills.ts
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CORE_AND_ROBLOX } from '../lib/skills/library-core';
import { MCP_UI_3D_MEDIA } from '../lib/skills/library-roblox';
import type { SkillSeed } from '../lib/skills/library-core';

const all: SkillSeed[] = [...CORE_AND_ROBLOX, ...MCP_UI_3D_MEDIA];
const dir = path.join(process.cwd(), '.agents', 'skills');

function render(skill: SkillSeed): string {
  const lines: string[] = [
    '---',
    `name: ${skill.name}`,
    `title: ${skill.title}`,
    `category: ${skill.category}`,
    `description: ${skill.description}`,
    `keywords: ${skill.keywords.join(', ')}`,
    '---',
    '',
    `# ${skill.title}`,
    '',
    `**When to use:** ${skill.use}`,
    '',
    '## Workflow',
    '',
    ...skill.steps.map((step, index) => `${index + 1}. ${step}`),
    '',
    '## Rules',
    '',
    ...skill.rules.map((rule) => `- ${rule}`),
    '',
    '## Common mistakes',
    '',
    ...skill.mistakes.map((mistake) => `- ${mistake}`),
    '',
    '## Verification',
    '',
    ...skill.verify.map((item) => `- ${item}`),
    '',
  ];
  return lines.join('\n');
}

const seen = new Set<string>();
const duplicates: string[] = [];
mkdirSync(dir, { recursive: true });

for (const skill of all) {
  if (seen.has(skill.name)) {
    duplicates.push(skill.name);
    continue;
  }
  seen.add(skill.name);
  const folder = path.join(dir, skill.name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, 'SKILL.md'), render(skill), 'utf8');
}

const onDisk = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory());
console.log(`wrote ${seen.size} skills to ${dir}`);
console.log(`folders present: ${onDisk.length}`);
if (duplicates.length) console.log('duplicate names skipped:', duplicates.join(', '));
if (!existsSync(path.join(dir, all[0].name, 'SKILL.md'))) {
  console.error('verification failed: first skill file missing');
  process.exit(1);
}
