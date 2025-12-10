/**
 * Authentication Middleware
 * Validates session tokens and enforces single-session rule
 */

import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    sessionId: string;
    partyId?: string;
    email: string;
  };
}

/**
 * Extract Bearer token from Authorization header
 */
function extractTokenFromHeader(authHeader?: string): string | null {
  if (!authHeader) return null;
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  
  return parts[1];
}

/**
 * Auth Middleware - Validates sessionToken from DB
 */
export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      res.status(401).json({
        error: {
          code: 'INVALID_SESSION',
          message: 'No authentication token provided',
        },
      });
      return;
    }

    // Find session in DB
    const session = await prisma.session.findUnique({
      where: { sessionToken: token },
      include: { user: true },
    });

    if (!session) {
      res.status(401).json({
        error: {
          code: 'INVALID_SESSION',
          message: 'Invalid session token',
        },
      });
      return;
    }

    // Check if session is active
    if (!session.isActive) {
      res.status(401).json({
        error: {
          code: 'SESSION_NOT_ACTIVE',
          message: 'Session has been invalidated',
        },
      });
      return;
    }

    // Check if session is expired
    if (session.expiresAt < new Date()) {
      // Mark as inactive
      await prisma.session.update({
        where: { id: session.id },
        data: { isActive: false },
      });

      res.status(401).json({
        error: {
          code: 'SESSION_EXPIRED',
          message: 'Session has expired',
        },
      });
      return;
    }

    // Attach user info to request
    req.user = {
      userId: session.userId,
      sessionId: session.id,
      partyId: session.user.partyId || undefined,
      email: session.user.email,
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({
      error: {
        code: 'AUTH_ERROR',
        message: 'Authentication error',
      },
    });
  }
}

/**
 * Require Onboarding Completed Middleware
 * Use this for routes that require full onboarding (partyId, publicKey)
 */
export async function requireOnboardingMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
    });

    if (!user) {
      res.status(404).json({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
      return;
    }

    if (user.needsOnboarding || !user.partyId || !user.publicKey) {
      res.status(403).json({
        error: {
          code: 'ONBOARDING_REQUIRED',
          message: 'Please complete onboarding first',
        },
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Require onboarding middleware error:', error);
    res.status(500).json({
      error: {
        code: 'AUTH_ERROR',
        message: 'Authentication error',
      },
    });
  }
}



 * Validates session tokens and enforces single-session rule
 */

import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    sessionId: string;
    partyId?: string;
    email: string;
  };
}

/**
 * Extract Bearer token from Authorization header
 */
function extractTokenFromHeader(authHeader?: string): string | null {
  if (!authHeader) return null;
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  
  return parts[1];
}

/**
 * Auth Middleware - Validates sessionToken from DB
 */
export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      res.status(401).json({
        error: {
          code: 'INVALID_SESSION',
          message: 'No authentication token provided',
        },
      });
      return;
    }

    // Find session in DB
    const session = await prisma.session.findUnique({
      where: { sessionToken: token },
      include: { user: true },
    });

    if (!session) {
      res.status(401).json({
        error: {
          code: 'INVALID_SESSION',
          message: 'Invalid session token',
        },
      });
      return;
    }

    // Check if session is active
    if (!session.isActive) {
      res.status(401).json({
        error: {
          code: 'SESSION_NOT_ACTIVE',
          message: 'Session has been invalidated',
        },
      });
      return;
    }

    // Check if session is expired
    if (session.expiresAt < new Date()) {
      // Mark as inactive
      await prisma.session.update({
        where: { id: session.id },
        data: { isActive: false },
      });

      res.status(401).json({
        error: {
          code: 'SESSION_EXPIRED',
          message: 'Session has expired',
        },
      });
      return;
    }

    // Attach user info to request
    req.user = {
      userId: session.userId,
      sessionId: session.id,
      partyId: session.user.partyId || undefined,
      email: session.user.email,
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({
      error: {
        code: 'AUTH_ERROR',
        message: 'Authentication error',
      },
    });
  }
}

/**
 * Require Onboarding Completed Middleware
 * Use this for routes that require full onboarding (partyId, publicKey)
 */
export async function requireOnboardingMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
    });

    if (!user) {
      res.status(404).json({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
      return;
    }

    if (user.needsOnboarding || !user.partyId || !user.publicKey) {
      res.status(403).json({
        error: {
          code: 'ONBOARDING_REQUIRED',
          message: 'Please complete onboarding first',
        },
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Require onboarding middleware error:', error);
    res.status(500).json({
      error: {
        code: 'AUTH_ERROR',
        message: 'Authentication error',
      },
    });
  }
}


