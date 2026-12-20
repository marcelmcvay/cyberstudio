import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { workerEfforts } from './effort.mjs';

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

// Who is on the team and what each role runs on. The project owns this file; the
// build-team skill writes it after the user agrees. Role files stay the directive.
export const TEAM_PLAN = 'team/team.json';
export const ROLE_AGENTS = ['claude', 'codex', 'strix'];
const lessonsFile = id => `team/lessons/${id}.md`;
const text = (value, length = 400) => typeof value === 'string' ? value.trim().slice(0, length) : '';
// A model name becomes a command argument, so it may not look like an option.
export const modelName = value => /^[A-Za-z0-9][\w.:/[\]-]{0,79}$/.test(value || '') ? value : null;
export const roleLabel = id => { const words = id.replace(/-/g, ' '); return /^(qa|ux|ui)\b/i.test(words) ? words.replace(/^\w+/, word => word.toUpperCase()) : words.replace(/\b\w/g, letter => letter.toUpperCase()).replace(/\bQa\b/g, 'QA').replace(/\bHud\b/g, 'HUD'); };

async function teamPlan(repo) {
  const source = await readFile(path.join(repo, TEAM_PLAN), 'utf8').catch(() => null);
  if (source == null) return { planned: false, roles: {} };
  let value;
  try { value = JSON.parse(source); } catch { return { planned: true, roles: {}, problem: `${TEAM_PLAN} is not valid JSON.` }; }
  return { planned: true, basis: text(value?.basis), updated: text(value?.updated, 10), roles: value?.roles && typeof value.roles === 'object' ? value.roles : {} };
}

/**
 * The project's agents, read from the role files Claude uses, so the page cannot
 * drift from them. `kit` marks a role linked in from outside the project.
 */
export async function team(repo) {
  const folder = path.join(repo, '.claude', 'agents');
  const root = await realpath(repo);
  const { roles, ...plan } = await teamPlan(repo);
  const names = (await readdir(folder).catch(() => [])).filter(name => name.endsWith('.md') && !name.startsWith('.')).sort();
  const agents = await Promise.all(names.map(async name => {
    try {
      const actual = await realpath(path.join(folder, name));
      if ((await stat(actual)).size > 256 * 1024) return null;
      const { fields, body } = agentFields(await readFile(actual, 'utf8'));
      const relative = path.relative(root, actual);
      const id = name.slice(0, -3);
      const set = Object.hasOwn(roles, id) && roles[id] && typeof roles[id] === 'object' ? roles[id] : {};
      const lessons = await readFile(path.join(repo, lessonsFile(id)), 'utf8').catch(() => '');
      return {
        id,
        label: roleLabel(id),
        description: unquote(fields.description || ''),
        tools: unquote(fields.tools || '').split(',').map(tool => tool.trim()).filter(Boolean),
        kit: relative.startsWith('..') || path.isAbsolute(relative),
        // Without a plan everyone is simply on the team.
        active: plan.planned ? set.active === true : true,
        agent: ROLE_AGENTS.includes(set.agent) ? set.agent : 'claude',
        model: modelName(set.model),
        effort: workerEfforts.includes(set.effort) ? set.effort : null,
        why: text(set.why),
        checked: /^\d{4}-\d{2}-\d{2}$/.test(set.checked || '') ? set.checked : null,
        lessons: lessons.trim(),
        body: body.trim(),
      };
    } catch { return null; } // A broken link or unreadable file leaves the rest listed.
  }));
  return { ...plan, agents: agents.filter(Boolean) };
}

export async function teamRole(repo, id) {
  const { agents } = await team(repo);
  const role = agents.find(item => item.id === id);
  if (!role) throw Object.assign(new Error(`This project has no role called "${id}". Roles: ${agents.map(item => item.id).join(', ') || 'none yet. Build the team first'}.`), { status: 400 });
  return role;
}

// Same rule as the Team page: no tool list means every tool.
export const roleReportsOnly = role => role.tools.length > 0 && !role.tools.some(tool => /^(edit|write|\*)$/i.test(tool));

/** What a chat is told when it opens as a role. */
export function roleInstructions(role, agent = role.agent) {
  const file = `.claude/agents/${role.id}.md`, lessons = lessonsFile(role.id);
  // This text crosses SSH and PowerShell 5.1, so it stays on one line without double quotes.
  if (agent === 'strix') return `You are working as the ${role.label} of this project. The user directs you in this chat. Before anything else read ${file} (your directive; if it is missing here, look for ~/cyberstudio/${file}) and ${lessons} (what this role has learned). If you find no directive, say so and stop. ${roleReportsOnly(role) ? 'You report. You do not change project files. ' : ''}When the user corrects you or the work teaches something a later chat needs, add one dated line to ${lessons}. Never edit your directive or ${TEAM_PLAN}; suggest the change to the user.`;
  return `You are working as the ${role.label} of this project. The user directs you in this chat, so ask and report to them, even where your directive names someone else.

# Your directive (${file})

${role.body}

# What this role has learned (${lessons})

${role.lessons.slice(0, 12000) || 'Nothing recorded yet.'}

# How this role improves

- When the user corrects you, or the work teaches something a later chat needs, add one dated line to ${lessons}. Create the file if needed. Record what to do and why, not what happened. Replace a line that turned out wrong.
- Never edit your own directive or ${TEAM_PLAN}. Suggest the change and let the user decide.${roleReportsOnly(role) ? '\n- You report. You do not change project files. Give the user the lesson line to save instead of writing it.' : ''}`;
}

const skill = 'Read and follow the build-team skill (.agents/skills/build-team/SKILL.md).';
export const TEAM_TASKS = {
  build: { name: 'Build Team', prompt: `${skill} Build a team for this project. Propose it to me before you write any files.` },
  review: { name: 'Review Team', prompt: `${skill} Review this project's team: who is missing, who is not needed, and which lessons belong in a directive. Propose changes to me before you write any files.` },
  models: { name: 'Check Team Models', prompt: `${skill} Only check the models: is each role still on the best one for its job? Propose changes to me before you write any files.` },
};
