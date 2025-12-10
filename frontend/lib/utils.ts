import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import nacl from 'tweetnacl';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Generate Ed25519 keypair for user authentication
 */
export function generateKeyPair() {
  const keyPair = nacl.sign.keyPair();
  
  return {
    publicKey: Buffer.from(keyPair.publicKey).toString('hex'),
    privateKey: Buffer.from(keyPair.secretKey).toString('hex'),
  };
}

/**
 * Format error message from API response
 */
export function formatApiError(error: any): string {
  if (error.response?.data?.error?.message) {
    return error.response.data.error.message;
  }
  if (error.message) {
    return error.message;
  }
  return 'An unexpected error occurred';
}



import nacl from 'tweetnacl';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Generate Ed25519 keypair for user authentication
 */
export function generateKeyPair() {
  const keyPair = nacl.sign.keyPair();
  
  return {
    publicKey: Buffer.from(keyPair.publicKey).toString('hex'),
    privateKey: Buffer.from(keyPair.secretKey).toString('hex'),
  };
}

/**
 * Format error message from API response
 */
export function formatApiError(error: any): string {
  if (error.response?.data?.error?.message) {
    return error.response.data.error.message;
  }
  if (error.message) {
    return error.message;
  }
  return 'An unexpected error occurred';
}


