# Backend Dockerfile - Development Mode
FROM node:20-alpine

WORKDIR /app

# Install build dependencies for bcrypt and OpenSSL for Prisma
RUN apk add --no-cache python3 make g++ openssl openssl-dev

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install all dependencies (including devDependencies for tsx)
RUN npm ci

# Copy source code
COPY src ./src
COPY prisma ./prisma

# Generate Prisma client
RUN npx prisma generate

# Expose port
EXPOSE 8080

# Start server with tsx (development mode - no build required)
CMD ["npx", "tsx", "src/index.ts"]




WORKDIR /app

# Install build dependencies for bcrypt and OpenSSL for Prisma
RUN apk add --no-cache python3 make g++ openssl openssl-dev

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install all dependencies (including devDependencies for tsx)
RUN npm ci

# Copy source code
COPY src ./src
COPY prisma ./prisma

# Generate Prisma client
RUN npx prisma generate

# Expose port
EXPOSE 8080

# Start server with tsx (development mode - no build required)
CMD ["npx", "tsx", "src/index.ts"]


