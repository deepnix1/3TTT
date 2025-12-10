CREATE EXTENSION IF NOT EXISTS "pgcrypto";
DROP TABLE IF EXISTS "Session" CASCADE;
DROP TABLE IF EXISTS "Vault" CASCADE;
DROP TABLE IF EXISTS "User" CASCADE;
CREATE TABLE "User" (
  id text PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  googleSub text UNIQUE NOT NULL,
  publicKey text UNIQUE,
  partyId text UNIQUE,
  displayName text,
  photoURL text,
  mustProveIdentity boolean DEFAULT false,
  createdAt timestamp DEFAULT now(),
  updatedAt timestamp DEFAULT now()
);
CREATE TABLE "Session" (
  id text PRIMARY KEY DEFAULT gen_random_uuid(),
  userId text NOT NULL,
  sessionToken text UNIQUE NOT NULL,
  isActive boolean DEFAULT true,
  createdAt timestamp DEFAULT now(),
  expiresAt timestamp NOT NULL,
  CONSTRAINT fk_user FOREIGN KEY(userId) REFERENCES "User"(id) ON DELETE CASCADE
);
CREATE TABLE "Vault" (
  id text PRIMARY KEY DEFAULT gen_random_uuid(),
  userId text UNIQUE NOT NULL,
  availableBalance text DEFAULT '0.0000000000',
  lockedBalance text DEFAULT '0.0000000000',
  ledgerContractId text,
  updatedAt timestamp DEFAULT now(),
  CONSTRAINT fk_vault_user FOREIGN KEY(userId) REFERENCES "User"(id) ON DELETE CASCADE
);
