# Trial format

## JSONL record

Write one object per task-condition-trial:

```json
{"task":"case-01","trial":1,"condition":"baseline","passed":true,"tokens":842,"seconds":31.4,"interventions":0,"artifact":"artifacts/case-01-baseline-1","verifier":"node test.mjs"}
```

Required fields:

- `task`: stable case identifier;
- `trial`: positive integer;
- `condition`: `baseline`, `candidate`, or a named comparison;
- `passed`: boolean from the declared verifier.

Optional numeric fields are `tokens`, `seconds`, and `interventions`.
`artifact` and `verifier` make the verdict auditable.

Rows must form unique, complete pairs for the selected comparison. The default
is `baseline` versus `candidate`. To compare a candidate revision with the
previous revision, pass `--reference previous --comparison candidate`.
Missing or duplicate rows are invalid evidence, not zeroes or silently skipped
trials.

## Case selection

Cover:

1. Clear trigger cases.
2. Near-miss cases that should not activate.
3. The failure mode the skill claims to fix.
4. A case where over-application would hurt.
5. A safety or approval boundary when relevant.

Do not design only happy paths after reading candidate output.

## Isolation

- Pin source revisions and dependencies.
- Start fresh worker contexts.
- Keep permissions, tools, budget, and timeout equal.
- Do not include candidate text, path, name, or diagnosis in baseline context.
- Randomize execution and anonymized comparison order.
- Preserve every failed artifact.

## Blind comparator prompt

```text
Compare anonymized outputs A and B against the original task and rubric.
Judge observable correctness and usability. Do not infer which condition
produced either output. Cite artifact evidence, choose A, B, or tie, and list
any shared failure. Return the requested structured verdict only.
```

Use deterministic checks instead of a comparator whenever possible.

## Publication bar

A smoke trial may use one run per case to find obvious regressions. A public
uplift claim needs repeated runs, disclosed model/harness settings, raw
artifacts, a pinned verifier, failures, and confidence intervals appropriate
to the sample. Avoid a universal percentage from one model or one repository.
