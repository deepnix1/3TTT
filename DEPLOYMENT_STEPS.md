# Render Deployment Steps

## ✅ Completed
- Code committed to local Git repository
- `.gitignore` updated (excluded `tmp-pg/`)
- CORS settings updated for production
- Deployment configuration files created

## 📋 Next Steps

### 1. Set Render Workspace
In Cursor, use this prompt:
```
Set my Render workspace to 3TTT
```

### 2. Create GitHub Repository
1. Go to https://github.com/new
2. Repository name: `launchnodes-uttt`
3. Description: `Ultimate Tic-Tac-Toe Canton Network Game - Backend and Frontend`
4. Choose Public or Private
5. **DO NOT** initialize with README, .gitignore, or license
6. Click "Create repository"

### 3. Push Code to GitHub
```bash
git remote add origin https://github.com/deepnix1/launchnodes-uttt.git
git branch -M main
git push -u origin main
```

### 4. Create Render Services
After setting the workspace and pushing to GitHub, I'll create:
- PostgreSQL database (`uttt-canton-db`)
- Redis Key-Value store (`uttt-canton-redis`)
- Backend web service (`uttt-canton-backend`)
- Frontend static site (`uttt-canton-frontend`)

## 🔧 Service Configuration

### Backend Web Service
- **Repository**: `https://github.com/deepnix1/launchnodes-uttt.git`
- **Root Directory**: `backend`
- **Build Command**: `npm ci && npx prisma generate && npm run build`
- **Start Command**: `npm run start`
- **Environment**: `Node`
- **Plan**: Starter

### Frontend Static Site
- **Repository**: `https://github.com/deepnix1/launchnodes-uttt.git`
- **Root Directory**: `frontend`
- **Build Command**: `npm ci && npm run build`
- **Publish Directory**: `frontend/.next`
- **Environment**: `Node`
- **Plan**: Starter

## 🔑 Environment Variables Needed

### Backend
- `DATABASE_URL` (from PostgreSQL service)
- `REDIS_URL` (from Redis Key-Value service)
- `JWT_SECRET` (generate a secure random string)
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `PORT` (Render sets this automatically)
- `NODE_ENV=production`
- `CMC_API_KEY`
- `FRONTEND_URL` (frontend service URL)

### Frontend
- `NEXT_PUBLIC_API_URL` (backend service URL)
- `NEXT_PUBLIC_WS_URL` (backend WebSocket URL)
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`

