#!/bin/bash
# One-time setup of the Azure VM that hosts the game (Ubuntu 24.04, user "dosti", Caddy, Node and Python installed by
# cloud-init). Safe to run again. From your laptop:
#   ssh -i ~/.ssh/dosti_vm dosti@dostikhatam.southeastasia.cloudapp.azure.com 'sudo bash -s' < server/setup-vm.sh
# First run: it makes a key and prints it. Add that key to the GitHub repo as a read-only deploy key
#   (gh repo deploy-key add key.pub --repo 23f2005639/dosti-khatam --title dosti-vm), then run it again.
# After that the VM checks GitHub every minute: a push to main is live about a minute later.
set -euo pipefail
SITE=dostikhatam.southeastasia.cloudapp.azure.com
HOME_DIR=/home/dosti
REPO=$HOME_DIR/dosti-khatam
as() { sudo -u dosti -H "$@"; }

# 1. A read-only key for cloning the private repo
if [ ! -f $HOME_DIR/.ssh/github_deploy ]; then
  as ssh-keygen -q -t ed25519 -N '' -C dosti-vm-deploy -f $HOME_DIR/.ssh/github_deploy
fi
if ! grep -q github_deploy $HOME_DIR/.ssh/config 2>/dev/null; then
  printf 'Host github.com\n  IdentityFile ~/.ssh/github_deploy\n  IdentitiesOnly yes\n' | as tee -a $HOME_DIR/.ssh/config >/dev/null
  # GitHub's published host key (docs.github.com, "GitHub's SSH key fingerprints")
  echo 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' | as tee -a $HOME_DIR/.ssh/known_hosts >/dev/null
fi
if [ ! -d $REPO/.git ] && ! as git ls-remote -q git@github.com:23f2005639/dosti-khatam.git >/dev/null 2>&1; then
  echo "Add this read-only deploy key to the GitHub repo, then run this script again:"
  cat $HOME_DIR/.ssh/github_deploy.pub
  exit 1
fi

# 2. The code, its one dependency (ws) and the built page
[ -d $REPO/.git ] || as git clone -q git@github.com:23f2005639/dosti-khatam.git $REPO
(cd $REPO/server && as npm ci --omit=dev --no-audit --no-fund --silent)
(cd $REPO && as python3 build.py)

# 3. The game server: serves index.html and the online rooms on port 8080, restarts if it crashes
cat > /etc/systemd/system/dosti.service <<EOF
[Unit]
Description=Dosti Khatam: game page and online rooms
After=network-online.target

[Service]
User=dosti
WorkingDirectory=$REPO/server
Environment=PORT=8080 NODE_ENV=production
ExecStart=/usr/bin/node server.mjs
Restart=always
RestartSec=2
MemoryMax=300M
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=read-only
PrivateTmp=yes

[Install]
WantedBy=multi-user.target
EOF

# 4. Every minute: pull main, rebuild the page (the server picks it up by itself), restart only if server code changed.
# The last deployed commit is kept outside the repo, so a failed build is tried again a minute later.
cat > /usr/local/bin/dosti-update <<EOF
#!/bin/bash
set -euo pipefail
cd $REPO
as() { sudo -u dosti -H "\$@"; }
as git fetch -q origin main
new=\$(as git rev-parse origin/main)
old=\$(cat /var/lib/dosti-deployed 2>/dev/null || echo none)
[ "\$new" = "\$old" ] && exit 0
as git reset -q --hard "\$new"
as python3 build.py
if [ "\$old" = none ] || ! as git diff --quiet "\$old" "\$new" -- server/; then
  (cd server && as npm ci --omit=dev --no-audit --no-fund --silent)
  systemctl restart dosti
fi
echo "\$new" > /var/lib/dosti-deployed
echo "updated to \$(as git log -1 --format='%h %s')"
EOF
chmod 755 /usr/local/bin/dosti-update
cat > /etc/systemd/system/dosti-update.service <<EOF
[Unit]
Description=Dosti Khatam: pull the latest game from GitHub

[Service]
Type=oneshot
ExecStart=/usr/local/bin/dosti-update
EOF
cat > /etc/systemd/system/dosti-update.timer <<EOF
[Unit]
Description=Dosti Khatam: check GitHub every minute

[Timer]
OnBootSec=1min
OnUnitActiveSec=1min

[Install]
WantedBy=timers.target
EOF

# 5. Caddy: HTTPS for the Azure name (free certificate, renewed by itself), passing everything to the game server
cat > /etc/caddy/Caddyfile <<EOF
$SITE {
	reverse_proxy 127.0.0.1:8080
}
EOF

as git -C $REPO rev-parse HEAD > /var/lib/dosti-deployed # built above
systemctl daemon-reload
systemctl enable --now dosti.service dosti-update.timer
systemctl restart dosti.service
systemctl reload caddy
echo "Done: https://$SITE"
