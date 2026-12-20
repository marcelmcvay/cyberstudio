import assert from 'node:assert/strict';
import { mkdtemp, mkdir, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { agentFields, team } from '../team.mjs';

test('reads agent frontmatter, including folded descriptions', () => {
  const { fields, body } = agentFields('---\nname: a\ndescription: >-\n  First line\n  second line.\ntools: Read, Edit\n---\n\nBody');
  assert.equal(fields.description, 'First line second line.');
  assert.equal(fields.tools, 'Read, Edit');
  assert.equal(body.trim(), 'Body');
});

test('lists project and linked roles and survives a broken link', async () => {
  const base = await mkdtemp(path.join(os.tmpdir(), 'team-'));
  const repo = path.join(base, 'project'), kit = path.join(base, 'kit');
  await mkdir(path.join(repo, '.claude/agents'), { recursive: true });
  await mkdir(kit);
  await writeFile(path.join(repo, '.claude/agents/pilot.md'), '---\nname: pilot\ndescription: "Flies."\ntools: Read, Bash\n---\nBody');
  await writeFile(path.join(kit, 'artist.md'), '---\nname: artist\ndescription: Draws.\n---\nBody');
  await symlink(path.join(kit, 'artist.md'), path.join(repo, '.claude/agents/artist.md'));
  await symlink(path.join(kit, 'gone.md'), path.join(repo, '.claude/agents/gone.md'));
  const { agents } = await team(repo);
  assert.deepEqual(agents.map(a => [a.id, a.kit, a.description, a.tools]), [['artist', true, 'Draws.', []], ['pilot', false, 'Flies.', ['Read', 'Bash']]]);
});

test('a project without agents has an empty team', async () => {
  assert.deepEqual(await team(await mkdtemp(path.join(os.tmpdir(), 'team-'))), { agents: [] });
});
