// Home: a registry start page that wins at launch over the last agent route, a Home
// button on every page, the card grid as All cards, and a landing label whose approved
// count is read live from asset sidecars. Isolated temp repository with a synthetic
// registry; no production session or registry is touched.
// Set HOME_UI_EVIDENCE=<folder> to save screenshots.
import { launchTestBrowser, realPageErrors } from '../../../scripts/lib/test-browser.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createService } from '../server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const repo = await mkdtemp(path.join(root, '.cache/home-ui-'));
const evidence = process.env.HOME_UI_EVIDENCE;
const today = new Date().toISOString().slice(0, 10);
const write = async (relative, value) => {
  await mkdir(path.dirname(path.join(repo, relative)), { recursive: true });
  await writeFile(path.join(repo, relative), typeof value === 'string' ? value : JSON.stringify(value, null, 2));
};

const entities = [
  { id: 'factory', title: 'Factory scene', category: 'planning', description: 'Factory fixture', type: 'group', created: today, updated: today, folder: 'factory', status: 'active', defaultStep: 0,
    steps: [{ name: 'Overview', path: 'overview.md' }, { name: 'Line scene', path: 'scene.json', viewer: 'scene3d' }] },
  { id: 'machine', title: 'Machine', category: 'parts', description: 'Machine fixture', type: 'group', created: today, updated: today, folder: 'machine', status: 'active',
    steps: [{ name: 'Overview', path: 'overview.md' }] },
];
const home = { entity: 'factory', step: 'Line scene', title: 'Full factory · fixture', record: 'current-model.json' };
const registry = withHome => ({ entities, ...(withHome && { home }) });
const sidecar = (id, status) => write(`assets/${id}/asset.json`, { id, title: id, status, cards: ['factory'] });
// The smallest valid GLB: one triangle, so the scene viewer loads every placement.
function triangleGlb() {
  const bin = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  const gltf = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bin.length, target: 34962 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }] };
  let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
  const chunk = (type, data) => { const head = Buffer.alloc(8); head.writeUInt32LE(data.length, 0); head.write(type, 4, 'latin1'); return Buffer.concat([head, data]); };
  const body = Buffer.concat([chunk('JSON', json), chunk('BIN\0', bin)]);
  const header = Buffer.alloc(12); header.write('glTF', 0, 'latin1'); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([header, body]);
}

await write('workspace/factory/overview.md', '# Factory scene · Overview\n');
await write('workspace/machine/overview.md', '# Machine · Overview\n');
// Forty placements of three assets (part-b in two files), each asset counted once. Enough
// rows that the scene readout would overflow a small window if it were not folded.
const placed = ['part-a/part-a', 'part-b/part-b', 'part-b/part-b_frame', 'part-c/part-c'];
const layout = Array.from({ length: 40 }, (_, i) => placed[i % placed.length]);
await write('workspace/factory/scene.json', { models: layout.map((file, i) => ({ path: `../../assets/${file}.glb`, position: [(i % 8) * 2, 0, Math.floor(i / 8) * 2] })) });
for (const file of placed) { await mkdir(path.join(repo, 'assets', path.dirname(file)), { recursive: true }); await writeFile(path.join(repo, 'assets', `${file}.glb`), triangleGlb()); }
await write('workspace/current-model.json', { factory: 'Fixture factory', entity: 'factory', step: 'Line scene', manifest: 'workspace/factory/scene.json', manifestSha256: '0'.repeat(64), commit: 'abc1234', dirty: true, captured: '2026-11-13', status: 'in review' });
await sidecar('part-a', 'approved');
await sidecar('part-b', 'review');
await sidecar('part-c', 'review');
await write('workspace/workspace.json', registry(true));

const service = await createService({ repo, uiDir: path.join(root, 'dist'), mcpOptions: { home: path.join(repo, 'fake-home'), env: {} } });
let browser;
try {
  // The last route an agent showed, which a fresh launch used to restore.
  assert.equal((await service.coordinator.execute('show_workspace', { entityId: 'machine', step: 0 })).route, '#/machine/0');

  browser = await launchTestBrowser();
  const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const errors = [];
  const open = async (hash = '') => {
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(service.urls.workspace + hash);
    return page;
  };
  const shot = async (page, name) => { if (evidence) { await mkdir(evidence, { recursive: true }); await page.screenshot({ path: path.join(evidence, `${name}.png`) }); } };
  const changed = page => page.evaluate(() => window.dispatchEvent(new Event('mrmak-workspace-changed')));
  const hashOf = page => new URL(page.url()).hash;

  // A fresh window opens on Home, ahead of the restored agent route.
  const page = await open();
  const label = page.getByRole('region', { name: 'Home' });
  await label.getByRole('heading', { name: 'Full factory · fixture' }).waitFor();
  assert.equal(hashOf(page), '#/factory/1');
  const status = label.locator('.home-label-status');
  await status.filter({ hasText: 'Current working model · in review · 1 of 3 approved · captured 13 Nov 2026' }).waitFor();
  assert.match(await status.getAttribute('title'), /commit abc1234 with uncommitted changes/);
  const homeButton = page.getByRole('button', { name: 'Home', exact: true });
  assert.equal(await homeButton.getAttribute('aria-current'), 'page');
  assert.equal(await page.getByRole('tab', { selected: true }).textContent(), 'Line scene');
  // The scene readout starts folded to its total line, with the toggle below it.
  const readout = page.locator('.s3d-readout');
  const showRows = readout.getByRole('button', { name: 'Show models' });
  assert.equal(await showRows.getAttribute('aria-expanded'), 'false');
  assert.equal(await readout.locator('tbody').isVisible(), false);
  await shot(page, 'landing');

  // The card grid stays reachable as All cards, with Home still visible.
  await page.getByRole('button', { name: 'All cards', exact: true }).click();
  await page.locator('.home').waitFor();
  assert.equal(hashOf(page), '');
  assert.equal(await label.count(), 0);
  await homeButton.waitFor();
  assert.equal(await homeButton.getAttribute('aria-current'), null);
  assert.ok(!(await homeButton.getAttribute('class')).includes('active'));
  await page.waitForTimeout(300);
  await shot(page, 'all-cards');
  await homeButton.click();
  await label.waitFor();
  assert.equal(hashOf(page), '#/factory/1');

  // Every other page keeps the Home button, without the landing label.
  await page.evaluate(() => { window.location.hash = '#/machine/0'; });
  await page.getByRole('heading', { name: 'Machine · Overview' }).waitFor();
  assert.equal(await label.count(), 0);
  assert.equal(await homeButton.getAttribute('aria-current'), null);
  await page.getByRole('tab', { name: 'Overview', exact: true }).waitFor();
  // A reload keeps its own route.
  await page.reload();
  await page.getByRole('heading', { name: 'Machine · Overview' }).waitFor();
  assert.equal(hashOf(page), '#/machine/0');
  await page.waitForTimeout(500);
  assert.equal(hashOf(page), '#/machine/0', 'A reload must not jump to Home');

  // An explicit link in a new window keeps its route too.
  const linked = await open('#/machine/0');
  await linked.getByRole('heading', { name: 'Machine · Overview' }).waitFor();
  await linked.waitForTimeout(500);
  assert.equal(hashOf(linked), '#/machine/0');
  await linked.close();

  // Never "final" while a placed asset is unapproved; the count follows the sidecars live.
  await homeButton.click();
  await write('workspace/current-model.json', { captured: '2026-11-13', status: 'final' });
  await changed(page);
  await status.filter({ hasText: 'Current working model · in review · 1 of 3 approved' }).waitFor();
  await sidecar('part-b', 'approved');
  await sidecar('part-c', 'approved');
  await changed(page);
  await status.filter({ hasText: 'Current working model · final · 3 of 3 approved · captured 13 Nov 2026' }).waitFor();

  // Narrow width: the Home button and label stay inside the window.
  await page.setViewportSize({ width: 650, height: 740 });
  for (const target of [homeButton, label]) {
    const box = await target.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 650, 'Home fits a narrow window');
  }
  await shot(page, 'landing-narrow');
  // Expanded on a small window, the readout stays inside the stage, its rows scroll,
  // and the toggle stays visible at the bottom to fold it again.
  await showRows.click();
  await readout.locator('tbody tr').first().waitFor();
  const stage = await page.locator('.c3d-stage').boundingBox();
  const panel = await readout.boundingBox();
  assert.ok(panel.y >= stage.y && panel.y + panel.height <= stage.y + stage.height + 1, 'The readout stays inside the 3D view');
  const fold = readout.getByRole('button', { name: 'Total only' });
  const foldBox = await fold.boundingBox();
  const tableBox = await readout.locator('table').boundingBox();
  assert.ok(foldBox.y >= tableBox.y && foldBox.y + foldBox.height <= stage.y + stage.height, 'The toggle sits at the bottom, in view');
  assert.ok(await readout.locator('.s3d-readout-scroll').evaluate(el => el.scrollHeight > el.clientHeight), 'Forty rows scroll inside the readout');
  await shot(page, 'readout-expanded-narrow');
  await fold.click();
  assert.equal(await readout.locator('tbody').isVisible(), false);
  await page.close();

  // Without home everything behaves as before: no Home button, the grid crumb reads
  // Workspace, and a fresh window restores the agent's last route.
  await write('workspace/workspace.json', registry(false));
  // The window reported its own routes since; an agent shows the machine again.
  await service.coordinator.execute('show_workspace', { entityId: 'machine', step: 0 });
  const plain = await open();
  await plain.getByRole('heading', { name: 'Machine · Overview' }).waitFor();
  assert.equal(hashOf(plain), '#/machine/0');
  assert.equal(await plain.getByRole('button', { name: 'Home', exact: true }).count(), 0);
  await plain.getByRole('button', { name: 'Workspace', exact: true }).waitFor();
  assert.equal(await plain.getByRole('region', { name: 'Home' }).count(), 0);

  assert.deepEqual(realPageErrors(errors), []);
  console.log('Home UI passed: a fresh window opens on Home ahead of the last agent route; reloads and explicit links keep theirs; Home on every page; All cards reaches the grid; the label reads the record and a live approved count and never claims final early; without home, launch and the top bar are unchanged.');
} finally {
  await browser?.close(); await service.close();
}
