# Deployment Log

> **Historical record.** The EC2 deployment described here is decommissioned — the host is not live
> and the credentials referenced are not valid. It also predates the `db-restructure` branch, so the
> files and routes listed below no longer exist. Kept for history; see `README.md` for how the
> application is run now.

## Production Deployment - 2026-04-17

### Server Details
- **IP Address:** 44.200.27.94
- **Instance:** AWS EC2 (Amazon Linux 2)
- **Branch Deployed:** stable-deploy

### Deployment Summary

| Step | Action | Status |
|------|--------|--------|
| 1 | Build frontend | ✅ Success |
| 2 | Sync backend to EC2 | ✅ Success |
| 3 | Sync frontend dist to EC2 | ✅ Success |
| 4 | Install backend dependencies | ✅ Success |
| 5 | Restart backend service | ✅ Success |
| 6 | Restart nginx | ✅ Success |

### Files Deployed

**Backend:**
- All route files (birds, feed, treatments, eggs, expenses, husks, bird-sales)
- All controller files
- All middleware (auth, batch validation, error handling)
- All services (analytics, alerts, recommendations)
- Server entry point (server.js)
- Database file (preserved)

**Frontend:**
- Built production files from `frontend/dist/`
- index.html
- assets/index.{hash}.js (208KB)
- assets/index.{hash}.css (14KB)

### Access Points

| Service | URL |
|---------|-----|
| Application | http://44.200.27.94 |
| API | http://44.200.27.94/api |

### Commands Used

```bash
# Local - Build frontend
cd frontend && npm run build

# Local - Sync to EC2
rsync -av --exclude='node_modules' backend/ ec2-user@44.200.27.94:/opt/poultry-farm/backend/
rsync -av frontend/dist/ ec2-user@44.200.27.94:/opt/poultry-farm/frontend/

# Remote - Install dependencies
cd /opt/poultry-farm/backend && npm install --production

# Remote - Restart services
sudo systemctl restart poultry-farm
sudo systemctl restart nginx
```

### Service Status

```
poultry-farm.service - Active (running)
nginx.service - Active (running)
```

### Database

- **Location:** /opt/poultry-farm/backend/poultry_farm.db
- **Status:** Preserved (existing data maintained)

---

## Previous Deployments

### Prototype Deployment - 2026-04-04
- Initial deployment to test functionality
- Used deploy-ec2.sh script
- Basic setup with nginx + node backend