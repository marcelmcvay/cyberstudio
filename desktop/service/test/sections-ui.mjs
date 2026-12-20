// History and Agent context sections: flagged tabs and cards leave the main
// navigation, keep their indices and stay reachable by route. Isolated temp
// repository with a synthetic registry; no production session or registry is touched.
// Set SECTIONS_UI_EVIDENCE=<folder> to save screenshots.
import { launchTestBrowser, realPageErrors } from '../../../scripts/lib/test-browser.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createService } from '../server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const repo = await mkdtemp(path.join(root, '.cache/sections-ui-'));
const evidence = process.env.SECTIONS_UI_EVIDENCE;
const today = new Date().toISOString().slice(0, 10);
const slug = name => name.toLowerCase().replaceAll(' ', '-');

// [tab name, section?] per tab. History cards are months old on purpose: the
// 7-day rule must not fold the History group.
const card = (id, title, category, tabs, extra = {}) => ({
  id, title, category, description: `${title} fixture`, type: 'group', created: today, updated: today,
  folder: id, status: 'active',
  steps: tabs.map(([name, section]) => ({ name, path: `${slug(name)}.md`, ...(section && { section }) })),
  ...extra,
});
const entities = [
  // An agent tab in the middle, a history tab last, and no defaultStep.
  card('hub', 'Hub', 'planning', [['Overview'], ['Handoff', 'agent'], ['References'], ['Earlier plan', 'history']]),
  card('machine', 'Machine', 'parts', [['Overview'], ['References']]),
  card('old-scene', 'Old scene', 'planning', [['Scene'], ['Notes']], { section: 'history', created: '2025-03-01', updated: '2025-03-01' }),
  card('agent-notes', 'Agent notes', 'planning', [['Context']], { section: 'agent' }),
  // A history card still waiting for a decision.
  card('old-test', 'Old test', 'parts', [['Result'], ['References'], ['For review']], { section: 'history', created: '2025-02-01', updated: '2025-02-01' }),
];
const registry = {
  entities,
  views: [
    { id: 'review', label: 'For review', steps: ['For review'] },
    { id: 'references', label: 'References', steps: ['References'] },
    { id: 'context', label: 'Context', steps: ['Handoff', 'Context'] },
  ],
  navigation: {
    id: 'sections-fixture', label: 'Fixture menu',
    groups: [{ label: 'Links', links: [
      { label: 'Hub overview', entity: 'hub', step: 'Overview' },
      { label: 'Hub earlier plan', entity: 'hub', step: 'Earlier plan' },
      { label: 'Hub handoff', entity: 'hub', step: 'Handoff' },
      { label: 'Old scene link', entity: 'old-scene' },
      { label: 'Agent notes link', entity: 'agent-notes' },
      { label: 'Machine link', entity: 'machine' },
    ] }],
  },
};
for (const entity of entities) {
  await mkdir(path.join(repo, 'workspace', entity.folder), { recursive: true });
  for (const step of entity.steps) await writeFile(path.join(repo, 'workspace', entity.folder, step.path), `# ${entity.title} · ${step.name}\n\nFixture page.\n`);
}
await writeFile(path.join(repo, 'workspace/workspace.json'), JSON.stringify(registry, null, 2));

const service = await createService({ repo, uiDir: path.join(root, 'dist'), mcpOptions: { home: path.join(repo, 'fake-home'), env: {} } });
let browser;
try {
  // Agents keep exactly the access they had: every card and tab, by its original index.
  const api = await (await fetch(`${service.origin}/api/workspace`, { headers: { authorization: `Bearer ${service.token}` } })).json();
  assert.deepEqual(api, registry, 'The registry endpoint returns flagged items unchanged');
  const listed = await service.coordinator.execute('list_workspace', {});
  assert.deepEqual(listed.map(item => item.id), entities.map(item => item.id), 'list_workspace lists flagged cards');
  assert.deepEqual(listed.find(item => item.id === 'hub').steps.map(step => step.index), [0, 1, 2, 3]);
  assert.match((await service.coordinator.execute('read_workspace', { entityId: 'hub', step: 1 })).text, /Hub · Handoff/);
  assert.match((await service.coordinator.execute('read_workspace', { entityId: 'agent-notes', step: 0 })).text, /Agent notes · Context/);
  assert.equal((await service.coordinator.execute('show_workspace', { entityId: 'old-scene', step: 1 })).route, '#/old-scene/1');

  browser = await launchTestBrowser();
  const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const page = await context.newPage(); page.setDefaultTimeout(10000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const hash = () => new URL(page.url()).hash;
  const open = async (route, heading) => {
    await page.evaluate(value => { window.location.hash = value; }, route);
    await page.getByRole('heading', { name: heading, exact: true }).waitFor();
  };
  const shot = async name => { if (evidence) await page.screenshot({ path: path.join(evidence, `${name}.png`) }); };
  if (evidence) await mkdir(evidence, { recursive: true });

  const tabs = page.getByRole('tablist', { name: 'Card tabs' }).getByRole('tab');
  const marker = page.locator('.section-marker-label');
  const sidebar = page.locator('aside.sidebar');
  const cards = sidebar.getByRole('navigation', { name: 'Workspace cards' });

  // A card whose last tab is flagged opens on its last main tab.
  await page.goto(service.urls.workspace + '#/hub');
  await page.getByRole('heading', { name: 'Hub · References', exact: true }).waitFor();
  assert.equal(await page.getByRole('tab', { selected: true }).textContent(), 'References');
  assert.equal(await marker.count(), 0, 'A main tab has no section marker');

  // Flagged tabs leave the row; the rest keep their original index in ids and routes.
  assert.deepEqual(await tabs.allTextContents(), ['Overview', 'References']);
  assert.deepEqual(await tabs.evaluateAll(list => list.map(tab => tab.id)), ['step-tab-0', 'step-tab-2']);
  await page.getByRole('tab', { name: 'Overview', exact: true }).click();
  await page.getByRole('heading', { name: 'Hub · Overview', exact: true }).waitFor();
  assert.equal(hash(), '#/hub/0');
  await page.getByRole('tab', { name: 'Overview', exact: true }).press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'step-tab-2', 'Arrow keys skip the folded tabs');
  await page.getByRole('tab', { name: 'References', exact: true }).click();
  await page.getByRole('heading', { name: 'Hub · References', exact: true }).waitFor();
  assert.equal(hash(), '#/hub/2');

  // History (n) lists the history tab and opens it by its original index.
  const historyItem = page.getByRole('button', { name: 'History (1)', exact: true });
  assert.equal(await historyItem.getAttribute('aria-expanded'), 'false');
  await historyItem.click();
  const historyTabs = page.getByRole('group', { name: 'History tabs' });
  assert.deepEqual(await historyTabs.getByRole('button').allTextContents(), ['Earlier plan']);
  await shot('hub-history-open');
  await historyTabs.getByRole('button', { name: 'Earlier plan' }).click();
  await page.getByRole('heading', { name: 'Hub · Earlier plan', exact: true }).waitFor();
  assert.equal(hash(), '#/hub/3');
  assert.equal(await marker.textContent(), 'History');
  assert.equal(await page.getByRole('tab', { selected: true }).count(), 0, 'No row tab claims a folded tab');
  assert.equal(await page.getByRole('tab', { name: 'Overview', exact: true }).getAttribute('tabindex'), '0', 'The row stays reachable by keyboard');
  await shot('hub-history-tab');
  await page.getByRole('button', { name: '← Back to References' }).click();
  await page.getByRole('heading', { name: 'Hub · References', exact: true }).waitFor();
  assert.equal(hash(), '#/hub/2');

  // Agent (n) opens this card's part of the Agent context index.
  await page.getByRole('button', { name: 'Agent (1)', exact: true }).click();
  const index = page.getByRole('dialog', { name: /^Agent context/ });
  await index.waitFor();
  assert.deepEqual(await index.getByRole('link').allTextContents(), ['Handoff']);
  assert.equal(await index.getByRole('link', { name: 'Handoff' }).getAttribute('href'), '#/hub/1');
  await index.getByRole('button', { name: 'All agent context (2)' }).click();
  assert.deepEqual(await index.getByRole('region').evaluateAll(list => list.map(group => group.getAttribute('aria-label'))), ['Hub', 'Agent notes']);
  await index.getByRole('link', { name: 'Handoff' }).click();
  await page.getByRole('heading', { name: 'Hub · Handoff', exact: true }).waitFor();
  assert.equal(await index.count(), 0, 'Following an index link closes the index');
  assert.equal(hash(), '#/hub/1');
  assert.equal(await marker.textContent(), 'Agent context');
  await page.getByRole('button', { name: '← Back to References' }).waitFor();

  // Main menu: flagged cards are not listed, and links to flagged items are skipped.
  assert.deepEqual(await sidebar.getByRole('navigation', { name: 'Fixture menu' }).getByRole('link').allTextContents(), ['Hub overview', 'Machine link']);
  assert.deepEqual(await cards.locator('.item-text').allTextContents(), ['Hub', 'Machine']);
  assert.equal(await sidebar.getByText('Agent notes', { exact: true }).count(), 0);

  // The History group: collapsed and muted at the end of the list, listing the history cards.
  const historyGroup = sidebar.getByRole('button', { name: '▶ History (2)' });
  assert.equal(await historyGroup.getAttribute('aria-expanded'), 'false');
  await historyGroup.click();
  const historyCards = sidebar.getByRole('group', { name: 'History' });
  assert.deepEqual(await historyCards.locator('.item-text').allTextContents(), ['Old scene', 'Old test']);
  assert.equal(await historyCards.locator('.sidebar-item.section-muted').count(), 2);
  await shot('sidebar-history-group');
  await sidebar.getByRole('button', { name: '▼ History (2)' }).click();

  // View counts leave flagged items out, except For review, which keeps the flagged card.
  const counts = await sidebar.locator('.sidebar-views button').evaluateAll(list => Object.fromEntries(list.map(button => [button.firstChild.textContent.trim(), button.querySelector('.sidebar-count')?.textContent ?? null])));
  assert.deepEqual(counts, { 'All areas': null, 'For review': '1', References: '2', Context: '0' });
  await sidebar.getByRole('button', { name: /^For review/ }).click();
  assert.deepEqual(await cards.locator('.view-title').allTextContents(), ['Old test']);
  assert.equal(await cards.getByRole('link').getAttribute('href'), '#/old-test/2');
  await sidebar.getByRole('button', { name: /^References/ }).click();
  assert.deepEqual(await cards.getByRole('link').evaluateAll(list => list.map(link => link.getAttribute('href')).sort()), ['#/hub/2', '#/machine/1']);
  await sidebar.getByRole('button', { name: 'All areas' }).click();

  // The footer index lists both agent items, grouped by card.
  await sidebar.getByRole('button', { name: 'Agent context (2)' }).click();
  await index.waitFor();
  assert.deepEqual(await index.getByRole('region').evaluateAll(list => list.map(group => group.getAttribute('aria-label'))), ['Hub', 'Agent notes']);
  assert.deepEqual(await index.getByRole('link').evaluateAll(list => list.map(link => [link.textContent, link.getAttribute('href')])), [['Handoff', '#/hub/1'], ['Agent notes', '#/agent-notes'], ['Context', '#/agent-notes/0']]);
  await shot('agent-context-index');
  await page.keyboard.press('Escape');
  await index.waitFor({ state: 'detached' });

  // Direct routes open flagged cards and tabs, with a marker and a way back.
  await open('#/old-scene/1', 'Old scene · Notes');
  assert.equal(await marker.textContent(), 'History');
  assert.deepEqual(await tabs.allTextContents(), ['Scene', 'Notes'], 'A history card shows its own tabs');
  await shot('history-card-route');
  await open('#/old-test/2', 'Old test · For review');
  assert.equal(await marker.textContent(), 'History');
  await open('#/agent-notes/0', 'Agent notes · Context');
  assert.equal(await marker.textContent(), 'Agent context');
  await page.getByRole('button', { name: '← Back to Workspace' }).click();
  await page.locator('.home').waitFor();
  assert.equal(hash(), '');

  // Search keeps history after the main results, marked History, and leaves agent items out.
  await page.getByRole('textbox', { name: 'Search entities' }).fill('fixture');
  assert.deepEqual(await cards.locator('.item-text').allTextContents(), ['Hub', 'Machine', 'Old scene', 'Old test']);
  assert.equal(await sidebar.getByRole('group', { name: 'History' }).locator('.item-text').count(), 2);
  assert.deepEqual(await page.locator('.home .section-title').allTextContents(), ['by date', 'history']);
  assert.equal(await page.locator('.home [data-entity="agent-notes"]').count(), 0);
  assert.equal(await page.locator('.home-history .chip-history').count(), 2);
  await shot('search-history');
  await page.getByRole('textbox', { name: 'Search entities' }).fill('');
  assert.equal(await page.locator('.home [data-entity="old-scene"]').count(), 0, 'Home leaves history out without a search');

  // Narrow width: the section items stay inside the window.
  await page.setViewportSize({ width: 650, height: 740 });
  await open('#/hub/0', 'Hub · Overview');
  for (const name of ['History (1)', 'Agent (1)']) {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 650, `${name} fits a narrow window`);
  }
  await shot('hub-narrow');

  assert.deepEqual(realPageErrors(errors), []);
  console.log('Sections UI passed: flagged tabs leave the row with indices kept; History item, History group, Agent item and footer index list the flagged items; direct routes show their marker and a way back; views, menu links and search leave flagged items out, except For review; agent tools see every card and tab.');
} finally {
  await browser?.close(); await service.close();
}
