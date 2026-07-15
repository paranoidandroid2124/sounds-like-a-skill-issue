# Decision rubric

Use this rubric only when the quick keep/trim/delete classification is
uncertain.

## 1. Capability delta

Ask what the agent cannot reliably recover from the task, repository, tools,
or current official source.

- High: private schema, fragile operation, exact policy, specialized
  technique, or known failure signature.
- Medium: useful selection heuristic that changes with context.
- Low: general programming, writing, planning, or review advice.

Keep high-delta content. Measure medium-delta content. Remove low-delta
content unless a trial proves value.

## 2. Failure cost

Increase instruction precision only as failure cost rises.

| Failure cost | Appropriate freedom |
|---|---|
| Reversible and local | State the outcome; leave method open. |
| Reviewable but expensive | Add constraints and an explicit check. |
| External, destructive, regulated, or lossy | Specify sequence, approval boundary, and rollback/readback. |

Do not use a high-risk ritual for a low-risk edit.

## 3. Observability

Prefer a short acceptance check over several paragraphs of process:

- code: focused test, type/lint check, reproduced behavior;
- web: DOM, console, interaction, screenshot when visual;
- document: render and inspect;
- research: primary sources and claim-level citations;
- external system: readback from the actual target.

If success cannot be observed, narrow the claimed outcome.

## 4. Volatility

Do not freeze frequently changing facts into durable prose.

- Retrieve current model, API, price, law, schedule, and tool availability at
  execution time.
- Keep a stable source route and a bounded fallback in the skill.
- Pin a version only when reproducibility requires it, and expose the pin as a
  canary input.

## 5. Instruction cost

Count metadata, body, routed references, scripts the agent must read, tool
calls, retries, time, and user interventions. File size is only a proxy.

A candidate is worth keeping when its capability or risk reduction exceeds
that total cost. No measurable gain means trim or delete.

## Decision table

| Capability delta | Failure cost | Paired evidence | Decision |
|---|---|---|---|
| High | Any | Positive or not yet feasible | Keep the minimum, record missing evidence. |
| Medium | High | Positive | Keep with a narrow trigger. |
| Medium | Low | None | Measure, then trim if neutral. |
| Low | Any | Neutral | Delete. |
| Any | Any | Negative | Disable or revert before rewriting. |
