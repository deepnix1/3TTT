/**
 * Google OAuth Service
 * Verifies Google ID tokens using google-auth-library (NO Firebase)
 */

import { OAuth2Client } from 'google-auth-library';

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export interface GoogleUser {
  googleSub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

/**
 * Verify Google ID Token
 * @param idToken - ID token from Google Sign-In
 * @returns Verified user information
 */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleUser> {
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    
    if (!payload) {
      throw new Error('INVALID_GOOGLE_TOKEN');
    }

    const { sub, email, email_verified, name, picture, aud } = payload;

    if (!email || !sub) {
      throw new Error('GOOGLE_TOKEN_MISSING_FIELDS');
    }

    console.log('Google token verified:', {
      sub,
      email,
      aud,
      expectedAud: process.env.GOOGLE_CLIENT_ID,
    });

    return {
      googleSub: sub,
      email,
      emailVerified: Boolean(email_verified),
      name,
      picture,
    };
  } catch (error: any) {
    console.error('Google ID token verification failed:', error.message, {
      clientId: process.env.GOOGLE_CLIENT_ID,
      stack: error?.stack,
    });
    throw new Error('INVALID_GOOGLE_TOKEN');
  }
}


 * Verifies Google ID tokens using google-auth-library (NO Firebase)
 */

import { OAuth2Client } from 'google-auth-library';

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export interface GoogleUser {
  googleSub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

/**
 * Verify Google ID Token
 * @param idToken - ID token from Google Sign-In
 * @returns Verified user information
 */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleUser> {
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    
    if (!payload) {
      throw new Error('INVALID_GOOGLE_TOKEN');
    }

    const { sub, email, email_verified, name, picture, aud } = payload;

    if (!email || !sub) {
      throw new Error('GOOGLE_TOKEN_MISSING_FIELDS');
    }

    console.log('Google token verified:', {
      sub,
      email,
      aud,
      expectedAud: process.env.GOOGLE_CLIENT_ID,
    });

    return {
      googleSub: sub,
      email,
      emailVerified: Boolean(email_verified),
      name,
      picture,
    };
  } catch (error: any) {
    console.error('Google ID token verification failed:', error.message, {
      clientId: process.env.GOOGLE_CLIENT_ID,
      stack: error?.stack,
    });
    throw new Error('INVALID_GOOGLE_TOKEN');
  }
}

