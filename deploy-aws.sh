#!/bin/bash

# AWS EC2 Deployment Automation Script

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}=== AWS EC2 Deployment for Poultry Farm ===${NC}"

# Check prerequisites
command -v aws >/dev/null 2>&1 || { echo -e "${RED}AWS CLI not installed${NC}"; exit 1; }

# Configuration
INSTANCE_NAME=${1:-poultry-farm}
AWS_REGION=${2:-us-east-1}
KEY_PAIR=${3:-poultry-key}
MY_IP=${4:-0.0.0.0/0}

if [ -z "$KEY_PAIR" ]; then
    echo -e "${RED}Key Pair Name is required${NC}"
    echo "Usage: $0 [instance-name] [region] [key-pair-name] [your-ip]"
    exit 1
fi

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$SCRIPT_DIR"
KEY_FILE="$SCRIPT_DIR/${KEY_PAIR}.pem"

# Get current directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$SCRIPT_DIR"

echo -e "${YELLOW}Step 1: Checking AWS credentials...${NC}"
aws sts get-caller-identity >/dev/null 2>&1 || { echo -e "${RED}Invalid AWS credentials${NC}"; exit 1; }
echo -e "${GREEN}AWS credentials valid${NC}"

echo -e "${YELLOW}Step 2: Finding Amazon Linux 2 AMI...${NC}"
AMI_ID=$(aws ec2 describe-images \
    --region "$AWS_REGION" \
    --filters "Name=name,Values=amzn2-ami-hvm-2.*x86_64-gp2" "Name=state,Values=available" \
    --query "Images[0].ImageId" \
    --output text)
echo -e "${GREEN}Using AMI: $AMI_ID${NC}"

echo -e "${YELLOW}Step 3: Creating Security Group...${NC}"
SG_NAME="${INSTANCE_NAME}-sg"
SG_ID=$(aws ec2 create-security-group \
    --group-name "$SG_NAME" \
    --description "Security group for Poultry Farm" \
    --region "$AWS_REGION" \
    --query "GroupId" \
    --output text 2>/dev/null || aws ec2 describe-security-groups \
    --region "$AWS_REGION" \
    --filters "Name=group-name,Values=$SG_NAME" \
    --query "SecurityGroups[0].GroupId" \
    --output text)

# Add rules
aws ec2 authorize-security-group-ingress \
    --group-id "$SG_ID" \
    --protocol tcp \
    --port 22 \
    --cidr "$MY_IP" \
    --region "$AWS_REGION" 2>/dev/null || true

aws ec2 authorize-security-group-ingress \
    --group-id "$SG_ID" \
    --protocol tcp \
    --port 80 \
    --cidr "0.0.0.0/0" \
    --region "$AWS_REGION" 2>/dev/null || true

echo -e "${GREEN}Security Group: $SG_ID${NC}"

echo -e "${YELLOW}Step 4: Launching EC2 Instance...${NC}"
INSTANCE_ID=$(aws ec2 run-instances \
    --image-id "$AMI_ID" \
    --instance-type t2.micro \
    --key-name "$KEY_PAIR" \
    --security-group-ids "$SG_ID" \
    --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=$INSTANCE_NAME}]" \
    --region "$AWS_REGION" \
    --query "Instances[0].InstanceId" \
    --output text)

echo -e "${YELLOW}Waiting for instance to run...${NC}"
aws ec2 wait instance-running --instance-ids "$INSTANCE_ID" --region "$AWS_REGION"

# Get public IP
PUBLIC_IP=$(aws ec2 describe-instances \
    --instance-ids "$INSTANCE_ID" \
    --region "$AWS_REGION" \
    --query "Reservations[0].Instances[0].PublicIpAddress" \
    --output text)

echo -e "${GREEN}Instance running at: $PUBLIC_IP${NC}"

echo -e "${YELLOW}Step 5: Waiting for SSH to be ready...${NC}"
for i in {1..30}; do
    if ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no -o ConnectTimeout=5 ec2-user@$PUBLIC_IP "echo ok" 2>/dev/null; then
        echo -e "${GREEN}SSH is ready${NC}"
        break
    fi
    echo "Waiting... ($i/30)"
    sleep 2
done

echo -e "${YELLOW}Step 6: Deploying application...${NC}"

# Create deployment script on EC2
ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no ec2-user@$PUBLIC_IP << 'DEPLOY_SCRIPT'
sudo yum update -y
sudo amazon-linux-extras enable nodejs18
sudo yum install -y nodejs nginx

# Create app directory
sudo mkdir -p /opt/poultry-farm
sudo chown ubuntu:ubuntu /opt/poultry-farm

# Create backend service
sudo tee /etc/systemd/system/poultry-farm.service > /dev/null << 'EOF'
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

# Create nginx config
sudo tee /etc/nginx/sites-available/poultry-farm > /dev/null << 'EOF'
server {
    listen 80;
    server_name _;

    location / {
        root /opt/poultry-farm/frontend;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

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

sudo ln -sf /etc/nginx/sites-available/poultry-farm /etc/nginx/sites-enabled/
sudo systemctl daemon-reload
sudo systemctl restart nginx
DEPLOY_SCRIPT

echo -e "${YELLOW}Step 7: Copying application files...${NC}"
ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no ec2-user@$PUBLIC_IP "mkdir -p /opt/poultry-farm/backend /opt/poultry-farm/frontend"

# Copy backend (excluding node_modules, we'll reinstall)
rsync -av --exclude='node_modules' --exclude='.git' \
    -e "ssh -i $KEY_FILE -o StrictHostKeyChecking=no" \
    "$APP_DIR/backend/" ec2-user@$PUBLIC_IP:/opt/poultry-farm/backend/

# Copy frontend dist
rsync -av --exclude='.git' \
    -e "ssh -i $KEY_FILE -o StrictHostKeyChecking=no" \
    "$APP_DIR/frontend/dist/" ec2-user@$PUBLIC_IP:/opt/poultry-farm/frontend/

echo -e "${YELLOW}Step 8: Installing dependencies and starting services...${NC}"
ssh -i "$KEY_FILE" -o StrictHostKeyChecking=no ec2-user@$PUBLIC_IP << 'INSTALL'
cd /opt/poultry-farm/backend
npm install --production
sudo systemctl enable poultry-farm
sudo systemctl start poultry-farm
sudo systemctl status poultry-farm --no-pager || true
INSTALL

echo -e "${GREEN}=== Deployment Complete! ===${NC}"
echo ""
echo -e "Access your application at: ${GREEN}http://$PUBLIC_IP${NC}"
echo ""
echo "Useful commands:"
echo "  ssh ec2-user@$PUBLIC_IP"
echo "  sudo systemctl status poultry-farm   # Check backend"
echo "  sudo systemctl status nginx          # Check web server"