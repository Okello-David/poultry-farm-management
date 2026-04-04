#!/bin/bash

# Poultry Farm Management - EC2 Deployment Script

echo "=== Deploying Poultry Farm Management ==="

# Create deployment directory
mkdir -p /opt/poultry-farm
cd /opt/poultry-farm

# Copy backend
cp -r /home/ubuntu/app/backend ./backend
cp -r /home/ubuntu/app/frontend/dist ./frontend

# Install backend dependencies
cd backend
npm install --production

# Create systemd service for backend
cat > /etc/systemd/system/poultry-farm.service << 'EOF'
[Unit]
Description=Poultry Farm Backend
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/poultry-farm/backend
ExecStart=/usr/bin/node server.js
Restart=always
Environment=PORT=5000

[Install]
WantedBy=multi-user.target
EOF

# Create Nginx configuration
cat > /etc/nginx/sites-available/poultry-farm << 'EOF'
server {
    listen 80;
    server_name _;

    # Frontend (React app)
    location / {
        root /opt/poultry-farm/frontend;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # Backend API proxy
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

# Enable nginx site
ln -sf /etc/nginx/sites-available/poultry-farm /etc/nginx/sites-enabled/

# Start services
systemctl daemon-reload
systemctl enable poultry-farm
systemctl start poultry-farm
systemctl restart nginx

echo "=== Deployment Complete ==="
echo "Application should be accessible at http://<your-ec2-public-ip>"