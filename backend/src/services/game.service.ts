/**
 * Game Service
 * Manages game state, move validation, and game lifecycle
 */

import { PrismaClient } from '@prisma/client';
import { UTTTEngine, GameState, Move, Player } from '../engine/uttt-engine';
import { EventEmitter } from 'events';
import { statsService } from './stats.service';

const prisma = new PrismaClient();

export interface MoveInput {
  matchId: string;
  userId: string;
  globalRow: number;
  globalCol: number;
  localRow: number;
  localCol: number;
}

export class GameService extends EventEmitter {
  /**
   * Submit a move
   */
  async submitMove(input: MoveInput): Promise<GameState> {
    // Get match and game state
    const match = await prisma.match.findUnique({
      where: { matchId: input.matchId },
      include: { gameState: true },
    });

    if (!match) {
      throw new Error('MATCH_NOT_FOUND');
    }

    if (!match.gameState) {
      throw new Error('GAME_STATE_NOT_FOUND');
    }

    if (match.status !== 'IN_PROGRESS' && match.status !== 'PENDING') {
      throw new Error('MATCH_NOT_ACTIVE');
    }

    // Determine which player is making the move
    let player: Player;
    if (input.userId === match.playerAId) {
      player = 'A';
    } else if (input.userId === match.playerBId) {
      player = 'B';
    } else {
      throw new Error('UNAUTHORIZED');
    }

    // Deserialize current state
    const currentState: GameState = {
      gameId: match.matchId,
      playerA: match.playerAId,
      playerB: match.playerBId,
      currentTurn: match.gameState.currentTurn as Player,
      globalBoard: JSON.parse(match.gameState.globalBoard),
      localBoards: JSON.parse(match.gameState.localBoards),
      nextTargetBoardIndex: match.gameState.nextTargetBoardIndex,
      moves: JSON.parse(match.gameState.moves),
      winner: match.gameState.winner as Player | null,
      status: match.gameState.status as any,
      lastUpdatedAt: match.gameState.lastMoveAt?.getTime() || Date.now(),
    };

    // Calculate target board index
    const targetBoardIndex = input.globalRow * 3 + input.globalCol;

    // Apply move using engine
    const move = {
      player,
      globalRow: input.globalRow,
      globalCol: input.globalCol,
      localRow: input.localRow,
      localCol: input.localCol,
      targetBoardIndex,
    };

    let newState: GameState;
    try {
      newState = UTTTEngine.applyMove(currentState, move);
    } catch (error: any) {
      // Return current state with error
      this.emit('illegal_move', {
        matchId: input.matchId,
        userId: input.userId,
        error: error.message,
        state: currentState,
      });
      throw error;
    }

    // Update game state in database
    await prisma.gameState.update({
      where: { matchId: input.matchId },
      data: {
        currentTurn: newState.currentTurn,
        globalBoard: JSON.stringify(newState.globalBoard),
        localBoards: JSON.stringify(newState.localBoards),
        nextTargetBoardIndex: newState.nextTargetBoardIndex,
        moves: JSON.stringify(newState.moves),
        winner: newState.winner,
        status: newState.status,
        lastMoveAt: new Date(),
        gameHash: newState.gameHash,
      },
    });

    // Update match status if game finished
    if (newState.status === 'FINISHED') {
      await prisma.match.update({
        where: { matchId: input.matchId },
        data: {
          status: 'FINISHED',
          winner: newState.winner,
          finishedAt: new Date(),
        },
      });

      // Update stats
      await statsService.updateStats(match.matchId, newState.winner as Player | null);

      // Trigger settlement
      this.emit('game_finished', {
        matchId: input.matchId,
        winner: newState.winner,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
      });
    }

    // Emit move event
    this.emit('move_accepted', {
      matchId: input.matchId,
      state: newState,
    });

    return newState;
  }

  /**
   * Get current game state
   */
  async getGameState(matchId: string, userId: string): Promise<GameState> {
    const match = await prisma.match.findUnique({
      where: { matchId },
      include: { gameState: true },
    });

    if (!match) {
      throw new Error('MATCH_NOT_FOUND');
    }

    // Verify user is a player in this match
    if (match.playerAId !== userId && match.playerBId !== userId) {
      throw new Error('UNAUTHORIZED');
    }

    if (!match.gameState) {
      throw new Error('GAME_STATE_NOT_FOUND');
    }

    return {
      gameId: match.matchId,
      playerA: match.playerAId,
      playerB: match.playerBId,
      currentTurn: match.gameState.currentTurn as Player,
      globalBoard: JSON.parse(match.gameState.globalBoard),
      localBoards: JSON.parse(match.gameState.localBoards),
      nextTargetBoardIndex: match.gameState.nextTargetBoardIndex,
      moves: JSON.parse(match.gameState.moves),
      winner: match.gameState.winner as Player | null,
      status: match.gameState.status as any,
      lastUpdatedAt: match.gameState.lastMoveAt?.getTime() || Date.now(),
      gameHash: match.gameState.gameHash || undefined,
    };
  }

  /**
   * Start a match (transition from PENDING to IN_PROGRESS)
   */
  async startMatch(matchId: string): Promise<void> {
    await prisma.match.update({
      where: { matchId },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      },
    });

    await prisma.gameState.update({
      where: { matchId },
      data: {
        status: 'IN_PROGRESS',
      },
    });

    this.emit('match_started', { matchId });
  }

  /**
   * Handle player disconnect/timeout
   */
  async handlePlayerTimeout(matchId: string, userId: string): Promise<void> {
    const match = await prisma.match.findUnique({
      where: { matchId },
    });

    if (!match) return;

    if (match.status !== 'IN_PROGRESS') return;

    // Determine winner (opponent of timed-out player)
    const winner: Player = match.playerAId === userId ? 'B' : 'A';

    await prisma.match.update({
      where: { matchId },
      data: {
        status: 'FINISHED',
        winner,
        finishedAt: new Date(),
      },
    });

    await prisma.gameState.update({
      where: { matchId },
      data: {
        status: 'FINISHED',
        winner,
      },
    });

    await statsService.updateStats(matchId, winner);

    this.emit('game_finished', {
      matchId,
      winner,
      playerAId: match.playerAId,
      playerBId: match.playerBId,
      reason: 'timeout',
    });
  }
}

export const gameService = new GameService();



 * Manages game state, move validation, and game lifecycle
 */

import { PrismaClient } from '@prisma/client';
import { UTTTEngine, GameState, Move, Player } from '../engine/uttt-engine';
import { EventEmitter } from 'events';
import { statsService } from './stats.service';

const prisma = new PrismaClient();

export interface MoveInput {
  matchId: string;
  userId: string;
  globalRow: number;
  globalCol: number;
  localRow: number;
  localCol: number;
}

export class GameService extends EventEmitter {
  /**
   * Submit a move
   */
  async submitMove(input: MoveInput): Promise<GameState> {
    // Get match and game state
    const match = await prisma.match.findUnique({
      where: { matchId: input.matchId },
      include: { gameState: true },
    });

    if (!match) {
      throw new Error('MATCH_NOT_FOUND');
    }

    if (!match.gameState) {
      throw new Error('GAME_STATE_NOT_FOUND');
    }

    if (match.status !== 'IN_PROGRESS' && match.status !== 'PENDING') {
      throw new Error('MATCH_NOT_ACTIVE');
    }

    // Determine which player is making the move
    let player: Player;
    if (input.userId === match.playerAId) {
      player = 'A';
    } else if (input.userId === match.playerBId) {
      player = 'B';
    } else {
      throw new Error('UNAUTHORIZED');
    }

    // Deserialize current state
    const currentState: GameState = {
      gameId: match.matchId,
      playerA: match.playerAId,
      playerB: match.playerBId,
      currentTurn: match.gameState.currentTurn as Player,
      globalBoard: JSON.parse(match.gameState.globalBoard),
      localBoards: JSON.parse(match.gameState.localBoards),
      nextTargetBoardIndex: match.gameState.nextTargetBoardIndex,
      moves: JSON.parse(match.gameState.moves),
      winner: match.gameState.winner as Player | null,
      status: match.gameState.status as any,
      lastUpdatedAt: match.gameState.lastMoveAt?.getTime() || Date.now(),
    };

    // Calculate target board index
    const targetBoardIndex = input.globalRow * 3 + input.globalCol;

    // Apply move using engine
    const move = {
      player,
      globalRow: input.globalRow,
      globalCol: input.globalCol,
      localRow: input.localRow,
      localCol: input.localCol,
      targetBoardIndex,
    };

    let newState: GameState;
    try {
      newState = UTTTEngine.applyMove(currentState, move);
    } catch (error: any) {
      // Return current state with error
      this.emit('illegal_move', {
        matchId: input.matchId,
        userId: input.userId,
        error: error.message,
        state: currentState,
      });
      throw error;
    }

    // Update game state in database
    await prisma.gameState.update({
      where: { matchId: input.matchId },
      data: {
        currentTurn: newState.currentTurn,
        globalBoard: JSON.stringify(newState.globalBoard),
        localBoards: JSON.stringify(newState.localBoards),
        nextTargetBoardIndex: newState.nextTargetBoardIndex,
        moves: JSON.stringify(newState.moves),
        winner: newState.winner,
        status: newState.status,
        lastMoveAt: new Date(),
        gameHash: newState.gameHash,
      },
    });

    // Update match status if game finished
    if (newState.status === 'FINISHED') {
      await prisma.match.update({
        where: { matchId: input.matchId },
        data: {
          status: 'FINISHED',
          winner: newState.winner,
          finishedAt: new Date(),
        },
      });

      // Update stats
      await statsService.updateStats(match.matchId, newState.winner as Player | null);

      // Trigger settlement
      this.emit('game_finished', {
        matchId: input.matchId,
        winner: newState.winner,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
      });
    }

    // Emit move event
    this.emit('move_accepted', {
      matchId: input.matchId,
      state: newState,
    });

    return newState;
  }

  /**
   * Get current game state
   */
  async getGameState(matchId: string, userId: string): Promise<GameState> {
    const match = await prisma.match.findUnique({
      where: { matchId },
      include: { gameState: true },
    });

    if (!match) {
      throw new Error('MATCH_NOT_FOUND');
    }

    // Verify user is a player in this match
    if (match.playerAId !== userId && match.playerBId !== userId) {
      throw new Error('UNAUTHORIZED');
    }

    if (!match.gameState) {
      throw new Error('GAME_STATE_NOT_FOUND');
    }

    return {
      gameId: match.matchId,
      playerA: match.playerAId,
      playerB: match.playerBId,
      currentTurn: match.gameState.currentTurn as Player,
      globalBoard: JSON.parse(match.gameState.globalBoard),
      localBoards: JSON.parse(match.gameState.localBoards),
      nextTargetBoardIndex: match.gameState.nextTargetBoardIndex,
      moves: JSON.parse(match.gameState.moves),
      winner: match.gameState.winner as Player | null,
      status: match.gameState.status as any,
      lastUpdatedAt: match.gameState.lastMoveAt?.getTime() || Date.now(),
      gameHash: match.gameState.gameHash || undefined,
    };
  }

  /**
   * Start a match (transition from PENDING to IN_PROGRESS)
   */
  async startMatch(matchId: string): Promise<void> {
    await prisma.match.update({
      where: { matchId },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      },
    });

    await prisma.gameState.update({
      where: { matchId },
      data: {
        status: 'IN_PROGRESS',
      },
    });

    this.emit('match_started', { matchId });
  }

  /**
   * Handle player disconnect/timeout
   */
  async handlePlayerTimeout(matchId: string, userId: string): Promise<void> {
    const match = await prisma.match.findUnique({
      where: { matchId },
    });

    if (!match) return;

    if (match.status !== 'IN_PROGRESS') return;

    // Determine winner (opponent of timed-out player)
    const winner: Player = match.playerAId === userId ? 'B' : 'A';

    await prisma.match.update({
      where: { matchId },
      data: {
        status: 'FINISHED',
        winner,
        finishedAt: new Date(),
      },
    });

    await prisma.gameState.update({
      where: { matchId },
      data: {
        status: 'FINISHED',
        winner,
      },
    });

    await statsService.updateStats(matchId, winner);

    this.emit('game_finished', {
      matchId,
      winner,
      playerAId: match.playerAId,
      playerBId: match.playerBId,
      reason: 'timeout',
    });
  }
}

export const gameService = new GameService();


