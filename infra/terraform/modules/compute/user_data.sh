#!/usr/bin/env bash
set -euo pipefail

# Bootstrap Ubuntu LTS with Docker, Docker Compose plugin, and /opt/autoship
apt-get update -y
apt-get install -y ca-certificates curl gnupg

install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list

apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

usermod -aG docker ubuntu
systemctl enable --now docker

mkdir -p /opt/autoship/scripts /opt/autoship/monitoring
chown -R ubuntu:ubuntu /opt/autoship

# Seed initial .env.deploy so docker compose has a default image reference
cat > /opt/autoship/.env.deploy <<EOF
APP_IMAGE=${app_image}
APP_TAG=latest
EOF
chown ubuntu:ubuntu /opt/autoship/.env.deploy

# Start the stack if docker-compose.yml has been synced onto the instance
if [ -f /opt/autoship/docker-compose.yml ]; then
  cd /opt/autoship
  docker compose --env-file .env.deploy up -d
fi
