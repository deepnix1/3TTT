// Prisma Client Singleton
import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// Explicitly set DATABASE_URL if not set (Windows .env parsing workaround)
const databaseUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:5432/uttt_canton';

export const prisma = global.prisma || new PrismaClient({
  datasources: {
    db: {
      url: databaseUrl,
    },
  },
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

console.log('Prisma initialized with database URL:', databaseUrl.replace(/:[^:@]+@/, ':****@'));



declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// Explicitly set DATABASE_URL if not set (Windows .env parsing workaround)
const databaseUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:5432/uttt_canton';

export const prisma = global.prisma || new PrismaClient({
  datasources: {
    db: {
      url: databaseUrl,
    },
  },
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

console.log('Prisma initialized with database URL:', databaseUrl.replace(/:[^:@]+@/, ':****@'));

