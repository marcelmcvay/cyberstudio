// Process rail, map, team, visual documents and skins, on a synthetic project.
// Set PROCESS_UI_EVIDENCE=<folder> to save screenshots.
import { launchTestBrowser, realPageErrors } from '../../../scripts/lib/test-browser.mjs';
import assert from 'node:assert/strict';
import { chmod, mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createService } from '../server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
await mkdir(path.join(root, '.cache'), { recursive: true });
const repo = await mkdtemp(path.join(root, '.cache/process-ui-'));
const evidence = process.env.PROCESS_UI_EVIDENCE;
const today = new Date().toISOString().slice(0, 10);
const write = async (relative, value) => {
  await mkdir(path.dirname(path.join(repo, relative)), { recursive: true });
  await writeFile(path.join(repo, relative), typeof value === 'string' ? value : JSON.stringify(value, null, 2));
};
const card = (id, title, steps) => ({ id, title, category: 'planning', description: 'Fixture', type: 'group', created: today, updated: today, folder: id, status: 'active', defaultStep: 0, steps });
const entities = [
  card('harbor', 'Harbor', [{ name: 'Brief', path: 'brief.md' }, { name: 'Review', path: 'review.md' }]),
  card('boat', 'Boat', [{ name: 'Sheet', path: 'sheet.md' }]),
  card('loose', 'Loose card', [{ name: 'Note', path: 'note.md' }]),
];
const look = { name: 'Harbor', palette: { ground: '#0b1218', ink: '#dbe5ea', accent: '#ff7a59', highlight: '#f2c14e' }, headings: 'mono', corners: 'square', texture: 'scanlines' };
const flow = {
  title: 'Harbor game', tagline: 'One boat.',
  milestones: [{ id: 'M1', title: 'Dock', state: 'done' }, { id: 'M2', title: 'Storm', state: 'now', goal: 'It rocks.' }, { id: 'M3', title: 'Open sea', state: 'later' }],
  stages: [
    { id: 'design', label: 'Design', asks: 'What are the rules?', pages: [{ entity: 'harbor', step: 'Brief' }, { entity: 'boat', step: 'Sheet', label: 'Boat sheet' }], crew: ['rigger'], state: { M1: 'done', M2: 'waiting' }, needs: [{ text: 'Choose the hull', entity: 'harbor', step: 'Review' }] },
    { id: 'models', label: 'Models', asks: 'What gets made?', pages: [{ entity: 'missing' }], state: { M1: 'skipped', M2: 'now' }, note: 'Waiting for the hull.' },
    { id: 'play', label: 'Play', asks: 'Does it feel right?', people: ['Sam'], state: { M1: 'done' } },
  ],
};
await write('workspace/harbor/brief.md', `# Harbor\n\nIntro.\n\n\`\`\`doc:strip\n[{"label":"Now","value":"Storm","tone":"accent"}]\n\`\`\`\n\n## Rules\n\n\`\`\`doc:versus\n{"columns":[{"title":"Calm"},{"title":"Storm"}],"rows":[["Waves","Low","High"]]}\n\`\`\`\n\n${'Filler.\n\n'.repeat(60)}## Broken\n\n\`\`\`doc:cards\n[{"title":]\n\`\`\`\n\n\`\`\`doc:nonsense\n{}\n\`\`\`\n`);
await write('workspace/harbor/review.md', '# Review\n');
await write('workspace/boat/sheet.md', '# Sheet\n\n```js\nconst plain = 1\n```\n');
await write('workspace/loose/note.md', '# Note\n');
await write('.claude/agents/rigger.md', '---\nname: rigger\ndescription: Ties the knots.\ntools: Read, Edit\n---\n\nAlways check the line.');
await write('.claude/agents/spare.md', '---\nname: spare\ndescription: Not on a stage.\ntools: Read\n---\n\nSpare.');
await write('workspace/workspace.json', { entities, look, process: flow });

// A stand-in for Claude Code that records how it was started.
const started = path.join(repo, 'started.txt');
await write('bin/claude', `#!/bin/sh\nprintf '%s\\0' "$@" >> '${started}'\nprintf '\\0' >> '${started}'\nsleep 60\n`);
await chmod(path.join(repo, 'bin/claude'), 0o755);
process.env.PATH = `${path.join(repo, 'bin')}${path.delimiter}${process.env.PATH}`;
const launches = async count => {
  for (let i = 0; i < 100; i++) {
    const all = (await readFile(started, 'utf8').catch(() => '')).split('\0\0').filter(Boolean).map(item => item.split('\0'));
    if (all.length >= count) return all;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Expected ${count} chats to start`);
};

const service = await createService({ repo, uiDir: path.join(root, 'dist'), mcpOptions: { home: path.join(repo, 'fake-home'), env: {} } });
let browser;
try {
  browser = await launchTestBrowser();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 820 } })).newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const shot = async name => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: path.join(evidence, `${name}.png`) }); } };
  const hash = () => new URL(page.url()).hash;
  const token = name => page.evaluate(n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
  await page.goto(service.urls.workspace);

  // Launch lands on the map, at the milestone that is happening now.
  await page.getByRole('heading', { level: 1, name: 'Harbor game' }).waitFor();
  assert.equal(hash(), '#/~map');
  const rail = page.getByRole('navigation', { name: 'Process' });
  const station = name => rail.getByRole('link', { name: new RegExp(`^${name}`) });
  assert.equal(await page.getByRole('combobox', { name: 'Milestone' }).inputValue(), 'M2');
  assert.match(await station('Design').innerText(), /Needs you/);
  assert.match(await station('Play').innerText(), /Later/);
  await shot('map');

  // A milestone is a lap: choosing another one rereads every station.
  await page.getByRole('combobox', { name: 'Milestone' }).selectOption('M1');
  assert.match(await station('Design').innerText(), /Done/);
  assert.match(await station('Models').innerText(), /Not in this one/);
  await page.getByRole('row', { name: /M2/ }).getByRole('button').click();
  assert.equal(await page.getByRole('combobox', { name: 'Milestone' }).inputValue(), 'M2');

  // What waits on a person links to the page where it is answered.
  await page.getByRole('link', { name: 'Choose the hull' }).click();
  assert.equal(hash(), '#/harbor/1');

  // A station opens its first page, and its tabs cross cards.
  await station('Design').click();
  assert.equal(hash(), '#/harbor/0');
  assert.equal(await station('Design').getAttribute('aria-current'), 'step');
  await page.getByRole('navigation', { name: 'Design pages' }).getByRole('link', { name: 'Boat sheet' }).click();
  assert.equal(hash(), '#/boat/0');
  assert.equal(await station('Design').getAttribute('aria-current'), 'step');
  assert.equal(await page.locator('.vdoc').count(), 0, 'an ordinary code fence stays an ordinary document');

  // A stage whose pages are gone still leads somewhere.
  await station('Models').click();
  assert.equal(hash(), '#/~map/1');
  await page.getByText('Waiting for the hull.').waitFor();

  // The visual document: laid out, with a path, and honest about bad blocks.
  await station('Design').click();
  const doc = page.locator('.vdoc');
  await doc.waitFor();
  assert.equal(await doc.locator('.doc-strip dd b').innerText(), 'Storm');
  assert.equal(await doc.locator('.doc-versus tbody td').nth(1).innerText(), 'High');
  assert.equal(await doc.locator('.doc-broken').count(), 2);
  assert.match(await doc.locator('.doc-broken').nth(1).innerText(), /no "nonsense" block/);
  await page.locator('.vdoc-path').getByRole('button', { name: 'Broken' }).click();
  await page.waitForFunction(() => document.querySelector('.vdoc').scrollTop > 200);
  await page.waitForFunction(() => document.querySelector('.vdoc-path [aria-current]')?.textContent === 'Broken');
  await shot('document');

  // Team: by stage, with the role file itself, and nobody left out.
  await page.getByRole('link', { name: 'Team' }).click();
  await page.getByText('Ties the knots.').waitFor();
  await page.getByText('Sam').waitFor();
  await page.getByText('Not on a stage.').waitFor();
  await page.locator('details.role', { hasText: 'Ties the knots.' }).locator('summary').click();
  await page.getByText('Always check the line.').waitFor();
  await shot('team');

  // No plan yet: Build team opens a chat that already has its first request.
  await page.getByRole('button', { name: 'Build team' }).click();
  const [build] = await launches(1);
  assert.match(build.at(-1), /build-team skill.*Propose it to me before you write/);
  assert.ok(!build.includes('--append-system-prompt'));

  // With a plan: who is active, the model and why, and a chat that starts as the role.
  await write('team/lessons/rigger.md', '- Use the short rope.');
  await write('team/team.json', { version: 1, basis: 'docs/brief.md', updated: today, roles: { rigger: { active: true, agent: 'claude', model: 'test-model', effort: 'high', why: 'Won the knot test.', checked: '2020-01-01' } } });
  await page.evaluate(() => window.dispatchEvent(new Event('mrmak-workspace-changed')));
  await page.getByRole('button', { name: 'Review team' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Build team' }).count(), 0);
  const rigger = page.locator('details.role', { hasText: 'Ties the knots.' });
  assert.match(await rigger.locator('.role-facts').innerText(), /Claude Code, test-model · Check model/);
  await page.getByText('Won the knot test.').waitFor();
  await page.getByText('Use the short rope.').waitFor();
  assert.match(await page.locator('details.role', { hasText: 'Not on a stage.' }).locator('.role-from').innerText(), /On call/);
  await shot('team-plan');
  await page.getByRole('button', { name: 'Open a chat with Rigger' }).click();
  const role = (await launches(2))[1], after = flag => role[role.indexOf(flag) + 1];
  assert.equal(after('--model'), 'test-model'); assert.equal(after('--effort'), 'high');
  assert.match(after('--append-system-prompt'), /Always check the line\.[\s\S]*Use the short rope\./);
  assert.ok(!role.some(arg => arg.startsWith('--disallowedTools')));
  await page.getByRole('button', { name: 'Open a chat with Spare' }).click();
  assert.ok((await launches(3))[2].includes('--disallowedTools=Edit,Write,NotebookEdit'));
  assert.deepEqual(service.sessions.list().map(item => [item.name, item.role]), [['Build Team', undefined], ['Rigger', 'rigger'], ['Spare', 'spare']]);

  // Cards: everything is still reachable, including a card on no stage.
  await page.getByRole('button', { name: 'Cards' }).click();
  await page.locator('.home .entity-card', { hasText: 'Loose card' }).waitFor();

  // Skins: the project's look is worn by default, the studio default adds nothing, and the choice holds.
  assert.equal(await token('--bg'), '#0b1218');
  await page.locator('.rail-tool', { hasText: 'Settings' }).click();
  const skin = name => page.getByRole('radio', { name: new RegExp(`^${name}`) });
  assert.equal(await skin('Chameleon').isChecked(), true);
  await skin('Shell').click({ force: true });
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-workspace-skin'));
  assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--bg')), '');
  await skin('Blueprint').click({ force: true });
  await page.waitForFunction(() => document.documentElement.dataset.workspaceSkin === 'blueprint');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.workspaceSkin === 'blueprint');

  // A look that cannot be trusted is ignored, and Chameleon is not offered.
  await write('workspace/workspace.json', { entities, look: { name: 'Bad', palette: { ...look.palette, ground: 'url(x)' } } });
  await page.evaluate(() => window.dispatchEvent(new Event('mrmak-workspace-changed')));
  // Without a process there is no rail and the usual header returns.
  await page.locator('.process-rail').waitFor({ state: 'detached' });
  await page.getByRole('navigation', { name: 'Breadcrumb' }).waitFor();
  await page.locator('.rail-tool', { hasText: 'Settings' }).click();
  await skin('Shell').waitFor({ state: 'attached' });
  assert.equal(await skin('Chameleon').isDisabled(), true);

  assert.deepEqual(realPageErrors ? realPageErrors(errors) : errors, []);
  console.log('process-ui: ok');
} finally {
  await browser?.close();
  await service.close?.();
}
