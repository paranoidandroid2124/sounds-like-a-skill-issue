# Sounds Like a Skill Issue

**Your model isn’t dumb. Your `SKILL.md` is.**

A three-skill lie detector for frontier-model instructions.

Audit stale skills. Make performance claims show receipts. Catch upgrades that
quietly set everything on fire.

**One unfunny rule: no claim without a baseline.**

## Install

```bash
npx skills add paranoidandroid2124/sounds-like-a-skill-issue
```

For repo-scoped Codex use, copy the skills you want into `.agents/skills/`.

## Meet the suspects

| Skill | What it catches |
|---|---|
| `$skill-issue` | Bloated, stale, generic, or model-pinned instructions that no longer earn their tokens. |
| `$trust-me-bro` | “It works” claims that cannot survive a pinned, paired, blind comparison. |
| `$this-is-fine` | Trigger, tool, safety, and output drift after a model, harness, or API upgrade. |

The loop is deliberately small:

```text
skill issue? → show receipts → this is fine
```

Saved you from one 14-agent ceremony? You know what the ⭐ is for.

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
