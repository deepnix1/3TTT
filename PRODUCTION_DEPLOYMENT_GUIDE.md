# 🚀 Production Deployment Guide

## Overview
Bu dokümanda **Local Development** → **Production** geçişi için yapılması gereken tüm değişiklikler listelenmiştir.

**Not:** Canton Network'te zaten bir **Participant Node**'unuz var. Sadece ona bağlanacağız.

---

## 📋 **1. Environment Variables**

### **Backend (`backend/.env.production`)**

```env
# Database - Production PostgreSQL
DATABASE_URL="postgresql://uttt_user:STRONG_PASSWORD@prod-db-host:5432/uttt_canton?ssl=true&sslmode=require"

# JWT Authentication
JWT_SECRET="CHANGE_THIS_TO_64_CHAR_RANDOM_STRING_IN_PRODUCTION_abc123xyz789"
JWT_EXPIRY="24h"

# Server Configuration
PORT=8080
NODE_ENV="production"

# CORS - Production Domain
CORS_ORIGIN="https://yourdomain.com"

# Canton Network - Production Participant Node
CANTON_JSON_API_URL="https://your-participant-node.canton.network:7575"
CANTON_API_TOKEN="YOUR_CANTON_JWT_TOKEN_FROM_PARTICIPANT_NODE"
CANTON_APPLICATION_ID="uttt-app"
CANTON_OPERATOR_PARTY_ID="YOUR_OPERATOR_PARTY_ID_FROM_CANTON"

# Canton Legacy (for reference)
CANTON_PARTICIPANT_HOST="your-participant-node.canton.network"
CANTON_PARTICIPANT_PORT="7575"

# Price Feed APIs - REAL API KEYS
COINMARKETCAP_API_KEY="your-real-cmc-api-key"
COINGECKO_API_KEY="your-real-coingecko-api-key"

# Rate Limiting
RATE_LIMIT_WINDOW_MS="900000"
RATE_LIMIT_MAX_REQUESTS="100"

# Session Configuration
SESSION_TIMEOUT_MS="3600000"

# Game Configuration
GAME_MOVE_TIMEOUT_MS="30000"
MATCHMAKING_TIMEOUT_MS="300000"

# Maintenance Mode
MAINTENANCE_MODE="false"
DISASTER_RECOVERY_MODE="false"

# Redis - Production
REDIS_URL="redis://prod-redis-host:6379"
# OR Redis Cloud
# REDIS_URL="redis://default:password@redis-cloud-host:12345"
```

### **Frontend (`frontend/.env.production`)**

```env
# API Configuration - Production URLs
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_WEBSOCKET_URL=wss://api.yourdomain.com

# JWT Secret (must match backend)
JWT_SECRET=CHANGE_THIS_TO_64_CHAR_RANDOM_STRING_IN_PRODUCTION_abc123xyz789

# Environment
NODE_ENV=production
```

---

## 🔐 **2. JWT Secret Generation**

Production için güçlü bir JWT secret oluşturun:

```bash
# Node.js ile
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# OpenSSL ile
openssl rand -hex 64

# Python ile
python -c "import secrets; print(secrets.token_hex(64))"
```

**Önemli:** Backend ve Frontend'de AYNI secret kullanılmalı!

---

## 🏗️ **3. Canton Network Configuration**

### **Mevcut Participant Node Bilgileri**

Canton Network'te zaten bir Participant Node'unuz var. Aşağıdaki bilgileri toplayın:

#### **A. JSON Ledger API Endpoint**
```
Format: https://your-participant-node.canton.network:7575
```

**Nasıl bulunur:**
- Canton Network dashboard'unuzdan
- Participant Node admin konsolundan
- Canton Network support'tan

#### **B. API Authentication Token**
```
Format: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Nasıl alınır:**
```bash
# Canton Console'da
participant.ledger_api.auth.create_token(
  applicationId = "uttt-app",
  actAs = List("operator::yournamespace")
)
```

#### **C. Operator Party ID**
```
Format: operator::yournamespace::abc123
```

**Nasıl bulunur:**
```bash
# Canton Console'da
participant.parties.list()
```

Veya yeni party oluştur:
```bash
participant.parties.enable("operator")
```

#### **D. DAML Packages Upload**

Production'a geçmeden önce DAML contracts'ları upload edin:

```bash
# 1. DAML contracts'ları build et
cd daml
daml build

# 2. .dar dosyasını Canton'a upload et
# Canton Console'da:
participant.dars.upload("path/to/uttt-contracts.dar")

# VEYA REST API ile:
curl -X POST https://your-participant-node.canton.network:7575/v2/packages/upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "darFile=@uttt-contracts.dar"
```

---

## 🐳 **4. Docker Configuration**

### **Production Docker Compose**

`docker-compose.prod.yml` oluşturun:

```yaml
version: '3.8'

services:
  # PostgreSQL Database
  postgres:
    image: postgres:16-alpine
    container_name: uttt-postgres-prod
    restart: always
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: uttt_canton
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - internal
    # NO PORT EXPOSE - internal only

  # Redis for matchmaking
  redis:
    image: redis:7-alpine
    container_name: uttt-redis-prod
    restart: always
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    networks:
      - internal
    # NO PORT EXPOSE - internal only

  # Backend API
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.prod
    container_name: uttt-backend-prod
    restart: always
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/uttt_canton?ssl=false
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
      JWT_SECRET: ${JWT_SECRET}
      NODE_ENV: production
      PORT: 8080
      CORS_ORIGIN: ${CORS_ORIGIN}
      CANTON_JSON_API_URL: ${CANTON_JSON_API_URL}
      CANTON_API_TOKEN: ${CANTON_API_TOKEN}
      CANTON_APPLICATION_ID: uttt-app
      CANTON_OPERATOR_PARTY_ID: ${CANTON_OPERATOR_PARTY_ID}
      COINMARKETCAP_API_KEY: ${COINMARKETCAP_API_KEY}
      COINGECKO_API_KEY: ${COINGECKO_API_KEY}
    depends_on:
      - postgres
      - redis
    networks:
      - internal
      - web
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.backend.rule=Host(`api.yourdomain.com`)"
      - "traefik.http.routers.backend.entrypoints=websecure"
      - "traefik.http.routers.backend.tls.certresolver=letsencrypt"
      - "traefik.http.services.backend.loadbalancer.server.port=8080"

  # Frontend Next.js
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.prod
    container_name: uttt-frontend-prod
    restart: always
    environment:
      NEXT_PUBLIC_API_URL: https://api.yourdomain.com
      NEXT_PUBLIC_WEBSOCKET_URL: wss://api.yourdomain.com
      NODE_ENV: production
    networks:
      - web
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.frontend.rule=Host(`yourdomain.com`)"
      - "traefik.http.routers.frontend.entrypoints=websecure"
      - "traefik.http.routers.frontend.tls.certresolver=letsencrypt"
      - "traefik.http.services.frontend.loadbalancer.server.port=3000"

  # Traefik Reverse Proxy (SSL/TLS)
  traefik:
    image: traefik:v2.10
    container_name: traefik-prod
    restart: always
    command:
      - "--api.dashboard=true"
      - "--providers.docker=true"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.letsencrypt.acme.email=admin@yourdomain.com"
      - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - traefik_letsencrypt:/letsencrypt
    networks:
      - web

networks:
  internal:
    driver: bridge
  web:
    driver: bridge

volumes:
  postgres_data:
  redis_data:
  traefik_letsencrypt:
```

### **Production Dockerfiles**

#### **Backend Dockerfile.prod**

```dockerfile
# backend/Dockerfile.prod
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY src ./src
COPY prisma ./prisma

# Generate Prisma client
RUN npx prisma generate

# Build TypeScript
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Install runtime dependencies
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production

# Copy built files and Prisma schema
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/prisma ./prisma

# Set environment
ENV NODE_ENV=production

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s \
  CMD node -e "require('http').get('http://localhost:8080/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start server
CMD ["node", "dist/index.js"]
```

#### **Frontend Dockerfile.prod**

```dockerfile
# frontend/Dockerfile.prod
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build Next.js app
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Set environment
ENV NODE_ENV=production

# Copy necessary files
COPY --from=builder /app/next.config.js ./
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s \
  CMD node -e "require('http').get('http://localhost:3000', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start server
CMD ["node", "server.js"]
```

---

## 🔒 **5. Secrets Management**

Production'da secrets'ları `.env` dosyalarında SAKLAMAYIN!

### **Option 1: Docker Secrets**

```bash
# Secrets oluştur
echo "your-jwt-secret" | docker secret create jwt_secret -
echo "your-db-password" | docker secret create db_password -
echo "your-canton-token" | docker secret create canton_token -

# docker-compose.prod.yml'de kullan
services:
  backend:
    secrets:
      - jwt_secret
      - canton_token
    environment:
      JWT_SECRET_FILE: /run/secrets/jwt_secret
      CANTON_API_TOKEN_FILE: /run/secrets/canton_token

secrets:
  jwt_secret:
    external: true
  canton_token:
    external: true
```

### **Option 2: Environment Variables (Server)**

```bash
# Server'da environment variables set et
export JWT_SECRET="your-secret"
export CANTON_API_TOKEN="your-token"

# Docker Compose çalıştır
docker-compose -f docker-compose.prod.yml up -d
```

---

## 🚀 **6. Deployment Steps**

### **İlk Deployment**

```bash
# 1. Repository'yi clone et
git clone https://github.com/yourusername/uttt-canton.git
cd uttt-canton

# 2. Production environment variables set et
cp backend/.env.example backend/.env.production
cp frontend/.env.example frontend/.env.production
# Dosyaları düzenle!

# 3. Docker images build et
docker-compose -f docker-compose.prod.yml build

# 4. Database migration çalıştır
docker-compose -f docker-compose.prod.yml run --rm backend npx prisma migrate deploy

# 5. Services başlat
docker-compose -f docker-compose.prod.yml up -d

# 6. Logs kontrol et
docker-compose -f docker-compose.prod.yml logs -f

# 7. Health check
curl https://api.yourdomain.com/health
curl https://yourdomain.com
```

### **Update Deployment**

```bash
# 1. Yeni kodu pull et
git pull origin main

# 2. Images rebuild et
docker-compose -f docker-compose.prod.yml build

# 3. Database migration (eğer varsa)
docker-compose -f docker-compose.prod.yml run --rm backend npx prisma migrate deploy

# 4. Services restart et
docker-compose -f docker-compose.prod.yml up -d

# 5. Old images temizle
docker image prune -f
```

---

## 📊 **7. Monitoring & Logging**

### **Log Management**

```bash
# Logs görüntüle
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f frontend

# Log rotation setup (host machine)
# /etc/docker/daemon.json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

### **Monitoring Tools (Önerilen)**

- **Uptime Monitoring:** UptimeRobot, Pingdom
- **Error Tracking:** Sentry
- **Performance:** New Relic, Datadog
- **Logs:** Papertrail, Loggly
- **Metrics:** Prometheus + Grafana

---

## 🔧 **8. Database Management**

### **Backup Strategy**

```bash
# Automated backup script
#!/bin/bash
# backup-db.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups"
DB_NAME="uttt_canton"

docker exec uttt-postgres-prod pg_dump -U uttt_user $DB_NAME | gzip > $BACKUP_DIR/backup_$DATE.sql.gz

# Keep only last 7 days
find $BACKUP_DIR -name "backup_*.sql.gz" -mtime +7 -delete
```

```bash
# Crontab ekle (her gün 2:00 AM)
0 2 * * * /path/to/backup-db.sh
```

### **Restore from Backup**

```bash
# Backup'tan restore
gunzip -c backup_20241209.sql.gz | docker exec -i uttt-postgres-prod psql -U uttt_user -d uttt_canton
```

---

## 🌐 **9. Domain & SSL Setup**

### **DNS Configuration**

```
# A Records
yourdomain.com          → YOUR_SERVER_IP
api.yourdomain.com      → YOUR_SERVER_IP
www.yourdomain.com      → YOUR_SERVER_IP

# CNAME (optional)
*.yourdomain.com        → yourdomain.com
```

### **SSL/TLS (Let's Encrypt)**

Traefik otomatik olarak SSL certificate alacak. Manuel için:

```bash
# Certbot ile
certbot certonly --standalone -d yourdomain.com -d api.yourdomain.com
```

---

## ✅ **10. Pre-Deployment Checklist**

### **Canton Network**
- [ ] Participant Node erişimi test edildi
- [ ] JSON Ledger API endpoint doğrulandı
- [ ] API token alındı ve test edildi
- [ ] Operator Party ID belirlendi
- [ ] DAML contracts (.dar) upload edildi
- [ ] Test transaction çalıştırıldı

### **Environment Variables**
- [ ] JWT_SECRET değiştirildi (64+ char random)
- [ ] DATABASE_URL production DB'ye ayarlandı
- [ ] CORS_ORIGIN production domain'e ayarlandı
- [ ] CANTON_JSON_API_URL production endpoint'e ayarlandı
- [ ] CANTON_API_TOKEN eklendi
- [ ] CANTON_OPERATOR_PARTY_ID eklendi
- [ ] API keys eklendi (CMC, CoinGecko)

### **Infrastructure**
- [ ] Docker Compose production config hazır
- [ ] Production Dockerfiles oluşturuldu
- [ ] SSL/TLS certificates hazır
- [ ] Domain DNS ayarları yapıldı
- [ ] Firewall kuralları ayarlandı (80, 443)
- [ ] Backup stratejisi kuruldu

### **Security**
- [ ] Secrets management yapılandırıldı
- [ ] Database şifreleri güçlü
- [ ] Ports güvenli (sadece 80, 443 açık)
- [ ] Rate limiting aktif
- [ ] CORS doğru yapılandırıldı

### **Monitoring**
- [ ] Logging setup yapıldı
- [ ] Error tracking (Sentry) kuruldu
- [ ] Uptime monitoring aktif
- [ ] Health check endpoints test edildi

### **Testing**
- [ ] Production build test edildi
- [ ] Database migrations test edildi
- [ ] API endpoints test edildi
- [ ] WebSocket bağlantısı test edildi
- [ ] Canton Network bağlantısı test edildi

---

## 🆘 **11. Troubleshooting**

### **Canton Connection Issues**

```bash
# Test Canton connection
curl https://your-participant-node.canton.network:7575/docs/openapi \
  -H "Authorization: Bearer YOUR_TOKEN"

# Expected: OpenAPI YAML response
```

### **Database Connection Issues**

```bash
# Test database connection
docker exec uttt-postgres-prod psql -U uttt_user -d uttt_canton -c "SELECT 1;"
```

### **SSL Certificate Issues**

```bash
# Check certificate
openssl s_client -connect yourdomain.com:443 -servername yourdomain.com

# Renew certificate (Traefik auto-renews)
# Manual: certbot renew
```

---

## 📞 **12. Support & Resources**

### **Canton Network**
- Documentation: https://docs.digitalasset.com/
- Support: support@canton.network
- Status Page: https://status.canton.network/

### **Project**
- GitHub Issues: https://github.com/yourusername/uttt-canton/issues
- Documentation: /docs folder

---

## 🎯 **Quick Reference**

### **Local → Production Changes Summary**

| Component | Local | Production |
|-----------|-------|------------|
| **Database** | localhost:5432 | prod-db-host:5432 + SSL |
| **JWT Secret** | simple-key | 64-char random |
| **Canton API** | localhost:7575 | participant-node:7575 |
| **Frontend URL** | localhost:3000 | https://yourdomain.com |
| **Backend URL** | localhost:8080 | https://api.yourdomain.com |
| **WebSocket** | ws://localhost:8080 | wss://api.yourdomain.com |
| **Node ENV** | development | production |
| **SSL/TLS** | None | Let's Encrypt |
| **Secrets** | .env files | Docker Secrets/Vault |

---

**Last Updated:** December 9, 2024  
**Version:** 1.0.0

