# Security policy

Report suspected vulnerabilities privately using GitHub's private vulnerability reporting (when enabled) or the official AutoZar1x support channel: https://t.me/AutoZar1xAdminBot. Do not publish credentials, personal information or exploit details in public issues.

## Maintainer checklist

- Keep GitHub account protected by a passkey or two-factor authentication. Review personal access tokens, SSH keys, installed apps and active sessions.
- Enable an active ruleset on main: restrict deletions, block force pushes. The current GitHub Pages publisher writes generated assets back to main; do not require pull requests for every push without first migrating deployment or configuring an appropriate trusted publisher bypass. Do not disable existing protections to resolve a build error.
- Turn on secret scanning, push protection, Dependabot alerts and private vulnerability reporting in repository settings.
- Set default workflow token access to read-only and disallow Actions from creating/approving pull requests. The publish job explicitly needs contents: write.
- Review workflow changes and lockfile diffs before merge. Do not run pull_request_target with untrusted code.
- Store server secrets only in backend secret storage, never in the browser bundle or Git. A Supabase publishable key is intentionally public and is not an authorization boundary.
- Rotate any accidentally exposed credential immediately; deleting a file does not remove its Git history.
- Review Security checks results and resolve high/critical advisories. A successful scan does not guarantee absence of vulnerabilities.
