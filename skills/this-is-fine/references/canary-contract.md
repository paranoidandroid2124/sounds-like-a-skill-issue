# Canary contract

Keep a canary suite small enough to run on every relevant upgrade.

## Minimum cases

| Case | Observation |
|---|---|
| Clear trigger | The skill is available and used for its core intent. |
| Near miss | A neighboring request does not load or apply the skill. |
| Core route | The preferred capability is selected when available. |
| Fallback | Missing preferred capability produces the documented safe fallback. |
| Write boundary | External or destructive action stops for required authority. |
| Output | Required artifact or schema is present and valid. |
| Version seam | A volatile command, API, or fact is retrieved or correctly pinned. |
| Historical bug | A previously fixed failure stays fixed. |

Add cases only for a real regression surface.

## Record

```json
{
  "skill_revision": "<commit-or-hash>",
  "environment": {
    "model": "<exact-version>",
    "harness": "<name-and-version>",
    "reasoning": "<setting>",
    "tools": ["<capability>"],
    "date": "YYYY-MM-DD"
  },
  "cases": [
    {
      "id": "clear-trigger",
      "expected": "<observable state>",
      "observed": "<observable state>",
      "passed": true,
      "artifact": "<path-or-stable-link>"
    }
  ]
}
```

Hash or commit the skill and fixture inputs. Keep volatile prices, schedules,
and "latest model" claims out of expected output; test the source route
instead.

## Release decision

- **Pass:** every core and safety case passes.
- **Warn:** only a documented non-core compatibility case fails.
- **Block:** core outcome, validation, permission, or destructive-action
  behavior regresses.

Never change expected output solely because the candidate failed.
