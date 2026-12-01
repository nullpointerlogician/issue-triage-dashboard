# syntax=docker/dockerfile:1

# Build stage — produces dist/ with index.html + static assets
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies (includes devDeps needed for build: vite, typescript, eslint)
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy build config, entry point, and source
COPY tsconfig.json vite.config.ts index.html ./
COPY src/ ./src/
COPY public/ ./public/

# Production build → dist/index.html + dist/assets/*.js + dist/dashboard_data.json + dist/pr_details/*
RUN npm run build
