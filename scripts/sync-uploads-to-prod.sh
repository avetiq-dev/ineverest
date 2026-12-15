#!/bin/bash
# Syncs locally-uploaded article/ad images to production, since server/uploads/
# is gitignored and never travels via `git pull` on the prod host.
set -euo pipefail

SSH_KEY="$HOME/Downloads/ineverest.net.pem"
LOCAL_DIR="/var/www/articles/server/uploads/"
REMOTE="ubuntu@34.239.48.140:/var/www/ineverest-src/server/uploads/"

rsync -az -e "ssh -i $SSH_KEY -o StrictHostKeyChecking=accept-new" "$LOCAL_DIR" "$REMOTE"
