# Deploying to AWS EC2 (CI/CD)

Every pull request runs **CI** (`.github/workflows/ci.yml`). Every push to `main` runs **Deploy**
(`.github/workflows/deploy.yml`): the same CI first, then the Docker images are built and pushed to
GitHub Container Registry (GHCR), and the EC2 server pulls and starts them. If the new version doesn't
pass its health check, the server switches back to the previous one by itself.

```
PR ──► CI: website build · API tests (PostgreSQL) · Docker smoke test · browser tests (Playwright) · npm audit · Trivy · gitleaks · CodeQL
main ──► CI ──► build + push images (ghcr.io/english-bridgeway/english-bridgeway/{server,web}:<commit>)
             ──► open SSH for this runner only (AWS OIDC) ──► deploy/remote-deploy.sh on EC2:
                 check .env → back up database → pull → start → /api/health ok? ──► done
                                                                     └─ no ──► previous images again, job fails
             ──► close SSH again · check https://englishbridgeway.com/api/health
```

Nothing secret is stored in the repository: keys live in GitHub secrets, the server's settings in
`/var/www/english-bridgeway/.env` on the server (mode 600), and AWS access uses short-lived OIDC tokens
instead of access keys.

## One-time setup

Server used below: **52.22.1.4**, domain **englishbridgeway.com**. Replace them if yours differ.

### 1. AWS console

| Where | What | Why |
| --- | --- | --- |
| EC2 → Elastic IPs | Allocate one and associate it with the instance (or check 52.22.1.4 already is one) | A normal public IP changes when the instance stops; DNS and the deploy would break |
| EC2 → Security groups → the instance's group → Inbound rules | **HTTP 80** and **HTTPS 443** from `0.0.0.0/0` and `::/0`. **SSH 22** from **My IP** only (delete any `0.0.0.0/0` SSH rule). If you use voice-call TURN: 3478 TCP+UDP and 49160-49200 UDP from anywhere. **Nothing else** (no 8080, no 5432) | Least privilege. Deploys open 22 for their own IP for a minute (step 3) |
| EC2 → Instance → Actions → Instance settings → Modify instance metadata options | IMDSv2 **Required** | Blocks the SSRF trick that steals instance credentials |
| EC2 → Volumes | Check the root volume is **Encrypted**. If not: snapshot → copy with encryption → new volume (or launch a new encrypted instance) | Data at rest |
| EC2 → Lifecycle Manager | Daily EBS snapshot policy, keep 7 | Whole-server backup on top of the daily database dump |
| Route 53 (or your DNS) | `A` records `englishbridgeway.com` and `www` → the Elastic IP | HTTPS certificate and canonical address |
| IAM → your user / root | MFA on the root account and every IAM user; no access keys on root | Account takeover is the biggest risk |
| Billing → Budgets | A monthly budget with an email alert | Notices abuse or a runaway cost early |
| CloudTrail / GuardDuty | Turn on (GuardDuty has a 30-day free trial) | Audit log and threat detection |

### 2. GitHub sign-in for AWS (OIDC, no AWS keys in GitHub)

1. **IAM → Identity providers → Add provider**: OpenID Connect, URL `https://token.actions.githubusercontent.com`,
   audience `sts.amazonaws.com`.
2. **IAM → Roles → Create role → Custom trust policy**, name it `github-deploy-english-bridgeway`
   (put your 12-digit account ID in):
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Principal": { "Federated": "arn:aws:iam::ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com" },
       "Action": "sts:AssumeRoleWithWebIdentity",
       "Condition": {
         "StringEquals": {
           "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
           "token.actions.githubusercontent.com:sub": "repo:English-Bridgeway/english-bridgeway:environment:production"
         }
       }
     }]
   }
   ```
   Only the `production` environment of this repository can use the role; forks and PRs can't.
3. Give the role one inline policy, limited to the instance's security group (region, account and
   group ID from the EC2 console; 52.22.x.x addresses are usually `us-east-1`):
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Action": ["ec2:AuthorizeSecurityGroupIngress", "ec2:RevokeSecurityGroupIngress"],
       "Resource": "arn:aws:ec2:REGION:ACCOUNT_ID:security-group/sg-XXXXXXXX"
     }]
   }
   ```
   That's all it can do: open and close a port on that one group.

Without this role the deploy still works, but then SSH must be open to GitHub's runners, which is
far weaker. Set it up.

### 3. Deploy key and the server

On **your own computer** (not the server), make a key used only by GitHub Actions:

```bash
ssh-keygen -t ed25519 -f eb-deploy -N "" -C github-deploy
cat eb-deploy.pub        # public half: goes on the server
```

On the **server** (`ssh ubuntu@52.22.1.4`), pull this code one last time and run the setup script:

```bash
cd /var/www/english-bridgeway && git pull
sudo DOMAIN=englishbridgeway.com LE_EMAIL=you@example.com \
     DEPLOY_PUBKEY="ssh-ed25519 AAAA...the whole eb-deploy.pub line... github-deploy" \
     bash deploy/ec2/bootstrap.sh
```

Add `TURN=1` before `bash` if you use the voice-call relay. The script (safe to run again):

- installs security updates and turns on **automatic security updates**; installs Docker if missing
- turns on the **ufw firewall** (22, 80, 443, and TURN ports if asked) and **fail2ban** for SSH
- **SSH**: keys only, no passwords, no root login (skipped if your user has no key, so you can't be locked out)
- creates the **`deploy` user** (in the `docker` group) with the GitHub key, and gives it the app folder
- creates `.env` with **random secrets** if there isn't one (an existing `.env` is never changed)
- gets the **Let's Encrypt certificate** and installs the host Nginx site from `deploy/ec2/nginx-site.conf`:
  HTTPS only, HTTP→HTTPS and www→apex redirects, HSTS, TLS 1.2/1.3, WebSockets, 200 MB uploads.
  Old site files for the domain are moved to `/root/nginx-backup/`.
- adds a **daily database backup** at 03:15 UTC (`backups/`, newest 14 kept)

From then on, deploys copy `docker-compose.yml` and `deploy/*.sh` to the server themselves, so
**don't `git pull` on the server any more**.

Check `.env` once: `sudo -u deploy nano /var/www/english-bridgeway/.env`. It needs `JWT_SECRET`
(32+ characters), `PUBLIC_SITE_URL=https://englishbridgeway.com`, `API_PUBLIC_URL` (same), and for a new
database `ADMIN_EMAIL` / `ADMIN_PASSWORD`. If you use TURN, add `COMPOSE_PROFILES=turn`. The deploy refuses
to start with a short `JWT_SECRET` and warns about the default database password.

### 4. GitHub settings

**Settings → Environments → New environment → `production`.** Optional but recommended: *Required
reviewers* (you approve each deploy) and *Deployment branches: main only*.

In that environment add these **secrets** (never paste them anywhere else, including chats):

| Secret | Value |
| --- | --- |
| `EC2_SSH_KEY` | The whole private key file `eb-deploy` (from `-----BEGIN` to `END-----`) |
| `EC2_KNOWN_HOSTS` | Output of `ssh-keyscan -t ed25519 52.22.1.4` run on your computer. Compare its fingerprint (`ssh-keyscan -t ed25519 52.22.1.4 \| ssh-keygen -lf -`) with the one bootstrap.sh printed. This pins the server's identity so a fake server can't receive the deploy |

and these **variables** (not secret). Put them under **Settings → Secrets and variables → Actions → Variables → Repository variables**, not in the environment: GitHub decides whether to run the deploy job before it opens the environment, so an environment-only `EC2_HOST` means every deploy is skipped:

| Variable | Value |
| --- | --- |
| `EC2_HOST` | `52.22.1.4` (deploys are skipped while this is empty) |
| `EC2_USER` | `deploy` |
| `APP_DIR` | `/var/www/english-bridgeway` |
| `SITE_URL` | `https://englishbridgeway.com` |
| `AWS_ROLE_ARN` | `arn:aws:iam::ACCOUNT_ID:role/github-deploy-english-bridgeway` |
| `AWS_REGION` | e.g. `us-east-1` |
| `EC2_SECURITY_GROUP_ID` | `sg-...` |

Then delete `eb-deploy` and `eb-deploy.pub` from your computer (or keep them in a password manager).

**Settings → Branches → Add rule for `main`**: require a pull request, and require the status checks
*Website*, *API*, *Docker images* and *Secrets and shell scripts* to pass. **Settings → Code security**:
turn on Dependabot alerts, Dependabot security updates, secret scanning and push protection.

### 5. First deploy

Merge to `main` (or **Actions → Deploy → Run workflow**). Watch the run; the *Deploy to EC2* job
prints each step. The first deploy tags the containers running now as the rollback version, so even
that one can go back.

## Tests

| Where | What | Run it yourself |
| --- | --- | --- |
| `server/test/` | API: health, headers, sign-up/login, admin auth, rate limits, webhook signatures, access rules | `cd server && npm test` (needs an empty PostgreSQL in `DATABASE_URL`) |
| `e2e/tests/` | Browser (Chromium, desktop + phone): every public page, sign-up → portal → log in, admin panel, menu on a phone, no sideways scrolling, security headers | start the site (`docker compose up -d`), then `cd e2e && npm ci && npx playwright install chromium && E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm test` |
| `mobile/test/` + `mobile.yml` | App: widget tests, `flutter analyze`, release APK opened on an Android emulator | `cd mobile && flutter test` |

## Day to day

| Task | How |
| --- | --- |
| Deploy | Merge a PR to `main` |
| Roll back to the version before the last deploy | Actions → Deploy → Run workflow → tick *rollback* |
| Deploy an older commit | Revert it on `main` (keeps history), or re-run that commit's Deploy run |
| Logs | `ssh` in, `cd /var/www/english-bridgeway && docker compose logs -f server` |
| Restart | `docker compose up -d` (uses the deployed images, `IMAGE_REPO`/`IMAGE_TAG` in `.env`) |
| Backup now | `./deploy/backup.sh manual` |
| Restore a backup | `gunzip -c backups/FILE.sql.gz \| docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'` (into an empty database) |
| Deploy history | `cat .deploy/history` |

### Rotate the database password

`POSTGRES_PASSWORD` is only read when the database is first created, so change it in the database first:

```bash
cd /var/www/english-bridgeway
NEW=$(openssl rand -hex 24)
docker compose exec db sh -c "psql -U \"\$POSTGRES_USER\" -c \"ALTER USER \\\"\$POSTGRES_USER\\\" PASSWORD '$NEW'\""
sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$NEW|" .env
docker compose up -d
```

### Rotate the deploy key

Make a new key pair, add the public key to `/home/deploy/.ssh/authorized_keys`, update `EC2_SSH_KEY`,
deploy once, then remove the old public key from `authorized_keys`.

## What protects what

| Layer | Protection |
| --- | --- |
| Network | Security group: only 80/443 open (22 to your IP, opened briefly for deploys); ufw on the host as a second wall; the app port 8080 listens on 127.0.0.1 only; PostgreSQL has no public port |
| TLS | Let's Encrypt, TLS 1.2/1.3, HSTS, HTTP→HTTPS, auto-renewal with Nginx reload |
| HTTP headers | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` (microphone only for this site), a CSP that blocks framing/plugins/`<base>` tricks, no Nginx or Express version |
| Abuse | Nginx rate limit on `/api/` per visitor IP plus the API's login/sign-up limits; the real visitor IP now reaches the API (before, every visitor shared one Docker IP and one limit); fail2ban for SSH |
| Containers | API runs as an unprivileged user with no Linux capabilities; Nginx keeps only the 4 it needs; `no-new-privileges`; health checks; capped log files |
| Secrets | GitHub environment secrets, OIDC instead of AWS keys, `.env` mode 600, the registry token lasts one run and is logged out after |
| Supply chain | `npm audit`, Trivy image scan, CodeQL, gitleaks, Dependabot, images built in CI with SBOM and provenance |
| Recovery | Database dump before every deploy and daily, automatic rollback, EBS snapshots |
