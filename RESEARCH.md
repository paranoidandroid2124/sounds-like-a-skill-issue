# Research snapshot

Snapshot date: **2026-07-15**.

This report separates popularity signals from evidence that a skill improves
agent performance. Star counts are approximate GitHub snapshots, not quality
scores.

## Model state

- [OpenAI lists GPT-5.6 Sol, Terra, and Luna](https://developers.openai.com/api/docs/models)
  and recommends Sol for complex reasoning and coding. Current Codex guidance
  favors outcome/context/boundary/done contracts, the lowest sufficient
  reasoning effort, and subagents only for work that really decomposes.
- [Anthropic lists Claude Fable 5 as globally available](https://www.anthropic.com/news/redeploying-fable-5).
  Its conservative safety classifier can route flagged requests to Opus 4.8
  and can also flag benign coding work. That makes observed-behavior canaries
  more durable than assuming a model ID uniquely determines the runtime.
- [Google DeepMind lists Gemini 3.5 Pro as "coming soon"](https://deepmind.google/models/gemini/).
  Gemini 3.5 Flash is available; claiming measured 3.5 Pro optimization before
  release would be speculation.

The durable target is therefore not a model slug. It is a strong agent that
already plans, codes, searches, and calls tools, but still benefits from
non-obvious domain constraints and observable verification.

## GitHub landscape

| Repository | Approx. stars | Pattern worth learning | Cost or risk |
|---|---:|---|---|
| [obra/superpowers](https://github.com/obra/superpowers) | 255k | Memorable promise, complete user journey, multi-harness packaging, strong verification language. | Mandatory rituals and broad triggers can tax simple work. |
| [mattpocock/skills](https://github.com/mattpocock/skills) | 170k | Tiny, composable skills such as `grill-me`; memorable names; low instruction burden. | Persona/process skills still need baseline evidence. |
| [anthropics/skills](https://github.com/anthropics/skills) | 161k | Open format, production examples, progressive disclosure, scripts for deterministic work. | Some complex examples are source-available rather than reusable; large bodies still cost context. |
| [github/spec-kit](https://github.com/github/spec-kit) | 121k | Clear enemy ("vibe coding"), one-command start, visible workflow, broad agent support. | Spec artifacts can exceed the value of small changes. |
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | 83k | One-sentence philosophy, memorable decision ladder, explicit safety exceptions, public benchmark corrections. | "Every coding task" scope can become ambient context tax. |
| [gsd-build/get-shit-done](https://github.com/gsd-build/get-shit-done) | 65k | Outcome-first name, one-shot install, release cadence, multilingual reach. | Archived repositories show that update and succession plans matter. |
| [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/bmad-method) | 51k | Strong brand, scale-adaptive workflows, docs/community/release funnel. | Large role and artifact systems can overfit weaker-model needs. |
| [sickn33/agentic-awesome-skills](https://github.com/sickn33/agentic-awesome-skills) | 43k | Searchable catalog, risk/provenance filters, selective installation. | Quantity is discovery value, not efficacy evidence. |
| [wshobson/agents](https://github.com/wshobson/agents) | 38k | Generated harness adapters, smoke tests, progressive disclosure, evaluation docs. | Large catalogs create routing and drift surface. |
| [vercel-labs/skills](https://github.com/vercel-labs/skills) | 26k | Category-owning name and a one-line installer across many agents. | Distribution cannot establish that any installed skill helps. |
| [NVIDIA/skills](https://github.com/NVIDIA/skills) | 2.5k | Provenance, signatures, skill cards, and benchmark publication gates. | Governance machinery is too heavy for most single-skill repos. |

Other useful primary examples include
[OpenAI's current plugin skills](https://github.com/openai/plugins),
[Supabase agent skills](https://github.com/supabase/agent-skills), and
[12-Factor Agents](https://github.com/humanlayer/12-factor-agents).

## Repeated winning patterns

1. **One memorable promise.** Users understand the product before its file
   tree.
2. **One skill, one observable gap.** Narrow domain/tool knowledge beats a
   generic instruction to "code better."
3. **Precise routing.** Put positive triggers and near-miss exclusions in the
   description.
4. **Progressive disclosure.** Load metadata first, a short `SKILL.md` on
   activation, and references or scripts only when needed.
5. **Risk-adaptive freedom.** Leave design choices open; constrain migrations,
   external writes, destructive operations, and data validation.
6. **Tools over prose.** Make repeated or exact operations deterministic.
7. **Observable done.** Tests, readback, render checks, source checks, or live
   state—not the implementer's confidence.
8. **Cheap installation.** Reuse the existing `npx skills add` ecosystem
   before owning an installer.
9. **Reproducers as contributions.** A failing task is more valuable than a
   new page of advice.
10. **Honest releases.** Pin evidence, publish failures, support update and
    uninstall paths.

## Patterns to retire on strong models

- "Invoke this if there is even a 1% chance it applies."
- Preloading every skill body.
- Brainstorming, TDD, plans, commits, and multiple reviewers for every task.
- Fixed model names, reasoning levels, tool names, and local paths.
- Generic programming tutorials the base model already knows.
- Repeated ALL-CAPS warnings and rationalization tables.
- Default subagent fan-out when tasks share state.
- Performance claims without a no-skill baseline.

Root-cause debugging, tests, planning, and review are not obsolete. Applying
all of them unconditionally is.

## Evidence behind Sounds Like a Skill Issue

[SkillsBench v1.1](https://www.skillsbench.ai/blogs/skillsbench-1-1) evaluates
87 tasks across 18 model-harness configurations in its paper aggregate.
Curated skills improve mean resolution from 33.9% to 50.5%, while focused
skills with no more than three modules outperform larger bundles.

[SWE-Skills-Bench](https://arxiv.org/abs/2603.15401) pairs 49 public SWE skills
with pinned repositories and execution-based acceptance tests. Thirty-nine
show no pass-rate lift; only seven show meaningful gains; three regress by up
to 10% because guidance conflicts with the project version.

Those results motivate three separate jobs:

1. `skill-issue`: reduce the instruction intervention.
2. `trust-me-bro`: measure marginal value against baseline.
3. `this-is-fine`: detect time-dependent drift cheaply.

## Frontier-native skill contract

```text
Trigger: exact intent plus a nearby exclusion
Goal: one observable result
Keep: non-obvious facts, real safety boundaries, tool routing, stop condition
Freedom: as much as the failure cost permits
Action: inspect → smallest valid action → verify
Proof: raw artifact or external observation
Upgrade: rerun a pinned canary; never trust "latest" prose
```

Anything else must earn its context cost.
