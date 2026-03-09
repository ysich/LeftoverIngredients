#!/usr/bin/env bash
set -euo pipefail

APP_NAME="leftover-ingredients"
APP_DIR="/var/www/LeftoverIngredients"
APP_PORT="${APP_PORT:-3000}"
APP_DOMAIN="${APP_DOMAIN:-}"
REPO_URL="${1:-}"
ZHIPU_API_KEY_VALUE="${ZHIPU_API_KEY:-}"

if [[ -z "$REPO_URL" ]]; then
  echo "Usage: bash deploy/ubuntu-install.sh <git_repo_url>"
  echo "Example: bash deploy/ubuntu-install.sh https://github.com/yourname/LeftoverIngredients.git"
  exit 1
fi

if [[ -z "$ZHIPU_API_KEY_VALUE" ]]; then
  echo "Missing ZHIPU_API_KEY."
  echo "Run like:"
  echo "ZHIPU_API_KEY='your_key' APP_DOMAIN='recipe.example.com' bash deploy/ubuntu-install.sh <git_repo_url>"
  exit 1
fi

echo "[1/8] Installing system packages"
sudo apt update
sudo apt install -y curl git nginx

if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs
fi

if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

echo "[2/8] Preparing application directory"
sudo mkdir -p /var/www

if [[ ! -d "$APP_DIR/.git" ]]; then
  sudo git clone "$REPO_URL" "$APP_DIR"
fi

sudo chown -R "$USER:$USER" "$APP_DIR"
cd "$APP_DIR"

echo "[3/8] Updating application code"
git fetch --all --prune
git pull --ff-only || true

echo "[4/8] Installing Node dependencies"
npm install

echo "[5/8] Writing .env"
cat > .env <<EOF
ZHIPU_API_KEY=$ZHIPU_API_KEY_VALUE
LLM_PROVIDER=zhipu
LLM_MODEL=glm-4.7
PORT=$APP_PORT
EOF
chmod 600 .env

echo "[6/8] Starting service with PM2"
pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
pm2 start ecosystem.config.js --only "$APP_NAME"
pm2 save

echo "[7/8] Writing Nginx config"
SERVER_NAME="${APP_DOMAIN:-_}"
sudo tee /etc/nginx/sites-available/"$APP_NAME" >/dev/null <<EOF
server {
    listen 80;
    server_name $SERVER_NAME;

    location / {
        proxy_pass http://127.0.0.1:$APP_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

sudo ln -sfn /etc/nginx/sites-available/"$APP_NAME" /etc/nginx/sites-enabled/"$APP_NAME"
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

echo "[8/8] Verifying service"
sleep 2
curl --fail "http://127.0.0.1:$APP_PORT/api/health"
echo
echo "Deployment completed."
echo "App dir: $APP_DIR"
echo "Port: $APP_PORT"
echo "Domain: ${APP_DOMAIN:-not set}"
echo "PM2 logs: pm2 logs $APP_NAME"
if [[ -n "$APP_DOMAIN" ]]; then
  echo "Next: sudo certbot --nginx -d $APP_DOMAIN"
fi
