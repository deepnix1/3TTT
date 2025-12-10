# Port Forwarding Setup Guide

Bu rehber, local development için port forwarding sistemini kullanarak projeyi çalıştırmak için hazırlanmıştır.

## 🚀 Hızlı Başlangıç

### 1. Backend ve Frontend'i Local'de Çalıştırma

#### Backend (Port 8080)
```bash
cd backend
npm install
npm run dev
```

Backend şu adreste çalışacak: `http://localhost:8080`

#### Frontend (Port 3000)
```bash
cd frontend
npm install
npm run dev
```

Frontend şu adreste çalışacak: `http://localhost:3000`

### 2. Port Forwarding (İnternete Açma)

#### Seçenek 1: Dev Tunnels (Önerilen - Windows)

1. Visual Studio Code veya Azure Dev Tunnels kullanın
2. Frontend için port 3000'i forward edin
3. Backend için port 8080'i forward edin

**Dev Tunnels Komutları:**
```bash
# Frontend tunnel
devtunnels host -p 3000 --allow-anonymous

# Backend tunnel (yeni terminal)
devtunnels host -p 8080 --allow-anonymous
```

#### Seçenek 2: ngrok

```bash
# Frontend
ngrok http 3000

# Backend (yeni terminal)
ngrok http 8080
```

#### Seçenek 3: Cloudflare Tunnel (cloudflared)

```bash
# Frontend
cloudflared tunnel --url http://localhost:3000

# Backend
cloudflared tunnel --url http://localhost:8080
```

### 3. Environment Variables

#### Frontend (.env.local - oluşturun)

Frontend klasöründe `.env.local` dosyası oluşturun:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080
NEXT_PUBLIC_GOOGLE_CLIENT_ID=311796118207-nm8o50d2pioq8l7jra72f7mv1lo3878s.apps.googleusercontent.com
```

**Eğer tunnel kullanıyorsanız:**
```env
NEXT_PUBLIC_API_URL=https://your-backend-tunnel-url
NEXT_PUBLIC_WS_URL=wss://your-backend-tunnel-url
NEXT_PUBLIC_GOOGLE_CLIENT_ID=311796118207-nm8o50d2pioq8l7jra72f7mv1lo3878s.apps.googleusercontent.com
```

#### Backend (.env - zaten var)

Backend `.env` dosyası zaten mevcut ve localhost için yapılandırılmış.

### 4. CORS Ayarları

Backend CORS ayarları localhost için yapılandırıldı:
- `http://localhost:3000`
- `http://127.0.0.1:3000`

Eğer tunnel kullanıyorsanız, backend CORS'a tunnel URL'ini eklemeniz gerekebilir.

### 5. Docker Compose (Opsiyonel)

Eğer Docker kullanmak isterseniz:

```bash
docker-compose up -d
```

Bu komut:
- PostgreSQL database'i başlatır (port 5432)
- Redis'i başlatır (port 6379)
- Backend'i başlatır (port 8080)
- Frontend'i başlatır (port 3000)

### 6. Test Etme

1. Backend'i başlatın: `cd backend && npm run dev`
2. Frontend'i başlatın: `cd frontend && npm run dev`
3. Tarayıcıda `http://localhost:3000` adresine gidin
4. Google ile giriş yapın
5. Matchmaking'i test edin

## 🔧 Sorun Giderme

### Backend bağlantı hatası
- Backend'in `http://localhost:8080` adresinde çalıştığından emin olun
- PostgreSQL ve Redis'in çalıştığından emin olun

### Frontend API hatası
- `.env.local` dosyasının doğru olduğundan emin olun
- Backend'in çalıştığından emin olun

### CORS hatası
- Backend CORS ayarlarının localhost'u içerdiğinden emin olun
- Tunnel kullanıyorsanız, tunnel URL'ini CORS'a ekleyin

### WebSocket bağlantı hatası
- Backend WebSocket server'ın çalıştığından emin olun
- `NEXT_PUBLIC_WS_URL` environment variable'ının doğru olduğundan emin olun
- HTTPS tunnel kullanıyorsanız, WebSocket URL'i `wss://` ile başlamalı

## 📝 Notlar

- Local development için Docker Compose kullanabilirsiniz
- Port forwarding için dev tunnels önerilir (Windows'ta çalışır)
- Test için iki farklı tarayıcı veya incognito mod kullanabilirsiniz

