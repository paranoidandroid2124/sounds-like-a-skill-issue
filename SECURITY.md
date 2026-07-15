# Security

Agent skills can contain executable instructions and scripts. Review a skill
like any other dependency before installing it.

Do not include secrets, live credentials, or production data in trials,
fixtures, issues, or pull requests. Canary and trial runs must not perform
external writes unless the operator explicitly authorizes the exact target.

After publication, report vulnerabilities through the repository's private
GitHub security advisory flow rather than a public issue.
