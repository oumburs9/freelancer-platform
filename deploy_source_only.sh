#!/bin/bash
# Deploy ONLY source files to server

# Upload updated source files individually
scp frontend/src/components/ClipRow.jsx root@31.97.119.212:/root/freelancer_platform/frontend/src/components/
scp frontend/src/components/Header.jsx root@31.97.119.212:/root/freelancer_platform/frontend/src/components/
scp backend/app.py root@31.97.119.212:/root/freelancer_platform/backend/

echo "Source files uploaded. Now SSH to server and run:"
echo "cd /root/freelancer_platform"
echo "docker stop freelancer-app"
echo "docker rm freelancer-app"
echo "docker build --no-cache -t freelancer-platform ."
echo "docker run -d --name freelancer-app -p 2024:5000 -v /root/freelancer_platform/backend/db:/app/db -v /root/freelancer_platform/backend/uploads:/app/uploads --restart unless-stopped freelancer-platform"
