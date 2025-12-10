/**
 * WebSocket Client for Real-Time Communication
 * Handles matchmaking, game events, and real-time updates
 */

export interface WSMessage {
  type: string;
  payload: any;
}

export type WSEventHandler = (payload: any) => void;

class WebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private token: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private eventHandlers: Map<string, Set<WSEventHandler>> = new Map();
  private isIntentionalClose = false;

  constructor() {
    // WebSocket URL: Use environment variable or default to localhost:8080
    // Note: If frontend is accessed via tunnel (HTTPS), backend should also be tunneled
    // Otherwise browser may block mixed content (HTTPS page → WS connection)
    this.url = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080';
  }

  /**
   * Connect to WebSocket server
   */
  connect(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }

      this.token = token;
      this.isIntentionalClose = false;

      try {
        this.ws = new WebSocket(this.url);

        this.ws.onopen = () => {
          console.log('[WS] Connected');
          this.reconnectAttempts = 0;
          
          // Authenticate
          this.send({
            type: 'AUTH',
            payload: { token },
          });

          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message: WSMessage = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error('[WS] Failed to parse message:', error);
          }
        };

        this.ws.onerror = (error) => {
          console.error('[WS] Error:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log('[WS] Disconnected');
          this.ws = null;

          if (!this.isIntentionalClose && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(`[WS] Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
            
            setTimeout(() => {
              if (this.token) {
                this.connect(this.token);
              }
            }, this.reconnectDelay * this.reconnectAttempts);
          }
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.isIntentionalClose = true;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.token = null;
    this.eventHandlers.clear();
  }

  /**
   * Send message to server
   */
  send(message: WSMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('[WS] Cannot send message: not connected');
      return;
    }

    this.ws.send(JSON.stringify(message));
  }

  /**
   * Subscribe to event
   */
  on(eventType: string, handler: WSEventHandler): () => void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, new Set());
    }

    this.eventHandlers.get(eventType)!.add(handler);

    // Return unsubscribe function
    return () => {
      const handlers = this.eventHandlers.get(eventType);
      if (handlers) {
        handlers.delete(handler);
      }
    };
  }

  /**
   * Handle incoming message
   */
  private handleMessage(message: WSMessage): void {
    console.log('[WS] Received:', message.type, message.payload);

    const handlers = this.eventHandlers.get(message.type);
    if (handlers) {
      handlers.forEach(handler => handler(message.payload));
    }

    // Also emit to wildcard handlers
    const wildcardHandlers = this.eventHandlers.get('*');
    if (wildcardHandlers) {
      wildcardHandlers.forEach(handler => handler(message));
    }
  }

  /**
   * Join matchmaking queue
   */
  joinMatchmaking(stakeIntentId: string, usdTier: number): void {
    this.send({
      type: 'MM_JOIN',
      payload: { stakeIntentId, usdTier },
    });
  }

  /**
   * Leave matchmaking queue
   */
  leaveMatchmaking(usdTier: number): void {
    this.send({
      type: 'MM_LEAVE',
      payload: { usdTier },
    });
  }

  /**
   * Confirm match
   */
  confirmMatch(matchId: string): void {
    this.send({
      type: 'MM_CONFIRM',
      payload: { matchId },
    });
  }

  /**
   * Reject match
   */
  rejectMatch(matchId: string): void {
    this.send({
      type: 'MM_REJECT',
      payload: { matchId },
    });
  }

  /**
   * Submit game move
   */
  submitMove(matchId: string, globalRow: number, globalCol: number, localRow: number, localCol: number): void {
    this.send({
      type: 'GAME_MOVE',
      payload: { matchId, globalRow, globalCol, localRow, localCol },
    });
  }

  /**
   * Request game state
   */
  requestGameState(matchId: string): void {
    this.send({
      type: 'GAME_STATE_REQUEST',
      payload: { matchId },
    });
  }

  /**
   * Send ping
   */
  ping(): void {
    this.send({
      type: 'PING',
      payload: {},
    });
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

// Singleton instance
export const wsClient = new WebSocketClient();






 * Handles matchmaking, game events, and real-time updates
 */

export interface WSMessage {
  type: string;
  payload: any;
}

export type WSEventHandler = (payload: any) => void;

class WebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private token: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private eventHandlers: Map<string, Set<WSEventHandler>> = new Map();
  private isIntentionalClose = false;

  constructor() {
    // WebSocket URL: Use environment variable or default to localhost:8080
    // Note: If frontend is accessed via tunnel (HTTPS), backend should also be tunneled
    // Otherwise browser may block mixed content (HTTPS page → WS connection)
    this.url = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080';
  }

  /**
   * Connect to WebSocket server
   */
  connect(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        resolve();
        return;
      }

      this.token = token;
      this.isIntentionalClose = false;

      try {
        this.ws = new WebSocket(this.url);

        this.ws.onopen = () => {
          console.log('[WS] Connected');
          this.reconnectAttempts = 0;
          
          // Authenticate
          this.send({
            type: 'AUTH',
            payload: { token },
          });

          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message: WSMessage = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error('[WS] Failed to parse message:', error);
          }
        };

        this.ws.onerror = (error) => {
          console.error('[WS] Error:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log('[WS] Disconnected');
          this.ws = null;

          if (!this.isIntentionalClose && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(`[WS] Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
            
            setTimeout(() => {
              if (this.token) {
                this.connect(this.token);
              }
            }, this.reconnectDelay * this.reconnectAttempts);
          }
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.isIntentionalClose = true;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.token = null;
    this.eventHandlers.clear();
  }

  /**
   * Send message to server
   */
  send(message: WSMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('[WS] Cannot send message: not connected');
      return;
    }

    this.ws.send(JSON.stringify(message));
  }

  /**
   * Subscribe to event
   */
  on(eventType: string, handler: WSEventHandler): () => void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, new Set());
    }

    this.eventHandlers.get(eventType)!.add(handler);

    // Return unsubscribe function
    return () => {
      const handlers = this.eventHandlers.get(eventType);
      if (handlers) {
        handlers.delete(handler);
      }
    };
  }

  /**
   * Handle incoming message
   */
  private handleMessage(message: WSMessage): void {
    console.log('[WS] Received:', message.type, message.payload);

    const handlers = this.eventHandlers.get(message.type);
    if (handlers) {
      handlers.forEach(handler => handler(message.payload));
    }

    // Also emit to wildcard handlers
    const wildcardHandlers = this.eventHandlers.get('*');
    if (wildcardHandlers) {
      wildcardHandlers.forEach(handler => handler(message));
    }
  }

  /**
   * Join matchmaking queue
   */
  joinMatchmaking(stakeIntentId: string, usdTier: number): void {
    this.send({
      type: 'MM_JOIN',
      payload: { stakeIntentId, usdTier },
    });
  }

  /**
   * Leave matchmaking queue
   */
  leaveMatchmaking(usdTier: number): void {
    this.send({
      type: 'MM_LEAVE',
      payload: { usdTier },
    });
  }

  /**
   * Confirm match
   */
  confirmMatch(matchId: string): void {
    this.send({
      type: 'MM_CONFIRM',
      payload: { matchId },
    });
  }

  /**
   * Reject match
   */
  rejectMatch(matchId: string): void {
    this.send({
      type: 'MM_REJECT',
      payload: { matchId },
    });
  }

  /**
   * Submit game move
   */
  submitMove(matchId: string, globalRow: number, globalCol: number, localRow: number, localCol: number): void {
    this.send({
      type: 'GAME_MOVE',
      payload: { matchId, globalRow, globalCol, localRow, localCol },
    });
  }

  /**
   * Request game state
   */
  requestGameState(matchId: string): void {
    this.send({
      type: 'GAME_STATE_REQUEST',
      payload: { matchId },
    });
  }

  /**
   * Send ping
   */
  ping(): void {
    this.send({
      type: 'PING',
      payload: {},
    });
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

// Singleton instance
export const wsClient = new WebSocketClient();





