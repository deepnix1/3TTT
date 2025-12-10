/**
 * Authentication Routes - Google OAuth Only
 */

import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { verifyGoogleIdToken } from '../services/googleAuth';
import { derivePublicKey } from '../utils/crypto';
import crypto from 'crypto';
import { z } from 'zod';

const router = Router();

/**
 * POST /api/auth/google-login
 * Google OAuth login (NO Firebase!)
 * 
 * Body: { idToken: string }
 * Returns: { sessionToken, userId, needsOnboarding }
 */
router.post('/google-login', async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        error: {
          code: 'MISSING_ID_TOKEN',
          message: 'Google ID token is required',
        },
      });
    }

    // Verify Google ID token
    const googleUser = await verifyGoogleIdToken(idToken);

    // Optional: Enforce email verification
    if (!googleUser.emailVerified) {
      return res.status(403).json({
        error: {
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Google email is not verified',
        },
      });
    }

    // Find user by googleSub or email
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { googleSub: googleUser.googleSub },
          { email: googleUser.email },
        ],
      },
    });

    if (!user) {
      // Create new user
      user = await prisma.user.create({
        data: {
          email: googleUser.email,
          googleSub: googleUser.googleSub,
          displayName: googleUser.name,
          photoURL: googleUser.picture,
        },
      });
    } else if (!user.googleSub) {
      // Migrate existing user (set googleSub if missing)
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleSub: googleUser.googleSub,
          displayName: googleUser.name || user.displayName,
          photoURL: googleUser.picture || user.photoURL,
        },
      });
    }

    // Check if onboarding is needed
    const needsOnboarding = !user.publicKey || !user.partyId;

    // Invalidate old sessions (single active session rule)
    await prisma.session.updateMany({
      where: { userId: user.id, isActive: true },
      data: { isActive: false },
    });

    // Create new session
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await prisma.session.create({
      data: {
        userId: user.id,
        sessionToken,
        expiresAt,
        isActive: true,
      },
    });

    res.json({
      success: true,
      sessionToken,
      userId: user.id,
      needsOnboarding,
      hasKeys: !needsOnboarding,
      user: {
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        partyId: user.partyId,
      },
    });
  } catch (error: any) {
    console.error('Google login error:', error);
    res.status(500).json({
      error: {
        code: 'GOOGLE_LOGIN_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * POST /api/auth/complete-onboarding
 * Complete user onboarding (generate keys + partyId)
 * 
 * Headers: Authorization: Bearer <sessionToken>
 * Returns: { privateKey, publicKey, partyId }
 */
router.post('/complete-onboarding', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    // Get user
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
    }

    // Check if already onboarded
    if (user.publicKey && user.partyId) {
      return res.status(400).json({
        error: {
          code: 'ALREADY_ONBOARDED',
          message: 'User has already completed onboarding',
        },
      });
    }

    // Generate Ed25519 keypair (128-hex private key)
    const privateKeyBytes = crypto.randomBytes(64); // 64 bytes = 128 hex chars
    const privateKey = privateKeyBytes.toString('hex');
    const publicKey = derivePublicKey(privateKey);

    // Create Canton PartyID
    // TODO: Integrate with Canton client
    // For now, generate a placeholder partyId
    const partyId = `party::${user.email.split('@')[0]}::${crypto.randomBytes(4).toString('hex')}`;

    // Update user
    await prisma.user.update({
      where: { id: userId },
      data: {
        publicKey,
        partyId,
      },
    });

    // Create Vault on ledger
    // TODO: Call Canton ledger to create Vault contract

    // Create Vault in DB (off-ledger cache)
    await prisma.vault.create({
      data: {
        userId: user.id,
        availableBalance: '0.0000000000',
        lockedBalance: '0.0000000000',
      },
    });

    res.json({
      success: true,
      privateKey, // RETURN ONCE - User must save this!
      publicKey,
      partyId,
      message: 'Onboarding complete. SAVE YOUR PRIVATE KEY - it will not be shown again!',
    });
  } catch (error: any) {
    console.error('Complete onboarding error:', error);
    res.status(500).json({
      error: {
        code: 'ONBOARDING_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * POST /api/auth/logout
 * Logout user (invalidate session)
 * 
 * Headers: Authorization: Bearer <sessionToken>
 */
router.post('/logout', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const sessionId = req.user!.sessionId;

    // Invalidate session
    await prisma.session.update({
      where: { id: sessionId },
      data: { isActive: false },
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: {
        code: 'LOGOUT_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user info
 * 
 * Headers: Authorization: Bearer <sessionToken>
 */
router.get('/me', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        photoURL: true,
        publicKey: true,
        partyId: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
    }

    res.json({
      success: true,
      user,
    });
  } catch (error: any) {
    console.error('Get user error:', error);
    res.status(500).json({
      error: {
        code: 'GET_USER_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * PATCH /api/auth/profile
 * Update user profile (displayName, photoURL)
 */
router.patch('/profile', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const schema = z.object({
      displayName: z.string().min(1).max(100).optional(),
      photoURL: z.string().url().max(500).optional(),
    }).refine(data => data.displayName !== undefined || data.photoURL !== undefined, {
      message: 'At least one field (displayName or photoURL) is required',
      path: ['displayName'],
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map(i => i.message).join(', '),
        },
      });
    }

    const { displayName, photoURL } = parsed.data;

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        displayName: displayName ?? undefined,
        photoURL: photoURL ?? undefined,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        photoURL: true,
        publicKey: true,
        partyId: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      user,
    });
  } catch (error: any) {
    console.error('Update profile error:', error);
    res.status(500).json({
      error: {
        code: 'UPDATE_PROFILE_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/auth/stats
 * Get user game statistics
 * 
 * Headers: Authorization: Bearer <sessionToken>
 */
router.get('/stats', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    // Get all matches where user participated
    const matchesAsA = await prisma.match.findMany({
      where: { playerAId: userId, status: 'FINISHED' },
      select: { winner: true, stakeCC: true },
    });

    const matchesAsB = await prisma.match.findMany({
      where: { playerBId: userId, status: 'FINISHED' },
      select: { winner: true, stakeCC: true },
    });

    // Calculate stats
    let wins = 0;
    let losses = 0;
    let totalWinnings = 0;

    matchesAsA.forEach((match) => {
      if (match.winner === 'A') {
        wins++;
        totalWinnings += parseFloat(match.stakeCC) * 0.95; // After 5% fee
      } else if (match.winner === 'B') {
        losses++;
        totalWinnings -= parseFloat(match.stakeCC);
      }
    });

    matchesAsB.forEach((match) => {
      if (match.winner === 'B') {
        wins++;
        totalWinnings += parseFloat(match.stakeCC) * 0.95; // After 5% fee
      } else if (match.winner === 'A') {
        losses++;
        totalWinnings -= parseFloat(match.stakeCC);
      }
    });

    const gamesPlayed = wins + losses;
    const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;

    // Get recent games
    const recentMatches = await prisma.match.findMany({
      where: {
        OR: [{ playerAId: userId }, { playerBId: userId }],
        status: 'FINISHED',
      },
      orderBy: { finishedAt: 'desc' },
      take: 10,
      include: {
        playerA: { select: { email: true, displayName: true } },
        playerB: { select: { email: true, displayName: true } },
      },
    });

    const recentGames = recentMatches.map((match) => {
      const isPlayerA = match.playerAId === userId;
      const opponent = isPlayerA ? match.playerB : match.playerA;
      const won = (isPlayerA && match.winner === 'A') || (!isPlayerA && match.winner === 'B');

      return {
        matchId: match.matchId,
        opponent: opponent.displayName || opponent.email?.split('@')[0] || 'Unknown',
        result: won ? 'Win' : 'Loss',
        stake: `${parseFloat(match.stakeCC).toFixed(4)} CC`,
        date: match.finishedAt ? formatTimeAgo(match.finishedAt) : 'Unknown',
      };
    });

    res.json({
      success: true,
      stats: {
        winRate,
        totalWinnings: totalWinnings >= 0 ? `+${totalWinnings.toFixed(4)}` : totalWinnings.toFixed(4),
        gamesPlayed,
        wins,
        losses,
      },
      recentGames,
    });
  } catch (error: any) {
    console.error('Get stats error:', error);
    res.status(500).json({
      error: {
        code: 'GET_STATS_FAILED',
        message: error.message,
      },
    });
  }
});

// Helper function to format time ago
function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default router;

 */

import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { verifyGoogleIdToken } from '../services/googleAuth';
import { derivePublicKey } from '../utils/crypto';
import crypto from 'crypto';
import { z } from 'zod';

const router = Router();

/**
 * POST /api/auth/google-login
 * Google OAuth login (NO Firebase!)
 * 
 * Body: { idToken: string }
 * Returns: { sessionToken, userId, needsOnboarding }
 */
router.post('/google-login', async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        error: {
          code: 'MISSING_ID_TOKEN',
          message: 'Google ID token is required',
        },
      });
    }

    // Verify Google ID token
    const googleUser = await verifyGoogleIdToken(idToken);

    // Optional: Enforce email verification
    if (!googleUser.emailVerified) {
      return res.status(403).json({
        error: {
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Google email is not verified',
        },
      });
    }

    // Find user by googleSub or email
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { googleSub: googleUser.googleSub },
          { email: googleUser.email },
        ],
      },
    });

    if (!user) {
      // Create new user
      user = await prisma.user.create({
        data: {
          email: googleUser.email,
          googleSub: googleUser.googleSub,
          displayName: googleUser.name,
          photoURL: googleUser.picture,
        },
      });
    } else if (!user.googleSub) {
      // Migrate existing user (set googleSub if missing)
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleSub: googleUser.googleSub,
          displayName: googleUser.name || user.displayName,
          photoURL: googleUser.picture || user.photoURL,
        },
      });
    }

    // Check if onboarding is needed
    const needsOnboarding = !user.publicKey || !user.partyId;

    // Invalidate old sessions (single active session rule)
    await prisma.session.updateMany({
      where: { userId: user.id, isActive: true },
      data: { isActive: false },
    });

    // Create new session
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await prisma.session.create({
      data: {
        userId: user.id,
        sessionToken,
        expiresAt,
        isActive: true,
      },
    });

    res.json({
      success: true,
      sessionToken,
      userId: user.id,
      needsOnboarding,
      hasKeys: !needsOnboarding,
      user: {
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        partyId: user.partyId,
      },
    });
  } catch (error: any) {
    console.error('Google login error:', error);
    res.status(500).json({
      error: {
        code: 'GOOGLE_LOGIN_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * POST /api/auth/complete-onboarding
 * Complete user onboarding (generate keys + partyId)
 * 
 * Headers: Authorization: Bearer <sessionToken>
 * Returns: { privateKey, publicKey, partyId }
 */
router.post('/complete-onboarding', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    // Get user
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
    }

    // Check if already onboarded
    if (user.publicKey && user.partyId) {
      return res.status(400).json({
        error: {
          code: 'ALREADY_ONBOARDED',
          message: 'User has already completed onboarding',
        },
      });
    }

    // Generate Ed25519 keypair (128-hex private key)
    const privateKeyBytes = crypto.randomBytes(64); // 64 bytes = 128 hex chars
    const privateKey = privateKeyBytes.toString('hex');
    const publicKey = derivePublicKey(privateKey);

    // Create Canton PartyID
    // TODO: Integrate with Canton client
    // For now, generate a placeholder partyId
    const partyId = `party::${user.email.split('@')[0]}::${crypto.randomBytes(4).toString('hex')}`;

    // Update user
    await prisma.user.update({
      where: { id: userId },
      data: {
        publicKey,
        partyId,
      },
    });

    // Create Vault on ledger
    // TODO: Call Canton ledger to create Vault contract

    // Create Vault in DB (off-ledger cache)
    await prisma.vault.create({
      data: {
        userId: user.id,
        availableBalance: '0.0000000000',
        lockedBalance: '0.0000000000',
      },
    });

    res.json({
      success: true,
      privateKey, // RETURN ONCE - User must save this!
      publicKey,
      partyId,
      message: 'Onboarding complete. SAVE YOUR PRIVATE KEY - it will not be shown again!',
    });
  } catch (error: any) {
    console.error('Complete onboarding error:', error);
    res.status(500).json({
      error: {
        code: 'ONBOARDING_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * POST /api/auth/logout
 * Logout user (invalidate session)
 * 
 * Headers: Authorization: Bearer <sessionToken>
 */
router.post('/logout', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const sessionId = req.user!.sessionId;

    // Invalidate session
    await prisma.session.update({
      where: { id: sessionId },
      data: { isActive: false },
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: {
        code: 'LOGOUT_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user info
 * 
 * Headers: Authorization: Bearer <sessionToken>
 */
router.get('/me', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        photoURL: true,
        publicKey: true,
        partyId: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
    }

    res.json({
      success: true,
      user,
    });
  } catch (error: any) {
    console.error('Get user error:', error);
    res.status(500).json({
      error: {
        code: 'GET_USER_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * PATCH /api/auth/profile
 * Update user profile (displayName, photoURL)
 */
router.patch('/profile', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    const schema = z.object({
      displayName: z.string().min(1).max(100).optional(),
      photoURL: z.string().url().max(500).optional(),
    }).refine(data => data.displayName !== undefined || data.photoURL !== undefined, {
      message: 'At least one field (displayName or photoURL) is required',
      path: ['displayName'],
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map(i => i.message).join(', '),
        },
      });
    }

    const { displayName, photoURL } = parsed.data;

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        displayName: displayName ?? undefined,
        photoURL: photoURL ?? undefined,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        photoURL: true,
        publicKey: true,
        partyId: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      user,
    });
  } catch (error: any) {
    console.error('Update profile error:', error);
    res.status(500).json({
      error: {
        code: 'UPDATE_PROFILE_FAILED',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/auth/stats
 * Get user game statistics
 * 
 * Headers: Authorization: Bearer <sessionToken>
 */
router.get('/stats', authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    // Get all matches where user participated
    const matchesAsA = await prisma.match.findMany({
      where: { playerAId: userId, status: 'FINISHED' },
      select: { winner: true, stakeCC: true },
    });

    const matchesAsB = await prisma.match.findMany({
      where: { playerBId: userId, status: 'FINISHED' },
      select: { winner: true, stakeCC: true },
    });

    // Calculate stats
    let wins = 0;
    let losses = 0;
    let totalWinnings = 0;

    matchesAsA.forEach((match) => {
      if (match.winner === 'A') {
        wins++;
        totalWinnings += parseFloat(match.stakeCC) * 0.95; // After 5% fee
      } else if (match.winner === 'B') {
        losses++;
        totalWinnings -= parseFloat(match.stakeCC);
      }
    });

    matchesAsB.forEach((match) => {
      if (match.winner === 'B') {
        wins++;
        totalWinnings += parseFloat(match.stakeCC) * 0.95; // After 5% fee
      } else if (match.winner === 'A') {
        losses++;
        totalWinnings -= parseFloat(match.stakeCC);
      }
    });

    const gamesPlayed = wins + losses;
    const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;

    // Get recent games
    const recentMatches = await prisma.match.findMany({
      where: {
        OR: [{ playerAId: userId }, { playerBId: userId }],
        status: 'FINISHED',
      },
      orderBy: { finishedAt: 'desc' },
      take: 10,
      include: {
        playerA: { select: { email: true, displayName: true } },
        playerB: { select: { email: true, displayName: true } },
      },
    });

    const recentGames = recentMatches.map((match) => {
      const isPlayerA = match.playerAId === userId;
      const opponent = isPlayerA ? match.playerB : match.playerA;
      const won = (isPlayerA && match.winner === 'A') || (!isPlayerA && match.winner === 'B');

      return {
        matchId: match.matchId,
        opponent: opponent.displayName || opponent.email?.split('@')[0] || 'Unknown',
        result: won ? 'Win' : 'Loss',
        stake: `${parseFloat(match.stakeCC).toFixed(4)} CC`,
        date: match.finishedAt ? formatTimeAgo(match.finishedAt) : 'Unknown',
      };
    });

    res.json({
      success: true,
      stats: {
        winRate,
        totalWinnings: totalWinnings >= 0 ? `+${totalWinnings.toFixed(4)}` : totalWinnings.toFixed(4),
        gamesPlayed,
        wins,
        losses,
      },
      recentGames,
    });
  } catch (error: any) {
    console.error('Get stats error:', error);
    res.status(500).json({
      error: {
        code: 'GET_STATS_FAILED',
        message: error.message,
      },
    });
  }
});

// Helper function to format time ago
function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default router;
