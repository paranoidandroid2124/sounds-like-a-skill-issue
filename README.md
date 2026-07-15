# Sounds Like a Skill Issue

**Your model isn’t dumb. Your `SKILL.md` is.**

Frontier models got smarter. A lot of agent skills did not. This pack finds
stale instructions, makes performance claims show receipts, and checks whether
the next upgrade quietly set everything on fire.

Three memes. One unfunny rule: no claim without a baseline.

If a one-line change summons a 14-agent ceremony, this repo is for you.

## Install

After this repository is published:

```bash
npx skills add paranoidandroid2124/sounds-like-a-skill-issue
```

Install one skill when you do not need the whole set:

```bash
npx skills add paranoidandroid2124/sounds-like-a-skill-issue --skill skill-issue
npx skills add paranoidandroid2124/sounds-like-a-skill-issue --skill trust-me-bro
npx skills add paranoidandroid2124/sounds-like-a-skill-issue --skill this-is-fine
```

For repo-scoped Codex development, place selected directories under
`$REPO_ROOT/.agents/skills/`. For a user-wide install, ask `$skill-installer`
to install the selected paths from this GitHub repository. Restart Codex only
if a newly installed skill does not appear.

## The three suspects

| Skill | Use it to |
|---|---|
| `$skill-issue` | Find out whether the problem is the skill, not the model. |
| `$trust-me-bro` | Turn “it works, trust me” into paired, blind evidence. |
| `$this-is-fine` | Check whether an upgrade started a tiny compatibility fire. |

The loop is deliberately small:

```text
skill issue? → show receipts → this is fine
```

## Quick start

Point your agent at an existing skill:

```text
Use $skill-issue on ./skills/my-skill. Preserve safety boundaries, remove
generic coding advice, and show before/after instruction cost. Do not edit
until you have classified every proposed cut.
```

Then test the result:

```text
Use $trust-me-bro to compare the original and trimmed skill on five pinned
tasks. Keep the evaluator blind and report raw pass/fail evidence.
```

Run `$this-is-fine` when a model, harness, tool, or API changes. A canary
detects drift; it does not substitute for an efficacy trial.

## Why this exists

The 2026 evidence cuts both ways:

- [SkillsBench v1.1](https://arxiv.org/abs/2602.12670) reports a +16.6 point
  average lift from curated skills across its current 87-task evaluation, with
  focused skills of at most three modules outperforming exhaustive bundles.
- [SWE-Skills-Bench](https://arxiv.org/abs/2603.15401) reports zero pass-rate
  gain for 39 of 49 public SWE skills, only +1.2% average gain, token overhead
  up to 451%, and regressions from version-mismatched guidance.

So this project treats a skill as a narrow, testable intervention—not a belief
system. If a no-skill baseline already succeeds, deletion is a valid result.

See [RESEARCH.md](RESEARCH.md) for the GitHub landscape review and the design
rules derived from it.

## What the memes will not do

- They will not delete validation, security, accessibility, or data-loss guards.
- They will not use stars, prose length, or a self-review as proof of efficacy.
- They will not pin a "latest" model or tool name inside durable instructions.
- They will not add an installer, framework, database, or model API dependency.

## Validate

The repository uses only the Node.js standard library:

```bash
node scripts/check.mjs
node skills/skill-issue/scripts/audit-skill.mjs skills/skill-issue
node skills/trust-me-bro/scripts/summarize-trials.mjs --self-test
```

## Contribute

The most valuable contribution is a reproducible case where a skill hurts,
drifts, or clearly beats its baseline. See [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licensed. Treat third-party skills as executable dependencies: inspect
their instructions and scripts before use.
