# Security

## Reporting a vulnerability

Please don't open a public issue. Use **Security → Report a vulnerability** on GitHub (private
advisory), or email the address on the site's Contact page. We aim to reply within 3 working days.

## How the site is protected

See [docs/DEPLOY.md → What protects what](docs/DEPLOY.md#what-protects-what): network and firewall,
TLS, security headers, rate limits, container hardening, secret handling, dependency and image
scanning, backups and rollback.

## Rules for contributors

- Never commit secrets (`.env`, keys, tokens). CI scans every PR with gitleaks; GitHub push protection
  should be on as well.
- Payment and AI keys go in the admin panel (stored encrypted) or the server's `.env`, never in code.
- New API routes that change data need `requireAdmin` / `requireLearner`, and login-like routes a `rateLimit`.
- Keep `npm audit --omit=dev --audit-level=high` clean; Dependabot opens update PRs weekly.
