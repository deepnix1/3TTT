# Render Deployment Guide

## Prerequisites

1. **GitHub Repository**: Push your code to GitHub
2. **Render Account**: Sign up at https://render.com
3. **Render Workspace**: Set your workspace in Render dashboard

## Deployment Steps

### 1. Push Code to GitHub

```bash
git add .
git commit -m "Initial commit for Render deployment"
git remote add origin <YOUR_GITHUB_REPO_URL>
git push -u origin main
```

### 2. Set Render Workspace

In Cursor, use the prompt:
```
Set my Render workspace to [YOUR_WORKSPACE_NAME]
```

### 3. Services to Create

- **PostgreSQL Database**: `uttt-canton-db`
- **Redis Key-Value Store**: `uttt-canton-redis` (optional, can use external Redis)
- **Backend Web Service**: `uttt-canton-backend`
- **Frontend Static Site**: `uttt-canton-frontend`

## Environment Variables

### Backend Environment Variables

```
DATABASE_URL=<from_postgres_service>
REDIS_URL=<from_redis_or_external>
JWT_SECRET=<generate_secure_random_string>
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
PORT=10000
NODE_ENV=production
CMC_API_KEY=a40abe6153424e0cbea6f4a9790e8a36
CMC_API_URL=https://pro-api.coinmarketcap.com/v1/cryptocurrency/quotes/latest
COINGECKO_API_URL=https://api.coingecko.com/api/v3/simple/price
CANTON_PARTICIPANT_HOST=localhost
CANTON_PARTICIPANT_PORT=5011
AVERAGE_GAME_DURATION_MINUTES=7
ORGANIZER_FEE_PERCENT=0.05
MAINTENANCE_MODE=false
```

### Frontend Environment Variables

```
NEXT_PUBLIC_API_URL=https://uttt-canton-backend.onrender.com
NEXT_PUBLIC_WS_URL=wss://uttt-canton-backend.onrender.com
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<your-google-client-id>
```

## Build Commands

### Backend
- **Build Command**: `cd backend && npm ci && npx prisma generate && npm run build`
- **Start Command**: `cd backend && npm run start`

### Frontend
- **Build Command**: `cd frontend && npm ci && npm run build`
- **Publish Directory**: `frontend/.next`

