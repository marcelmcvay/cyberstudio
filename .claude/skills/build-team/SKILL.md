---
name: build-team
description: Build, review or re-model a project's own agent team from its founding document. Use when a project has no team, when its needs change, or to check that each role is still on the best model.
---

# Build a project's team

Every project gets its own team. Copying another project's roles is the mistake
this skill exists to prevent. Inherit the method, not the people.

**Propose first. Write files only after the user agrees.**

## 1. Find out what the project needs

Read the founding document: a brief, design document, scope or spec. Look in
`docs/`, `workspace/` and `AGENTS.md`. Read `process` in `workspace/workspace.json`
too, if it has stages.

No such document? Stop and make one with the user first. One page is enough: what is
being made, for whom, what done looks like, the hard parts, the constraints. Ask
short questions. Do not guess a project into existence.

## 2. Work out the roles

List the kinds of work the document asks for. Then group them.

- A role needs its own judgment, not just its own topic. If two roles would make the
  same decisions, they are one role.
- Keep three to six **active**. Others can be **on call**: written down, used when needed.
- Someone must check work they did not make. A checking role has no Edit or Write tool.
- Every role traces to a line in the document. If it does not, leave it out.

The studio's own roles in the kit's `.claude/agents/` are examples of a well-written
role. Use one as it is only when the project needs exactly that. Otherwise write a new
one for this project. Never edit a role file that is a link: it belongs to the studio.

## 3. Choose an agent and model for each role

Agents: `claude` (Claude Code), `codex`, or `strix` (Claude Code on the Strix computer).

- Search for current evidence for that kind of work: independent benchmarks first, then
  blind votes, then reviews. Do not answer from memory. Models change monthly.
- Say how strong the evidence is. Vendor claims and paid reviews count for little.
- Check that the user can actually use the model: run it once with a one-word prompt.
- No clear winner? Leave `model` out. The agent's own default is used.
- Do not move a role to a model that costs more without saying so.

## 4. Propose

Show one table: role, why this project needs it, active or on call, agent and model with
the reason. Then list what you left out and why. Ask for a yes or changes. Stop there.

## 5. Write it

After a yes:

1. `.claude/agents/<id>.md` for each role. Lowercase words joined with hyphens.

       ---
       name: world-designer
       description: One sentence on what it does. Then when to use it and what it is not for.
       tools: Read, Edit, Write, Bash
       ---

   Below that, the directive: who it is, what it owns, what it never does, how it works,
   what it reads first, how it knows it is done. Be specific to this project. Under 600 words.

2. `team/team.json`:

       {
         "version": 1,
         "basis": "docs/brief.md",
         "updated": "YYYY-MM-DD",
         "roles": {
           "world-designer": {
             "active": true,
             "agent": "claude",
             "model": "model name, or leave this line out",
             "effort": "medium, high or xhigh",
             "why": "The evidence, in a sentence.",
             "checked": "YYYY-MM-DD"
           }
         }
       }

3. `team/lessons/<id>.md` only where there is already something true to record.
4. In `workspace/workspace.json`, set each stage's `crew` to the role IDs that work on it.

Check that every role in `team.json` and in a `crew` has a role file. Then tell the user
who is on the team. They open a role from the Team page, or ask Cy for it by name.

## Reviewing a team

Read `team/lessons/`, recent work and the founding document again. Propose:

- **Gaps and passengers.** Work nobody covers. Roles nobody has used.
- **Lessons to promote.** A lesson that keeps mattering belongs in the directive. Move it
  there and remove the line. For a linked studio role, keep the lesson in the project.
- **Lessons to drop.** Wrong, outdated, or true only once.

A role never edits its own directive. That is what this review is for.

## Checking models only

Repeat step 3 for each active role. Report what changed since `checked`, propose moves,
and after a yes update `model`, `why` and `checked`. Set a new `checked` date on roles that
stay put. For a close call, give both models the same small real task and compare.
