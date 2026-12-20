# Modeling in Blender

Use this for things built from a description: terrain, structures, machines with
moving parts. For an object you have pictures of, use image to 3D instead.

    scripts/blender/modeler <brief.md> <output folder>

Codex writes a Blender script, runs it, looks at its own renders and corrects
itself. The folder keeps the script, so a model can be changed and rebuilt rather than
made again. It runs on the Strix unless you add `--on local`. It uses your Codex login.

## Writing the brief

Say what it is for, its real size, its limits (triangles, steepest slope), which views
matter, and exactly which files to deliver. For ground that something moves on, ask for
a height grid measured from the mesh. The look and the collision then agree.

## Which model

Checked 20 December 2026. Default: **GPT-6 Astra**.

| Source | What it found |
|---|---|
| [BlenderWorld](https://arxiv.org/abs/2610.23986), 223 tasks, October 2026 | GPT-6 Astra 79.9, Opus 5 73.0. The summary we read did not mention Opus 5.5. |
| [Blender AI Arena](https://blenderai.org/), blind votes | GPT-6.3 Astra 1890 ±78, Claude Opus 5.5 1656 ±68, GPT-6 Astra 1612 ±63. The last two are level. |
| [Top3D](https://www.top3d.ai/learn/best-ai-model-for-blender-3d), one author, not blind | Opus 5.5 won five of ten tests, GPT-6 Astra two. |

- Nobody tests large terrain directly. This is the best evidence, not proof.
- **GPT-6.3 Astra** leads the votes and came out on 11 December. Codex refused it on our
  login on 20 December. Try `--model gpt-6.3-astra` now and then, and change the default
  when it works.
- **Claude Opus 5.5** is a fair second opinion. Give a Claude session the same brief and
  compare the renders.

## Known limits

- `--on local`: Blender crashes at startup inside Codex's sandbox on a Mac, because it
  cannot reach the GPU. In our test Codex got round it with its own patch and rendered on
  the CPU. It works, slowly. Prefer the Strix.
- Tested end to end locally. Not yet run on the Strix: it was offline.
