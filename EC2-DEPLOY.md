# EC2 Deployment Guide

## Prerequisites
- AWS Account
- EC2 instance (t2.micro free tier recommended)
- SSH access to the instance

## Step 1: Launch EC2 Instance
1. Go to AWS Console → EC2 → Launch Instance
2. Choose "Ubuntu Server 22.04 LTS" (Free tier eligible)
3. Select t2.micro (or any free tier eligible instance)
4. Configure security group:
   - Open Port 80 (HTTP)
   - Open Port 22 (SSH)
5. Create or use existing key pair
6. Launch instance

## Step 2: Copy Application to EC2

From your local machine:
```bash
# Upload the project folder
scp -i your-key.pem -r /path/to/poultry-farm-management ubuntu@<EC2-PUBLIC-IP>:/home/ubuntu/app
```

## Step 3: Run Deployment Script

SSH into your EC2 instance:
```bash
ssh -i your-key.pem ubuntu@<EC2-PUBLIC-IP>
```

Then run:
```bash
cd /home/ubuntu/app
chmod +x deploy-ec2.sh
sudo ./deploy-ec2.sh
```

## Step 4: Access the Application

Open your browser and visit:
```
http://<EC2-PUBLIC-IP>
```

## Troubleshooting

Check backend status:
```bash
sudo systemctl status poultry-farm
```

Check nginx status:
```bash
sudo systemctl status nginx
```

View logs:
```bash
# Backend logs
sudo journalctl -u poultry-farm -f

# Nginx logs
sudo tail -f /var/log/nginx/error.log
```

## Notes
- The database file (poultry_farm.db) will persist in the backend folder
- To update the application, rebuild the frontend locally and re-upload the files