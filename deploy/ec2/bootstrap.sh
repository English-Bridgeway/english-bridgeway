#!/usr/bin/env bash
# One-time (and safe to re-run) setup of the EC2 server for GitHub Actions deploys.
# Run it ON the server from the repo checkout, as the ubuntu user:
#
#   cd /var/www/english-bridgeway && git pull
#   sudo DOMAIN=englishbridgeway.com LE_EMAIL=you@example.com \
#        DEPLOY_PUBKEY="ssh-ed25519 AAAA... github-deploy" bash deploy/ec2/bootstrap.sh
#
# Optional: TURN=1 opens the voice-call relay ports in the firewall. APP_DIR (default
# /var/www/english-bridgeway), DEPLOY_USER (default deploy).
#
# What it does: OS security updates (automatic from now on), Docker, firewall (ufw), fail2ban,
# SSH hardening (keys only, no root login), a `deploy` user for GitHub Actions, a .env with
# strong random secrets if there is none, HTTPS certificate + host Nginx, daily DB backups.
set -Eeuo pipefail

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo." >&2; exit 1; }
DOMAIN="${DOMAIN:?Set DOMAIN, e.g. DOMAIN=englishbridgeway.com}"
LE_EMAIL="${LE_EMAIL:?Set LE_EMAIL, the address for certificate expiry emails}"
APP_DIR="${APP_DIR:-/var/www/english-bridgeway}"
DEPLOY_USER="${DEPLOY_USER:-deploy}"
ADMIN_USER="${SUDO_USER:-ubuntu}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export DEBIAN_FRONTEND=noninteractive

step() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

step "Updating the system and turning on automatic security updates"
apt-get update -q
apt-get -y -q upgrade
apt-get install -y -q ca-certificates curl gnupg ufw fail2ban unattended-upgrades nginx certbot cron
dpkg-reconfigure -f noninteractive unattended-upgrades
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
CONF

step "Docker"
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
if [ ! -f /etc/docker/daemon.json ]; then
  # Capped container logs (a full disk takes the site down) and containers keep running
  # while the Docker daemon itself is updated.
  cat > /etc/docker/daemon.json <<'CONF'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "5" },
  "live-restore": true
}
CONF
  systemctl restart docker
fi
systemctl enable --now docker

step "Deploy user '$DEPLOY_USER' (GitHub Actions signs in as this user)"
id "$DEPLOY_USER" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$DEPLOY_USER"
usermod -aG docker "$DEPLOY_USER"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
if [ -n "${DEPLOY_PUBKEY:-}" ]; then
  case "$DEPLOY_PUBKEY" in ssh-ed25519\ *|ssh-rsa\ *|ecdsa-sha2-*) ;; *) echo "DEPLOY_PUBKEY must be a PUBLIC key (ssh-ed25519 ...)" >&2; exit 1 ;; esac
  touch "/home/$DEPLOY_USER/.ssh/authorized_keys"
  grep -qxF "$DEPLOY_PUBKEY" "/home/$DEPLOY_USER/.ssh/authorized_keys" || echo "$DEPLOY_PUBKEY" >> "/home/$DEPLOY_USER/.ssh/authorized_keys"
  chown "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh/authorized_keys"
  chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"
else
  echo "No DEPLOY_PUBKEY given: add the GitHub deploy key to /home/$DEPLOY_USER/.ssh/authorized_keys later."
fi

step "App folder $APP_DIR"
mkdir -p "$APP_DIR"
if [ "$REPO_DIR" != "$APP_DIR" ]; then
  cp -n "$REPO_DIR/docker-compose.yml" "$REPO_DIR/.env.docker.example" "$APP_DIR/" 2>/dev/null || true
  mkdir -p "$APP_DIR/deploy" && cp "$REPO_DIR"/deploy/*.sh "$APP_DIR/deploy/"
fi
if [ ! -f "$APP_DIR/.env" ]; then
  # New install: strong random secrets. (An existing .env is never touched: changing
  # POSTGRES_PASSWORD on an existing database locks the API out, see docs/DEPLOY.md.)
  cp "$REPO_DIR/.env.docker.example" "$APP_DIR/.env"
  sed -i \
    -e "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" \
    -e "s|^SETTINGS_ENCRYPTION_KEY=.*|SETTINGS_ENCRYPTION_KEY=$(openssl rand -hex 32)|" \
    -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|" \
    -e "s|^PUBLIC_SITE_URL=.*|PUBLIC_SITE_URL=https://$DOMAIN|" \
    -e "s|^API_PUBLIC_URL=.*|API_PUBLIC_URL=https://$DOMAIN|" \
    "$APP_DIR/.env"
  echo "Created $APP_DIR/.env with random secrets. Still to fill in: ADMIN_EMAIL, ADMIN_PASSWORD (and Cashfree/AI keys or set them in the admin panel)."
fi
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$APP_DIR"
chmod 600 "$APP_DIR/.env"
# The repo checkout may be owned by another user now; let both use git in it.
git config --system --add safe.directory "$APP_DIR" 2>/dev/null || true

step "Firewall (ufw): SSH, HTTP, HTTPS${TURN:+, TURN}"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
if [ "${TURN:-}" = 1 ]; then
  ufw allow 3478/tcp; ufw allow 3478/udp; ufw allow 49160:49200/udp
fi
ufw --force enable

step "fail2ban (bans IPs that keep failing SSH logins)"
cat > /etc/fail2ban/jail.d/sshd.local <<'CONF'
[sshd]
enabled = true
maxretry = 5
findtime = 10m
bantime = 1h
CONF
systemctl enable --now fail2ban
systemctl restart fail2ban

step "SSH: keys only, no root login"
if [ -s "/home/$ADMIN_USER/.ssh/authorized_keys" ]; then
  cat > /etc/ssh/sshd_config.d/99-english-bridgeway.conf <<'CONF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
MaxAuthTries 3
LoginGraceTime 30
X11Forwarding no
AllowAgentForwarding no
CONF
  if sshd -t; then
    systemctl reload ssh 2>/dev/null || systemctl reload sshd
  else
    rm -f /etc/ssh/sshd_config.d/99-english-bridgeway.conf
    echo "sshd rejected the new settings; left SSH as it was." >&2
  fi
else
  echo "Skipped: $ADMIN_USER has no authorized_keys, so turning passwords off could lock you out."
fi

step "HTTPS certificate for $DOMAIN and www.$DOMAIN"
mkdir -p /var/www/html
rm -f /etc/nginx/sites-enabled/default
if [ ! -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
  # Temporary port-80 site so Let's Encrypt can check the domain points here.
  cat > /etc/nginx/sites-enabled/english-bridgeway <<CONF
server {
  listen 80;
  server_name $DOMAIN www.$DOMAIN;
  location ^~ /.well-known/acme-challenge/ { root /var/www/html; }
}
CONF
  nginx -t && systemctl reload nginx
  certbot certonly --webroot -w /var/www/html -d "$DOMAIN" -d "www.$DOMAIN" \
    --email "$LE_EMAIL" --agree-tos --no-eff-email --non-interactive
fi
mkdir -p /etc/letsencrypt/renewal-hooks/deploy
printf '#!/bin/sh\nsystemctl reload nginx\n' > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

step "Host Nginx site"
# Older hand-made site files for this domain would clash with the new one; keep a copy.
for f in /etc/nginx/sites-enabled/*; do
  [ -e "$f" ] || continue
  [ "$(basename "$f")" = english-bridgeway ] && continue
  if grep -q "$DOMAIN" "$f"; then
    mkdir -p /root/nginx-backup && cp -L "$f" "/root/nginx-backup/$(basename "$f").$(date +%s)" && rm -f "$f"
    echo "Moved old site $f to /root/nginx-backup/"
  fi
done
# Hide the nginx version. Newer Ubuntu nginx.conf already sets this, and a
# duplicate directive is a fatal error, so only add it when it's missing.
rm -f /etc/nginx/conf.d/eb-server-tokens.conf
if ! grep -Rqs '^[[:space:]]*server_tokens' /etc/nginx/nginx.conf /etc/nginx/conf.d/; then
  echo 'server_tokens off;' > /etc/nginx/conf.d/eb-server-tokens.conf
fi
sed "s/englishbridgeway\.com/$DOMAIN/g" "$REPO_DIR/deploy/ec2/nginx-site.conf" > /etc/nginx/sites-available/english-bridgeway
ln -sf /etc/nginx/sites-available/english-bridgeway /etc/nginx/sites-enabled/english-bridgeway
nginx -t
systemctl enable nginx
systemctl reload nginx

step "Daily database backup (03:15 UTC, keeps 14)"
cat > /etc/cron.d/english-bridgeway-backup <<CONF
15 3 * * * $DEPLOY_USER cd $APP_DIR && ./deploy/backup.sh daily >> $APP_DIR/backups/backup.log 2>&1
CONF
chmod 644 /etc/cron.d/english-bridgeway-backup
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR/backups"

step "Done"
cat <<MSG
Server is ready. Next:
 1. Fill in ADMIN_EMAIL / ADMIN_PASSWORD in $APP_DIR/.env if they are empty (sudo -u $DEPLOY_USER nano $APP_DIR/.env).
 2. Add this to the GitHub secret EC2_KNOWN_HOSTS (run on YOUR computer, compare with the server's fingerprints below):
      ssh-keyscan -t ed25519 $DOMAIN
    Server fingerprints:
$(for k in /etc/ssh/ssh_host_*_key.pub; do ssh-keygen -lf "$k" | sed 's/^/      /'; done)
 3. Push to main (or Actions → Deploy → Run workflow).
MSG
