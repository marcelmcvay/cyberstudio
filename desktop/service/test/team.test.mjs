import assert from 'node:assert/strict';
import { mkdtemp, mkdir, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { TEAM_TASKS, agentFields, roleInstructions, roleReportsOnly, team, teamRole } from '../team.mjs';
import { terminalCommand } from '../agents.mjs';
import { coordinatorTools } from '../coordinator.mjs';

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
  assert.deepEqual(await team(await mkdtemp(path.join(os.tmpdir(), 'team-'))), { planned: false, agents: [] });
});

const project = async (plan, lessons) => {
  const repo = await mkdtemp(path.join(os.tmpdir(), 'team-'));
  await mkdir(path.join(repo, '.claude/agents'), { recursive: true });
  await mkdir(path.join(repo, 'team/lessons'), { recursive: true });
  await writeFile(path.join(repo, '.claude/agents/pilot.md'), '---\nname: pilot\ndescription: Flies.\ntools: Read, Edit\n---\nKeep the "nose" up.\nAlways.');
  await writeFile(path.join(repo, '.claude/agents/code-qa.md'), '---\nname: code-qa\ndescription: Checks.\ntools: Read, Bash\n---\nReport.');
  if (plan != null) await writeFile(path.join(repo, 'team/team.json'), typeof plan === 'string' ? plan : JSON.stringify(plan));
  if (lessons) await writeFile(path.join(repo, 'team/lessons/pilot.md'), lessons);
  return repo;
};

test('the team plan sets who is active and what each role runs on', async () => {
  const value = await team(await project({ basis: 'docs/brief.md', updated: '2026-12-20', roles: { pilot: { active: true, agent: 'codex', model: 'some-model-1', effort: 'high', why: 'Won a test.', checked: '2026-12-20' }, ghost: { active: true } } }, '- Bank early.'));
  assert.deepEqual([value.planned, value.basis, value.updated], [true, 'docs/brief.md', '2026-12-20']);
  const [qa, pilot] = value.agents;
  assert.deepEqual([pilot.active, pilot.agent, pilot.model, pilot.effort, pilot.why, pilot.checked, pilot.lessons], [true, 'codex', 'some-model-1', 'high', 'Won a test.', '2026-12-20', '- Bank early.']);
  assert.deepEqual([qa.label, qa.active, qa.agent, qa.model], ['Code QA', false, 'claude', null]);
  assert.equal(value.agents.length, 2, 'a planned role without a file is not invented');
});

test('a team plan cannot smuggle in options, unknown agents or a crash', async () => {
  const bad = await team(await project({ roles: { pilot: { active: 'yes', agent: 'shell', model: '--dangerously-skip-permissions', effort: 'silly', checked: 'soon' }, 'code-qa': null } }));
  const pilot = bad.agents[1];
  assert.deepEqual([pilot.active, pilot.agent, pilot.model, pilot.effort, pilot.checked], [false, 'claude', null, null, null]);
  const broken = await team(await project('{ nope'));
  assert.match(broken.problem, /not valid JSON/);
  assert.equal(broken.agents.length, 2);
  for (const id of ['../../secret', 'nobody', '__proto__']) await assert.rejects(teamRole(await project({ roles: {} }), id), /no role called/);
});

test('a role chat gets its directive and lessons, and only reporters lose the edit tools', async () => {
  const repo = await project({ roles: {} }, '- Bank early.');
  const pilot = await teamRole(repo, 'pilot'), qa = await teamRole(repo, 'code-qa');
  const words = roleInstructions(pilot, 'claude');
  assert.match(words, /Keep the "nose" up\.\nAlways\./); assert.match(words, /Bank early/); assert.match(words, /team\/lessons\/pilot\.md/);
  assert.deepEqual([roleReportsOnly(pilot), roleReportsOnly(qa)], [false, true]);
  const remote = roleInstructions(pilot, 'strix');
  assert.doesNotMatch(remote, /["\n]/, 'safe to pass through SSH and PowerShell 5.1');
  assert.match(remote, /\.claude\/agents\/pilot\.md/);
});

test('role options reach the command line, and a first prompt is not repeated on resume', t => {
  let claude, codex;
  try { claude = options => terminalCommand('claude', options).args; claude({}); } catch { return t.skip('Claude Code is not installed'); }
  const args = claude({ nativeId: 'n', model: 'm-1', instructions: 'Be "it".\nNow', reportsOnly: true, prompt: 'Go' });
  assert.equal(args[args.indexOf('--model') + 1], 'm-1');
  assert.equal(args[args.indexOf('--append-system-prompt') + 1], 'Be "it".\nNow');
  assert.deepEqual(args.slice(-2), ['--disallowedTools=Edit,Write,NotebookEdit', 'Go']);
  assert.ok(!claude({ resumeId: 'n', prompt: 'Go' }).includes('Go'));
  assert.deepEqual(claude({ nativeId: 'n' }), ['--session-id', 'n'], 'a plain chat is unchanged');
  try { codex = terminalCommand('codex', { model: 'm-1', instructions: 'Be "it".\nNow', prompt: 'Go' }).args; } catch { return; }
  assert.ok(codex.includes('developer_instructions="Be \\"it\\".\\nNow"')); assert.equal(codex.at(-1), 'Go');
});

test('Cy can list the team, open a role and start a team chat', () => {
  const tool = name => coordinatorTools.find(item => item.name === name);
  assert.ok(tool('list_team')); assert.ok(tool('open_chat').inputSchema.properties.role);
  assert.deepEqual(tool('open_team_chat').inputSchema.properties.task.enum, Object.keys(TEAM_TASKS));
});
