# Production Deployment Guide: AWS Free Tier EC2 + Neon PostgreSQL + AWS S3

This guide deploys **NCC Management SaaS** on an **AWS Free Tier EC2** instance using:
- **Compute**: AWS EC2 (`t2.micro` or `t3.micro`, Ubuntu 24.04 LTS) running Docker Compose (`frontend` Nginx + `backend` Node/Express)
- **Database**: Neon PostgreSQL (`DATABASE_URL` in `.env` — no Postgres container uses RAM on EC2)
- **Media Storage**: AWS S3 (`ncc-saas-prod-uploads` in `us-east-1`)
- **Automated Updates**: GitHub Actions (`CI` + `Deploy to AWS EC2`)

---

## 1. Push Your Project to a Private GitHub Repository

1. Ensure sensitive local files (`.env`, `login.txt`, `uploads/`) stay ignored via `.gitignore`.
2. Initialize Git (if not already done) and push to GitHub:
   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "Prepare NCC Management SaaS for production deployment"
   git remote add origin https://github.com/<YOUR_ORG_OR_USER>/<YOUR_REPO>.git
   git push -u origin main
   ```

---

## 2. Launch an AWS Free Tier EC2 Instance

1. Open **AWS Console → EC2 → Launch instance**.
2. Configure:
   - **Name**: `ncc-saas-prod`
   - **AMI**: `Ubuntu Server 24.04 LTS (HVM)` (Free tier eligible)
   - **Instance type**: `t2.micro` or `t3.micro` (whichever says *Free tier eligible* in your region)
   - **Key pair**: Create/select an `.pem` or `.ed25519` SSH key pair and save it safely.
   - **Network / Security Group**: Allow inbound:
     - `SSH (22)` from **My IP** (later add GitHub Actions or allow SSH for deployment)
     - `HTTP (80)` from `0.0.0.0/0`
     - `HTTPS (443)` from `0.0.0.0/0`
   - **Storage**: `25 GB gp3` (within AWS Free Tier 30 GB EBS limit — needed for Docker images).
3. *(Optional, recommended)* Allocate an **Elastic IP** and associate it with your instance so its IP never changes on reboot.

---

## 3. One-Time EC2 Server Setup

SSH into your EC2 instance (`ssh -i your-key.pem ubuntu@<EC2_PUBLIC_IP>`) and run:

### A. Add 2 GB Swap Memory (Crucial for 1 GB RAM Free Tier Builds)
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### B. Install Docker, Docker Compose & Git
```bash
sudo apt-get update && sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker ubuntu
newgrp docker
```

### C. Clone Your Repo to `/opt/ncc-saas`
```bash
sudo mkdir -p /opt/ncc-saas
sudo chown ubuntu:ubuntu /opt/ncc-saas
git clone https://github.com/<YOUR_ORG_OR_USER>/<YOUR_REPO>.git /opt/ncc-saas
cd /opt/ncc-saas
```
*(For a private GitHub repo, clone with SSH deploy key or a fine-grained read-only GitHub PAT.)*

---

## 4. Configure Production `.env` on EC2

Create `/opt/ncc-saas/.env`:
```bash
cp .env.example .env
nano .env
```

Set these production values (generate two strong random 32+ char secrets via `openssl rand -hex 32`):

```env
NODE_ENV=production
APP_NAME="NCC Management System"
PORT=4000

# Use https://yourdomain.com once SSL is ready (or http://<EC2_PUBLIC_IP> temporarily)
FRONTEND_URL=https://yourdomain.com
CORS_ORIGINS=https://yourdomain.com

# Neon PostgreSQL connection string
DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require

SESSION_SECRET=<openssl-rand-hex-32>
SESSION_COOKIE_NAME=ncc.sid
SESSION_TTL_HOURS=24
# Keep blank when using HTTPS. Set to false ONLY while testing on plain http://<EC2_PUBLIC_IP>.
COOKIE_SECURE=
CSRF_SECRET=<openssl-rand-hex-32>

# Use 8080 if Caddy terminates HTTPS on 443, or 80 if using Cloudflare Proxy / plain HTTP
WEB_PORT=8080

STORAGE_DRIVER=s3
AWS_REGION=us-east-1
AWS_S3_BUCKET=ncc-saas-prod-uploads
AWS_S3_ENDPOINT=
AWS_S3_FORCE_PATH_STYLE=false
AWS_ACCESS_KEY_ID=<YOUR_IAM_ACCESS_KEY_ID>
AWS_SECRET_ACCESS_KEY=<YOUR_IAM_SECRET_ACCESS_KEY>

# Add live Razorpay & SES settings when ready
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

---

## 5. Enable HTTPS (Recommended: Caddy)

If you have a domain pointed at your EC2 Public IP (`A` record):
```bash
sudo apt-get install -y caddy
sudo cp /opt/ncc-saas/deploy/Caddyfile.example /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile   # replace yourdomain.com with your real domain
sudo systemctl reload caddy
```
Ensure `WEB_PORT=8080` is in `/opt/ncc-saas/.env`. Caddy will automatically obtain and renew Let's Encrypt TLS certificates on ports `80`/`443`.

*(Testing without a domain yet? Set `WEB_PORT=80`, `FRONTEND_URL=http://<EC2_IP>`, `CORS_ORIGINS=http://<EC2_IP>`, and `COOKIE_SECURE=false` temporarily until you attach a domain + HTTPS.)*

---

## 6. First Launch

```bash
cd /opt/ncc-saas
docker compose -f docker-compose.prod.yml up -d --build
```
Check status & logs:
```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f backend
curl -fsS https://yourdomain.com/api/v1/health
```
The backend container automatically runs `npx prisma migrate deploy` before booting.

---

## 7. Automated Updates via GitHub Actions

In your GitHub repository → **Settings → Secrets and variables → Actions**, add:
- `EC2_HOST`: Your EC2 public IP or hostname
- `EC2_USER`: `ubuntu`
- `EC2_SSH_KEY`: Full contents of the `.pem` private key used to SSH into EC2
- `EC2_APP_DIR` *(optional)*: `/opt/ncc-saas`

Once set:
1. Every push to `main` triggers **CI** (`typecheck`, `lint`, `test`, `build`).
2. When **CI** passes, **Deploy to AWS EC2** (`.github/workflows/deploy.yml`) automatically SSHes into EC2, pulls `main`, rebuilds containers, runs `prisma migrate deploy`, verifies `/api/v1/health`, and prunes old Docker layers.
3. You can also trigger a deploy manually from **GitHub → Actions → Deploy to AWS EC2 → Run workflow**.

### Rollback Procedure
If a release needs reverting:
1. Snapshot or branch Neon DB in the Neon Console before risky migrations.
2. On EC2:
   ```bash
   cd /opt/ncc-saas
   git log -n 5 --oneline
   git checkout <previous-good-commit-or-tag>
   docker compose -f docker-compose.prod.yml up -d --build
   ```
