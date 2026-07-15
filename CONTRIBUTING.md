# Contributing

Contribute evidence before advice.

## Best contribution: a reproducer

Open an issue or PR with:

1. Skill path and revision.
2. Model, harness, reasoning setting, and date.
3. Pinned task input or repository commit.
4. Same permissions and tools for baseline and candidate.
5. Raw outputs plus a deterministic verifier when possible.
6. Pass/fail, tokens, time, and user interventions.
7. The smallest proposed keep, trim, or delete change.

Remove secrets and do not submit production data.

## Pull requests

- Keep each PR to one observable capability or one eval case.
- Add no runtime dependency for work the standard library can do.
- Run `node scripts/check.mjs`.
- Include before/after evidence for behavior claims.
- Preserve security, validation, accessibility, and data-loss boundaries.
- Link the source and license for adapted material; do not copy
  source-available skills.

New generic workflow prose without a failing case will usually be declined.
