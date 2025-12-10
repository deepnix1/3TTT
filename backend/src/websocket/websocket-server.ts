/**
 * WebSocket Server
 * Handles real-time communication for matchmaking and gameplay
 */

import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { verifySessionToken, JWTPayload } from '../utils/jwt';
import { matchmakingService } from '../services/matchmaking.service';
import { gameService } from '../services/game.service';

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  sessionId?: string;
  partyId?: string;
  isAlive?: boolean;
}

export interface WSMessage {
  type: string;
  payload: any;
}

export class WebSocketManager {
  private wss: WebSocketServer;
  private clients: Map<string, AuthenticatedWebSocket> = new Map();

  constructor(server: Server) {
    this.wss = new WebSocketServer({ server });
    this.initialize();
    this.setupEventListeners();
  }

  private initialize(): void {
    this.wss.on('connection', (ws: AuthenticatedWebSocket, req) => {
      ws.isAlive = true;

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', async (data: Buffer) => {
        try {
          const message: WSMessage = JSON.parse(data.toString());
          await this.handleMessage(ws, message);
        } catch (error) {
          console.error('WebSocket message error:', error);
          this.sendError(ws, 'INVALID_MESSAGE_FORMAT');
        }
      });

      ws.on('close', () => {
        if (ws.userId) {
          this.clients.delete(ws.userId);
          console.log(`Client disconnected: ${ws.userId}`);
        }
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });
    });

    // Heartbeat to detect dead connections
    setInterval(() => {
      this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
        if (ws.isAlive === false) {
          return ws.terminate();
        }
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);
  }

  private async handleMessage(ws: AuthenticatedWebSocket, message: WSMessage): Promise<void> {
    switch (message.type) {
      case 'AUTH':
        await this.handleAuth(ws, message.payload);
        break;

      case 'MM_JOIN':
        await this.handleMatchmakingJoin(ws, message.payload);
        break;

      case 'MM_LEAVE':
        await this.handleMatchmakingLeave(ws, message.payload);
        break;

      case 'MM_CONFIRM':
        await this.handleMatchConfirm(ws, message.payload);
        break;

      case 'MM_REJECT':
        await this.handleMatchReject(ws, message.payload);
        break;

      case 'GAME_MOVE':
        await this.handleGameMove(ws, message.payload);
        break;

      case 'GAME_STATE_REQUEST':
        await this.handleGameStateRequest(ws, message.payload);
        break;

      case 'PING':
        this.send(ws, { type: 'PONG', payload: {} });
        break;

      default:
        this.sendError(ws, 'UNKNOWN_MESSAGE_TYPE');
    }
  }

  private async handleAuth(ws: AuthenticatedWebSocket, payload: { token: string }): Promise<void> {
    try {
      const decoded = verifySessionToken(payload.token);
      if (!decoded) {
        this.sendError(ws, 'INVALID_SESSION_TOKEN');
        ws.close();
        return;
      }

      ws.userId = decoded.userId;
      ws.sessionId = decoded.sessionId;
      ws.partyId = decoded.partyId;

      this.clients.set(decoded.userId, ws);

      this.send(ws, {
        type: 'AUTH_SUCCESS',
        payload: { userId: decoded.userId },
      });
    } catch (error) {
      this.sendError(ws, 'AUTH_FAILED');
      ws.close();
    }
  }

  private async handleMatchmakingJoin(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.joinQueue(
        ws.userId!,
        payload.stakeIntentId,
        payload.usdTier
      );

      this.send(ws, {
        type: 'MM_WAITING_FOR_OPPONENT',
        payload: { usdTier: payload.usdTier },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleMatchmakingLeave(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.leaveQueue(ws.userId!, payload.usdTier);

      this.send(ws, {
        type: 'MM_LEFT_POOL',
        payload: {},
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleMatchConfirm(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.confirmMatch(ws.userId!, payload.matchId);

      this.send(ws, {
        type: 'MM_CONFIRMED',
        payload: { matchId: payload.matchId },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleMatchReject(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.rejectMatch(ws.userId!, payload.matchId);

      this.send(ws, {
        type: 'MM_REJECTED',
        payload: { matchId: payload.matchId },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleGameMove(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      const newState = await gameService.submitMove({
        matchId: payload.matchId,
        userId: ws.userId!,
        globalRow: payload.globalRow,
        globalCol: payload.globalCol,
        localRow: payload.localRow,
        localCol: payload.localCol,
      });

      // Send updated state to both players
      this.broadcastToMatch(payload.matchId, {
        type: 'GAME_STATE_UPDATE',
        payload: { state: newState },
      });
    } catch (error: any) {
      // Send current state with error
      try {
        const currentState = await gameService.getGameState(payload.matchId, ws.userId!);
        this.send(ws, {
          type: 'ILLEGAL_MOVE',
          payload: {
            reason: error.message,
            state: currentState,
          },
        });
      } catch {
        this.sendError(ws, error.message);
      }
    }
  }

  private async handleGameStateRequest(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      const state = await gameService.getGameState(payload.matchId, ws.userId!);

      this.send(ws, {
        type: 'GAME_STATE_REBUILD',
        payload: { state },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private requireAuth(ws: AuthenticatedWebSocket): boolean {
    if (!ws.userId) {
      this.sendError(ws, 'NOT_AUTHENTICATED');
      return false;
    }
    return true;
  }

  private send(ws: WebSocket, message: WSMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private sendError(ws: WebSocket, code: string, message?: string): void {
    this.send(ws, {
      type: 'ERROR',
      payload: {
        code,
        message: message || code,
      },
    });
  }

  private setupEventListeners(): void {
    // Matchmaking events
    matchmakingService.on('opponent_found', (pairing) => {
      const playerAWs = this.clients.get(pairing.playerA.userId);
      const playerBWs = this.clients.get(pairing.playerB.userId);

      if (playerAWs) {
        this.send(playerAWs, {
          type: 'MM_OPPONENT_FOUND',
          payload: {
            matchId: pairing.matchId,
            opponentUserId: pairing.playerB.userId,
            usdTier: pairing.usdTier,
            ccNeeded: pairing.stakeCC,
          },
        });
      }

      if (playerBWs) {
        this.send(playerBWs, {
          type: 'MM_OPPONENT_FOUND',
          payload: {
            matchId: pairing.matchId,
            opponentUserId: pairing.playerA.userId,
            usdTier: pairing.usdTier,
            ccNeeded: pairing.stakeCC,
          },
        });
      }
    });

    // New matchmaking events
    matchmakingService.on('MATCH_FOUND', ({ gameId, player1, player2, matchData }) => {
      const player1Ws = this.clients.get(player1.userId);
      const player2Ws = this.clients.get(player2.userId);

      if (player1Ws) {
        this.send(player1Ws, {
          type: 'MATCH_FOUND',
          payload: {
            gameId: matchData.gameId,
            betAmountUSD: matchData.betAmountUSD,
            betAmountCC: matchData.betAmountCC,
            opponent: matchData.player2Info,
          },
        });
      }

      if (player2Ws) {
        this.send(player2Ws, {
          type: 'MATCH_FOUND',
          payload: {
            gameId: matchData.gameId,
            betAmountUSD: matchData.betAmountUSD,
            betAmountCC: matchData.betAmountCC,
            opponent: matchData.player1Info,
          },
        });
      }

      console.log(`MATCH_FOUND sent to ${player1.userId} and ${player2.userId}`);
    });

    matchmakingService.on('MATCH_TIMEOUT', ({ userId, sessionId, betAmountUSD }) => {
      const ws = this.clients.get(userId);
      if (ws) {
        this.send(ws, {
          type: 'MATCH_TIMEOUT',
          payload: {
            betAmountUSD,
            message: 'No opponent found within 60 seconds',
          },
        });
        console.log(`MATCH_TIMEOUT sent to ${userId}`);
      }
    });

    matchmakingService.on('match_created', ({ matchId, match }) => {
      const playerAWs = this.clients.get(match.playerAId);
      const playerBWs = this.clients.get(match.playerBId);

      if (playerAWs) {
        this.send(playerAWs, {
          type: 'GAME_BEGIN',
          payload: { matchId },
        });
      }

      if (playerBWs) {
        this.send(playerBWs, {
          type: 'GAME_BEGIN',
          payload: { matchId },
        });
      }
    });

    matchmakingService.on('pairing_dissolved', ({ matchId, reason }) => {
      // Notify players if still connected
      // Implementation depends on tracking which users were in the pairing
    });

    // Game events
    gameService.on('game_finished', ({ matchId, winner, playerAId, playerBId }) => {
      const playerAWs = this.clients.get(playerAId);
      const playerBWs = this.clients.get(playerBId);

      if (playerAWs) {
        this.send(playerAWs, {
          type: 'GAME_FINISHED',
          payload: { matchId, winner, isWinner: winner === 'A' },
        });
      }

      if (playerBWs) {
        this.send(playerBWs, {
          type: 'GAME_FINISHED',
          payload: { matchId, winner, isWinner: winner === 'B' },
        });
      }
    });
  }

  private broadcastToMatch(matchId: string, message: WSMessage): void {
    // This would need match player tracking
    // For now, we'll implement a simple broadcast to all clients
    // In production, maintain a matchId -> [userId] mapping
    this.clients.forEach((ws) => {
      this.send(ws, message);
    });
  }

  public sendToUser(userId: string, message: WSMessage): void {
    const ws = this.clients.get(userId);
    if (ws) {
      this.send(ws, message);
    }
  }
}



 * Handles real-time communication for matchmaking and gameplay
 */

import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { verifySessionToken, JWTPayload } from '../utils/jwt';
import { matchmakingService } from '../services/matchmaking.service';
import { gameService } from '../services/game.service';

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  sessionId?: string;
  partyId?: string;
  isAlive?: boolean;
}

export interface WSMessage {
  type: string;
  payload: any;
}

export class WebSocketManager {
  private wss: WebSocketServer;
  private clients: Map<string, AuthenticatedWebSocket> = new Map();

  constructor(server: Server) {
    this.wss = new WebSocketServer({ server });
    this.initialize();
    this.setupEventListeners();
  }

  private initialize(): void {
    this.wss.on('connection', (ws: AuthenticatedWebSocket, req) => {
      ws.isAlive = true;

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', async (data: Buffer) => {
        try {
          const message: WSMessage = JSON.parse(data.toString());
          await this.handleMessage(ws, message);
        } catch (error) {
          console.error('WebSocket message error:', error);
          this.sendError(ws, 'INVALID_MESSAGE_FORMAT');
        }
      });

      ws.on('close', () => {
        if (ws.userId) {
          this.clients.delete(ws.userId);
          console.log(`Client disconnected: ${ws.userId}`);
        }
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });
    });

    // Heartbeat to detect dead connections
    setInterval(() => {
      this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
        if (ws.isAlive === false) {
          return ws.terminate();
        }
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);
  }

  private async handleMessage(ws: AuthenticatedWebSocket, message: WSMessage): Promise<void> {
    switch (message.type) {
      case 'AUTH':
        await this.handleAuth(ws, message.payload);
        break;

      case 'MM_JOIN':
        await this.handleMatchmakingJoin(ws, message.payload);
        break;

      case 'MM_LEAVE':
        await this.handleMatchmakingLeave(ws, message.payload);
        break;

      case 'MM_CONFIRM':
        await this.handleMatchConfirm(ws, message.payload);
        break;

      case 'MM_REJECT':
        await this.handleMatchReject(ws, message.payload);
        break;

      case 'GAME_MOVE':
        await this.handleGameMove(ws, message.payload);
        break;

      case 'GAME_STATE_REQUEST':
        await this.handleGameStateRequest(ws, message.payload);
        break;

      case 'PING':
        this.send(ws, { type: 'PONG', payload: {} });
        break;

      default:
        this.sendError(ws, 'UNKNOWN_MESSAGE_TYPE');
    }
  }

  private async handleAuth(ws: AuthenticatedWebSocket, payload: { token: string }): Promise<void> {
    try {
      const decoded = verifySessionToken(payload.token);
      if (!decoded) {
        this.sendError(ws, 'INVALID_SESSION_TOKEN');
        ws.close();
        return;
      }

      ws.userId = decoded.userId;
      ws.sessionId = decoded.sessionId;
      ws.partyId = decoded.partyId;

      this.clients.set(decoded.userId, ws);

      this.send(ws, {
        type: 'AUTH_SUCCESS',
        payload: { userId: decoded.userId },
      });
    } catch (error) {
      this.sendError(ws, 'AUTH_FAILED');
      ws.close();
    }
  }

  private async handleMatchmakingJoin(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.joinQueue(
        ws.userId!,
        payload.stakeIntentId,
        payload.usdTier
      );

      this.send(ws, {
        type: 'MM_WAITING_FOR_OPPONENT',
        payload: { usdTier: payload.usdTier },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleMatchmakingLeave(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.leaveQueue(ws.userId!, payload.usdTier);

      this.send(ws, {
        type: 'MM_LEFT_POOL',
        payload: {},
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleMatchConfirm(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.confirmMatch(ws.userId!, payload.matchId);

      this.send(ws, {
        type: 'MM_CONFIRMED',
        payload: { matchId: payload.matchId },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleMatchReject(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      await matchmakingService.rejectMatch(ws.userId!, payload.matchId);

      this.send(ws, {
        type: 'MM_REJECTED',
        payload: { matchId: payload.matchId },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private async handleGameMove(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      const newState = await gameService.submitMove({
        matchId: payload.matchId,
        userId: ws.userId!,
        globalRow: payload.globalRow,
        globalCol: payload.globalCol,
        localRow: payload.localRow,
        localCol: payload.localCol,
      });

      // Send updated state to both players
      this.broadcastToMatch(payload.matchId, {
        type: 'GAME_STATE_UPDATE',
        payload: { state: newState },
      });
    } catch (error: any) {
      // Send current state with error
      try {
        const currentState = await gameService.getGameState(payload.matchId, ws.userId!);
        this.send(ws, {
          type: 'ILLEGAL_MOVE',
          payload: {
            reason: error.message,
            state: currentState,
          },
        });
      } catch {
        this.sendError(ws, error.message);
      }
    }
  }

  private async handleGameStateRequest(ws: AuthenticatedWebSocket, payload: any): Promise<void> {
    if (!this.requireAuth(ws)) return;

    try {
      const state = await gameService.getGameState(payload.matchId, ws.userId!);

      this.send(ws, {
        type: 'GAME_STATE_REBUILD',
        payload: { state },
      });
    } catch (error: any) {
      this.sendError(ws, error.message);
    }
  }

  private requireAuth(ws: AuthenticatedWebSocket): boolean {
    if (!ws.userId) {
      this.sendError(ws, 'NOT_AUTHENTICATED');
      return false;
    }
    return true;
  }

  private send(ws: WebSocket, message: WSMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private sendError(ws: WebSocket, code: string, message?: string): void {
    this.send(ws, {
      type: 'ERROR',
      payload: {
        code,
        message: message || code,
      },
    });
  }

  private setupEventListeners(): void {
    // Matchmaking events
    matchmakingService.on('opponent_found', (pairing) => {
      const playerAWs = this.clients.get(pairing.playerA.userId);
      const playerBWs = this.clients.get(pairing.playerB.userId);

      if (playerAWs) {
        this.send(playerAWs, {
          type: 'MM_OPPONENT_FOUND',
          payload: {
            matchId: pairing.matchId,
            opponentUserId: pairing.playerB.userId,
            usdTier: pairing.usdTier,
            ccNeeded: pairing.stakeCC,
          },
        });
      }

      if (playerBWs) {
        this.send(playerBWs, {
          type: 'MM_OPPONENT_FOUND',
          payload: {
            matchId: pairing.matchId,
            opponentUserId: pairing.playerA.userId,
            usdTier: pairing.usdTier,
            ccNeeded: pairing.stakeCC,
          },
        });
      }
    });

    // New matchmaking events
    matchmakingService.on('MATCH_FOUND', ({ gameId, player1, player2, matchData }) => {
      const player1Ws = this.clients.get(player1.userId);
      const player2Ws = this.clients.get(player2.userId);

      if (player1Ws) {
        this.send(player1Ws, {
          type: 'MATCH_FOUND',
          payload: {
            gameId: matchData.gameId,
            betAmountUSD: matchData.betAmountUSD,
            betAmountCC: matchData.betAmountCC,
            opponent: matchData.player2Info,
          },
        });
      }

      if (player2Ws) {
        this.send(player2Ws, {
          type: 'MATCH_FOUND',
          payload: {
            gameId: matchData.gameId,
            betAmountUSD: matchData.betAmountUSD,
            betAmountCC: matchData.betAmountCC,
            opponent: matchData.player1Info,
          },
        });
      }

      console.log(`MATCH_FOUND sent to ${player1.userId} and ${player2.userId}`);
    });

    matchmakingService.on('MATCH_TIMEOUT', ({ userId, sessionId, betAmountUSD }) => {
      const ws = this.clients.get(userId);
      if (ws) {
        this.send(ws, {
          type: 'MATCH_TIMEOUT',
          payload: {
            betAmountUSD,
            message: 'No opponent found within 60 seconds',
          },
        });
        console.log(`MATCH_TIMEOUT sent to ${userId}`);
      }
    });

    matchmakingService.on('match_created', ({ matchId, match }) => {
      const playerAWs = this.clients.get(match.playerAId);
      const playerBWs = this.clients.get(match.playerBId);

      if (playerAWs) {
        this.send(playerAWs, {
          type: 'GAME_BEGIN',
          payload: { matchId },
        });
      }

      if (playerBWs) {
        this.send(playerBWs, {
          type: 'GAME_BEGIN',
          payload: { matchId },
        });
      }
    });

    matchmakingService.on('pairing_dissolved', ({ matchId, reason }) => {
      // Notify players if still connected
      // Implementation depends on tracking which users were in the pairing
    });

    // Game events
    gameService.on('game_finished', ({ matchId, winner, playerAId, playerBId }) => {
      const playerAWs = this.clients.get(playerAId);
      const playerBWs = this.clients.get(playerBId);

      if (playerAWs) {
        this.send(playerAWs, {
          type: 'GAME_FINISHED',
          payload: { matchId, winner, isWinner: winner === 'A' },
        });
      }

      if (playerBWs) {
        this.send(playerBWs, {
          type: 'GAME_FINISHED',
          payload: { matchId, winner, isWinner: winner === 'B' },
        });
      }
    });
  }

  private broadcastToMatch(matchId: string, message: WSMessage): void {
    // This would need match player tracking
    // For now, we'll implement a simple broadcast to all clients
    // In production, maintain a matchId -> [userId] mapping
    this.clients.forEach((ws) => {
      this.send(ws, message);
    });
  }

  public sendToUser(userId: string, message: WSMessage): void {
    const ws = this.clients.get(userId);
    if (ws) {
      this.send(ws, message);
    }
  }
}


