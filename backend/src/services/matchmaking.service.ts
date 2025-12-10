/**
 * Matchmaking Service
 * Manages matchmaking queues and player pairing
 * 
 * IMPORTANT: NO PRIVATE KEY USAGE
 * All authorization via session tokens only
 */

import { EventEmitter } from 'events';
import { prisma } from '../lib/prisma';

interface QueuedPlayer {
  userId: string;
  sessionId: string;
  betAmountUSD: number;
  betAmountCC: string;
  username: string;
  avatarImage?: string;
  partyId: string | null;
  publicKey: string | null;
  queuedAt: number;
  timeoutId?: NodeJS.Timeout;
}

interface MatchPair {
  gameId: string;
  player1: QueuedPlayer;
  player2: QueuedPlayer;
  betAmountUSD: number;
  betAmountCC: string;
}

const QUEUE_TIMEOUT_MS = 60000; // 60 seconds
const VALID_BET_TIERS = [5, 10, 25, 50, 100, 250, 500, 750, 1000];

export class MatchmakingService extends EventEmitter {
  private queues: Map<number, QueuedPlayer[]> = new Map();
  private playerGameMap: Map<string, string> = new Map(); // userId -> gameId
  private playerQueueMap: Map<string, number> = new Map(); // userId -> betTier

  constructor() {
    super();
    // Initialize queues for each bet tier
    VALID_BET_TIERS.forEach(tier => {
      this.queues.set(tier, []);
    });
  }

  /**
   * Add player to matchmaking queue
   * NO PRIVATE KEY REQUIRED - only session validation
   */
  async enterQueue(
    userId: string,
    sessionId: string,
    betAmountUSD: number,
    betAmountCC: string
  ): Promise<{ status: 'SEARCHING'; betTier: number }> {
    // Validate bet tier
    if (!VALID_BET_TIERS.includes(betAmountUSD)) {
      throw new Error('INVALID_BET_TIER');
    }

    // Check if player is already in a queue
    if (this.playerQueueMap.has(userId)) {
      throw new Error('ALREADY_IN_QUEUE');
    }

    // Check if player is already in an active game
    if (this.playerGameMap.has(userId)) {
      throw new Error('ALREADY_IN_GAME');
    }

    // Check maintenance mode
    const maintenanceMode = await this.checkMaintenanceMode();
    if (maintenanceMode) {
      throw new Error('MAINTENANCE_MODE');
    }

    // Get user data
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        photoURL: true,
        partyId: true,
        publicKey: true,
      },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // TODO: Re-enable in production
    // if (!user.partyId || !user.publicKey) {
    //   throw new Error('USER_NOT_ONBOARDED');
    // }

    // Check if player has an active match in DB
    const activeMatch = await prisma.match.findFirst({
      where: {
        OR: [{ playerAId: userId }, { playerBId: userId }],
        status: { in: ['PENDING', 'IN_PROGRESS'] },
      },
    });

    if (activeMatch) {
      throw new Error('ALREADY_IN_GAME');
    }

    // Create queued player object
    const queuedPlayer: QueuedPlayer = {
      userId: user.id,
      sessionId,
      betAmountUSD,
      betAmountCC,
      username: user.displayName || user.email.split('@')[0],
      avatarImage: user.photoURL || undefined,
      partyId: user.partyId,
      publicKey: user.publicKey,
      queuedAt: Date.now(),
    };

    // Set timeout for this player
    queuedPlayer.timeoutId = setTimeout(() => {
      this.handleQueueTimeout(userId, betAmountUSD);
    }, QUEUE_TIMEOUT_MS);

    // Add to queue
    const queue = this.queues.get(betAmountUSD)!;
    queue.push(queuedPlayer);
    this.playerQueueMap.set(userId, betAmountUSD);

    console.log(`Player ${user.email} entered queue for $${betAmountUSD} (${queue.length} in queue)`);

    // Try to match immediately
    this.tryMatchPlayers(betAmountUSD);

    return {
      status: 'SEARCHING',
      betTier: betAmountUSD,
    };
  }

  /**
   * Remove player from queue (cancel search)
   */
  cancelQueue(userId: string): boolean {
    const betTier = this.playerQueueMap.get(userId);
    if (!betTier) {
      return false; // Not in queue
    }

    const queue = this.queues.get(betTier)!;
    const index = queue.findIndex(p => p.userId === userId);
    
    if (index !== -1) {
      const player = queue[index];
      
      // Clear timeout
      if (player.timeoutId) {
        clearTimeout(player.timeoutId);
      }

      // Remove from queue
      queue.splice(index, 1);
      this.playerQueueMap.delete(userId);

      console.log(`Player ${userId} cancelled queue for $${betTier}`);
      return true;
    }

    return false;
  }

  /**
   * Get player's current matchmaking state
   */
  getPlayerState(userId: string): {
    inQueue: boolean;
    currentGameId: string | null;
    matchmakingBetAmountUSD: number | null;
  } {
    const inQueue = this.playerQueueMap.has(userId);
    const currentGameId = this.playerGameMap.get(userId) || null;
    const matchmakingBetAmountUSD = this.playerQueueMap.get(userId) || null;

    return {
      inQueue,
      currentGameId,
      matchmakingBetAmountUSD,
    };
  }

  /**
   * Try to match two players in the same bet tier
   */
  private tryMatchPlayers(betTier: number): void {
    const queue = this.queues.get(betTier)!;

    while (queue.length >= 2) {
      const player1 = queue.shift()!;
      const player2 = queue.shift()!;

      // Clear timeouts
      if (player1.timeoutId) clearTimeout(player1.timeoutId);
      if (player2.timeoutId) clearTimeout(player2.timeoutId);

      // Remove from tracking
      this.playerQueueMap.delete(player1.userId);
      this.playerQueueMap.delete(player2.userId);

      // Create match
      this.createMatch(player1, player2);
    }
  }

  /**
   * Create a match between two players
   */
  private async createMatch(player1: QueuedPlayer, player2: QueuedPlayer): Promise<void> {
    try {
      // Generate unique match ID
      const gameId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Get current price for stake intents
      const priceData = await this.getCurrentPrice();

      // Create stake intents for both players
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

      const stakeIntentA = await prisma.stakeIntent.create({
        data: {
          userId: player1.userId,
          usdTier: player1.betAmountUSD,
          ccNeeded: player1.betAmountCC,
          priceUsdPerCC: priceData.priceUsdPerCC,
          priceSource: priceData.source,
          status: 'AUTHORIZED', // Auto-authorized in matchmaking
          expiresAt,
        },
      });

      const stakeIntentB = await prisma.stakeIntent.create({
        data: {
          userId: player2.userId,
          usdTier: player2.betAmountUSD,
          ccNeeded: player2.betAmountCC,
          priceUsdPerCC: priceData.priceUsdPerCC,
          priceSource: priceData.source,
          status: 'AUTHORIZED', // Auto-authorized in matchmaking
          expiresAt,
        },
      });

      // Create match in database
      const match = await prisma.match.create({
        data: {
          matchId: gameId,
          playerAId: player1.userId,
          playerBId: player2.userId,
          stakeIntentAId: stakeIntentA.id,
          stakeIntentBId: stakeIntentB.id,
          stakeCC: player1.betAmountCC,
          organizerFeePct: '0.05',
          status: 'PENDING',
        },
      });

      // Track players as in-game
      this.playerGameMap.set(player1.userId, gameId);
      this.playerGameMap.set(player2.userId, gameId);

      console.log(`Match created: ${gameId} between ${player1.username} and ${player2.username}`);

      // Emit MATCH_FOUND event for both players
      this.emit('MATCH_FOUND', {
        gameId,
        player1: {
          userId: player1.userId,
          sessionId: player1.sessionId,
        },
        player2: {
          userId: player2.userId,
          sessionId: player2.sessionId,
        },
        matchData: {
          gameId,
          betAmountUSD: player1.betAmountUSD,
          betAmountCC: player1.betAmountCC,
           player1Info: {
             userId: player1.userId,
             username: player1.username,
             avatarImage: player1.avatarImage,
             partyId: player1.partyId || 'pending',
             publicKey: player1.publicKey || 'pending',
           },
           player2Info: {
             userId: player2.userId,
             username: player2.username,
             avatarImage: player2.avatarImage,
             partyId: player2.partyId || 'pending',
             publicKey: player2.publicKey || 'pending',
           },
        },
      });
    } catch (error) {
      console.error('Failed to create match:', error);
      
      // Re-add players to queue on error
      const queue = this.queues.get(player1.betAmountUSD)!;
      queue.push(player1, player2);
      this.playerQueueMap.set(player1.userId, player1.betAmountUSD);
      this.playerQueueMap.set(player2.userId, player2.betAmountUSD);
    }
  }

  /**
   * Get current price (cached for performance)
   */
  private async getCurrentPrice() {
    // Import price feed service at runtime to avoid circular dependency
    const { priceFeedService } = await import('./price-feed.service');
    return await priceFeedService.getCCPrice();
  }

  /**
   * Handle queue timeout for a player
   */
  private handleQueueTimeout(userId: string, betTier: number): void {
    const queue = this.queues.get(betTier)!;
    const index = queue.findIndex(p => p.userId === userId);

    if (index !== -1) {
      const player = queue[index];
      queue.splice(index, 1);
      this.playerQueueMap.delete(userId);

      console.log(`Player ${userId} timed out in queue for $${betTier}`);

      // Emit MATCH_TIMEOUT event
      this.emit('MATCH_TIMEOUT', {
        userId,
        sessionId: player.sessionId,
        betAmountUSD: betTier,
      });
    }
  }

  /**
   * Check if maintenance mode is enabled
   */
  private async checkMaintenanceMode(): Promise<boolean> {
    try {
      const config = await prisma.systemConfig.findUnique({
        where: { key: 'MAINTENANCE_MODE' },
      });
      return config?.value === 'true';
    } catch (error) {
      return false; // Default to allowing matchmaking if check fails
    }
  }

  /**
   * Remove player from active game tracking (when game ends)
   */
  removeFromGame(userId: string): void {
    this.playerGameMap.delete(userId);
  }

  /**
   * Get queue stats (for monitoring)
   */
  getQueueStats(): Record<number, number> {
    const stats: Record<number, number> = {};
    this.queues.forEach((queue, tier) => {
      stats[tier] = queue.length;
    });
    return stats;
  }
}

export const matchmakingService = new MatchmakingService();

 * Manages matchmaking queues and player pairing
 * 
 * IMPORTANT: NO PRIVATE KEY USAGE
 * All authorization via session tokens only
 */

import { EventEmitter } from 'events';
import { prisma } from '../lib/prisma';

interface QueuedPlayer {
  userId: string;
  sessionId: string;
  betAmountUSD: number;
  betAmountCC: string;
  username: string;
  avatarImage?: string;
  partyId: string | null;
  publicKey: string | null;
  queuedAt: number;
  timeoutId?: NodeJS.Timeout;
}

interface MatchPair {
  gameId: string;
  player1: QueuedPlayer;
  player2: QueuedPlayer;
  betAmountUSD: number;
  betAmountCC: string;
}

const QUEUE_TIMEOUT_MS = 60000; // 60 seconds
const VALID_BET_TIERS = [5, 10, 25, 50, 100, 250, 500, 750, 1000];

export class MatchmakingService extends EventEmitter {
  private queues: Map<number, QueuedPlayer[]> = new Map();
  private playerGameMap: Map<string, string> = new Map(); // userId -> gameId
  private playerQueueMap: Map<string, number> = new Map(); // userId -> betTier

  constructor() {
    super();
    // Initialize queues for each bet tier
    VALID_BET_TIERS.forEach(tier => {
      this.queues.set(tier, []);
    });
  }

  /**
   * Add player to matchmaking queue
   * NO PRIVATE KEY REQUIRED - only session validation
   */
  async enterQueue(
    userId: string,
    sessionId: string,
    betAmountUSD: number,
    betAmountCC: string
  ): Promise<{ status: 'SEARCHING'; betTier: number }> {
    // Validate bet tier
    if (!VALID_BET_TIERS.includes(betAmountUSD)) {
      throw new Error('INVALID_BET_TIER');
    }

    // Check if player is already in a queue
    if (this.playerQueueMap.has(userId)) {
      throw new Error('ALREADY_IN_QUEUE');
    }

    // Check if player is already in an active game
    if (this.playerGameMap.has(userId)) {
      throw new Error('ALREADY_IN_GAME');
    }

    // Check maintenance mode
    const maintenanceMode = await this.checkMaintenanceMode();
    if (maintenanceMode) {
      throw new Error('MAINTENANCE_MODE');
    }

    // Get user data
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        photoURL: true,
        partyId: true,
        publicKey: true,
      },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    // TODO: Re-enable in production
    // if (!user.partyId || !user.publicKey) {
    //   throw new Error('USER_NOT_ONBOARDED');
    // }

    // Check if player has an active match in DB
    const activeMatch = await prisma.match.findFirst({
      where: {
        OR: [{ playerAId: userId }, { playerBId: userId }],
        status: { in: ['PENDING', 'IN_PROGRESS'] },
      },
    });

    if (activeMatch) {
      throw new Error('ALREADY_IN_GAME');
    }

    // Create queued player object
    const queuedPlayer: QueuedPlayer = {
      userId: user.id,
      sessionId,
      betAmountUSD,
      betAmountCC,
      username: user.displayName || user.email.split('@')[0],
      avatarImage: user.photoURL || undefined,
      partyId: user.partyId,
      publicKey: user.publicKey,
      queuedAt: Date.now(),
    };

    // Set timeout for this player
    queuedPlayer.timeoutId = setTimeout(() => {
      this.handleQueueTimeout(userId, betAmountUSD);
    }, QUEUE_TIMEOUT_MS);

    // Add to queue
    const queue = this.queues.get(betAmountUSD)!;
    queue.push(queuedPlayer);
    this.playerQueueMap.set(userId, betAmountUSD);

    console.log(`Player ${user.email} entered queue for $${betAmountUSD} (${queue.length} in queue)`);

    // Try to match immediately
    this.tryMatchPlayers(betAmountUSD);

    return {
      status: 'SEARCHING',
      betTier: betAmountUSD,
    };
  }

  /**
   * Remove player from queue (cancel search)
   */
  cancelQueue(userId: string): boolean {
    const betTier = this.playerQueueMap.get(userId);
    if (!betTier) {
      return false; // Not in queue
    }

    const queue = this.queues.get(betTier)!;
    const index = queue.findIndex(p => p.userId === userId);
    
    if (index !== -1) {
      const player = queue[index];
      
      // Clear timeout
      if (player.timeoutId) {
        clearTimeout(player.timeoutId);
      }

      // Remove from queue
      queue.splice(index, 1);
      this.playerQueueMap.delete(userId);

      console.log(`Player ${userId} cancelled queue for $${betTier}`);
      return true;
    }

    return false;
  }

  /**
   * Get player's current matchmaking state
   */
  getPlayerState(userId: string): {
    inQueue: boolean;
    currentGameId: string | null;
    matchmakingBetAmountUSD: number | null;
  } {
    const inQueue = this.playerQueueMap.has(userId);
    const currentGameId = this.playerGameMap.get(userId) || null;
    const matchmakingBetAmountUSD = this.playerQueueMap.get(userId) || null;

    return {
      inQueue,
      currentGameId,
      matchmakingBetAmountUSD,
    };
  }

  /**
   * Try to match two players in the same bet tier
   */
  private tryMatchPlayers(betTier: number): void {
    const queue = this.queues.get(betTier)!;

    while (queue.length >= 2) {
      const player1 = queue.shift()!;
      const player2 = queue.shift()!;

      // Clear timeouts
      if (player1.timeoutId) clearTimeout(player1.timeoutId);
      if (player2.timeoutId) clearTimeout(player2.timeoutId);

      // Remove from tracking
      this.playerQueueMap.delete(player1.userId);
      this.playerQueueMap.delete(player2.userId);

      // Create match
      this.createMatch(player1, player2);
    }
  }

  /**
   * Create a match between two players
   */
  private async createMatch(player1: QueuedPlayer, player2: QueuedPlayer): Promise<void> {
    try {
      // Generate unique match ID
      const gameId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Get current price for stake intents
      const priceData = await this.getCurrentPrice();

      // Create stake intents for both players
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

      const stakeIntentA = await prisma.stakeIntent.create({
        data: {
          userId: player1.userId,
          usdTier: player1.betAmountUSD,
          ccNeeded: player1.betAmountCC,
          priceUsdPerCC: priceData.priceUsdPerCC,
          priceSource: priceData.source,
          status: 'AUTHORIZED', // Auto-authorized in matchmaking
          expiresAt,
        },
      });

      const stakeIntentB = await prisma.stakeIntent.create({
        data: {
          userId: player2.userId,
          usdTier: player2.betAmountUSD,
          ccNeeded: player2.betAmountCC,
          priceUsdPerCC: priceData.priceUsdPerCC,
          priceSource: priceData.source,
          status: 'AUTHORIZED', // Auto-authorized in matchmaking
          expiresAt,
        },
      });

      // Create match in database
      const match = await prisma.match.create({
        data: {
          matchId: gameId,
          playerAId: player1.userId,
          playerBId: player2.userId,
          stakeIntentAId: stakeIntentA.id,
          stakeIntentBId: stakeIntentB.id,
          stakeCC: player1.betAmountCC,
          organizerFeePct: '0.05',
          status: 'PENDING',
        },
      });

      // Track players as in-game
      this.playerGameMap.set(player1.userId, gameId);
      this.playerGameMap.set(player2.userId, gameId);

      console.log(`Match created: ${gameId} between ${player1.username} and ${player2.username}`);

      // Emit MATCH_FOUND event for both players
      this.emit('MATCH_FOUND', {
        gameId,
        player1: {
          userId: player1.userId,
          sessionId: player1.sessionId,
        },
        player2: {
          userId: player2.userId,
          sessionId: player2.sessionId,
        },
        matchData: {
          gameId,
          betAmountUSD: player1.betAmountUSD,
          betAmountCC: player1.betAmountCC,
           player1Info: {
             userId: player1.userId,
             username: player1.username,
             avatarImage: player1.avatarImage,
             partyId: player1.partyId || 'pending',
             publicKey: player1.publicKey || 'pending',
           },
           player2Info: {
             userId: player2.userId,
             username: player2.username,
             avatarImage: player2.avatarImage,
             partyId: player2.partyId || 'pending',
             publicKey: player2.publicKey || 'pending',
           },
        },
      });
    } catch (error) {
      console.error('Failed to create match:', error);
      
      // Re-add players to queue on error
      const queue = this.queues.get(player1.betAmountUSD)!;
      queue.push(player1, player2);
      this.playerQueueMap.set(player1.userId, player1.betAmountUSD);
      this.playerQueueMap.set(player2.userId, player2.betAmountUSD);
    }
  }

  /**
   * Get current price (cached for performance)
   */
  private async getCurrentPrice() {
    // Import price feed service at runtime to avoid circular dependency
    const { priceFeedService } = await import('./price-feed.service');
    return await priceFeedService.getCCPrice();
  }

  /**
   * Handle queue timeout for a player
   */
  private handleQueueTimeout(userId: string, betTier: number): void {
    const queue = this.queues.get(betTier)!;
    const index = queue.findIndex(p => p.userId === userId);

    if (index !== -1) {
      const player = queue[index];
      queue.splice(index, 1);
      this.playerQueueMap.delete(userId);

      console.log(`Player ${userId} timed out in queue for $${betTier}`);

      // Emit MATCH_TIMEOUT event
      this.emit('MATCH_TIMEOUT', {
        userId,
        sessionId: player.sessionId,
        betAmountUSD: betTier,
      });
    }
  }

  /**
   * Check if maintenance mode is enabled
   */
  private async checkMaintenanceMode(): Promise<boolean> {
    try {
      const config = await prisma.systemConfig.findUnique({
        where: { key: 'MAINTENANCE_MODE' },
      });
      return config?.value === 'true';
    } catch (error) {
      return false; // Default to allowing matchmaking if check fails
    }
  }

  /**
   * Remove player from active game tracking (when game ends)
   */
  removeFromGame(userId: string): void {
    this.playerGameMap.delete(userId);
  }

  /**
   * Get queue stats (for monitoring)
   */
  getQueueStats(): Record<number, number> {
    const stats: Record<number, number> = {};
    this.queues.forEach((queue, tier) => {
      stats[tier] = queue.length;
    });
    return stats;
  }
}

export const matchmakingService = new MatchmakingService();
