/**
 * Main Server Entry Point
 * Ultimate Tic-Tac-Toe Canton Network Backend
 */

// MUST be first - load environment variables before any other imports
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketManager } from './websocket/websocket-server';

// Import routes
import authRoutes from './routes/auth.routes';
import stakeRoutes from './routes/stake.routes';
import vaultRoutes from './routes/vault.routes';
import gameRoutes from './routes/game.routes';
import priceRoutes from './routes/price.routes';
import matchmakingRoutes from './routes/matchmaking.routes';
import profileRoutes from './routes/profile.routes';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
// CORS: Allow localhost (development) and Render URLs (production)
const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  process.env.FRONTEND_URL, // Will be set in production
].filter(Boolean) as string[];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin) || process.env.NODE_ENV === 'development') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));
app.use(express.json());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/stake-intent', stakeRoutes);
app.use('/api/vault', vaultRoutes);
app.use('/api/game', gameRoutes);
app.use('/api/price', priceRoutes);
app.use('/api/matchmaking', matchmakingRoutes);
app.use('/api/profile', profileRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  });
});

// Create HTTP server
const server = createServer(app);

// Initialize WebSocket server
const wsManager = new WebSocketManager(server);

// Start server
server.listen(PORT, () => {
  console.log(`🚀 UTTT Canton Backend running on port ${PORT}`);
  console.log(`📡 WebSocket server ready`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

