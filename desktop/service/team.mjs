import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

const unquote = value => value.trim().replace(/^(['"])([\s\S]*)\1$/, '$2');

/** Frontmatter fields of an agent file. Values may continue on indented lines. */
export function agentFields(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  const fields = {};
  let key = null;
  for (const line of match ? match[1].split(/\r?\n/) : []) {
    const field = /^([\w-]+):\s*(.*)$/.exec(line);
    if (field) { key = field[1]; fields[key] = /^[>|][+-]?$/.test(field[2]) ? '' : field[2]; }
    else if (key && /^\s+\S/.test(line)) fields[key] = `${fields[key]} ${line.trim()}`.trim();
  }
  return { fields, body: match ? text.slice(match[0].length) : text };
}

/**
 * The project's agents, read from the role files Claude uses, so the page cannot
 * drift from them. `kit` marks a role linked in from outside the project.
 */
export async function team(repo) {
  const folder = path.join(repo, '.claude', 'agents');
  const root = await realpath(repo);
  const names = (await readdir(folder).catch(() => [])).filter(name => name.endsWith('.md') && !name.startsWith('.')).sort();
  const agents = await Promise.all(names.map(async name => {
    try {
      const actual = await realpath(path.join(folder, name));
      if ((await stat(actual)).size > 256 * 1024) return null;
      const { fields, body } = agentFields(await readFile(actual, 'utf8'));
      const relative = path.relative(root, actual);
      return {
        id: name.slice(0, -3),
        description: unquote(fields.description || ''),
        tools: unquote(fields.tools || '').split(',').map(tool => tool.trim()).filter(Boolean),
        kit: relative.startsWith('..') || path.isAbsolute(relative),
        body: body.trim(),
      };
    } catch { return null; } // A broken link or unreadable file leaves the rest listed.
  }));
  return { agents: agents.filter(Boolean) };
}
